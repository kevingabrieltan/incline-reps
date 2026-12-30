import {Stack} from 'expo-router';
import {useMotion} from '../../src/motion';
export default function SimpleLayout(){
 const {reduced}=useMotion();
 return <Stack screenOptions={{headerShown:false,animation:reduced?'none':'fade'}}/>;
}
