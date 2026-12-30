import React,{useCallback} from 'react';
import {Text,View} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import {router} from 'expo-router';
import {useLoad} from '../hooks';
import {Card,Label,date,useColors} from '../ui';
import {ScalePressable} from '../motion';
type RecordRow={exercise_id:number;name:string;started:number;reps:number};
export function ActivitySummary(){
 const db=useSQLiteContext(),c=useColors();
 const {data}=useLoad(useCallback(()=>db.getAllAsync<RecordRow>(`WITH ranked AS (
  SELECT e.exercise_id,e.name,s.started,w.reps,
  MAX(w.reps) OVER (PARTITION BY e.exercise_id,COALESCE(w.weight,0),s.profile_id ORDER BY s.finished,w.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) previous
  FROM sets w JOIN session_exercises e ON e.id=w.se_id JOIN sessions s ON s.id=e.session_id
  WHERE s.finished IS NOT NULL AND s.deload=0 AND w.done=1 AND w.type='Working' AND e.side_mode=0 AND e.load_type!='Assisted'
 ) SELECT * FROM ranked WHERE previous IS NOT NULL AND reps>previous ORDER BY started DESC LIMIT 3`),[db]),[] as RecordRow[]);
 return <Card><Label heading>Recent records</Label>
 {data.length?data.map((r,i)=><ScalePressable key={i} accessibilityRole="button" onPress={()=>router.push('/analytics?exercise='+r.exercise_id)}
  style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
  <View style={{width:38,height:38,borderRadius:13,backgroundColor:c.fill,alignItems:'center',justifyContent:'center'}}>
   <Text style={{color:c.accent,fontWeight:'800',fontSize:13}}>PR</Text></View>
  <View style={{flex:1,gap:2}}><Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>{r.name}</Text>
   <Text style={{color:c.mute,fontSize:13}}>{r.reps} reps · {date(r.started)}</Text></View>
  <Text style={{color:c.accent,fontSize:22}}>›</Text>
 </ScalePressable>):<Label muted>Personal records will appear here as you train.</Label>}</Card>;
}

