import test from 'node:test';
import assert from 'node:assert/strict';
import {addDays,fillWeekFromPrevious,monthCells,parseCalendar,weekStart,parseWeeklySchedule,toggleScheduleDay,effectivePlan,renameCustomSchedule,renameCustomCalendar,type WeeklySchedule,type WorkoutCalendar} from '../src/workoutCalendar.ts';

test('calendar dates cross month and year boundaries',()=>{
 assert.equal(addDays('2026-12-31',1),'2027-01-01');
 assert.equal(weekStart('2027-01-01'),'2026-12-28');
 const cells=monthCells('2027-01-01');
 assert.equal(cells[0],'2026-12-28');
 assert.ok(cells.includes('2027-01-31'));
 assert.equal(cells.length%7,0);
});
test('filling a week preserves edits and resets workout status',()=>{
 const calendar:WorkoutCalendar={
  '2026-12-21':{kind:'workout',split:'upperLower',day:'Upper',status:'skipped'},
  '2026-12-22':{kind:'rest'},
  '2026-12-28':{kind:'workout',split:'ppl',day:'Push',status:'done'}
 };
 const next=fillWeekFromPrevious(calendar,'2026-12-30');
 assert.deepEqual(next['2026-12-28'],calendar['2026-12-28']);
 assert.deepEqual(next['2026-12-29'],{kind:'rest'});
 delete calendar['2026-12-28'];
 assert.deepEqual(fillWeekFromPrevious(calendar,'2026-12-30')['2026-12-28'],{kind:'workout',split:'upperLower',day:'Upper',status:'planned'});
});
test('calendar preserves skipped and rest days when loaded',()=>{
 const plan={kind:'workout',split:'upperLower',day:'Lower',status:'skipped'} as const;
 const calendar:WorkoutCalendar={'2026-12-29':plan,'2026-12-30':{kind:'rest'}};
 assert.deepEqual(parseCalendar(JSON.stringify(calendar)),calendar);
 assert.throws(()=>parseCalendar('{"2026-02-30":{"kind":"rest"}}'));
});

test('weekly split supports multiple weekdays and one workout per day',()=>{
 let schedule:WeeklySchedule={split:'upperLower',startDate:'2026-12-28',assignments:{}};
 for(const [day,n] of [['Upper',2],['Lower',3],['Upper',6],['Lower',0]] as const)schedule=toggleScheduleDay(schedule,'upperLower',day,n);
 assert.equal(effectivePlan('2026-12-29',{},schedule)?.kind,'workout');
 assert.deepEqual(effectivePlan('2027-01-03',{},schedule),{kind:'workout',split:'upperLower',day:'Lower',status:'planned'});
 assert.equal(effectivePlan('2026-12-22',{},schedule),undefined);
 schedule=toggleScheduleDay(schedule,'upperLower','Lower',2);
 assert.deepEqual(schedule.assignments.upperLower?.Upper,[6]);
 assert.deepEqual(effectivePlan('2026-12-29',{},schedule),{kind:'workout',split:'upperLower',day:'Lower',status:'planned'});
 assert.deepEqual(parseWeeklySchedule(JSON.stringify(schedule)),schedule);
});

test('individual dates override recurring plans and can be cleared',()=>{
 const schedule=toggleScheduleDay({split:'custom',assignments:{}},'custom','Day A',2);
 const calendar:WorkoutCalendar={
  '2026-12-29':{kind:'workout',split:'custom',day:'Day A',status:'skipped'},
  '2027-01-05':{kind:'rest'},'2027-01-12':{kind:'empty'}
 };
 assert.deepEqual(parseCalendar(JSON.stringify(calendar)),calendar);
 assert.equal(effectivePlan('2026-12-29',calendar,schedule)?.kind,'workout');
 assert.deepEqual(effectivePlan('2027-01-05',calendar,schedule),{kind:'rest'});
 assert.equal(effectivePlan('2027-01-12',calendar,schedule),undefined);
 assert.deepEqual(effectivePlan('2027-01-19',calendar,schedule),{kind:'workout',split:'custom',day:'Day A',status:'planned'});
 delete calendar['2027-01-12'];
 assert.ok(effectivePlan('2027-01-12',calendar,schedule));
});

test('custom workout renames preserve weekday assignments and saved dates',()=>{
 const schedule=toggleScheduleDay({split:'custom',assignments:{}},'custom','Day A',1);
 const renamed=renameCustomSchedule(schedule,['Legs'],['Day A']);
 assert.deepEqual(renamed.assignments.custom?.Legs,[1]);
 const calendar:WorkoutCalendar={'2026-12-28':{kind:'workout',split:'custom',day:'Day A',status:'done'}};
 assert.deepEqual(renameCustomCalendar(calendar,['Legs'],['Day A'])['2026-12-28'],{kind:'workout',split:'custom',day:'Legs',status:'done'});
 assert.throws(()=>parseWeeklySchedule('{"split":"custom","assignments":{"custom":{"A":[8]}}}'));
 assert.throws(()=>parseWeeklySchedule('{"split":"custom","assignments":{"custom":{"A":[1],"B":[1]}}}'));
});
