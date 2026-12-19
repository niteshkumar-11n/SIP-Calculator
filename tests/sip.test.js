import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateSip,validateSip,DEFAULTS} from '../lib/sip.js';
test('Matches reference default (beginning-of-month SIP)',()=>assert.deepEqual(calculateSip(DEFAULTS),{invested:600000,returns:561695,total:1161695}));
test('Zero return equals principal',()=>assert.deepEqual(calculateSip({amount:1000,rate:0,years:1}),{invested:12000,returns:0,total:12000}));
test('Rejects blank, non-finite, strings, negative, fractional amount or years and out-of-bounds',()=>{
  for(const invalid of [{amount:0},{amount:'5000'},{amount:NaN},{amount:Infinity},{amount:100.5},{rate:-1},{rate:31},{years:0},{years:1.5},{years:41}]){
    assert.ok(Object.keys(validateSip({...DEFAULTS,...invalid})).length);
    assert.throws(()=>calculateSip({...DEFAULTS,...invalid}));
  }
});
test('Rounding and maximum inputs are finite',()=>{
  const result=calculateSip({amount:1000000,rate:30,years:40});
  assert.ok(Number.isFinite(result.total));assert.equal(result.total,result.invested+result.returns);
});
test('Result increases with amount, rate and years',()=>{
  const standard=calculateSip(DEFAULTS).total;
  for(const variation of [{amount:6000},{rate:13},{years:11}])assert.ok(calculateSip({...DEFAULTS,...variation}).total>standard);
});
