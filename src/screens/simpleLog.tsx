import {IronLogLogo} from '../Brand';
import {ReorderList,useReorderScroll} from '../ReorderList';
import {moveItem} from '../reorder';
import React,{memo,useCallback,useEffect,useRef,useState} from 'react';
import {useKeyboardReveal} from '../useKeyboardReveal';
import {Keyboard,KeyboardAvoidingView,ScrollView,Text,TextInput,View} from 'react-native';
import Reanimated,{useSharedValue,useAnimatedStyle,withSpring,cancelAnimation} from 'react-native-reanimated';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSQLiteContext} from 'expo-sqlite';
import {Button,Card,Label,Page,useColors} from '../ui';
import {Entrance,ScalePressable,useMotion,ContentDisclosure,MotionChevron} from '../motion';
import {HistoryExercise,HistorySet,Workout,completeWorkout,insertWorkout,linkNew,loadHistory,previousFor} from '../history';
import {WorkoutComplete} from '../WorkoutComplete';
import {fromKg,toKg,num} from '../logic';
import {SimpleExercise,SimpleLog,SimpleSet,Tracking,Unit,emptySet,loadSimpleLog,newId,resizeSets,saveSimpleLog,SPLITS,SplitId,splitIds,currentExercises,withExercises,daysFor,editCustomDays} from '../simpleLog';
import {exportData,pickBackup,restoreData,shareFile} from '../backup';
import {AnimatedBox,BoxAction} from '../AnimatedBox';
import type {WorkoutRequest} from './workoutCalendar';
import {calendarKey,weeklyScheduleKey,parseCalendar,parseWeeklySchedule,renameCustomCalendar,renameCustomSchedule} from '../workoutCalendar';
const format=(kg:number|null,unit:Unit)=>kg==null?'':String(Math.round(fromKg(kg,unit)*100)/100);
type Update=(id:string,change:(e:SimpleExercise)=>SimpleExercise)=>void;
function Segments<T extends string>({values,labels,value,onChange}:{values:readonly [T,T];labels:readonly [string,string];value:T;onChange:(v:T)=>void}){
 const c=useColors(),{reduced}=useMotion();
 const [width,W]=useState(0),position=useSharedValue(value===values[0]?0:1);
 const selected=value===values[0]?0:1;
 useEffect(()=>{
  position.value=reduced||!width?selected:withSpring(selected,{stiffness:320,damping:28,mass:0.75});
  return()=>cancelAnimation(position);
 },[position,selected,reduced,width]);
 const indicator=useAnimatedStyle(()=>({transform:[{translateX:position.value*(width-8)/2}]}));
 return <View onLayout={e=>W(e.nativeEvent.layout.width)} style={{flexDirection:'row',backgroundColor:c.bg,borderRadius:17,padding:4}}>
  {width>8&&<Reanimated.View pointerEvents="none" style={[{position:'absolute',left:4,top:4,bottom:4,width:(width-8)/2,borderRadius:13,backgroundColor:c.accent},indicator]}/>}
  {values.map((v,i)=><ScalePressable key={v} accessibilityRole="button" accessibilityState={{selected:value===v}} onPress={()=>onChange(v)}
   style={{flex:1,minHeight:42,paddingHorizontal:10,alignItems:'center',justifyContent:'center',borderRadius:13}}>
   <Text style={{fontSize:15,fontWeight:'600',color:value===v?c.ink:c.mute}}>{labels[i]}</Text>
  </ScalePressable>)}
 </View>;
}
function UnitPicker({unit,onChange}:{unit:Unit;onChange:(u:Unit)=>void}){
 return <View style={{width:120}}><Segments values={['kg','lb']} labels={['kg','lbs']} value={unit} onChange={onChange}/></View>;
}
function TrackingPicker({value,onChange}:{value:Tracking;onChange:(v:Tracking)=>void}){
 return <Segments values={['Bilateral','Unilateral']} labels={['Bilateral','Unilateral']} value={value} onChange={onChange}/>;
}
function NumberBox({label,value,unit,decimal,onChange}:{label:string;value:string;unit?:string;decimal?:boolean;onChange:(s:string)=>void}){
 const c=useColors();
 return <View style={{flex:1,gap:6,minWidth:70}}>
  <Text style={{fontSize:13,fontWeight:'500',color:c.mute}}>{label}</Text>
  <View style={{flexDirection:'row',alignItems:'center',backgroundColor:c.bg,borderRadius:13,borderWidth:1,borderColor:c.line,paddingHorizontal:12,minHeight:48}}>
   <TextInput accessibilityLabel={label+(unit?' in '+unit:'')} value={value} onChangeText={onChange} keyboardType={decimal?'decimal-pad':'number-pad'}
    placeholder="—" placeholderTextColor={c.mute} selectTextOnFocus style={{flex:1,color:c.text,fontSize:17,fontWeight:'600',paddingVertical:8,fontVariant:['tabular-nums']}}/>
   {unit&&<Text style={{color:c.mute,fontSize:14,fontWeight:'500'}}>{unit}</Text>}
  </View>
 </View>;
}
const SetInput=memo(function SetInput({index,set,unit,previous,onChange}:{previous?:HistoryExercise;index:number;set:SimpleSet;unit:Unit;onChange:(i:number,patch:Partial<SimpleSet>)=>void}){
 const c=useColors();const [weight,W]=useState(()=>format(set.weightKg,unit));
 useEffect(()=>{W(format(set.weightKg,unit))},[unit]);
 const rir=set.rir??0;
 useEffect(()=>{if(set.weightKg==null)W('')},[set.weightKg]);
 const last:HistorySet|undefined=previous?.sets.find(s=>s.set===index+1);
 const editWeight=(s:string)=>{
  W(s);if(!s.trim()){onChange(index,{weightKg:null});return}
  const n=num(s);if(n!=null&&n<=100000)onChange(index,{weightKg:toKg(n,unit)});
 };
 return <View style={{gap:9,paddingTop:12,borderTopWidth:1,borderTopColor:c.line}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
   <Text style={{color:c.text,fontSize:15,fontWeight:'700'}}>Set {index+1}</Text>
   <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
    <Text style={{color:c.mute,fontSize:13,fontWeight:'600'}}>RIR</Text>
    {([-1,1] as const).map(d=>{const off=d<0?rir<=0:rir>=10;return <React.Fragment key={d}>
     {d>0&&<Text accessibilityLabel={'Set '+(index+1)+' RIR '+rir} style={{minWidth:28,textAlign:'center',fontSize:17,fontWeight:'700',color:c.text,fontVariant:['tabular-nums']}}>{rir}</Text>}
     <ScalePressable accessibilityRole="button" accessibilityLabel={(d<0?'Decrease':'Increase')+' RIR for set '+(index+1)} disabled={off} onPress={()=>onChange(index,{rir:rir+d})}
      style={{width:36,height:36,borderRadius:18,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center',opacity:off?0.4:1}}>
      <Text style={{color:c.text,fontSize:19,fontWeight:'600'}}>{d<0?'−':'+'}</Text>
     </ScalePressable>
    </React.Fragment>})}
   </View>
  </View>
  <Text style={{color:c.mute,fontSize:13}}>{!previous?'Previous: no record yet':!last?'Previous: —':'Previous: '+(last.weightKg==null?'':format(last.weightKg,unit)+(unit==='lb'?' lbs':' kg')+' × ')+last.reps+' reps'}</Text>
  <View style={{flexDirection:'row',gap:10}}>
   <NumberBox label="Weight" value={weight} unit={unit==='lb'?'lbs':'kg'} decimal onChange={editWeight}/>
   <NumberBox label="Reps" value={set.reps==null?'':String(set.reps)} onChange={s=>{
    if(!s){onChange(index,{reps:null});return}if(/^\d+$/.test(s)&&Number(s)<=9999)onChange(index,{reps:Number(s)});
   }}/>
  </View>
 </View>;
});
type ShowBox=(title:string,message:string,actions:BoxAction[])=>void;
const ExerciseCard=memo(function ExerciseCard({exercise,update,remove,showBox,handle,reveal,previous}:{previous?:HistoryExercise;exercise:SimpleExercise;update:Update;remove:(id:string)=>void;showBox:ShowBox;handle:React.ReactNode;reveal:()=>void}){
 const c=useColors();const [name,N]=useState(exercise.name),[count,C]=useState(String(exercise.sets.length)),[expanded,E]=useState(false);
 const toggle=()=>{if(expanded)Keyboard.dismiss();E(v=>!v)};
 const changeSet=useCallback((index:number,patch:Partial<SimpleSet>)=>update(exercise.id,e=>({...e,sets:e.sets.map((s,i)=>i===index?{...s,...patch}:s)})),[exercise.id,update]);
 const resize=(n:number)=>{
  if(!Number.isInteger(n)||n<1||n>100){C(String(exercise.sets.length));return}
  const apply=()=>{C(String(n));update(exercise.id,e=>({...e,sets:resizeSets(e.sets,n)}))};
  const dropping=exercise.sets.slice(n).some(s=>s.weightKg!=null||s.reps!=null||!!s.rir);
  if(n<exercise.sets.length&&dropping){
   C(String(exercise.sets.length));
   showBox('Remove sets?','The extra sets contain recorded values.',[
    {label:'Remove',destructive:true,onPress:apply},
    {label:'Cancel'}
   ]);
  }else apply();
 };
 return <Card>
  <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
   {handle}
   <TextInput accessibilityLabel="Exercise name" multiline submitBehavior="submit" value={name} onFocus={reveal} onContentSizeChange={reveal} onChangeText={s=>{N(s);if(s.trim())update(exercise.id,e=>({...e,name:s}))}}
    onEndEditing={()=>{const clean=name.trim()||exercise.name.trim()||'Exercise';N(clean);update(exercise.id,e=>({...e,name:clean}))}}
    style={{flex:1,minWidth:0,fontSize:23,fontWeight:'700',letterSpacing:-0.6,color:c.text,padding:0,textAlign:'left',writingDirection:'ltr',textAlignVertical:'center'}}/>
   <ScalePressable accessibilityRole="button" accessibilityLabel={(expanded?'Collapse ':'Expand ')+exercise.name} accessibilityState={{expanded}} onPress={toggle}
    style={{width:38,height:38,borderRadius:14,backgroundColor:c.fill,alignItems:'center',justifyContent:'center'}}>
    <MotionChevron expanded={expanded} color={c.text}/>
   </ScalePressable>
   <ScalePressable accessibilityRole="button" accessibilityLabel={'Remove '+exercise.name} onPress={()=>remove(exercise.id)}
    style={{width:36,height:36,borderRadius:18,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
    <Text style={{color:c.mute,fontSize:22}}>×</Text>
   </ScalePressable>
  </View>
  <ContentDisclosure expanded={expanded} style={{marginTop:-14}}><View style={{paddingTop:14,gap:14}}>
  <TrackingPicker value={exercise.tracking} onChange={tracking=>update(exercise.id,e=>({...e,tracking}))}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Text style={{fontSize:16,fontWeight:'600',color:c.text}}>Weight unit</Text>
   <UnitPicker unit={exercise.unit} onChange={unit=>update(exercise.id,e=>({...e,unit}))}/>
  </View>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
   <Text style={{fontSize:16,fontWeight:'600',color:c.text}}>Sets</Text>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <ScalePressable accessibilityRole="button" accessibilityLabel="Remove one set" disabled={exercise.sets.length<=1} onPress={()=>resize(exercise.sets.length-1)}
     style={{width:36,height:36,borderRadius:18,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center',opacity:exercise.sets.length<=1?0.4:1}}>
     <Text style={{color:c.text,fontSize:21}}>−</Text></ScalePressable>
    <TextInput accessibilityLabel="Number of sets" keyboardType="number-pad" value={count} selectTextOnFocus
     onChangeText={s=>{if(/^\d{0,3}$/.test(s))C(s)}} onEndEditing={()=>resize(Number(count))}
     style={{width:42,textAlign:'center',fontSize:19,fontWeight:'700',color:c.text,padding:0,fontVariant:['tabular-nums']}}/>
    <ScalePressable accessibilityRole="button" accessibilityLabel="Add one set" disabled={exercise.sets.length>=100} onPress={()=>resize(exercise.sets.length+1)}
     style={{width:36,height:36,borderRadius:18,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center',opacity:exercise.sets.length>=100?0.4:1}}>
     <Text style={{color:c.text,fontSize:21}}>+</Text></ScalePressable>
   </View>
  </View>
  {exercise.sets.map((set,i)=><SetInput key={i} index={i} set={set} unit={exercise.unit} previous={previous} onChange={changeSet}/>)}
  </View></ContentDisclosure>
 </Card>;
});
export function SimpleLogScreen({workoutRequest,onHome}:{workoutRequest?:WorkoutRequest|null;onHome?:()=>void}={}){
 const db=useSQLiteContext(),c=useColors();
 const reorderScroll=useReorderScroll(),keyboard=useKeyboardReveal(reorderScroll.pageProps.ref,reorderScroll.offset);
 const [log,L]=useState<SimpleLog|null>(null),ref=useRef<SimpleLog|null>(null),queue=useRef<Promise<unknown>>(Promise.resolve());
 const revision=useRef(0);const [error,E]=useState(''),[adding,A]=useState(false),[newName,N]=useState('');
 const [history,H]=useState<Workout[]>([]),[completed,C]=useState<Workout|null>(null);
 const load=useCallback(async()=>{
  try{const next=await loadSimpleLog(db);ref.current=next;L(next);H(await loadHistory(db));E('')}catch(e){E(e instanceof Error?e.message:String(e))}
 },[db]);
 useEffect(()=>{void load()},[load]);
 const persist=useCallback((next:SimpleLog,customRename?:{names:string[];origins:Array<string|null>})=>{
  ref.current=next;L(next);const version=++revision.current;
  queue.current=queue.current.catch(()=>{}).then(async()=>{
   if(!customRename){await saveSimpleLog(db,next);return}
   await db.withTransactionAsync(async()=>{
    const weekly=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',weeklyScheduleKey);
    const calendar=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',calendarKey);
    await saveSimpleLog(db,next);
    if(weekly)await db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',weeklyScheduleKey,JSON.stringify(renameCustomSchedule(parseWeeklySchedule(weekly.value),customRename.names,customRename.origins)));
    if(calendar)await db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',calendarKey,JSON.stringify(renameCustomCalendar(parseCalendar(calendar.value),customRename.names,customRename.origins)));
   });
  }).then(()=>{if(version===revision.current)E('')})
   .catch(e=>{E('Could not save changes. Retry before closing the app.');console.warn('Exercise list save failed',e)});
 },[db]);
 const appliedRequest=useRef<number|null>(null);
 useEffect(()=>{
  const old=ref.current;
  if(!workoutRequest||!log||!old||appliedRequest.current===workoutRequest.id)return;
  appliedRequest.current=workoutRequest.id;
  const {split,day}=workoutRequest;
  if(!daysFor(old,split).includes(day))return;
  if(old.activeSplit===split&&old.splits[split].day===day)return;
  persist({...old,activeSplit:split,splits:{...old.splits,[split]:{...old.splits[split],day}}});
 },[workoutRequest,log,persist]);
 const update=useCallback<Update>((id,change)=>{
  const old=ref.current;if(!old)return;persist(withExercises(old,es=>es.map(e=>e.id===id?change(e):e)));
 },[persist]);
 const [box,B]=useState<{title:string;message:string;actions:BoxAction[]}|null>(null);
 const [splitOpen,S]=useState(false);
 const [editing,D]=useState(false),[draft,F]=useState<string[]>([]),[draftError,G]=useState('');
 const origins=useRef<Array<string|null>>([]);const [removing,Q]=useState<number|null>(null);
 const showBox=useCallback<ShowBox>((title,message,actions)=>B({title,message,actions}),[]);
 const perform=async(fn:()=>Promise<void>)=>{
  try{await fn()}catch(e){showBox('Could not complete action',e instanceof Error?e.message:String(e),[{label:'OK'}])}
 };
 const remove=useCallback((id:string)=>showBox('Remove exercise?','This removes the exercise and its sets from this day.',[
  {label:'Remove',destructive:true,onPress:()=>{const old=ref.current;if(old)persist(withExercises(old,es=>es.filter(e=>e.id!==id))) }},
  {label:'Cancel'}
 ]),[persist,showBox]);
 const finish=()=>{
  const old=ref.current;if(!old)return;
  if(!completeWorkout(old,history,newId(),Date.now())){showBox('Nothing to finish','Enter reps for at least one set first.',[{label:'OK'}]);return}
  showBox('Finish workout?','Saves these sets to your history and clears the inputs for next time. Saved workouts cannot be edited yet.',[
   {label:'Finish',onPress:()=>{
    const before=ref.current;if(!before)return;
    const done=completeWorkout(before,history,newId(),Date.now());if(!done)return;
    ref.current=done.log;L(done.log);
    queue.current=queue.current.catch(()=>{}).then(()=>db.withTransactionAsync(async()=>{
     await insertWorkout(db,done.workout);await saveSimpleLog(db,done.log);
    })).then(()=>{H(h=>[done.workout,...h]);E('');
      C(done.workout);
     })
     .catch(e=>{ref.current=before;L(before);E('Could not save the workout. Your entries are still here.');console.warn('Workout save failed',e)});
   }},
   {label:'Cancel'}
  ]);
 };
 const add=()=>{
  const name=newName.trim(),old=ref.current;if(!name||!old?.activeSplit)return;
  persist(withExercises(old,es=>{const id=newId();return [...es,{id,historyId:linkNew(name,id,old,history,es),name,tracking:'Bilateral',unit:'kg',targetRir:0,sets:[emptySet(),emptySet(),emptySet()]}]}));
  N('');A(false);
 };
 const menu=()=>showBox('Exercise list backup','Save or restore your local data.',[
  {label:'Export backup',onPress:()=>void perform(async()=>{await queue.current;const b=await exportData(db);await shareFile('incline-reps-backup.json',JSON.stringify(b,null,2),'application/json')})},
  {label:'Restore backup',onPress:()=>void perform(async()=>{const b=await pickBackup();if(!b)return;showBox('Restore backup?','This replaces all local Incline Reps data.',[
   {label:'Restore',destructive:true,onPress:()=>void perform(async()=>{await queue.current;await restoreData(db,b);await load()})},{label:'Cancel'}
  ])})},
  {label:'Cancel'}
 ]);
 const chooseSplit=(id:SplitId)=>{
  const old=ref.current;if(old){persist({...old,activeSplit:id});A(false);N('')}S(false);
 };
 const editWorkouts=()=>{
  const old=ref.current;if(!old)return;
  origins.current=[...daysFor(old,'custom')];F([...origins.current] as string[]);G('');Q(null);D(true);
 };
 const saveWorkouts=()=>{
  const old=ref.current;if(!old)return;
  try{const next=editCustomDays(old,draft,origins.current);persist(next,{names:[...next.splits.custom.days!],origins:[...origins.current]});D(false)}catch(e){G(e instanceof Error?e.message:String(e))}
 };
 const chooseDay=(day:string)=>{
  const old=ref.current;if(!old?.activeSplit)return;
  const id=old.activeSplit;persist({...old,splits:{...old.splits,[id]:{...old.splits[id],day}}});A(false);N('');
 };
 return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:c.bg}}><KeyboardAvoidingView behavior="padding" enabled={keyboard.open} style={{flex:1}}><Page scrollProps={{...reorderScroll.pageProps,onLayout:keyboard.reveal}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,flexShrink:1}}>
    <IronLogLogo size={44}/>
 <Text style={{fontSize:38,fontWeight:'800',letterSpacing:-1.8,color:c.text}}>Incline Reps</Text>
   </View>
   <ScalePressable accessibilityRole="button" accessibilityLabel="Backup options" onPress={menu}
    style={{width:42,height:42,borderRadius:21,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700'}}>···</Text>
   </ScalePressable>
  </View>
  <ScalePressable accessibilityRole="button" accessibilityLabel="Select training split" onPress={()=>S(true)}
   style={{backgroundColor:c.card,borderColor:c.line,borderWidth:1,borderRadius:24,padding:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <View style={{gap:4}}><Text style={{color:c.mute,fontSize:13,fontWeight:'600'}}>Training split</Text>
    <Text style={{color:c.text,fontSize:21,fontWeight:'700',letterSpacing:-0.5}}>{log?.activeSplit?SPLITS[log.activeSplit].label:'Select a split'}</Text></View>
   <Text style={{color:c.mute,fontSize:23}}>⌄</Text>
  </ScalePressable>
  {log?.activeSplit&&<Entrance>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {daysFor(log,log.activeSplit).map(day=><ScalePressable key={day} accessibilityRole="button"
     accessibilityState={{selected:log.splits[log.activeSplit!].day===day}} onPress={()=>chooseDay(day)}
     style={{paddingHorizontal:16,minHeight:40,justifyContent:'center',borderRadius:20,backgroundColor:log.splits[log.activeSplit!].day===day?c.accent:c.fill}}>
     <Text style={{color:log.splits[log.activeSplit!].day===day?c.ink:c.text,fontWeight:'600'}}>{day}</Text>
    </ScalePressable>)}
   </View>
  </Entrance>}
  {log?.activeSplit==='custom'&&<ScalePressable accessibilityRole="button" onPress={editWorkouts}
   style={{alignSelf:'flex-start',paddingVertical:8,paddingHorizontal:14,borderRadius:16,backgroundColor:c.fill}}>
   <Text style={{color:c.accent,fontWeight:'600'}}>Edit workouts</Text>
  </ScalePressable>}
  {log?.activeSplit&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Text style={{fontSize:24,fontWeight:'700',letterSpacing:-0.7,color:c.text}}>{log.splits[log.activeSplit].day}</Text>
   <Button primary label="+ Add exercise" onPress={()=>A(true)}/>
  </View>}
  {error!==''&&<Card><Label>{error}</Label><Button label="Retry" onPress={()=>{if(ref.current)persist(ref.current);else void load()}}/></Card>}
  {adding&&<Entrance><Card><Label heading>New exercise</Label>
   <TextInput autoFocus accessibilityLabel="New exercise name" placeholder="Exercise name" placeholderTextColor={c.mute} value={newName} onChangeText={N} onSubmitEditing={add}
    style={{backgroundColor:c.bg,color:c.text,borderColor:c.line,borderWidth:1,borderRadius:13,fontSize:17,minHeight:48,paddingHorizontal:13}}/>
   <View style={{flexDirection:'row',gap:10}}><Button label="Cancel" onPress={()=>{A(false);N('')}}/><Button primary label="Add" disabled={!newName.trim()} onPress={add}/></View>
  </Card></Entrance>}
  {log?.activeSplit&&currentExercises(log).length===0&&!adding&&<Card><Label heading>No exercises yet</Label><Label muted>Tap Add exercise to create your first entry.</Label></Card>}
  {log&&<ReorderList items={currentExercises(log)} scroll={reorderScroll}
   onMove={(from,to)=>{const old=ref.current;if(old)persist(withExercises(old,es=>moveItem(es,from,to)))}}
   renderItem={(e,handle)=><ExerciseCard exercise={e} update={update} remove={remove} showBox={showBox} handle={handle} reveal={keyboard.reveal} previous={previousFor(e,history)}/>}/>}
  {log?.activeSplit&&currentExercises(log).length>0&&<Button primary label="Finish workout" onPress={finish}/>}
 </Page></KeyboardAvoidingView>
  <AnimatedBox visible={splitOpen} title="Training split" message="Choose your current training split." onClose={()=>S(false)}>
   <ScrollView style={{maxHeight:340}} contentContainerStyle={{gap:8}}>
   {splitIds.map(id=><ScalePressable key={id} accessibilityRole="button" accessibilityState={{selected:log?.activeSplit===id}} onPress={()=>chooseSplit(id)}
    style={{minHeight:48,paddingHorizontal:14,borderRadius:14,justifyContent:'center',backgroundColor:log?.activeSplit===id?c.accent:c.fill}}>
    <Text style={{fontSize:16,fontWeight:'600',color:log?.activeSplit===id?c.ink:c.text}}>{SPLITS[id].label}</Text>
   </ScalePressable>)}
   </ScrollView>
  </AnimatedBox>
  <AnimatedBox visible={editing} title="Edit workouts" message="Name your custom workouts." onClose={()=>D(false)}>
   <ScrollView style={{maxHeight:300}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
    {draft.map((name,i)=><View key={i} style={{gap:6}}>
     <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
      <TextInput accessibilityLabel={'Workout '+(i+1)} value={name} maxLength={40}
       placeholder={'Workout '+(i+1)} placeholderTextColor={c.mute} onChangeText={v=>F(old=>old.map((n,j)=>j===i?v:n))}
       style={{flex:1,minHeight:46,borderRadius:13,backgroundColor:c.bg,color:c.text,paddingHorizontal:12,borderWidth:1,borderColor:c.line,fontSize:16}}/>
      {draft.length>1&&<ScalePressable accessibilityRole="button" accessibilityLabel={'Remove workout '+(i+1)} onPress={()=>Q(i)}
       style={{width:40,height:40,borderRadius:20,backgroundColor:c.fill,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
       <Text style={{fontSize:22,color:c.danger}}>×</Text>
      </ScalePressable>}
     </View>
     {removing===i&&<View style={{gap:6}}>
      <Text style={{color:c.mute}}>Remove this workout and its exercises?</Text>
      <View style={{flexDirection:'row',gap:8}}>
       <Button danger label="Remove" onPress={()=>{origins.current=origins.current.filter((_,j)=>j!==i);F(old=>old.filter((_,j)=>j!==i));Q(null)}}/>
       <Button label="Cancel" onPress={()=>Q(null)}/>
      </View>
     </View>}
    </View>)}
   </ScrollView>
   {!!draftError&&<Text style={{color:c.danger}}>{draftError}</Text>}
   <Button label="+ Add workout" onPress={()=>{origins.current.push(null);F(old=>[...old,'']);Q(null)}}/>
   <Button primary label="Save workouts" onPress={saveWorkouts}/>
   <Button label="Cancel" onPress={()=>D(false)}/>
  </AnimatedBox>
  <WorkoutComplete workout={completed} history={history} onClose={()=>C(null)} onHome={()=>{C(null);onHome?.()}}/>
  <AnimatedBox visible={box!==null} title={box?.title??''} message={box?.message} actions={box?.actions} onClose={()=>B(null)}/>
 </SafeAreaView>;
}










