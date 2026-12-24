import test from 'node:test';
import assert from 'node:assert/strict';
import {num,prLabel,volume,progression,plates,toKg,fromKg,type SetKind} from '../src/logic.ts';
const set=(weight:number,reps:number,type:SetKind='Working',done=1)=>({weight,reps,type,done});
test('numeric input and unit conversions',()=>{
 assert.equal(num('72,5'),72.5);assert.equal(num('-1'),null);assert.equal(num(''),null);
 assert.ok(Math.abs(fromKg(toKg(135,'lb'),'lb')-135)<1e-8);
});
test('records only compare completed working sets',()=>{
 assert.equal(prLabel(set(40,6),[set(40,5)]),'Rep PR');
 assert.equal(prLabel(set(50,6,'Warm-up'),[set(40,5)]),null);
 assert.equal(prLabel(set(40,6,'Working',0),[set(40,5)]),null);
 assert.equal(prLabel(set(40,6),[]),null);
});
test('working volume and progression',()=>{
 assert.equal(volume([set(40,5),set(20,10,'Warm-up')]),200);
 assert.equal(progression([set(40,10),set(40,10)],6,10,2),true);
 assert.equal(progression([set(40,10),set(40,9)],6,10,2),false);
 assert.equal(progression([set(40,10)],6,10,1,2,[null]),false);
});
test('balanced plates respect inventory',()=>{
 const p=plates(100,20,[{weight:20,count:4},{weight:10,count:2}]);
 assert.equal(p.total,100);assert.equal(p.remaining,0);
 assert.equal(plates(100,20,[{weight:20,count:1}]).total,20);
});

