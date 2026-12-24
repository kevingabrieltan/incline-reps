import React,{createContext,useContext,useMemo} from 'react';
import {Pressable,Text,StyleSheet,View,TextInput,ScrollView,TextInputProps,Alert,useColorScheme} from 'react-native';
type Colors={bg:string;card:string;text:string;mute:string;accent:string;ink:string;line:string;danger:string};
const dark:Colors={bg:'#101214',card:'#1B1E22',text:'#F4F5F2',mute:'#A2A8AD',accent:'#B8E45B',ink:'#161C0D',line:'#34383D',danger:'#FF8585'};
const light:Colors={bg:'#F2F4F0',card:'#FFFFFF',text:'#171B18',mute:'#545D57',accent:'#426B12',ink:'#FFFFFF',line:'#D5DBD3',danger:'#A62020'};
const Context=createContext(dark);
export function Theme({mode,children}:{mode:string;children:React.ReactNode}){
 const system=useColorScheme();const c=useMemo(()=>mode==='light'||(mode==='system'&&system==='light')?light:dark,[mode,system]);
 return <Context.Provider value={c}>{children}</Context.Provider>;
}
export const useColors=()=>useContext(Context);
export function Page({children}:{children:React.ReactNode}){const c=useColors();return <ScrollView style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{padding:16,paddingBottom:40,gap:14}} keyboardShouldPersistTaps="handled">{children}</ScrollView>}
export function Label({children,muted=false,heading=false}:{children:React.ReactNode;muted?:boolean;heading?:boolean}){const c=useColors();return <Text style={{color:muted?c.mute:c.text,fontSize:heading?22:15,fontWeight:heading?'700':'400'}}>{children}</Text>}
export function Card({children}:{children:React.ReactNode}){const c=useColors();return <View style={{backgroundColor:c.card,borderRadius:16,padding:15,gap:10}}>{children}</View>}
export function Row({children}:{children:React.ReactNode}){return <View style={styles.row}>{children}</View>}
export function Button({label,onPress,primary=false,disabled=false,danger=false}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean;danger?:boolean}){
 const c=useColors();return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:46,paddingHorizontal:14,paddingVertical:10,borderRadius:10,justifyContent:'center',alignItems:'center',opacity:disabled?.45:pressed?.7:1,backgroundColor:primary?c.accent:c.card,borderWidth:1,borderColor:primary?c.accent:c.line})}><Text style={{fontWeight:'600',color:danger?c.danger:primary?c.ink:c.text}}>{label}</Text></Pressable>
}
export function Field(props:TextInputProps & {label?:string}){const c=useColors();const {label,...rest}=props;return <View style={{gap:5,flexShrink:1}}>{label&&<Label muted>{label}</Label>}<TextInput {...rest} accessibilityLabel={props.accessibilityLabel??label} placeholderTextColor={c.mute} style={[{color:c.text,backgroundColor:c.bg,borderColor:c.line,borderWidth:1,borderRadius:9,minHeight:46,paddingHorizontal:12,fontSize:16},rest.style]} /></View>}
export const styles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}});
export const confirm=(title:string,message:string,action:()=>void)=>Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:'Confirm',style:'destructive',onPress:action}]);
export async function perform(fn:()=>Promise<void>){try{await fn()}catch(e){Alert.alert('Could not complete action',e instanceof Error?e.message:String(e))}}
export function date(n:number){return new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
export const round=(n:number)=>Math.round(n*100)/100;



export const ThemeControl=createContext<(mode:string)=>void>(()=>{});
export const useThemeControl=()=>useContext(ThemeControl);

