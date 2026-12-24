import React,{useEffect,useState} from 'react';
import {Stack} from 'expo-router';
import {SQLiteProvider,useSQLiteContext} from 'expo-sqlite';
import {StatusBar} from 'expo-status-bar';
import {migrate,getSetting} from '../src/db';
import {Theme,useColors,ThemeControl} from '../src/ui';
import * as Notifications from 'expo-notifications';
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
function Navigation(){
 const db=useSQLiteContext();const [mode,setMode]=useState('dark');
 useEffect(()=>{getSetting(db,'theme','dark').then(setMode).catch(()=>{});},[db]);
 return <ThemeControl.Provider value={setMode}><Theme mode={mode}><StackNav/></Theme></ThemeControl.Provider>;
}
function StackNav(){const c=useColors();return <><StatusBar style={c.bg==='#101214'?'light':'dark'}/><Stack screenOptions={{headerStyle:{backgroundColor:c.bg},headerTintColor:c.text,contentStyle:{backgroundColor:c.bg}}}><Stack.Screen name="(tabs)" options={{headerShown:false}}/><Stack.Screen name="session/[id]" options={{title:'Workout'}}/><Stack.Screen name="routine/[id]" options={{title:'Routine'}}/><Stack.Screen name="exercise/[id]" options={{title:'Exercise'}}/><Stack.Screen name="analytics" options={{title:'Progress'}}/><Stack.Screen name="settings" options={{title:'Settings'}}/><Stack.Screen name="tools" options={{title:'Training tools'}}/></Stack></>}
export default function Layout(){return <SQLiteProvider databaseName="ironlog.db" onInit={migrate}><Navigation/></SQLiteProvider>}



