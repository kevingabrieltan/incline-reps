import React,{useCallback} from 'react';
import {useSQLiteContext} from 'expo-sqlite';
import {router} from 'expo-router';
import {useLoad} from '../hooks';
import {Button,Card,Label,Row,date} from '../ui';
type RecordRow={exercise_id:number;name:string;started:number;weight:number|null;reps:number;previous:number};
export function ActivitySummary(){
 const db=useSQLiteContext();
 const {data}=useLoad(useCallback(async()=>{
  const records=await db.getAllAsync<RecordRow>(`WITH ranked AS (
   SELECT e.exercise_id,e.name,s.started,w.weight,w.reps,
   MAX(w.reps) OVER (PARTITION BY e.exercise_id,COALESCE(w.weight,0),s.profile_id ORDER BY s.finished,w.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) previous
   FROM sets w JOIN session_exercises e ON e.id=w.se_id JOIN sessions s ON s.id=e.session_id
   WHERE s.finished IS NOT NULL AND s.deload=0 AND w.done=1 AND w.type='Working' AND e.side_mode=0 AND e.load_type!='Assisted'
  ) SELECT * FROM ranked WHERE previous IS NOT NULL AND reps>previous ORDER BY started DESC LIMIT 3`);
  const days=await db.getAllAsync<{day:string;n:number}>(`SELECT strftime('%Y-%m-%d',started/1000,'unixepoch','localtime') day,COUNT(*) n FROM sessions WHERE finished IS NOT NULL AND started>=? GROUP BY day ORDER BY day`,Date.now()-28*86400000);
  const last=await db.getFirstAsync<{name:string;count:number;sets:number}>(`SELECT s.name,(SELECT COUNT(*) FROM session_exercises e WHERE e.session_id=s.id) count,(SELECT COUNT(*) FROM sets w JOIN session_exercises e ON e.id=w.se_id WHERE e.session_id=s.id AND w.done=1 AND w.type='Working') sets FROM sessions s WHERE s.finished IS NOT NULL ORDER BY s.finished DESC LIMIT 1`);
  return {records,days,last};
 },[db]),{records:[] as RecordRow[],days:[] as {day:string;n:number}[],last:null as {name:string;count:number;sets:number}|null});
 return <><Card><Label heading>Consistency</Label><Label muted>{data.days.length} training days in the last 28 days</Label>
 {data.last&&<Label>Last session · {data.last.count} exercises · {data.last.sets} working sets</Label>}</Card>
 <Card><Label heading>Recent rep records</Label>{data.records.length?data.records.map((r,i)=><Button key={i} label={r.name+' · '+r.reps+' reps · '+date(r.started)} onPress={()=>router.push('/analytics?exercise='+r.exercise_id)}/>):<Label muted>Records appear after comparable sessions.</Label>}</Card></>;
}

