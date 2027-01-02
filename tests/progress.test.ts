import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,previousBefore} from '../src/progress.ts';
const e=(...sets:[number,number][])=>({exerciseId:'a',name:'Bench',order:1,sets:sets.map(([weightKg,reps],i)=>({set:i+1,weightKg,reps,rir:1}))});
test('compares reps only at equal weight and never against itself',()=>{
 assert.equal(compare(e([10,12],[10,10],[10,8]),e([10,10],[10,8])).total,4);
 assert.equal(compare(e([12,8]),e([10,10])).status,'changed');
 assert.equal(compare(e([10,10]),e([10,12])).status,'down');
 assert.equal(compare(e([10,10])).status,'first');
 const w=(at:number,reps:number)=>({completedAt:at,exercises:[e([10,reps])]}) as never;
 assert.equal(previousBefore([w(2,12),w(1,10)],2,'a')!.sets[0].reps,10);
});
