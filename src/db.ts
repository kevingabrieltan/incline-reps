import type { SQLiteDatabase } from 'expo-sqlite';
import type { SetRow } from './logic';
export type Exercise={id:number;name:string;muscle:string;equipment:string;category:string;movement:string;tracking:string;load_type:string;secondary:string;description:string;notes:string;favorite:number;archived:number;custom:number};
export type Session={id:number;started:number;finished:number|null;name:string;notes:string;deload:number;profile_id:number|null};
export type Routine={id:number;name:string;notes:string;days:string};
export type Entry={targets:string;side_mode:number;id:number;session_id:number;exercise_id:number;name:string;position:number;group_key:string|null;notes:string;tracking:string;load_type:string;muscle:string};
export async function migrate(db:SQLiteDatabase) {
 await db.execAsync('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
 const v=await db.getFirstAsync<{user_version:number}>('PRAGMA user_version');
 if((v?.user_version??0)>4) throw new Error('Database belongs to a newer app version.');
 if(!v?.user_version) {
  await db.withExclusiveTransactionAsync(async tx=>{
   await tx.execAsync(`CREATE TABLE exercises(id INTEGER PRIMARY KEY, name TEXT NOT NULL, muscle TEXT NOT NULL);
CREATE TABLE sessions(id INTEGER PRIMARY KEY, started INTEGER NOT NULL, finished INTEGER);
CREATE UNIQUE INDEX one_active ON sessions((finished IS NULL)) WHERE finished IS NULL;
CREATE TABLE session_exercises(id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES sessions ON DELETE CASCADE, exercise_id INTEGER NOT NULL REFERENCES exercises, name TEXT NOT NULL);
CREATE TABLE sets(id INTEGER PRIMARY KEY, se_id INTEGER NOT NULL REFERENCES session_exercises ON DELETE CASCADE, weight REAL, reps INTEGER, rir INTEGER, type TEXT NOT NULL DEFAULT 'Working', done INTEGER NOT NULL DEFAULT 0);
CREATE INDEX se_ex ON session_exercises(exercise_id); CREATE INDEX set_se ON sets(se_id);
PRAGMA user_version=1;`);
  });
 }
 if((v?.user_version??0)<2) await db.withExclusiveTransactionAsync(async tx=>{
  await tx.execAsync(`
ALTER TABLE exercises ADD COLUMN equipment TEXT NOT NULL DEFAULT 'Other';
ALTER TABLE exercises ADD COLUMN category TEXT NOT NULL DEFAULT 'Other';
ALTER TABLE exercises ADD COLUMN movement TEXT NOT NULL DEFAULT 'Other';
ALTER TABLE exercises ADD COLUMN tracking TEXT NOT NULL DEFAULT 'Bilateral';
ALTER TABLE exercises ADD COLUMN load_type TEXT NOT NULL DEFAULT 'External';
ALTER TABLE exercises ADD COLUMN secondary TEXT NOT NULL DEFAULT '[]';
ALTER TABLE exercises ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE exercises ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE exercises ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exercises ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exercises ADD COLUMN custom INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN name TEXT NOT NULL DEFAULT 'Workout';
ALTER TABLE sessions ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE sessions ADD COLUMN deload INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN profile_id INTEGER;
ALTER TABLE session_exercises ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE session_exercises ADD COLUMN group_key TEXT;
ALTER TABLE session_exercises ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE session_exercises ADD COLUMN tracking TEXT NOT NULL DEFAULT 'Bilateral';
ALTER TABLE session_exercises ADD COLUMN load_type TEXT NOT NULL DEFAULT 'External';
ALTER TABLE session_exercises ADD COLUMN muscle TEXT NOT NULL DEFAULT 'Other';
UPDATE session_exercises SET position=id, muscle=COALESCE((SELECT muscle FROM exercises WHERE id=exercise_id),'Other');
ALTER TABLE sets ADD COLUMN left_weight REAL;
ALTER TABLE sets ADD COLUMN right_weight REAL;
ALTER TABLE sets ADD COLUMN left_reps INTEGER;
ALTER TABLE sets ADD COLUMN right_reps INTEGER;
ALTER TABLE sets ADD COLUMN first_side TEXT;
CREATE TABLE routines(id INTEGER PRIMARY KEY,name TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',days TEXT NOT NULL DEFAULT '[]');
CREATE TABLE routine_exercises(id INTEGER PRIMARY KEY,routine_id INTEGER NOT NULL REFERENCES routines ON DELETE CASCADE,exercise_id INTEGER NOT NULL REFERENCES exercises,position INTEGER NOT NULL,group_key TEXT,targets TEXT NOT NULL DEFAULT '{}');
CREATE INDEX routine_order ON routine_exercises(routine_id,position);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE bodyweights(id INTEGER PRIMARY KEY, date INTEGER NOT NULL, kg REAL NOT NULL, notes TEXT NOT NULL DEFAULT '');
CREATE TABLE profiles(id INTEGER PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE groups(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE);
CREATE TABLE blocks(id INTEGER PRIMARY KEY,name TEXT NOT NULL,start INTEGER NOT NULL,end INTEGER NOT NULL,notes TEXT NOT NULL DEFAULT '');
CREATE INDEX session_date ON sessions(started);
CREATE INDEX session_order ON session_exercises(session_id,position);
PRAGMA user_version=2;`);
  const seed:[string,string,string,string][]=[
   ['Barbell bench press','Chest','Barbell','Compound'],['Incline dumbbell press','Upper chest','Dumbbell','Compound'],['Machine chest press','Chest','Machine','Compound'],['Pec fly','Chest','Cable','Isolation'],
   ['Lat pulldown','Lats','Cable','Compound'],['Barbell row','Back','Barbell','Compound'],['Seated cable row','Back','Cable','Compound'],['Pull-up','Lats','Bodyweight','Compound'],
   ['Overhead press','Front delts','Barbell','Compound'],['Dumbbell lateral raise','Side delts','Dumbbell','Isolation'],['Reverse pec deck','Rear delts','Machine','Isolation'],
   ['Barbell curl','Biceps','Barbell','Isolation'],['Dumbbell curl','Biceps','Dumbbell','Isolation'],['Triceps pushdown','Triceps','Cable','Isolation'],
   ['Back squat','Quadriceps','Barbell','Compound'],['Leg press','Quadriceps','Machine','Compound'],['Romanian deadlift','Hamstrings','Barbell','Compound'],
   ['Leg curl','Hamstrings','Machine','Isolation'],['Leg extension','Quadriceps','Machine','Isolation'],['Calf raise','Calves','Machine','Isolation'],
   ['Hip thrust','Glutes','Barbell','Compound'],['Shrug','Traps','Dumbbell','Isolation'],['Wrist curl','Forearms','Dumbbell','Isolation'],['Cable crunch','Abdominals','Cable','Isolation'],
   ['Push-up','Chest','Bodyweight','Compound'],['Dip','Triceps','Bodyweight','Compound'],['Assisted pull-up','Lats','Machine','Compound']
  ];
  for(const [name,muscle,equipment,category] of seed){
   const load=name==='Assisted pull-up'?'Assisted':equipment==='Bodyweight'?'Bodyweight':'External';
   const exists=await tx.getFirstAsync<{id:number}>('SELECT id FROM exercises WHERE name=?',name);
   if(exists) await tx.runAsync('UPDATE exercises SET equipment=?,category=?,load_type=? WHERE id=?',equipment,category,load,exists.id);
   else await tx.runAsync('INSERT INTO exercises(name,muscle,equipment,category,load_type) VALUES(?,?,?,?,?)',name,muscle,equipment,category,load);
  }
 });
 if((v?.user_version??0)<3) await db.withExclusiveTransactionAsync(async tx=>{
  await tx.execAsync(`ALTER TABLE session_exercises ADD COLUMN targets TEXT NOT NULL DEFAULT '{}';
ALTER TABLE session_exercises ADD COLUMN side_mode INTEGER NOT NULL DEFAULT 0;
PRAGMA user_version=3;`);
  await tx.runAsync("UPDATE session_exercises SET side_mode=1 WHERE tracking='Unilateral'");
 });
 if((v?.user_version??0)<4) await db.withExclusiveTransactionAsync(async tx=>{
  const rows:[string,string,string,string,string,string,string][]=[
   ['Barbell bench press','Chest','Barbell','Compound','Horizontal push','Triceps,Front delts','External'],
   ['Incline dumbbell press','Upper chest','Dumbbell','Compound','Horizontal push','Triceps,Front delts','External'],
   ['Machine chest press','Chest','Machine','Compound','Horizontal push','Triceps,Front delts','External'],
   ['Pec fly','Chest','Cable','Isolation','Horizontal push','','External'],
   ['Lat pulldown','Lats','Cable','Compound','Vertical pull','Biceps','External'],
   ['Barbell row','Back','Barbell','Compound','Horizontal pull','Lats,Biceps','External'],
   ['Seated cable row','Back','Cable','Compound','Horizontal pull','Lats,Biceps','External'],
   ['Pull-up','Lats','Bodyweight','Compound','Vertical pull','Biceps','Bodyweight'],
   ['Overhead press','Front delts','Barbell','Compound','Vertical push','Triceps,Side delts','External'],
   ['Dumbbell lateral raise','Side delts','Dumbbell','Isolation','Shoulder abduction','','External'],
   ['Reverse pec deck','Rear delts','Machine','Isolation','Horizontal pull','Traps','External'],
   ['Barbell curl','Biceps','Barbell','Isolation','Elbow flexion','Forearms','External'],
   ['Dumbbell curl','Biceps','Dumbbell','Isolation','Elbow flexion','Forearms','External'],
   ['Triceps pushdown','Triceps','Cable','Isolation','Elbow extension','','External'],
   ['Back squat','Quadriceps','Barbell','Compound','Squat','Glutes','External'],
   ['Leg press','Quadriceps','Machine','Compound','Squat','Glutes','External'],
   ['Romanian deadlift','Hamstrings','Barbell','Compound','Hip hinge','Glutes','External'],
   ['Leg curl','Hamstrings','Machine','Isolation','Knee flexion','','External'],
   ['Leg extension','Quadriceps','Machine','Isolation','Knee extension','','External'],
   ['Calf raise','Calves','Machine','Isolation','Other','','External'],
   ['Hip thrust','Glutes','Barbell','Compound','Hip hinge','Hamstrings','External'],
   ['Shrug','Traps','Dumbbell','Isolation','Other','Forearms','External'],
   ['Wrist curl','Forearms','Dumbbell','Isolation','Other','','External'],
   ['Cable crunch','Abdominals','Cable','Isolation','Other','','External'],
   ['Push-up','Chest','Bodyweight','Compound','Horizontal push','Triceps,Front delts','Bodyweight'],
   ['Dip','Triceps','Bodyweight','Compound','Vertical push','Chest','Bodyweight'],
   ['Assisted pull-up','Lats','Machine','Compound','Vertical pull','Biceps','Assisted'],
   ['Smith incline press','Upper chest','Smith','Compound','Horizontal push','Triceps,Front delts','External'],
   ['Cable lateral raise','Side delts','Cable','Isolation','Shoulder abduction','','External'],
   ['Chest-supported dumbbell row','Back','Dumbbell','Compound','Horizontal pull','Lats,Biceps','External'],
   ['Single-arm cable row','Lats','Cable','Compound','Horizontal pull','Biceps','External'],
   ['Hammer curl','Biceps','Dumbbell','Isolation','Elbow flexion','Forearms','External'],
   ['Overhead cable triceps extension','Triceps','Cable','Isolation','Elbow extension','','External'],
   ['Bulgarian split squat','Quadriceps','Dumbbell','Compound','Squat','Glutes','External'],
   ['Seated calf raise','Calves','Machine','Isolation','Other','','External'],
   ['Dumbbell bench press','Chest','Dumbbell','Compound','Horizontal push','Triceps,Front delts','External'],
   ['Machine shoulder press','Front delts','Machine','Compound','Vertical push','Triceps','External'],
   ['Cable pullover','Lats','Cable','Isolation','Vertical pull','','External'],
   ['Hanging knee raise','Abdominals','Bodyweight','Isolation','Other','','Bodyweight'],
   ['Weighted pull-up','Lats','Bodyweight','Compound','Vertical pull','Biceps','Added weight'],
   ['Walking lunge','Quadriceps','Dumbbell','Compound','Squat','Glutes','External'],
   ['Single-leg leg extension','Quadriceps','Machine','Isolation','Knee extension','','External']
  ];
  for(const [name,muscle,equipment,category,movement,secondary,load] of rows){
   const e=await tx.getFirstAsync<{id:number}>('SELECT id FROM exercises WHERE name=? AND custom=0',name);
   const args=[muscle,equipment,category,movement,JSON.stringify(secondary?secondary.split(','):[]),load];
   if(e)await tx.runAsync('UPDATE exercises SET muscle=?,equipment=?,category=?,movement=?,secondary=?,load_type=? WHERE id=?',...args,e.id);
   else await tx.runAsync('INSERT INTO exercises(name,muscle,equipment,category,movement,secondary,load_type) VALUES(?,?,?,?,?,?,?)',name,...args);
  }
  await tx.runAsync("UPDATE exercises SET tracking='Unilateral' WHERE name IN ('Single-arm cable row','Bulgarian split squat','Single-leg leg extension') AND custom=0");
  await tx.execAsync('PRAGMA user_version=4');
 });
}
export const getSetting=async(db:SQLiteDatabase,key:string,fallback:string)=> (await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',key))?.value??fallback;
export const setSetting=(db:SQLiteDatabase,key:string,value:string)=>db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',key,value);
export async function startSession(db:SQLiteDatabase,name='Workout',routineId?:number) {
 let id=0;
 await db.withExclusiveTransactionAsync(async tx=>{
  const active=await tx.getFirstAsync<{id:number}>('SELECT id FROM sessions WHERE finished IS NULL');
  if(active){id=active.id;return;}
  id=(await tx.runAsync('INSERT INTO sessions(started,name) VALUES(?,?)',Date.now(),name)).lastInsertRowId;
  if(routineId){
   const rows=await tx.getAllAsync<Exercise & {position:number;group_key:string|null;targets:string}>('SELECT e.*,r.position,r.group_key,r.targets FROM routine_exercises r JOIN exercises e ON e.id=r.exercise_id WHERE r.routine_id=? ORDER BY r.position',routineId);
   for(const e of rows) await addExercise(tx,id,e,e.group_key,e.targets);
  }
 });
 return id;
}
export async function addExercise(db:Pick<SQLiteDatabase,'runAsync'|'getFirstAsync'|'getAllAsync'>,sessionId:number,e:Exercise,group:string|null=null,targets='{}'){
 const pos=(await db.getFirstAsync<{n:number}>('SELECT COALESCE(MAX(position),-1)+1 n FROM session_exercises WHERE session_id=?',sessionId))!.n;
 const id=(await db.runAsync('INSERT INTO session_exercises(session_id,exercise_id,name,position,group_key,tracking,load_type,muscle,targets,side_mode) VALUES(?,?,?,?,?,?,?,?,?,?)',sessionId,e.id,e.name,pos,group,e.tracking,e.load_type,e.muscle,targets,e.tracking==='Unilateral'?1:0)).lastInsertRowId;
 const last=(await previous(db,e.id,sessionId)).filter(p=>p.type==='Working');
 let t:{count?:number;min?:number;weight?:number|null;rir?:number|null}={};try{t=JSON.parse(targets)}catch{}
 const defaultCount=Number(await getSetting(db as SQLiteDatabase,'sets','3'))||3;
 const defaultRir=await getSetting(db as SQLiteDatabase,'rir','');
 const n=Math.max(1,Math.min(100,t.count??defaultCount));
 for(let i=0;i<n;i++){const p=last[i]; await db.runAsync('INSERT INTO sets(se_id,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side) VALUES(?,?,?,?,?,?,?,?,?,?)',id,p?.weight??t.weight??null,p?.reps??t.min??null,p?.rir??t.rir??(defaultRir===''?null:Number(defaultRir)),p?.type??'Working',p?.left_weight??null,p?.right_weight??null,p?.left_reps??null,p?.right_reps??null,p?.first_side??null);}
 return id;
}
export async function previous(db:Pick<SQLiteDatabase,'getAllAsync'|'getFirstAsync'>,exerciseId:number,sessionId:number) {
 const last=await db.getFirstAsync<{id:number}>(`SELECT se.id FROM session_exercises se JOIN sessions s ON s.id=se.session_id WHERE se.exercise_id=? AND s.id!=? AND s.finished IS NOT NULL AND s.deload=0 AND s.started < (SELECT started FROM sessions WHERE id=?) AND s.profile_id IS (SELECT profile_id FROM sessions WHERE id=?) ORDER BY s.finished DESC LIMIT 1`,exerciseId,sessionId,sessionId,sessionId);
 return last ? db.getAllAsync<SetRow>('SELECT * FROM sets WHERE se_id=? AND done=1 ORDER BY id',last.id) : [];
}
export async function allPast(db:SQLiteDatabase,exerciseId:number,sessionId:number) {
 return db.getAllAsync<SetRow>(`SELECT w.* FROM sets w JOIN session_exercises se ON se.id=w.se_id JOIN sessions s ON s.id=se.session_id WHERE se.exercise_id=? AND s.id!=? AND s.finished IS NOT NULL AND s.deload=0 AND s.started < (SELECT started FROM sessions WHERE id=?) AND s.profile_id IS (SELECT profile_id FROM sessions WHERE id=?) AND w.done=1 ORDER BY s.finished DESC,w.id`,exerciseId,sessionId,sessionId,sessionId);
}








