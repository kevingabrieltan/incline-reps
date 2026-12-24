import type {SQLiteDatabase} from 'expo-sqlite';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Picker from 'expo-document-picker';
export {exportData,validateBackup,restoreData} from './backupData';
export async function shareFile(name:string,content:string,mime:string){
 const file=new File(Paths.cache,name);file.create({overwrite:true});file.write(content);
 if(!await Sharing.isAvailableAsync())throw new Error('Sharing is unavailable on this device.');
 await Sharing.shareAsync(file.uri,{mimeType:mime,dialogTitle:'Save or share file'});
}
export async function pickBackup(){
 const result=await Picker.getDocumentAsync({type:['application/json','text/plain','application/octet-stream'],copyToCacheDirectory:true});
 if(result.canceled)return null;
 return JSON.parse(await new File(result.assets[0].uri).text()) as unknown;
}
export async function exportCsv(db:SQLiteDatabase){
 const rows=await db.getAllAsync<Record<string,string|number|null>>(`SELECT s.name workout,s.started,se.name exercise,w.type,w.weight weight_kg,w.reps,w.rir,w.done FROM sets w JOIN session_exercises se ON se.id=w.se_id JOIN sessions s ON s.id=se.session_id WHERE s.finished IS NOT NULL ORDER BY s.started,se.position,w.id`);
 const cols=['workout','started','exercise','type','weight_kg','reps','rir','done'];
 const quote=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';
 return [cols.join(','),...rows.map(r=>cols.map(c=>quote(r[c])).join(','))].join('\n');
}



