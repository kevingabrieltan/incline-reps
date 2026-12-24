import React,{useCallback,useEffect,useState} from 'react';
import {useSQLiteContext} from 'expo-sqlite';
import {useLoad} from '../hooks';
import {fromKg,toKg,num,plates} from '../logic';
import {Button,Card,Field,Label,Page,Row,confirm,date,round,perform} from '../ui';
import {act} from './main';
export function Tools(){
 const db=useSQLiteContext();const [unit,U]=useState<'kg'|'lb'>('kg'),[target,T]=useState('100'),[bar,B]=useState('20'),[inventory,I]=useState('25:2,20:2,15:2,10:2,5:2,2.5:2,1.25:2');
 const [entryDate,ED]=useState(new Date().toLocaleDateString('sv-SE')),[bw,W]=useState(''),[note,N]=useState(''),[profile,P]=useState('');
 useEffect(()=>{db.getFirstAsync<{value:string}>("SELECT value FROM settings WHERE key='unit'").then(r=>{if(r?.value==='lb'){U('lb');T('225');B('45');I('45:2,35:2,25:2,10:2,5:2,2.5:2')}}).catch(()=>{});},[db]);
 const {data,refresh}=useLoad(useCallback(async()=>({
  weights:await db.getAllAsync<{id:number;date:number;kg:number;notes:string}>('SELECT * FROM bodyweights ORDER BY date DESC LIMIT 90'),
  profiles:await db.getAllAsync<{id:number;name:string}>('SELECT * FROM profiles ORDER BY name')
 }),[db]),{weights:[] as {id:number;date:number;kg:number;notes:string}[],profiles:[] as {id:number;name:string}[]});
 const parsed=inventory.split(',').map(s=>{const [w,n]=s.split(':').map(Number);return {weight:w,count:n}});
 const valid=parsed.every(p=>Number.isFinite(p.weight)&&p.weight>0&&Number.isInteger(p.count)&&p.count>=0);
 const result=valid&&num(target)!=null&&num(bar)!=null&&Number(target)>=Number(bar)?plates(Number(target),Number(bar),parsed):null;
 return <Page><Label heading>Training tools</Label><Card><Label heading>Plate calculator</Label>
 <Row>{(['kg','lb'] as const).map(u=><Button key={u} label={u} primary={unit===u} onPress={()=>{if(u!==unit){const convert=(s:string)=>String(round(fromKg(toKg(Number(s)||0,unit),u)));T(convert(target));B(convert(bar));I(u==='kg'?'25:2,20:2,15:2,10:2,5:2,2.5:2,1.25:2':'45:2,35:2,25:2,10:2,5:2,2.5:2');U(u)}}}/>)}</Row>
 <Field label={'Target '+unit} value={target} onChangeText={T} keyboardType="decimal-pad"/><Field label={'Bar weight '+unit} value={bar} onChangeText={B} keyboardType="decimal-pad"/>
 <Field label="Plates: weight:total count" value={inventory} onChangeText={I}/>
 {result?<><Label>Per side: {result.used.map(p=>p.count+' × '+p.weight).join(' + ')||'No plates'}</Label><Label heading>Total {round(result.total)} {unit}</Label>{Math.abs(result.remaining)>0.0001&&<Label muted>Closest balanced loading with the available plates.</Label>}</>:<Label muted>Enter valid weights and plate counts.</Label>}</Card>
 <Card><Label heading>Bodyweight log</Label><Field label="Date (YYYY-MM-DD)" value={entryDate} onChangeText={ED}/><Field label={'Bodyweight ('+unit+')'} value={bw} onChangeText={W} keyboardType="decimal-pad"/><Field label="Notes" value={note} onChangeText={N}/>
 <Button primary label="Record today" onPress={act(async()=>{const n=num(bw);if(!n||n>1000)throw new Error('Enter a valid bodyweight.');const d=new Date(entryDate+'T12:00:00').getTime();if(!Number.isFinite(d))throw new Error('Enter a valid date.');await db.runAsync('INSERT INTO bodyweights(date,kg,notes) VALUES(?,?,?)',d,toKg(n,unit),note);W('');N('');refresh()})}/>
 {data.weights.length>1&&<Label muted>Change since first shown entry: {round(fromKg(data.weights[0].kg-data.weights[data.weights.length-1].kg,unit))} {unit}</Label>}
 {data.weights.length>1&&<Label muted>Recent trend: {data.weights.slice(0,7).reverse().map(w=>round(fromKg(w.kg,unit))).join(' → ')} {unit}</Label>}
 {data.weights.map(w=><Row key={w.id}><Label>{date(w.date)} · {round(fromKg(w.kg,unit))} {unit}</Label><Button label="Delete" onPress={()=>confirm('Delete entry','Remove this bodyweight entry?',act(async()=>{await db.runAsync('DELETE FROM bodyweights WHERE id=?',w.id);refresh()}))}/></Row>)}</Card>
 <Card><Label heading>Equipment profiles</Label><Field label="Profile name" value={profile} onChangeText={P}/><Button label="Add profile" disabled={!profile.trim()} onPress={act(async()=>{await db.runAsync('INSERT INTO profiles(name) VALUES(?)',profile.trim());P('');refresh()})}/>
 {data.profiles.map(p=><Row key={p.id}><Label>{p.name}</Label><Button label="Delete" onPress={()=>confirm('Delete profile','Remove this profile?',act(async()=>{await db.runAsync('UPDATE sessions SET profile_id=NULL WHERE profile_id=?',p.id);await db.runAsync('DELETE FROM profiles WHERE id=?',p.id);refresh()}))}/></Row>)}</Card></Page>
}





