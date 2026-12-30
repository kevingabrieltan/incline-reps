import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import type {SQLiteDatabase} from 'expo-sqlite';
import {migrate,startSession,addExercise} from '../src/db.ts';
// Adapter for exercising the same SQL against SQLite in Node.
function adapter(){
 const sql=new DatabaseSync(':memory:');
 const api={
  async execAsync(s:string){sql.exec(s)},
  async runAsync(s:string,...p:(string|number|null)[]){const r=sql.prepare(s).run(...p);return {lastInsertRowId:Number(r.lastInsertRowid),changes:Number(r.changes)}},
  async getFirstAsync<T>(s:string,...p:(string|number|null)[]):Promise<T|null>{return (sql.prepare(s).get(...p) as T|undefined)??null},
  async getAllAsync<T>(s:string,...p:(string|number|null)[]):Promise<T[]>{return sql.prepare(s).all(...p) as T[]},
  async withExclusiveTransactionAsync(fn:(tx:SQLiteDatabase)=>Promise<void>){sql.exec('BEGIN');try{await fn(api as unknown as SQLiteDatabase);sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}
 };
 return {db:api as unknown as SQLiteDatabase,close:()=>sql.close()};
}
test('migrations, routine snapshots and recovery',async()=>{
 const {db,close}=adapter();
 try{
  await migrate(db);await migrate(db);
  assert.equal((await db.getFirstAsync<{user_version:number}>('PRAGMA user_version'))?.user_version,4);
  assert.equal((await db.getFirstAsync<{n:number}>('SELECT COUNT(*) n FROM exercises'))?.n,0);
  const inserted=await db.runAsync('INSERT INTO exercises(name,muscle,custom) VALUES(?,?,1)','My press','Chest');
  const ex=await db.getFirstAsync<{id:number;name:string}>('SELECT id,name FROM exercises WHERE id=?',inserted.lastInsertRowId);assert.ok(ex);
  const r=await db.runAsync('INSERT INTO routines(name) VALUES(?)','Push');
  await db.runAsync('INSERT INTO routine_exercises(routine_id,exercise_id,position,targets) VALUES(?,?,?,?)',r.lastInsertRowId,ex.id,0,JSON.stringify({count:2,min:6,max:10}));
  const id=await startSession(db,'Push',r.lastInsertRowId);
  assert.equal(await startSession(db,'Other'),id);
  await db.runAsync('UPDATE routines SET name=? WHERE id=?','Changed',r.lastInsertRowId);
  await db.runAsync('UPDATE exercises SET name=? WHERE id=?','Renamed',ex.id);
  const snap=await db.getFirstAsync<{name:string;targets:string}>('SELECT name,targets FROM session_exercises WHERE session_id=?',id);
  assert.equal(snap?.name,ex.name);assert.equal(JSON.parse(snap!.targets).count,2);
  const sets=await db.getFirstAsync<{n:number}>('SELECT COUNT(*) n FROM sets');assert.equal(sets?.n,2);
 }finally{close()}
});
test('transaction rollback leaves data intact',async()=>{
 const {db,close}=adapter();
 try{await migrate(db);const before=await db.getFirstAsync<{n:number}>('SELECT COUNT(*) n FROM exercises');
 await assert.rejects(db.withExclusiveTransactionAsync(async tx=>{await tx.runAsync('DELETE FROM exercises');throw new Error('interrupted')}));
 assert.equal((await db.getFirstAsync<{n:number}>('SELECT COUNT(*) n FROM exercises'))?.n,before?.n);
 }finally{close()}
});




