import type {SQLiteDatabase} from 'expo-sqlite';
const tables=['exercises','groups','profiles','routines','routine_exercises','sessions','session_exercises','sets','settings','bodyweights','blocks'] as const;
type Table=typeof tables[number];
type Row=Record<string,string|number|null>;
type Backup={format:number;appVersion:string;exportedAt:string;tables:Record<Table,Row[]>};
export async function exportData(db:SQLiteDatabase){
 const data={} as Backup['tables'];
 await db.withExclusiveTransactionAsync(async tx=>{for(const t of tables)data[t]=await tx.getAllAsync<Row>(`SELECT * FROM ${t}`)});
 return {format:1,appVersion:'1.0.0',exportedAt:new Date().toISOString(),tables:data} satisfies Backup;
}
export async function validateBackup(db:SQLiteDatabase,input:unknown):Promise<Backup>{
 if(!input||typeof input!=='object')throw new Error('Invalid backup.');
 const b=input as Backup;if(b.format!==1||!b.tables||typeof b.tables!=='object')throw new Error('Unsupported backup format.');
 for(const t of tables){
  const rows=b.tables[t];if(!Array.isArray(rows))throw new Error('Missing table: '+t);
  const schema=await db.getAllAsync<{name:string;type:string;notnull:number;pk:number}>(`PRAGMA table_info(${t})`);
  for(const row of rows){
   if(!row||typeof row!=='object'||Array.isArray(row))throw new Error('Invalid row in '+t);
   for(const col of schema){
    const v=row[col.name];
    if(v==null){if(col.notnull||col.pk)throw new Error('Missing '+t+'.'+col.name);continue;}
    if(col.type==='TEXT' ? typeof v!=='string' : typeof v!=='number'||!Number.isFinite(v))throw new Error('Invalid '+t+'.'+col.name);
   }
  }
 }
 return b;
}
export async function restoreData(db:SQLiteDatabase,input:unknown){
 const b=await validateBackup(db,input);
 await db.withExclusiveTransactionAsync(async tx=>{
  for(const t of [...tables].reverse())await tx.runAsync(`DELETE FROM ${t}`);
  for(const t of tables){
   const cols=await tx.getAllAsync<{name:string}>(`PRAGMA table_info(${t})`);
   const names=cols.map(c=>c.name);
   for(const row of b.tables[t])await tx.runAsync(`INSERT INTO ${t} (${names.join(',')}) VALUES (${names.map(()=>'?').join(',')})`,...names.map(n=>row[n]??null));
  }
  const bad=await tx.getAllAsync('PRAGMA foreign_key_check');
  if(bad.length)throw new Error('Backup contains missing references.');
 });
}

