import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import type {SQLiteDatabase} from 'expo-sqlite';
import {migrate} from '../src/db.ts';
import {exportData,validateBackup,restoreData} from '../src/backupData.ts';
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

test('backup round trip and invalid restore rollback',async()=>{
 const {db,close}=adapter();try{
  await migrate(db);await db.runAsync('INSERT INTO routines(name) VALUES(?)','Push');
  const b=await exportData(db);
  await db.runAsync('UPDATE routines SET name=?','Changed');
  await restoreData(db,b);
  assert.equal((await db.getFirstAsync<{name:string}>('SELECT name FROM routines'))?.name,'Push');
  await assert.rejects(validateBackup(db,{format:99}));
  const bad=structuredClone(b);bad.tables.routine_exercises.push({id:999,routine_id:999,exercise_id:999,position:0,group_key:null,targets:'{}'});
  await assert.rejects(restoreData(db,bad));
  assert.equal((await db.getFirstAsync<{name:string}>('SELECT name FROM routines'))?.name,'Push');
 }finally{close()}
});

