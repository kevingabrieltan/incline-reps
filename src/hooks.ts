import {useCallback,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {perform} from './ui';
export function useLoad<T>(loader:()=>Promise<T>,initial:T){
 const [data,setData]=useState(initial);const [revision,setRevision]=useState(0);
 useFocusEffect(useCallback(()=>{let live=true;perform(async()=>{const next=await loader();if(live)setData(next)});return()=>{live=false}},[loader,revision]));
 const refresh=useCallback(()=>setRevision(n=>n+1),[]);
 return {data,refresh};
}

