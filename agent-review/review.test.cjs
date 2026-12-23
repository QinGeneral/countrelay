'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const cli = path.join(__dirname, 'review.cjs');
const dir = fs.mkdtempSync(path.join(__dirname, '.test-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const names = ['opening', 'count', 'latest'].map(n => 'PRIVATE-' + n + '.csv');
const stock = 'Handle,Option1 Value,SKU,Location,On hand (current)\n';
const sheet = 'SKU,Location,Counted\n';
const first = stock + 'PRIVATE-h,S,PRIVATE-item,PRIVATE-site,7\n';
const physical = sheet + 'PRIVATE-item,PRIVATE-site,7\n';

function files(...values) {
  return values.map((value, i) => {
    fs.writeFileSync(path.join(dir, names[i]), value);
    return names[i];
  });
}
function run(args, code) {
  const p = spawnSync(process.execPath, [cli, ...args], {
    cwd: dir, encoding: 'utf8', timeout: 5000, input: 'PRIVATE-stdin'
  });
  assert.ifError(p.error);
  assert.equal(p.stderr, '');
  assert.equal(p.status, code ? 2 : 0);
  assert.doesNotMatch(p.stdout, /PRIVATE|BLUE-|East|West|\.csv|\//i);
  const result = JSON.parse(p.stdout);
  assert.equal(p.stdout, JSON.stringify(result) + '\n');
  if (code) assert.deepEqual(result, { status: 'error', code });
  return result;
}

test('five equal totals still require four blind recounts, reproducible from any cwd', () => {
  const sample = run(['--sample']);
  const fixtures = ['opening','count','latest'].map(n => path.join(__dirname, '../balanced/sample', n + '.csv'));
  assert.deepEqual(run(fixtures), sample);
  const { rows, ...summary } = sample;
  assert.deepEqual(summary, {
    status: 'review', matched: 0, differences: 4, blocked: 0, warnings: 0, offsetGroups: 2,
    totals: { skus: 2, equalSkus: 2, locations: 2, equalLocations: 2, overallEqual: 1 }
  });
  assert.deepEqual(rows, [-2, 2, 2, -2].map((diff, i) => ({
    status: 'difference', diff, offsetGroup: i < 2 ? 1 : 2,
    sourceRows: { opening: [i + 2], count: [i + 2], latest: [i + 2] }
  })));
});

test('matched requires an explicit latest snapshot and no warnings, with no changes to local files', () => {
  const args = files(first, physical, first);
  const snapshot = () => fs.readdirSync(dir).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
  const before = snapshot();
  const result = run(args);
  assert.equal(result.status, 'matched');
  assert.equal(result.rows[0].diff, 0);
  const noLatest = run(args.slice(0, 2));
  assert.equal(noLatest.status, 'review');
  assert.deepEqual(noLatest.rows[0].sourceRows.latest, []);
  assert.equal(noLatest.warnings, 1);
  assert.equal(noLatest.totals, null);
  assert.deepEqual(snapshot(), before);
});

test('zero differs from blank, missing, malformed, duplicate and unrecognized counts', () => {
  const opening = stock + ['a','b','c','d','e'].map(h => h + ',S,' + h + ',L,2\n').join('');
  const input = sheet + 'a,L,0\nb,L,\nd,L,1.5\ne,L,1\ne,L,2\nf,L,1\n';
  const r = run(files(opening, input, opening));
  assert.deepEqual(r.rows.map(row => [row.status, row.diff]), [
    ['difference', -2], ['invalid', null], ['missed', null], ['invalid', null],
    ['duplicate', null], ['unknown', null]
  ]);
  assert.deepEqual(r.rows[4].sourceRows.count, [5, 6]);
  assert.equal(r.blocked, 5);
  assert.equal(r.totals, null);
});

test('reject extra quantity columns and block conflicting identities and stale stock', () => {
  const input = physical.replace('Counted', 'Counted,PRIVATE-other').replace(',7\n', ',7,11\n');
  run(files(first, input, first), 'csv');
  for (const [count, latest, state] of [
    [physical.replace('item', 'ITEM'), first, 'collision'],
    [physical, first.replace(',7', ',8'), 'moved'],
    [physical, first.replace(',S,', ',L,'), 'moved']
  ]) {
    const r = run(files(first, count, latest));
    assert.equal(r.status, 'review');
    assert.equal(r.rows[0].status, state);
    assert.equal(r.rows[0].diff, null);
    assert.equal(r.offsetGroups, 0);
  }
});

test('require an explicit location even for a single store, with no aliases or extra fields', () => {
  const noPlace = 'SKU,Counted\nPRIVATE-item,7\n';
  run(files(first, noPlace, first), 'csv');
  run(files(first, noPlace), 'csv');
  const multi = first + 'PRIVATE-h,S,PRIVATE-item,West,1\n';
  run(files(multi, noPlace, multi), 'csv');
  run(files(first, noPlace, multi), 'csv');
  run(files(first, 'SKU,PRIVATE-store,Counted\nPRIVATE-item,West,7\n', first), 'csv');
  for (const header of ['Variant SKU,Location,Counted', 'SKU,Warehouse,Counted',
    'SKU,Location,Quantity', 'SKU,Location,Count', 'SKU,Location,counted']) {
    run(files(first, physical.replace('SKU,Location,Counted', header), first), 'csv');
  }
  run(files(first, 'SKU,Location,Counted,Title\nPRIVATE-item,PRIVATE-site,7,\n', first), 'csv');
});

test('reject old adjustments and every On hand (new) variant, even if unused or empty', () => {
  const snapshot = stock.trimEnd() + ',On hand (new)\nPRIVATE-h,S,PRIVATE-item,PRIVATE-site,7,\n';
  const prior = snapshot.replace(',7,\n', ',7,7\n');
  run(files(snapshot, prior, snapshot), 'csv');
  run(files(snapshot, snapshot, snapshot), 'csv');
  for (const heading of ['On hand (new)', 'ON HAND NEW', 'Ｏｎ　Ｈａｎｄ（ＮＥＷ）',
    '"On\r\nHand (new)"', 'on_hand_(new)', 'on-hand-new', 'onHANDnew']) {
    run(files(snapshot, physical.replace('Counted', heading), snapshot), 'csv');
    run(files(snapshot, 'SKU,Location,Counted,' + heading + '\nPRIVATE-item,PRIVATE-site,7,\n'), 'csv');
  }
  const reordered = '\ufeff"Counted","SKU","Location"\r\n7,PRIVATE-item,PRIVATE-site\r\n';
  assert.equal(run(files(snapshot, reordered, snapshot)).status, 'matched');
  assert.equal(run(files(snapshot, physical, snapshot)).status, 'matched');
});

test('reject unrecognized columns in either inventory snapshot, even when empty', () => {
  for (const [heading, value] of [['Warehouse', 'PRIVATE-other'], ['Counted', '42'],
    ['Variant SKU', 'PRIVATE-other'], ['PRIVATE-custom', '']]) {
    const extra = stock.trimEnd() + ',' + heading + '\nPRIVATE-h,S,PRIVATE-item,PRIVATE-site,7,' + value + '\n';
    run(files(extra, physical, first), 'csv');
    run(files(first, physical, extra), 'csv');
    run(files(extra, physical), 'csv');
  }
});

test('full inventory headers support both option formats, stock states and legacy On hand', () => {
  const header = [
    'Handle', 'Title', 'Option1 Name', 'Option1 Value', 'Option2 Name', 'Option2 Value',
    'Option3 Name', 'Option3 Value', 'SKU', 'HS Code', 'COO', 'Location', 'Bin name',
    'Incoming (not editable)', 'Unavailable (not editable)', 'Committed (not editable)',
    'Available (not editable)', 'On hand (current)', 'On hand (new)', 'Variant Packed Length',
    'Variant Packed Width', 'Variant Packed Height', 'Variant Packed Dimension Unit'
  ];
  const row = ['PRIVATE-h', 'PRIVATE-product', 'Size', 'S', 'Color', 'Red', 'Material', 'Cotton',
    'PRIVATE-item', '123456', 'CA', 'PRIVATE-site', 'B1', '0', '1', '1', '5', '7', '', '1', '2', '3', 'cm'];
  const modern = header.join(',') + '\n' + row.join(',') + '\n';
  const spaced = modern.replaceAll('Option', 'Option ');
  const plain = spaced.replaceAll(' (not editable)', '');
  assert.equal(run(files(modern, physical, spaced)).status, 'matched');
  assert.equal(run(files(plain, physical, modern)).status, 'matched');
  const legacy = plain.replace('On hand (current)', 'On hand');
  const old = run(files(legacy, physical, legacy));
  assert.equal(old.status, 'review');
  assert.equal(old.matched, 1);
  assert.ok(old.warnings > 0);
});

test('no cross-location offset when a third location is missing, stale or latest-only', () => {
  const a = stock + 'h,S,I,X,7\nh,S,I,Y,3\n';
  const b = sheet + 'I,Y,5\nI,X,5\n';
  const c = a + 'h,S,I,Z,4\n';
  const good = run(files(a, b, a));
  assert.equal(good.offsetGroups, 1);
  assert.deepEqual(good.rows[0].sourceRows.count, [3]);
  assert.equal(good.totals.equalLocations, 0);
  const otherVariant = a.replace('h,S,I,Y', 'h,L,I,Y');
  const mixed = run(files(otherVariant, b, otherVariant));
  assert.equal(mixed.status, 'review');
  assert.equal(mixed.offsetGroups, 0);
  assert.equal(mixed.totals, null);
  for (const args of [[c,b,c], [a,b,a.replace(',7', ',8')], [a,b,c]]) {
    const r = run(files(...args));
    assert.equal(r.offsetGroups, 0);
    assert.ok(r.rows.every(row => row.offsetGroup === null));
    assert.equal(r.totals, null);
    assert.equal(r.status, 'review');
  }
});

test('large integer sums never round away a one-unit discrepancy', () => {
  const a = stock + 'a,S,A,L,0\nb,S,B,L,0\nc,S,C,L,9007199254740991\nd,S,D,L,1\n';
  const b = sheet + 'A,L,9007199254740991\nB,L,2\nC,L,0\nD,L,0\n';
  const r = run(files(a, b, a));
  assert.equal(r.differences, 4);
  assert.equal(r.totals.overallEqual, 0);
  assert.equal(r.totals.equalLocations, 0);
  const overflow = run(files(stock + 'a,S,A,L,-1\n',
    sheet + 'A,L,9007199254740991\n', stock + 'a,S,A,L,-1\n'));
  assert.equal(overflow.rows[0].status, 'invalid');
  assert.equal(overflow.rows[0].diff, null);
});

test('reject reports, malformed UTF-8, binary data and a supplied empty latest file', () => {
  for (const bad of ['SKU,Location,Counted,Difference\na,L,5,1\n',
    'SKU,PRIVATE-h,PRIVATE-h\na,L,1\n', sheet + '"PRIVATE-unclosed']) {
    run(files(first, bad, first), 'csv');
  }
  for (const byte of [0, 1, 255]) {
    run(files(first, Buffer.concat([Buffer.from(physical), Buffer.from([byte])])), 'encoding');
  }
  run(files(first, physical, ''), 'csv');
});

test('accept 15,000,000 bytes exactly, reject one more', () => {
  const args = files(first, physical.padEnd(15_000_000, ' '), first);
  assert.equal(run(args).status, 'matched');
  fs.appendFileSync(path.join(dir, args[1]), ' ');
  run(args, 'size');
});

test('reject bad arguments, URLs, directories and non-CSV paths without echoes', () => {
  files(first, physical);
  for (const args of [[], [names[0]], [...names, names[0]]]) run(args, 'usage');
  fs.mkdirSync(path.join(dir, 'PRIVATE-folder.csv'));
  for (const name of ['-', 'https://PRIVATE/a.csv', 'file:///PRIVATE.csv', '//PRIVATE/a.csv',
    'PRIVATE-folder.csv', 'PRIVATE-missing.csv', 'PRIVATE.bin']) run([name, names[1]], 'file');
});

test('reject file links, directory links and named pipes without blocking',
  { skip: process.platform === 'win32' }, () => {
    files(first, physical);
    fs.symlinkSync(names[0], path.join(dir, 'link.csv'));
    fs.symlinkSync('.', path.join(dir, 'linked-dir'));
    execFileSync('mkfifo', [path.join(dir, 'pipe.csv')]);
    for (const name of ['link.csv', 'linked-dir/' + names[0], 'pipe.csv']) run([name, names[1]], 'file');
  });
