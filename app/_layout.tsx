import {UpdateListener} from '../src/UpdateListener';
import {LaunchIntro} from '../src/Brand';
import {View} from 'react-native';
import {MotionProvider,useMotion} from '../src/motion';
import React from 'react';
import {DialogHost} from '../src/DialogHost';
import * as Notifications from 'expo-notifications';
import {Stack} from 'expo-router';
import {SQLiteProvider} from 'expo-sqlite';
import {StatusBar} from 'expo-status-bar';
import {migrate} from '../src/db';
import {Theme,useColors} from '../src/ui';
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
function StackNav(){
 const c=useColors();const {reduced}=useMotion();
 return <><StatusBar style="light"/><Stack screenOptions={{animation:reduced?'none':'slide_from_right',headerShadowVisible:false,headerTitleStyle:{fontWeight:'600'},headerStyle:{backgroundColor:c.bg},headerTintColor:c.text,contentStyle:{backgroundColor:c.bg}}}>
 <Stack.Screen name="(tabs)" options={{headerShown:false}}/>
 <Stack.Screen name="session/[id]" options={{title:'Workout'}}/>
 <Stack.Screen name="routine/[id]" options={{title:'Routine'}}/>
 <Stack.Screen name="exercise/[id]" options={{title:'Exercise'}}/>
 <Stack.Screen name="analytics" options={{title:'Progress'}}/>
 <Stack.Screen name="settings" options={{title:'Settings'}}/>
 <Stack.Screen name="tools" options={{title:'Training tools'}}/>
 </Stack></>;
}
export default function Layout(){
 return <SQLiteProvider databaseName="ironlog.db" onInit={migrate}><Theme mode="dark"><MotionProvider><View style={{flex:1}}><StackNav/><DialogHost/><LaunchIntro/><UpdateListener/></View></MotionProvider></Theme></SQLiteProvider>;
}




