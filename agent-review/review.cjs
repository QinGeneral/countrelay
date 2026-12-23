#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isUtf8 } = require('node:buffer');
const { O_RDONLY, O_NONBLOCK, O_NOFOLLOW } = fs.constants;
const LIMIT = 15_000_000;

class Rejected extends Error {}
function reject(code) { throw new Rejected(code); }

function inputs(args) {
  if (args.length === 1 && args[0] === '--sample') {
    return ['opening', 'count', 'latest'].map(name =>
      path.join(__dirname, '../balanced/sample', name + '.csv'));
  }
  if (args.length !== 2 && args.length !== 3) reject('usage');
  return args;
}

function readCsv(input) {
  // Reject URL schemes, network paths, alternate data streams and device paths.
  const file = process.platform === 'win32' ? input.replaceAll('/', path.sep) : input;
  const local = process.platform === 'win32' ? file.replace(/^[a-z]:(?=[\\/])/i, '') : file;
  if (file.startsWith('-') || /^[/\\]{2}/.test(file) || local.includes(':') ||
      path.extname(file).toLowerCase() !== '.csv') reject('file');
  let fd;
  try {
    // Check every component before resolving "..", including directory links.
    const { root } = path.parse(file);
    let current = root || process.cwd();
    let stat;
    for (const part of file.slice(root.length).split(path.sep)) {
      current = path.join(current, part);
      stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) reject('file');
    }
    if (!stat.isFile()) reject('file');
    fd = fs.openSync(file, O_RDONLY | O_NONBLOCK | O_NOFOLLOW);
    const opened = fs.fstatSync(fd);
    if (!opened.isFile() || opened.dev !== stat.dev || opened.ino !== stat.ino) reject('file');
    if (opened.size > LIMIT) reject('size');

    // Bound the read even if another process appends to this file.
    const bytes = Buffer.alloc(opened.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const n = fs.readSync(fd, bytes, length, bytes.length - length);
      if (!n) break;
      length += n;
    }
    if (length !== opened.size) reject('file');
    const data = bytes.subarray(0, length);
    if (!isUtf8(data)) reject('encoding');
    const text = data.toString('utf8');
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ufffd]/u.test(text)) reject('encoding');
    // An explicitly supplied empty latest snapshot must never become "omitted".
    if (!text.trim()) reject('csv');
    return text;
  } catch (error) {
    if (error instanceof Rejected) throw error;
    reject('file');
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function totals(rows, groups) {
  const skus = new Map(), locations = new Map();
  let net = 0n;
  for (const row of rows) {
    const diff = BigInt(row.diff);
    skus.set(row.sku, (skus.get(row.sku) ?? 0n) + diff);
    locations.set(row.location, (locations.get(row.location) ?? 0n) + diff);
    net += diff;
  }
  // A zero sum across different variants can fail the engine's offset checks.
  if (rows.some(row => row.status === 'adjust' && skus.get(row.sku) === 0n &&
      !groups.has(row.id))) return null;
  const equal = groups => [...groups.values()].filter(n => n === 0n).length;
  return { skus: skus.size, equalSkus: equal(skus), locations: locations.size,
    equalLocations: equal(locations), overallEqual: Number(net === 0n) };
}

const blockedStates = new Set(['invalid', 'missed', 'unknown', 'duplicate', 'collision', 'moved']);
function summarize(result) {
  const groups = new Map();
  result.offsets.forEach((group, index) => {
    for (const id of group.ids) groups.set(id, index + 1);
  });
  let matched = 0, differences = 0, blocked = 0;
  const rows = result.rows.map(row => {
    let status = row.status;
    if (status === 'matched') matched++;
    else if (status === 'adjust') { status = 'difference'; differences++; }
    else if (blockedStates.has(status)) blocked++;
    else reject('internal');
    const { opening, count, latest } = row.sourceRows;
    return { status, diff: blockedStates.has(status) ? null : row.diff,
      offsetGroup: groups.get(row.id) ?? null, sourceRows: { opening, count, latest } };
  });
  const warnings = result.warnings.length;
  return {
    status: differences || blocked || warnings ? 'review' : 'matched',
    matched, differences, blocked, warnings, offsetGroups: result.offsets.length,
    totals: blocked || warnings ? null : totals(result.rows, groups), rows
  };
}

// An ignored extra field could contradict an item's location, identity or stock.
const stockHeaders = new Set([
  'Handle', 'Title', 'SKU', 'HS Code', 'COO', 'Location', 'Bin name',
  'On hand (current)', 'On hand (new)', 'On hand', 'Variant Packed Length',
  'Variant Packed Width', 'Variant Packed Height', 'Variant Packed Dimension Unit'
]);
function knownStockHeader(h) {
  return stockHeaders.has(h) || /^Option ?[123] (Name|Value)$/.test(h) ||
    /^(Incoming|Unavailable|Committed|Available)( \(not editable\))?$/.test(h);
}

function review(args) {
  const files = inputs(args).map(readCsv);
  const { parse, reconcile } = require('../engine.js');
  let result;
  try {
    if (!parse(files[0]).headers.every(knownStockHeader) ||
        (files.length === 3 && !parse(files[2]).headers.every(knownStockHeader))) reject('csv');
    // There is no source-confirmation UI here. Exact headers exclude all
    // spellings of On hand (new), even an empty extra column, and any inference.
    const { headers } = parse(files[1]);
    const required = ['SKU', 'Location', 'Counted'];
    if (headers.length !== required.length || !required.every(h => headers.includes(h))) reject('csv');
    result = reconcile(...files);
  }
  catch { reject('csv'); }
  return summarize(result);
}

try {
  process.stdout.write(JSON.stringify(review(process.argv.slice(2))) + '\n');
} catch (error) {
  const code = error instanceof Rejected ? error.message : 'internal';
  process.stdout.write(JSON.stringify({ status: 'error', code }) + '\n');
  process.exitCode = 2;
}
