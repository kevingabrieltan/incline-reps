import test from 'node:test';
import assert from 'node:assert/strict';
import {moveItem,destinationFor} from '../src/reorder.ts';
test('moves exercises to first, middle and last without mutating the original',()=>{
 const list=['Press','Row','Squat','Curl'];
 assert.deepEqual(moveItem(list,3,0),['Curl','Press','Row','Squat']);
 assert.deepEqual(moveItem(list,0,3),['Row','Squat','Curl','Press']);
 assert.deepEqual(moveItem(list,0,2),['Row','Squat','Press','Curl']);
 assert.deepEqual(list,['Press','Row','Squat','Curl']);
 assert.equal(moveItem(list,0,8),list);
});
test('finds the nearest row with different card heights',()=>{
 const rows=[{y:0,height:200},{y:216,height:300},{y:532,height:180}];
 assert.equal(destinationFor(rows,0,270),1);
 assert.equal(destinationFor(rows,0,530),2);
 assert.equal(destinationFor(rows,2,-550),0);
 assert.equal(destinationFor(rows,1,0),1);
});
