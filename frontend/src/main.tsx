import {kinship, type Link as KinLink} from './kinship';
import {RelationshipPanel} from './RelationshipPanel';
import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

type Family = {id:number; name:string};
type Person = {id:number; name:string; birth_date:string|null; gender:string|null};
type User = {id:number; email:string};

async function api(path:string, method='GET', body?:unknown) {
 const token = localStorage.getItem('access_token');
 const headers:Record<string,string> = token ? {'Authorization':'Bearer '+token} : {};
 let encodedBody:BodyInit|undefined;
 if (body instanceof URLSearchParams) {
  encodedBody=body;
  headers['Content-Type']='application/x-www-form-urlencoded';
 } else if (body !== undefined) {
  encodedBody=JSON.stringify(body);
  headers['Content-Type']='application/json';
 }
 const res = await fetch('/api/v1'+path,{method,headers,body:encodedBody});
 if(!res.ok) throw new Error(await res.text());
 return res.status===204 ? null : res.json();
}

function Login({onLogin}:{onLogin:(user:User)=>void}) {
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [registering,setRegistering]=useState(false);
 const [error,setError]=useState('');

 async function handleSubmit(e:React.FormEvent) {
  e.preventDefault();
  setError('');
  try {
   if (registering) {
    await api('/auth/register','POST',{email,password});
   }
   const form = new URLSearchParams({username:email,password});
   const token=await api('/auth/login','POST',form);
   localStorage.setItem('access_token',token.access_token);
   onLogin(await api('/auth/me'));
  } catch (e) {
   setError(String(e));
  }
 }

 return <main className="auth"><h1>Family Directory</h1>
 <h2>{registering?'Create account':'Sign in'}</h2>
 {error && <p role="alert" className="error">{error}</p>}
 <form onSubmit={handleSubmit}>
  <input required type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
  <input required type="password" minLength={8} maxLength={72} placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
  <button type="submit">{registering?'Register':'Sign in'}</button>
 </form>
 <button className="link" type="button" onClick={()=>{setRegistering(v=>!v);setError('')}}>
  {registering?'Already have an account? Sign in':'New account? Register'}
 </button>
 </main>;
}

