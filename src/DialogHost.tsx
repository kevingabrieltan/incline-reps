import React,{useSyncExternalStore} from 'react';
import {AnimatedBox} from './AnimatedBox';
import {closeDialog,getDialog,subscribeDialog} from './dialogs';
export function DialogHost(){
 const dialog=useSyncExternalStore(subscribeDialog,getDialog,getDialog);
 const buttons=dialog?.buttons??[];
 const ordered=[...buttons.filter(b=>b.style!=='cancel'&&b.text!=='Cancel'),...buttons.filter(b=>b.style==='cancel'||b.text==='Cancel')];
 return <AnimatedBox visible={!!dialog} title={dialog?.title??''} message={dialog?.message} onClose={closeDialog}
  actions={ordered.map(b=>({label:b.text,destructive:b.style==='destructive',onPress:b.onPress}))}/>;
}
