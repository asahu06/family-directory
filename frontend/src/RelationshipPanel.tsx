import {useEffect, useState} from 'react';

type Person = {id:number; name:string};
type Link = {id:number; source_id:number; target_id:number; kind:'parent'|'spouse'};
type Request = (path:string, method?:string, body?:unknown)=>Promise<any>;

export function RelationshipPanel({family, revision, request, onError}:{family:number; revision:unknown; request:Request; onError:(e:unknown)=>void}) {
 const [people,setPeople]=useState<Person[]>([]);
 const [selected,setSelected]=useState(0);
 const [relative,setRelative]=useState(0);
 const [kind,setKind]=useState<'parent'|'child'|'spouse'>('parent');
 const [links,setLinks]=useState<Link[]>([]);
 const [version,setVersion]=useState(0);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  setSelected(0); setRelative(0); setLinks([]);
  request('/families/'+family+'/people').then((rows:Person[])=>{if(active)setPeople(rows)}).catch(onError);
  return ()=>{active=false};
 },[family,revision]);
 useEffect(()=>{
  let active=true;
  setLinks([]);
  if(selected) request('/people/'+selected+'/relationships').then((rows:Link[])=>{if(active)setLinks(rows)}).catch(onError);
  return ()=>{active=false};
 },[selected,version]);
 const label=(id:number)=>people.find(p=>p.id===id)?.name || 'Member #'+id;
 function description(link:Link){
  if(link.kind==='spouse') return 'Spouse · '+label(link.source_id===selected?link.target_id:link.source_id);
  return link.source_id===selected ? 'Child · '+label(link.target_id) : 'Parent · '+label(link.source_id);
 }
 async function add(e:React.FormEvent){
  e.preventDefault();
  if(!selected||!relative||selected===relative)return;
  setBusy(true);
  try {
   await request('/relationships','POST',{
    source_id:kind==='parent'?relative:selected,
    target_id:kind==='parent'?selected:relative,
    kind:kind==='spouse'?'spouse':'parent'
   });
   setRelative(0);setVersion(v=>v+1);
  } catch(e){onError(e)} finally{setBusy(false)}
 }
 async function remove(id:number){
  if(!window.confirm('Remove this relationship?'))return;
  setBusy(true);
  try{await request('/relationships/'+id,'DELETE');setVersion(v=>v+1)}
  catch(e){onError(e)} finally{setBusy(false)}
 }
 return <section><h2>Relationships</h2>
 <label>Member <select value={selected} onChange={e=>{setSelected(Number(e.target.value));setRelative(0)}}>
 <option value={0}>Choose member</option>{people.map(p=><option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}</select></label>
 {selected>0 && <>
 <ul>{links.map(link=><li key={link.id}>{description(link)} <button disabled={busy} onClick={()=>remove(link.id)}>Remove</button></li>)}</ul>
 {!links.length && <p>No relationships listed.</p>}
 <form onSubmit={add}>
 <label>Relationship <select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
 <option value="parent">Parent</option><option value="child">Child</option><option value="spouse">Spouse</option></select></label>
 <label>Relative <select required value={relative} onChange={e=>setRelative(Number(e.target.value))}>
 <option value={0}>Choose relative</option>{people.filter(p=>p.id!==selected).map(p=><option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}</select></label>
 <button disabled={busy||!relative}>Add relationship</button></form></>}
 </section>;
}
