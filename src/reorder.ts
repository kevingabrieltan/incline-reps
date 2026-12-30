/** Reorder without modifying the original list. */
export function moveItem<T>(items:T[],from:number,to:number):T[]{
 if(from<0||to<0||from>=items.length||to>=items.length||from===to)return items;
 const next=[...items], [item]=next.splice(from,1);next.splice(to,0,item);return next;
}
export type RowMeasure={y:number;height:number};
export function destinationFor(rows:RowMeasure[],from:number,delta:number):number{
 const origin=rows[from];if(!origin)return from;
 const center=origin.y+origin.height/2+delta;
 let to=from,best=Math.abs(delta);
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(!row)continue;
  const distance=Math.abs(center-(row.y+row.height/2));
  if(distance<best){best=distance;to=i}
 }
 return to;
}
