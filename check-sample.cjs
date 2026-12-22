// Optional Node 20+ check. Run only on the bundled, trusted CountRelay file.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');
const document = read('CountRelay.html');
const ctx = {};
const script = document.match(/<script>([\s\S]+?)<\/script>/)[1];
assert.ok(script.includes('CountRelayEngine'));
vm.runInNewContext(script,ctx,{timeout:1000});
const {reconcile,exportReport,exportUpdates} = ctx.CountRelayEngine;
const files=['opening','count','latest'].map(name=>read('sample/'+name+'.csv'));
const review=reconcile(...files);
const rows=review.rows, items=sku=>rows.filter(r=>r.sku===sku);
assert.equal(rows.length,10);
assert.equal(rows.filter(r=>r.counted!==null).length,8);
assert.equal(rows.filter(r=>r.status==='adjust').length,3);
assert.equal(rows.filter(r=>r.status==='missed').length,2);
assert.equal(items('SOC-04')[0].status,'moved');
assert.equal(items('KEY-06').length,2);
assert.equal(review.offsets.length,1);
assert.deepEqual(Array.from(review.offsets,key=>[key.sku,key.opening,key.counted,key.ids.length]),[['KEY-06',11,11,2]]);
assert.deepEqual(Array.from(items('KEY-06'),r=>r.diff),[-2,2]);
assert.equal(items('MUG-07')[0].counted,0);
assert.throws(()=>exportUpdates(review,[items('SOC-04')[0].id]));
assert.throws(()=>reconcile(files[0],exportReport(rows),files[2]),/review report/);
console.log('Example verified. 10 rows, 8 counted, 2 missed, 1 moved, 3 differences ready for review.');
const challenge = reconcile(...['opening','count','latest'].map(name=>read('balanced/sample/'+name+'.csv')));
assert.equal(challenge.rows.length,4);
assert.deepEqual(Array.from(challenge.rows,x=>x.diff),[-2,2,2,-2]);
assert.deepEqual(Array.from(challenge.offsets,x=>[x.sku,x.opening,x.counted]),[['BLUE-1',10,10],['BLUE-2',14,14]]);
for(const [loc,expected] of [['East',11],['West',13]]){
  const found=challenge.rows.filter(x=>x.location===loc);
  for(const k of ['opening','counted','latest'])assert.equal(found.reduce((sum,r)=>sum+r[k],0),expected);
}
console.log('Four-row check passed. 24 units, both SKU and location totals match, four discrepancies.');
