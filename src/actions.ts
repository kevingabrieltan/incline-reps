import type {SQLiteDatabase} from 'expo-sqlite';
import type {Exercise,Entry} from './db';
import type {SetRow} from './logic';
export async function sessionEntries(db:SQLiteDatabase,id:number){
 const rows=await db.getAllAsync<Entry>('SELECT * FROM session_exercises WHERE session_id=? ORDER BY position,id',id);
 return Promise.all(rows.map(async e=>({...e,sets:await db.getAllAsync<SetRow>('SELECT * FROM sets WHERE se_id=? ORDER BY id',e.id)})));
}
export async function move(db:SQLiteDatabase,table:'routine_exercises'|'session_exercises',parent:number,id:number,delta:number){
 const key=table==='routine_exercises'?'routine_id':'session_id';
 await db.withExclusiveTransactionAsync(async tx=>{
  const rows=await tx.getAllAsync<{id:number}>(`SELECT id FROM ${table} WHERE ${key}=? ORDER BY position,id`,parent);
  const i=rows.findIndex(r=>r.id===id),j=i+delta;if(i<0||j<0||j>=rows.length)return;
  [rows[i],rows[j]]=[rows[j],rows[i]];
  for(let k=0;k<rows.length;k++)await tx.runAsync(`UPDATE ${table} SET position=? WHERE id=?`,k,rows[k].id);
 });
}
export async function deleteSession(db:SQLiteDatabase,id:number){
 await db.withExclusiveTransactionAsync(async tx=>{
  await tx.runAsync('DELETE FROM sets WHERE se_id IN (SELECT id FROM session_exercises WHERE session_id=?)',id);
  await tx.runAsync('DELETE FROM session_exercises WHERE session_id=?',id);
  await tx.runAsync('DELETE FROM sessions WHERE id=?',id);
 });
}
export async function addRoutineExercise(db:SQLiteDatabase,id:number,ex:Exercise){
 const pos=(await db.getFirstAsync<{n:number}>('SELECT COALESCE(MAX(position),-1)+1 n FROM routine_exercises WHERE routine_id=?',id))!.n;
 await db.runAsync('INSERT INTO routine_exercises(routine_id,exercise_id,position) VALUES(?,?,?)',id,ex.id,pos);
}
export async function deleteRoutine(db:SQLiteDatabase,id:number){
 await db.withExclusiveTransactionAsync(async tx=>{await tx.runAsync('DELETE FROM routine_exercises WHERE routine_id=?',id);await tx.runAsync('DELETE FROM routines WHERE id=?',id)});
}
export async function cloneRoutine(db:SQLiteDatabase,id:number){
 let next=0;await db.withExclusiveTransactionAsync(async tx=>{
  next=(await tx.runAsync("INSERT INTO routines(name,notes,days) SELECT name || ' copy',notes,'[]' FROM routines WHERE id=?",id)).lastInsertRowId;
  await tx.runAsync('INSERT INTO routine_exercises(routine_id,exercise_id,position,group_key,targets) SELECT ?,exercise_id,position,group_key,targets FROM routine_exercises WHERE routine_id=?',next,id);
 });return next;
}

