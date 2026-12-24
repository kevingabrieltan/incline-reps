import React,{useCallback,useState} from 'react';
import {View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Exercise} from '../db';
import {SetRow,e1rm} from '../logic';
import {useLoad} from '../hooks';
import {Button,Card,Field,Label,Page,Row,date,round,useColors,perform} from '../ui';
type Point={id:number;started:number;weight:number|null;reps:number;type:string;done:number;load_type:string;side_mode:number;left_weight:number|null;right_weight:number|null;left_reps:number|null;right_reps:number|null};
export function Analytics(){
 const db=useSQLiteContext(),params=useLocalSearchParams<{exercise?:string}>();const [ex,E]=useState(Number(params.exercise)||0),[range,R]=useState(90),[metric,M]=useState('Weight'),[start,S]=useState(''),[end,EDate]=useState(''),[bounds,B]=useState<[number,number]>([0,Date.now()]);
 const c=useColors();
 const {data}=useLoad(useCallback(async()=>{
  const since=range===-1?bounds[0]:range?Date.now()-range*86400000:0;const until=range===-1?bounds[1]:Date.now()+86400000;
  const lib=await db.getAllAsync<Exercise>('SELECT * FROM exercises WHERE archived=0 OR id=? ORDER BY name',ex);
  const weekly=await db.getAllAsync<{week:string;count:number;sets:number}>(`SELECT strftime('%Y-%W',s.started/1000,'unixepoch','localtime') week,COUNT(DISTINCT s.id) count,COUNT(w.id) sets FROM sessions s LEFT JOIN session_exercises e ON e.session_id=s.id LEFT JOIN sets w ON w.se_id=e.id AND w.done=1 AND w.type='Working' WHERE s.finished IS NOT NULL AND s.started BETWEEN ? AND ? GROUP BY week ORDER BY week`,since,until);
  const muscles=await db.getAllAsync<{muscle:string;sets:number}>(`SELECT e.muscle,COUNT(w.id) sets FROM session_exercises e JOIN sessions s ON s.id=e.session_id JOIN sets w ON w.se_id=e.id WHERE s.finished IS NOT NULL AND s.started BETWEEN ? AND ? AND w.done=1 AND w.type='Working' GROUP BY e.muscle ORDER BY sets DESC`,since,until);
  const points=ex?await db.getAllAsync<Point>(`SELECT s.id,s.started,w.weight,w.reps,w.type,w.done,e.load_type,e.side_mode,w.left_weight,w.right_weight,w.left_reps,w.right_reps FROM sets w JOIN session_exercises e ON e.id=w.se_id JOIN sessions s ON s.id=e.session_id WHERE e.exercise_id=? AND s.finished IS NOT NULL AND s.started BETWEEN ? AND ? AND w.done=1 AND w.type='Working' ORDER BY s.started,w.id`,ex,since,until):[];
  return {lib,weekly,muscles,points};
 },[db,ex,range,bounds]),{lib:[] as Exercise[],weekly:[] as {week:string;count:number;sets:number}[],muscles:[] as {muscle:string;sets:number}[],points:[] as Point[]});
 const selected=data.lib.find(e=>e.id===ex);
 const load=selected?.load_type??'External';
 const loadMetrics=load==='External'||load==='Added weight';
 const estimate=load==='External';
 const bySession=new Map<number,{date:number;weight:number;reps:number;volume:number;est:number}>();
 for(const p of data.points){const old=bySession.get(p.id)??{date:p.started,weight:0,reps:0,volume:0,est:0};const w=p.side_mode?0:(p.weight??0);old.weight=Math.max(old.weight,w);old.reps=Math.max(old.reps,p.reps);old.volume+=p.side_mode?(p.left_weight??0)*(p.left_reps??0)+(p.right_weight??0)*(p.right_reps??0):w*p.reps;old.est=Math.max(old.est,e1rm(w,p.reps));bySession.set(p.id,old)}
 const key=metric==='Weight'?'weight':metric==='Reps'?'reps':metric==='Volume'?'volume':'est';
 const values=[...bySession.values()];const max=Math.max(1,...values.map(v=>v[key]));
 return <Page><Label heading>Training progress</Label><Row>{[[28,'4 weeks'],[90,'3 months'],[180,'6 months'],[365,'Year'],[0,'All time'],[-1,'Custom']].map(([n,t])=><Button key={n} label={String(t)} primary={range===n} onPress={()=>R(Number(n))}/>)}</Row>
 {range===-1&&<Card><Field label="From (YYYY-MM-DD)" value={start} onChangeText={S}/><Field label="To (YYYY-MM-DD)" value={end} onChangeText={EDate}/><Button label="Apply dates" onPress={()=>void perform(async()=>{const a=new Date(start+'T00:00:00').getTime(),b=new Date(end+'T23:59:59').getTime();if(!Number.isFinite(a)||!Number.isFinite(b)||a>b)throw new Error('Enter a valid date range.');B([a,b])})}/></Card>}
 <Card><Label heading>Weekly activity</Label><Label muted>{data.weekly.reduce((n,w)=>n+w.count,0)} workouts · {data.weekly.reduce((n,w)=>n+w.sets,0)} working sets</Label>
 {data.weekly.slice(-12).map(w=><Label key={w.week}>{w.week} · {w.count} workouts · {w.sets} sets</Label>)}
 {!data.weekly.length&&<Label muted>No activity in this range.</Label>}</Card>
 <Card><Label heading>Direct sets by muscle</Label>{data.muscles.map(m=><Row key={m.muscle}><Label>{m.muscle}</Label><Label muted>{m.sets} sets</Label></Row>)}{!data.muscles.length&&<Label muted>No working sets yet.</Label>}</Card>
 <Label heading>Exercise progression</Label>
 {ex>0&&<Card><Label>{data.lib.find(e=>e.id===ex)?.name??'Exercise'}</Label><Button label="Change exercise" onPress={()=>E(0)}/></Card>}
 {!ex&&data.lib.map(e=><Button key={e.id} label={e.name} onPress={()=>{E(e.id);M(e.load_type==='External'?'Weight':'Reps')}}/>)}
 {!!ex&&<><Row>{[...(loadMetrics&&!selected?.tracking.includes('Unilateral')?['Weight']:[]),'Reps',...(loadMetrics?['Volume']:[]),...(estimate&&selected?.tracking==='Bilateral'?['Est. 1RM']:[])].map(m=><Button key={m} label={m} primary={metric===m} onPress={()=>M(m)}/>)}</Row>
 <Card><Label heading>{metric}{metric!=='Reps'?' · kg':''}</Label>
 {values.length?values.slice(-30).map((v,i)=><View key={i} style={{gap:4}}><Label muted>{date(v.date)} · {round(v[key])}</Label><View style={{height:9,backgroundColor:c.line,borderRadius:5}}><View style={{height:9,width:(100*v[key]/max)+'%',backgroundColor:c.accent,borderRadius:5}}/></View></View>):<Label muted>No completed working sets in this range.</Label>}
 <Label muted>Estimated 1RM uses the Epley formula for external-load exercises. Volume uses recorded external load and repetitions. Separate-side volume is summed across sides.</Label></Card>
 {values.length>0&&<Card><Label heading>Best in range</Label><Label>{loadMetrics?round(Math.max(...values.map(v=>v.weight)))+' kg · highest combined load':'Bodyweight / assisted tracking'}</Label><Label>{Math.max(...values.map(v=>v.reps))} reps · highest repetitions</Label>{estimate&&<Label>{round(Math.max(...values.map(v=>v.est)))} kg · estimated 1RM</Label>}</Card>}</>}
 <Button label="Back to home" onPress={()=>router.replace('/')}/></Page>
}





