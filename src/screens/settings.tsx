import React,{useCallback,useEffect,useState} from 'react';
import {Alert} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import {getSetting,setSetting} from '../db';
import {exportData,exportCsv,pickBackup,restoreData,shareFile,validateBackup} from '../backup';
import {Button,Card,Field,Label,Page,Row,confirm,perform,useThemeControl} from '../ui';
import {act} from './main';
const defaults:Record<string,string>={unit:'kg',theme:'dark',rest:'120',sets:'3',rir:'',increment:'2.5',autoRest:'0',vibrate:'0',notify:'0',wake:'0',reminders:'0'};
export function Settings(){
 const db=useSQLiteContext();const setTheme=useThemeControl();const [v,V]=useState(defaults);
 useEffect(()=>{void perform(async()=>{const next={...defaults};for(const k of Object.keys(defaults))next[k]=await getSetting(db,k,defaults[k]);V(next)})},[db]);
 const save=async(k:string,val:string)=>{await setSetting(db,k,val);if(k==='theme')setTheme(val);V(old=>({...old,[k]:val}));};
 const toggle=(k:string,label:string)=><Button label={label+': '+(v[k]==='1'?'On':'Off')} onPress={act(async()=>{
  if(v[k]!=='1'&&(k==='notify'||k==='reminders')){await Notifications.setNotificationChannelAsync('training',{name:'Training reminders',importance:Notifications.AndroidImportance.DEFAULT});const p=await Notifications.requestPermissionsAsync();if(!p.granted)throw new Error('Notification permission was not granted.');}
  if(k==='reminders'){
   const old=await getSetting(db,'reminderId','');if(old)await Notifications.cancelScheduledNotificationAsync(old);
   if(v[k]!=='1'){const id=await Notifications.scheduleNotificationAsync({content:{title:'Training reminder',body:'Time to log your workout.'},trigger:{type:Notifications.SchedulableTriggerInputTypes.DAILY,hour:18,minute:0}});await setSetting(db,'reminderId',id);}
   else await setSetting(db,'reminderId','');
  }
  await save(k,v[k]==='1'?'0':'1');
 })}/>;
 const numeric=(k:string,label:string,max:number)=><Field label={label} value={v[k]} keyboardType="decimal-pad" onChangeText={t=>V(old=>({...old,[k]:t}))} onEndEditing={()=>void perform(async()=>{if(v[k]===''&&k==='rir'){await save(k,'');return}const n=Number(v[k]);if(!v[k]||!Number.isFinite(n)||n<0||n>max||(k==='sets'&&(!Number.isInteger(n)||n<1)))throw new Error('Invalid '+label);await save(k,v[k]);})}/>;
 return <Page><Label heading>Settings</Label><Card><Label heading>Appearance & units</Label>
 <Row>{['dark','light','system'].map(t=><Button key={t} label={t} primary={v.theme===t} onPress={act(()=>save('theme',t))}/>)}</Row>
 <Row>{['kg','lb'].map(t=><Button key={t} label={t} primary={v.unit===t} onPress={act(async()=>{await save('unit',t);await save('increment',t==='kg'?'2.5':'5')})}/>)}</Row></Card>
 <Card><Label heading>Workout defaults</Label>{numeric('rest','Rest duration (seconds)',86400)}{numeric('sets','Working sets',100)}{numeric('rir','Default RIR (optional)',4)}{numeric('increment','Weight increment ('+v.unit+')',1000)}
 {toggle('autoRest','Automatic rest timer')}{toggle('vibrate','Rest vibration')}{toggle('notify','Rest notification')}{toggle('wake','Keep screen awake')}{toggle('reminders','Daily reminder at 18:00')}</Card>
 <Card><Label heading>Local data</Label><Button label="Export JSON backup" onPress={act(async()=>{const b=await exportData(db);await shareFile('ironlog-backup.json',JSON.stringify(b,null,2),'application/json')})}/>
 <Button label="Export workout CSV" onPress={act(async()=>{await shareFile('ironlog-workouts.csv',await exportCsv(db),'text/csv')})}/>
 <Button label="Restore JSON backup" onPress={act(async()=>{const b=await pickBackup();if(!b)return;await validateBackup(db,b);confirm('Replace local data','This replaces all current workouts and settings with the selected backup.',act(async()=>{await restoreData(db,b);Alert.alert('Restored','Backup restored successfully.');const next={...defaults};for(const k of Object.keys(defaults))next[k]=await getSetting(db,k,defaults[k]);V(next);setTheme(next.theme)}))})}/>
 <Button danger label="Clear all user data" onPress={()=>confirm('Clear all data','Workouts, routines, custom exercises and settings will be removed.',act(async()=>{
  await db.withExclusiveTransactionAsync(async tx=>{
   for(const table of ['sets','session_exercises','sessions','routine_exercises','routines','bodyweights','profiles','blocks','settings','groups'])await tx.runAsync('DELETE FROM '+table);
   await tx.runAsync('DELETE FROM exercises WHERE custom=1');await tx.runAsync('UPDATE exercises SET favorite=0,archived=0');
  });await setSetting(db,'theme','dark');V(defaults);setTheme('dark');Alert.alert('Data cleared');
 }))}/></Card><Label muted>IronLog · Version 1.0.0</Label></Page>
}