function MemberRow({person, kin, onChanged, onError}:{person:Person; kin?:string; onChanged:()=>Promise<unknown>; onError:(e:unknown)=>void}) {
 const [editing,setEditing]=useState(false);
 const [name,setName]=useState(person.name);
 const [birth,setBirth]=useState(person.birth_date||'');
 const [gender,setGender]=useState(person.gender||'');
 const [busy,setBusy]=useState(false);
 function cancel(){
  setName(person.name); setBirth(person.birth_date||''); setGender(person.gender||''); setEditing(false);
 }
 async function save(e:React.FormEvent){
  e.preventDefault(); setBusy(true);
  try {
   await api('/people/'+person.id,'PUT',{name,birth_date:birth||null,gender:gender||null});
   setEditing(false); await onChanged();
  } catch(e){onError(e)} finally {setBusy(false)}
 }
 async function remove(){
  if(!window.confirm('Delete '+person.name+'? Their relationships will also be removed.')) return;
  setBusy(true);
  try {await api('/people/'+person.id,'DELETE'); await onChanged()}
  catch(e){onError(e)} finally {setBusy(false)}
 }
 return <li>{editing ? <form onSubmit={save}>
  <label>Name <input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
  <label>Birth date <input type="date" value={birth} onChange={e=>setBirth(e.target.value)}/></label>
  <label>Gender <input maxLength={40} value={gender} onChange={e=>setGender(e.target.value)}/></label>
  <button disabled={busy}>Save</button><button type="button" disabled={busy} onClick={cancel}>Cancel</button>
 </form> : <><span>{person.name} · ID {person.id}{kin && ' · '+kin}{person.birth_date && ' · '+person.birth_date}{person.gender && ' · '+person.gender}</span>
 <button disabled={busy} onClick={()=>setEditing(true)}>Edit</button><button disabled={busy} onClick={remove}>Delete</button></>}</li>;
}
function Directory({user,onLogout}:{user:User; onLogout:()=>void}) {
 const [family,setFamily]=useState<Family|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [query,setQuery]=useState('');
 const [gender,setGender]=useState('');
 const [birthYear,setBirthYear]=useState('');
 const [relationship,setRelationship]=useState('');
 const [side,setSide]=useState('');
 const [reference,setReference]=useState(0);
 const [allPeople,setAllPeople]=useState<Person[]>([]);
 const [links,setLinks]=useState<KinLink[]>([]);
 const [memberId,setMemberId]=useState('');


 const [version,setVersion]=useState(0);
 const [adding,setAdding]=useState(false);
 const [name,setName]=useState('');
 const [birth,setBirth]=useState('');
 const [newGender,setNewGender]=useState('');
 const report=(e:unknown)=>setError(String(e));
 const active=Boolean(query.trim()||gender||birthYear.trim()||relationship||memberId||side);

 useEffect(()=>{
  let current=true;
  api('/families').then((rows:Family[])=>{
   if(!current)return;
   if(rows.length===1)setFamily(rows[0]);
   else setError(rows.length===0?'No family directory is configured yet.':'Multiple directories exist. Your family assignment needs to be configured.');
  }).catch(e=>{if(current)report(e)}).finally(()=>{if(current)setLoading(false)});
  return ()=>{current=false};
 },[user.id]);

 useEffect(()=>{
  let current=true;
  if(!family)return;
  api('/families/'+family.id+'/people').then(async (rows:Person[])=>{
   const groups=await Promise.all(rows.map(p=>api('/people/'+p.id+'/relationships') as Promise<KinLink[]>));
   if(!current)return;
   setAllPeople(rows);
   setLinks([...new Map(groups.flat().map(l=>[l.id,l])).values()]);
   const saved=Number(localStorage.getItem('reference-person-'+user.id+'-'+family.id));
   const demo=rows.find(p=>p.name==='Daniel Vale');
   setReference(rows.some(p=>p.id===saved)?saved:demo?.id||0);
  }).catch(e=>{if(current)report(e)});
  return ()=>{current=false};
 },[family,version,user.id]);

 const classify=reference ? kinship(reference,allPeople,links) : null;
 const matches=active ? allPeople.filter(p=>{
  const k=classify?.(p.id);
  return (!query.trim() || p.name.toLowerCase().includes(query.trim().toLowerCase())) &&
   (!memberId || String(p.id)===memberId) &&
   (!gender || p.gender?.toLowerCase()===gender) &&
   (!birthYear || p.birth_date?.startsWith(birthYear)) &&
   (!relationship || k?.relationships.some(r=>r.toLowerCase()===relationship)) &&
   (!side || k?.sides.some(s=>s===side));
 }) : [];
 async function add(e:React.FormEvent){
  e.preventDefault();
  if(!family)return;
  try {
   await api('/families/'+family.id+'/people','POST',{name,birth_date:birth||null,gender:newGender||null});
   setName('');setBirth('');setNewGender('');setAdding(false);
   setVersion(v=>v+1);
  } catch(e){report(e)}
 }
 const changed=async()=>{setVersion(v=>v+1)};
 function clear(){setQuery('');setGender('');setBirthYear('');setRelationship('');setMemberId('');setSide('')}
 return <main className="directory">
 <header className="directory-header"><div><p className="eyebrow">Family directory</p>
 <h1>{family?.name||'Your family'}</h1><p>Signed in as {user.email}</p></div>
 <button onClick={onLogout}>Sign out</button></header>
 {error && <p role="alert" className="error">{error} <button onClick={()=>setError('')}>Dismiss</button></p>}
 {loading ? <p>Loading directory…</p> : family && <>
 <div className="storefront">
 <aside className="filters"><h2>Find a member</h2>
 <p>Reference: {allPeople.find(p=>p.id===reference)?.name || 'Set in Manage family'}</p>
 <label>Search by name<input type="search" placeholder="Enter a name" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <h3>Filters</h3>
<label>Member ID<input inputMode="numeric" placeholder="Any ID" value={memberId} onChange={e=>setMemberId(e.target.value.replace(/\D/g,''))}/></label>
 <label>Gender<select value={gender} onChange={e=>setGender(e.target.value)}>
 <option value="">Any gender</option><option value="male">Male</option><option value="female">Female</option>
 </select></label>
 <label>Relationship to you<select value={relationship} onChange={e=>setRelationship(e.target.value)}>
 <option value="">Any relationship</option>
 {['self','parent','child','spouse','sibling','aunt','uncle','cousin','grandparent','grandchild','niece','nephew'].map(r=><option key={r} value={r}>{r[0].toUpperCase()+r.slice(1)}</option>)}
 </select></label>
 <label>Family side<select value={side} onChange={e=>setSide(e.target.value)}>
 <option value="">Any side</option><option value="maternal">Maternal</option><option value="paternal">Paternal</option>
 </select></label>
 <label>Birth year<input inputMode="numeric" maxLength={4} placeholder="e.g. 1985" value={birthYear} onChange={e=>setBirthYear(e.target.value.replace(/\D/g,''))}/></label>
 <button className="secondary" onClick={clear}>Clear filters</button>
 </aside>
 <section className="results" aria-live="polite"><h2>Search results</h2>
 {!active ? <p className="empty">Enter a name or choose a filter to find family members.</p> :
 matches.length===0 ? <p className="empty">No matching members found.</p> :
 <><p>{matches.length} matching {matches.length===1?'member':'members'}</p>
 <ul className="member-list">{matches.map(p=><MemberRow key={p.id} person={p} kin={classify?.(p.id).relationships.join(', ')} onChanged={changed} onError={report}/>)}</ul></>}
 </section></div>
 <details className="management"><summary>Manage family</summary>
  <label>Reference person (your position in the tree)
 <select value={reference} onChange={e=>{
  const id=Number(e.target.value);setReference(id);
  if(family)localStorage.setItem('reference-person-'+user.id+'-'+family.id,String(id));
 }}>
 <option value={0}>Choose reference person</option>
 {allPeople.map(p=><option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}
 </select></label>
 <button onClick={()=>setVersion(v=>v+1)}>Refresh relationships</button>
 <button onClick={()=>setAdding(v=>!v)}>{adding?'Cancel':'Add member'}</button>
 {adding && <form onSubmit={add} className="member-form">
 <label>Name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Birth date<input type="date" value={birth} onChange={e=>setBirth(e.target.value)}/></label>
 <label>Gender<input maxLength={40} value={newGender} onChange={e=>setNewGender(e.target.value)}/></label>
 <button>Save member</button></form>}
 <RelationshipPanel key={family.id} family={family.id} revision={version} request={api} onError={report}/>
 </details></>}
 </main>;
}

function App(){
 const [user,setUser]=useState<User|null>(null);
 const [checking,setChecking]=useState(true);
 useEffect(()=>{
  if(!localStorage.getItem('access_token')) {setChecking(false);return;}
  api('/auth/me').then(setUser).catch(()=>{
   localStorage.removeItem('access_token');
   setUser(null);
  }).finally(()=>setChecking(false));
 },[]);
 if(checking) return <main className="auth"><p>Loading...</p></main>;
 if(!user) return <Login onLogin={setUser}/>;
 return <Directory user={user} onLogout={()=>{localStorage.removeItem('access_token');setUser(null)}}/>;
}

createRoot(document.getElementById('root')!).render(<App/>);







