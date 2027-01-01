import test from 'node:test';
import assert from 'node:assert/strict';
import {completeWorkout,linkNew,previousFor} from '../src/history.ts';
const ex=(id:string,name:string,reps:number|null)=>({id,name,tracking:'Bilateral' as const,unit:'kg' as const,sets:[{weightKg:10,reps,rir:2},{weightKg:null,reps:null,rir:0}]});
const log=(list:ReturnType<typeof ex>[])=>({version:2 as const,activeSplit:'ppl' as const,splits:{ppl:{day:'Push',lists:{Push:list}}}}) as never;
test('finishing records entered sets, clears inputs, and survives rename and re-adding',()=>{
 const done=completeWorkout(log([ex('a','Curl',12),ex('b','Press',null)]),[],'w1',1000)!;
 assert.equal(done.workout.exercises.length,1);
 assert.deepEqual(done.workout.exercises[0].sets,[{set:1,weightKg:10,reps:12,rir:2}]);
 const cleared=(done.log as any).splits.ppl.lists.Push[0];
 assert.equal(cleared.sets[0].reps,null);
 assert.ok(previousFor({...cleared,name:'Renamed'},[done.workout]));
 assert.equal(linkNew(' curl ','z',log([]),[done.workout],[]),'a');
 assert.equal(linkNew('Hammer curl','z',log([]),[done.workout],[]),'z');
 assert.equal(completeWorkout(done.log,[done.workout],'w2',2000),null);
});
