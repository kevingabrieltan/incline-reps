import {Tabs} from 'expo-router';
import {Text} from 'react-native';
import {useColors} from '../../src/ui';
export default function TabsLayout(){const c=useColors();return <Tabs screenOptions={({route})=>({headerStyle:{backgroundColor:c.bg},headerTintColor:c.text,tabBarStyle:{backgroundColor:c.card,borderTopColor:c.line},tabBarActiveTintColor:c.accent,tabBarInactiveTintColor:c.mute,tabBarIcon:({color})=><Text style={{color,fontSize:21}}>{{index:'⌂',workouts:'▤',history:'◷',exercises:'▦'}[route.name]??'•'}</Text>})}><Tabs.Screen name="index" options={{title:'Home'}}/><Tabs.Screen name="workouts" options={{title:'Workouts'}}/><Tabs.Screen name="history" options={{title:'History'}}/><Tabs.Screen name="exercises" options={{title:'Exercises'}}/></Tabs>}
