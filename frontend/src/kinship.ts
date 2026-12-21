export type Person = {id:number; name:string; gender:string|null; birth_date:string|null};
export type Link = {id:number; source_id:number; target_id:number; kind:string};
export type Side = 'maternal'|'paternal';

export function kinship(reference:number, people:Person[], links:Link[]) {
 const parents = (id:number)=>links.filter(l=>l.kind==='parent'&&l.target_id===id).map(l=>l.source_id);
 const spouses = (id:number)=>links.filter(l=>l.kind==='spouse'&&(l.source_id===id||l.target_id===id))
  .map(l=>l.source_id===id?l.target_id:l.source_id);
 const gender = (id:number)=>people.find(p=>p.id===id)?.gender?.toLowerCase();
 const sideOf = (id:number):Side|undefined=>gender(id)==='female'?'maternal':gender(id)==='male'?'paternal':undefined;
 function ancestors(id:number) {
  const distance=new Map<number,number>([[id,0]]);
  const queue=[id];
  for(let i=0;i<queue.length;i++){
   const p=queue[i], d=distance.get(p)!;
   if(d>=5)continue;
   for(const parent of parents(p))if(!distance.has(parent)){distance.set(parent,d+1);queue.push(parent)}
  }
  return distance;
 }
 const ref=ancestors(reference);
 const branches=parents(reference).map(p=>({side:sideOf(p), ancestors:ancestors(p)}));
 return (id:number):{relationships:string[]; sides:Side[]}=>{
  if(id===reference)return {relationships:['Self'],sides:[]};
  const other=ancestors(id);
  const common=[...ref].filter(([a])=>other.has(a)).map(([a,x])=>({a,x,y:other.get(a)!}))
   .sort((a,b)=>a.x+a.y-b.x-b.y);
  const best=common[0];
  const labels=new Set<string>();
  if(spouses(reference).includes(id))labels.add('Spouse');
  if(best){
   const {x,y}=best;
   if(x===0)labels.add(y===1?'Child':y===2?'Grandchild':'Descendant');
   else if(y===0)labels.add(x===1?'Parent':x===2?'Grandparent':'Ancestor');
   else if(x===1&&y===1)labels.add('Sibling');
   else if(x===2&&y===1)labels.add(gender(id)==='female'?'Aunt':gender(id)==='male'?'Uncle':'Parent’s sibling');
   else if(x===1&&y===2)labels.add(gender(id)==='female'?'Niece':gender(id)==='male'?'Nephew':'Sibling’s child');
   else if(x>=2&&y>=2)labels.add('Cousin');
   else if(x>2&&y===1)labels.add('Grandparent’s sibling');
   else if(x===1&&y>2)labels.add('Sibling’s descendant');
  }
  if(!labels.size)labels.add('Other / unknown');
  const sides=new Set<Side>();
  for(const branch of branches){
   if(branch.side && branch.ancestors.has(id))sides.add(branch.side);
   if(branch.side && best && best.x>=2 && [...branch.ancestors.keys()].some(a=>other.has(a)))sides.add(branch.side);
  }
  return {relationships:[...labels],sides:[...sides]};
 };
}

