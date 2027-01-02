import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import {SUPABASE_URL as U,SUPABASE_KEY as K} from './config.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
if(!U){$('#err').textContent='First add your Supabase URL and key to config.js';throw 0}
const db=createClient(U,K);
const F={
 channels:[['name','Channel / Video name'],['country','Country'],['category','Category','select'],['url','Video URL (YouTube / Facebook / Vimeo / MP4 / M3U8)','url'],['videoFile','Upload MP4 from phone (optional)','file','video/mp4'],['logo','Logo','file','image/*'],['enabled','Enabled','checkbox']],
 headlines:[['text','Headline'],['sort','Order','number'],['status','Status','select',['pending','published','rejected']]],
 categories:[['name','Name'],['slug','Short code (english, no spaces)'],['sort','Order','number']]};
const SF={
 'News ticker':[['ticker','Ticker on','checkbox'],['speed','Speed (pixels per second, 30–100)','number']],
 Azan:[['azan','Azan on','checkbox'],['volume','Volume (0 to 1)','number'],['fajrAudio','Fajr Azan audio','file','audio/*'],['dhuhrAudio','Dhuhr Azan audio','file','audio/*'],['asrAudio','Asr Azan audio','file','audio/*'],['maghribAudio','Maghrib Azan audio','file','audio/*'],['ishaAudio','Isha Azan audio','file','audio/*'],['method','Calculation method','select',['Karachi','MuslimWorldLeague','Egyptian','UmmAlQura','Dubai','Singapore','NorthAmerica']],['madhab','Asr Madhhab','select',['Hanafi','Shafi']]],
 'Logo & website':[['siteName','Website name'],['tagline','Tagline'],['logo','Website logo','file','image/*']]};
let cats=[];
const field=([k,label,type='text',opt],val)=>{
 let i=`<input name="${k}" type="${type}" ${type==='number'?'step="any"':''} value="${esc(val)}">`;
 if(type==='checkbox') i=`<input name="${k}" type="checkbox" ${val?'checked':''}>`;
 if(type==='file') i=`<input name="${k}" type="file" accept="${opt}"><small>${val?'Current file saved':''}</small>`;
 if(type==='select') i=`<select name="${k}">${(opt||cats.map(c=>c.slug)).map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
 return `<label>${label}${i}</label>`;
};
async function read(form,fields,old){
 const out={...old};
 for(const [k,,type] of fields){const el=form.elements[k];
  if(type==='checkbox') out[k]=el.checked;
  else if(type==='number') out[k]=+el.value;
  else if(type==='file'){const f=el.files[0];if(!f)continue;
   if(k==='videoFile'&&(f.type!=='video/mp4'&&!/\.mp4$/i.test(f.name)))throw new Error('শুধু MP4 ভিডিও আপলোড করুন');
   
   const path=Date.now()+'-'+f.name.replace(/[^\w.]/g,'_');
   const {error}=await db.storage.from('media').upload(path,f);if(error)throw error;
   const publicUrl=db.storage.from('media').getPublicUrl(path).data.publicUrl;
   if(k==='videoFile')out.url=publicUrl;else out[k]=publicUrl}
  else out[k]=el.value.trim();
 } return out;
}
function form(fields,val,done){
 const f=document.createElement('form');
 f.innerHTML=fields.map(x=>field(x,val[x[0]])).join('')+(fields===F.channels?'<small>ভিডিও লিংক: YouTube, Facebook, Vimeo, MP4 বা M3U8। ফোন থেকে MP4 আপলোডে Supabase-এর নির্ধারিত ফাইল-সাইজ সীমা প্রযোজ্য।</small>':'')+'<button class="red">Save</button>';
 f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;
  try{const {error}=await done(await read(f,fields,val));if(error)throw error;b.textContent='Saved ✓'}catch(x){alert(x.message)}
  b.disabled=false};
 return f;
}
async function show(tab){
 const V=$('#view');V.innerHTML=`<h2>${tab}</h2>`;
 cats=(await db.from('categories').select().order('sort')).data||[];
 if(tab==='Overview'){for(const t in F){const {count}=await db.from(t).select('*',{count:'exact',head:true});V.innerHTML+=`<p>${t}: ${count}</p>`}return}
 if(SF[tab]){const data=(await db.from('settings').select().single()).data.data;
  V.append(form(SF[tab],data,async d=>{const now=(await db.from('settings').select().single()).data.data;
   const patch=Object.fromEntries(SF[tab].map(([k])=>[k,d[k]]));Object.assign(data,d);
   return db.from('settings').update({data:{...now,...patch}}).eq('id',1)}));return}
 const rows=(await db.from(tab).select().order('id')).data||[];
 const box=document.createElement('div'),list=document.createElement('div');
 const edit=(row={enabled:true})=>{box.replaceChildren(form(F[tab],row,async d=>{
  const r=d.id?await db.from(tab).update((({id,...x})=>x)(d)).eq('id',d.id):await db.from(tab).insert(d);
  if(!r.error)show(tab);return r}));box.scrollIntoView()};
 const add=Object.assign(document.createElement('button'),{textContent:'+ Add',onclick:()=>edit()});
 const q=Object.assign(document.createElement('input'),{placeholder:'Search or filter by name, country, category',oninput:draw});
 function draw(){list.innerHTML='';for(const r of rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q.value.toLowerCase()))){
  const d=document.createElement('div');d.className='item';
  d.innerHTML=`<span>${esc(r.name||r.text)}${r.enabled===false?' (off)':''}${r.status?' ['+esc(r.status)+']':''}</span><button>Edit</button><button class="red">Delete</button>`;
  if(tab==='headlines'&&Array.isArray(r.source_urls)&&r.source_urls.length){
   const links=document.createElement('small');links.style.cssText='display:block;flex-basis:100%;overflow-wrap:anywhere';
   links.textContent='উৎস: ';
   r.source_urls.forEach((src,i)=>{try{const u=new URL(src.url);if(u.protocol!=='https:')return;const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=src.domain||u.hostname;links.append(a);if(i<r.source_urls.length-1)links.append(' · ')}catch{}});
   d.style.flexWrap='wrap';d.append(links);
  }
  const [e,x]=d.querySelectorAll('button');e.onclick=()=>edit(r);
  x.onclick=async()=>{if(!confirm('Delete?'))return;const {error}=await db.from(tab).delete().eq('id',r.id);error?alert(error.message):show(tab)};
  list.append(d)}}
 V.append(add,' ',q,box,list);draw();
}
async function enter(){
 const {data:{session}}=await db.auth.getSession();if(!session)return;
 const {data:ok}=await db.rpc('is_admin');
 if(!ok){await db.auth.signOut();$('#err').textContent='This account is not an admin';return}
 $('#login').hidden=true;$('#app').hidden=false;
 for(const t of ['Overview',...Object.keys(F),...Object.keys(SF),'Log out']){
  const b=document.createElement('button');b.textContent=t;
  b.onclick=async()=>{if(t==='Log out'){await db.auth.signOut();location.reload()}else show(t)};$('#tabs').append(b)}
 show('Overview');
}
$('#login').onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));error?$('#err').textContent=error.message:enter()};
enter();
