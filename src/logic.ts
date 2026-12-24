export type SetKind = 'Working' | 'Warm-up' | 'Back-off' | 'Drop';
export type SetRow = { id:number; se_id:number; weight:number|null; reps:number|null; rir:number|null; type:SetKind; done:number; left_weight:number|null; right_weight:number|null; left_reps:number|null; right_reps:number|null; first_side:string|null };
export const num = (s:string) => { const n=Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) && n>=0 ? n : null; };
export const toKg = (n:number, unit:'kg'|'lb') => unit==='lb' ? n*0.45359237 : n;
export const fromKg = (n:number, unit:'kg'|'lb') => unit==='lb' ? n/0.45359237 : n;
export const e1rm = (w:number,r:number) => r===1 ? w : w*(1+r/30);
type P = Pick<SetRow,'weight'|'reps'|'type'|'done'> & Partial<Pick<SetRow,'left_weight'|'right_weight'|'left_reps'|'right_reps'>>;
export const working = (s:P) => !!s.done && s.type==='Working' && (s.reps??0)>0;
export function prLabel(s:P,h:P[]):string|null {
  const past=h.filter(working); if(!working(s)||!past.length) return null;
  const w=s.weight??0, r=s.reps!;
  const same=past.filter(x=>Math.abs((x.weight??0)-w)<0.00001);
  if(same.length && r>Math.max(...same.map(x=>x.reps!))) return 'Rep PR';
  if(w>0 && e1rm(w,r)>Math.max(...past.map(x=>e1rm(x.weight??0,x.reps!)))) return 'Est. 1RM PR';
  return null;
}
export const volume = (sets:P[]) => sets.filter(working).reduce((n,s)=>n+((s.left_reps!=null&&s.right_reps!=null&&s.weight==null)?(s.left_weight??0)*s.left_reps+(s.right_weight??0)*s.right_reps:(s.weight??0)*s.reps!),0);
export function progression(sets:P[], min:number,max:number,count:number, targetRir?:number|null, actualRir?:(number|null)[]) {
 const valid=sets.filter(s=>s.type==='Working' && !!s.done);
 if(count<1 || valid.length<count || min<1 || max<min) return false;
 const selected=valid.slice(0,count);
 if(!selected.every(s=>(s.reps??0)>=max)) return false;
 if(targetRir!=null && (!actualRir || actualRir.length<count || actualRir.slice(0,count).some(r=>r==null || r<targetRir))) return false;
 return true;
}
export function plates(target:number,bar:number,inventory:{weight:number;count:number}[]) {
 const scale=1000,goal=Math.max(0,Math.round((target-bar)*scale/2));
 const valid=inventory.filter(p=>Number.isFinite(p.weight)&&p.weight>0&&Number.isInteger(p.count)&&p.count>=2)
  .map(p=>({weight:Math.round(p.weight*scale),pairs:Math.floor(p.count/2)})).filter(p=>p.weight>0).sort((a,b)=>b.weight-a.weight);
 const limit=goal+Math.max(0,...valid.map(p=>p.weight));
 type State={counts:number[];pieces:number};
 let states=new Map<number,State>([[0,{counts:valid.map(()=>0),pieces:0}]]);
 valid.forEach((p,index)=>{
  let remaining=Math.min(p.pairs,Math.floor(limit/p.weight));
  for(let step=1;remaining>0;step*=2){
   const n=Math.min(step,remaining);remaining-=n;
   const next=new Map(states);
   for(const [sum,state] of states){
    const total=sum+n*p.weight;if(total>limit)continue;
    const old=next.get(total);if(old&&old.pieces<=state.pieces+n)continue;
    const counts=[...state.counts];counts[index]+=n;next.set(total,{counts,pieces:state.pieces+n});
   }
   if(next.size>50000)states=new Map([...next.entries()].sort((a,b)=>Math.abs(a[0]-goal)-Math.abs(b[0]-goal)).slice(0,50000));
   else states=next;
  }
 });
 let best=0;for(const [sum,state] of states){const prev=states.get(best)!;if(Math.abs(sum-goal)<Math.abs(best-goal)||(Math.abs(sum-goal)===Math.abs(best-goal)&&state.pieces<prev.pieces))best=sum;}
 const counts=states.get(best)!.counts;
 const used=valid.flatMap((p,i)=>counts[i]?[{weight:p.weight/scale,count:counts[i]}]:[]);
 const total=bar+best*2/scale;
 return {used,total,remaining:(target-total)/2};
}

