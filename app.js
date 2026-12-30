import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import {Coordinates,CalculationMethod,PrayerTimes,Madhab} from 'https://cdn.jsdelivr.net/npm/adhan@4.4.3/+esm';
import {SUPABASE_URL as U,SUPABASE_KEY as K} from './config.js';
const $=s=>document.querySelector(s), v=$('#v');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const load=(k,d)=>{try{return JSON.parse(localStorage[k])}catch{return d}};
const save=(k,x)=>{try{localStorage[k]=JSON.stringify(x)}catch{}};
let S={tagline:'সবার জন্য, সবসময়',ticker:true,speed:60,azan:true,volume:.8,method:'Karachi',madhab:'Hanafi'};
let channels=[{id:0,name:'TEST STREAM (placeholder)',category:'international',url:'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'}];
let heads=[{text:'ডেমো মোড: config.js এ Supabase যুক্ত করুন'}],cats=[];
let cat='',cur,hls,favs=load('favs',[]);

async function data(){
 if(!U) return;
 const db=createClient(U,K);
 const [c,h,g,s]=await Promise.all([db.from('channels').select().eq('enabled',true).order('id'),db.from('headlines').select().eq('status','published').order('sort'),db.from('categories').select().order('sort'),db.from('settings').select().single()]);
 if(c.error){$('#msg').textContent='ডেটা লোড হয়নি: '+c.error.message;return}
 channels=c.data;heads=h.data||[];cats=g.data||[];S={...S,...s.data?.data};
}
function ticker(){
 for(const box of document.querySelectorAll('.news')){
  const t=box.querySelector('.tick>div'),label=box.querySelector('b');
  box.hidden=!heads.length;
  if(label)label.hidden=!S.ticker;
  if(t?.parentElement)t.parentElement.hidden=!S.ticker;
  if(!S.ticker||!heads.length)continue;
  const one=heads.map(h=>`<span>▶ ${esc(h.text)}</span>`).join('');
  t.innerHTML=one; const n=Math.ceil(box.clientWidth/(t.scrollWidth||1))+1, half=one.repeat(n);
  t.innerHTML=half+half; t.style.animationDuration=t.scrollWidth/2/(S.speed||60)+'s';
 }
}
function render(){
 const q=$('#q').value.toLowerCase();
 const list=channels.filter(c=>(!cat||cat==='live'||c.category===cat)&&`${c.name} ${c.country||''}`.toLowerCase().includes(q));
 $('#grid').innerHTML=list.map(c=>`<article class="card ${c.id===cur?.id?'on':''}" data-id="${c.id}" tabindex="0"><em>● LIVE</em><img src="${esc(c.logo||'logo.png')}" alt="" loading="lazy"><div><span>${esc(c.name)}</span><button aria-label="Favorite">${favs.includes(c.id)?'♥':'♡'}</button></div></article>`).join('')||'<p>কোনো চ্যানেল পাওয়া যায়নি</p>';
 $('#like').textContent=(favs.includes(cur?.id)?'♥':'♡')+' লাইক';
 document.querySelectorAll('[data-cat]').forEach(b=>b.classList.toggle('on',b.dataset.cat===cat));
}
let embedFrame=null;
function getEmbedUrl(raw){
 let u;try{u=new URL(raw)}catch{return null}
 const host=u.hostname.replace(/^www\\./,'').replace(/^m\\./,'');
 if(host==='youtu.be'){
  const id=u.pathname.split('/').filter(Boolean)[0];return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&playsinline=1':null;
 }
 if(host==='youtube.com'||host==='m.youtube.com'||host==='youtube-nocookie.com'){
  let id=u.searchParams.get('v');const parts=u.pathname.split('/').filter(Boolean);
  if(!id&&['embed','shorts','live','v'].includes(parts[0]))id=parts[1];
  return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&playsinline=1':null;
 }
 if(host==='vimeo.com'||host==='player.vimeo.com'){
  const id=u.pathname.split('/').filter(Boolean).pop();
  return /^\\d+$/.test(id||'')?'https://player.vimeo.com/video/'+id+'?autoplay=1':null;
 }
 if(host.endsWith('facebook.com')||host==='fb.watch')
  return 'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(u.href)+'&show_text=0&autoplay=1';
 return null;
}
function clearEmbed(){if(embedFrame){embedFrame.remove();embedFrame=null}$('#player').classList.remove('embed-mode')}
function play(c){
 cur=c;hls?.destroy();hls=null;clearEmbed();v.hidden=false;v.pause();v.removeAttribute('src');v.load();
 $('#title').textContent=c.name;$('#msg').textContent='';$('#ql').innerHTML='<option value="-1">Auto</option>';
 const url=String(c.url||'').trim(),isHls=/\\.m3u8(?:$|[?#])/i.test(url);
 const start=()=>v.play().catch(()=>$('#msg').textContent='চালাতে ⏯ চাপুন');
 if(!url){$('#msg').textContent='ভিডিও লিংক দেওয়া নেই';render();return}
 const embed=getEmbedUrl(url);
 if(embed){
  v.hidden=true;$('#player').classList.add('embed-mode');
  embedFrame=document.createElement('iframe');embedFrame.src=embed;embedFrame.title=c.name||'ভিডিও';
  embedFrame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';embedFrame.allowFullscreen=true;
  embedFrame.referrerPolicy='strict-origin-when-cross-origin';
  $('#player').insertBefore(embedFrame,$('#player').querySelector('.mark'));
  $('#ql').disabled=true;
 }else{
  $('#ql').disabled=false;
  if(isHls&&window.Hls?.isSupported()){
   hls=new Hls();hls.loadSource(url);hls.attachMedia(v);
   hls.on(Hls.Events.MANIFEST_PARSED,()=>{hls.levels.forEach((l,i)=>$('#ql').add(new Option(l.height?l.height+'p':'Level '+(i+1),i)));start()});
   hls.on(Hls.Events.ERROR,(e,d)=>{if(d.fatal)$('#msg').textContent='এই HLS স্ট্রিম চালানো যাচ্ছে না'});
  }else if(isHls&&v.canPlayType('application/vnd.apple.mpegurl')){v.src=url;v.load();start()}
  else{v.src=url;v.load();start();if(isHls&&!v.canPlayType('application/vnd.apple.mpegurl'))$('#msg').textContent='এই ব্রাউজারে HLS চালানো সমর্থিত নয়'}
 }
 render();
}
const fav=id=>{if(id==null)return;favs=favs.includes(id)?favs.filter(x=>x!==id):[...favs,id];save('favs',favs);render()};
const pick=k=>{cat=k;render()};
const bn={'':'🏠 হোম',live:'📺 লাইভ টিভি',bangladesh:'🇧🇩 বাংলা',news:'📰 খবর',sports:'🏆 খেলা',movies:'🎬 সিনেমা',entertainment:'🎭 বিনোদন',islamic:'⭐ ধর্মীয়',music:'🎵 মিউজিক',kids:'🧸 কিডস',international:'🌍 আন্তর্জাতিক',series:'🎞 সিরিজ',events:'📅 লাইভ ইভেন্ট'};
function menus(){
 const keys=['','live',...(cats.length?cats.map(c=>c.slug):Object.keys(bn).slice(2))];
 const label=k=>bn[k]||esc(cats.find(c=>c.slug===k)?.name||k);
 $('#menuCats').innerHTML=keys.map(k=>`<button data-cat="${esc(k)}">${label(k)}</button>`).join('');
}
const menuBtn=$('#menuBtn'), mainMenu=$('#mainMenu');
menuBtn.onclick=()=>{const open=mainMenu.hidden;mainMenu.hidden=!open;menuBtn.setAttribute('aria-expanded',String(open));};
document.addEventListener('click',e=>{
 if(!e.target.closest('.menu-wrap')){mainMenu.hidden=true;menuBtn.setAttribute('aria-expanded','false')}
 const b=e.target.closest('[data-cat]'); if(b){pick(b.dataset.cat);mainMenu.hidden=true;menuBtn.setAttribute('aria-expanded','false');return;}
 const card=e.target.closest('.card'); if(!card) return;
 const c=channels.find(x=>x.id==card.dataset.id);
 if(e.target.closest('button')) fav(c.id); else {play(c);$('#player').scrollIntoView({block:'center'})}
});
$('#grid').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('.card'))e.target.click()};
$('#q').oninput=render;
$('#searchBtn').onclick=()=>{render();$('#q').focus()};
$('#like').onclick=()=>fav(cur?.id);
$('#all').onclick=()=>{$('#q').value='';pick('')};
$('#pp').onclick=()=>{if(!embedFrame)v.paused?v.play():v.pause()};
$('#mute').onclick=()=>{if(!embedFrame)v.muted=!v.muted};
$('#vol').oninput=e=>{if(!embedFrame){v.volume=e.target.value;v.muted=false}};
v.onvolumechange=()=>$('#mute').textContent=v.muted?'🔇':'🔊';
v.onplaying=()=>$('#msg').textContent='';
$('#edge').onclick=()=>{if(!embedFrame){if(hls?.liveSyncPosition)v.currentTime=hls.liveSyncPosition;v.play()}};
$('#ql').onchange=e=>{if(hls)hls.currentLevel=+e.target.value};
v.textTracks.onaddtrack=()=>$('#cc').hidden=false;
$('#cc').onclick=()=>{const t=v.textTracks[0];t.mode=t.mode==='showing'?'hidden':'showing'};
$('#fs').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#player').requestFullscreen?.()??v.webkitEnterFullscreen();

// Prayer times and Azan
const D={'শরীয়তপুর':[23.2423,90.4348],'ঢাকা':[23.8103,90.4125],'চট্টগ্রাম':[22.3569,91.7832],'রাজশাহী':[24.3745,88.6042],'খুলনা':[22.8456,89.5403],'বরিশাল':[22.701,90.3535],'সিলেট':[24.8949,91.8687],'রংপুর':[25.7439,89.2752],'ময়মনসিংহ':[24.7471,90.4203],'কুমিল্লা':[23.4607,91.1809],'ফরিদপুর':[23.607,89.8429],'মাদারীপুর':[23.1641,90.1897],'চাঁদপুর':[23.2333,90.6713],'নোয়াখালী':[22.8696,91.0995],'যশোর':[23.1664,89.2081],'বগুড়া':[24.8466,89.3773],'দিনাজপুর':[25.6217,88.6354],"কক্সবাজার":[21.4272,92.0058]};
const names={fajr:'ফজর',dhuhr:'যোহর',asr:'আসর',maghrib:'মাগরিব',isha:'এশা'};
const audio=new Audio(); let enabled=false,before=null;
let place=load('place',D['শরীয়তপুর']);
const times=day=>{const p=CalculationMethod[S.method]();p.madhab=Madhab[S.madhab];return new PrayerTimes(new Coordinates(...place),day,p)};
const fmt=d=>d.toLocaleTimeString('bn-BD',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Dhaka'});
const dhaka=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Dhaka'}));
function restore(){audio.pause();if(before!==null){v.muted=before;before=null}if($('#az').open)$('#az').close()}
async function azan(k){
 $('#azname').textContent=names[k]+' এর ওয়াক্ত';$('#az').showModal();
 if(window.Notification?.permission==='granted') navigator.serviceWorker?.ready.then(r=>r.showNotification('🕌 আজান',{body:names[k],icon:'logo.png'}));
 const src=(k==='fajr'&&S.fajrAudio)||S.audio; if(!src||!enabled) return;
 if(before===null) before=v.muted; v.muted=true;
 audio.src=src;audio.volume=S.volume;
 try{await audio.play()}catch{v.muted=before;before=null}
}
audio.onended=audio.onerror=restore;$('#stop').onclick=restore;$('#az').oncancel=restore;
// Keep the video muted while the Azan is playing
v.addEventListener('volumechange',()=>{if(before!==null&&!v.muted)v.muted=true});
function tick(){
 const now=new Date(),day=dhaka(),t=times(day);
 $('#times').innerHTML=Object.keys(names).map(k=>`<span>${names[k]}<br><b>${fmt(t[k])}</b></span>`).join('');
 let k=Object.keys(names).find(k=>t[k]>now),at=k&&t[k];
 if(!k){day.setDate(day.getDate()+1);k='fajr';at=times(day).fajr}
 const s=Math.floor((at-now)/1000);
 $('#next').textContent=`পরবর্তী: ${names[k]} — ${[s/3600,s/60%60,s%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')}`;
 for(const p in names){const key=t[p].toISOString().slice(0,10)+p;
  if(S.azan&&now>=t[p]&&now-t[p]<60000&&load('last','')!==key){save('last',key);azan(p)}}
}
$('#enable').onclick=async e=>{
 e.target.textContent='✓ আজান চালু আছে';enabled=true;
 navigator.serviceWorker?.register('sw.js');
 window.Notification?.requestPermission();
 navigator.wakeLock?.request('screen').catch(()=>{});
 if(S.audio){audio.src=S.audio;audio.muted=true;try{await audio.play();audio.pause()}catch{}audio.muted=false}
 else e.target.textContent='Admin থেকে আজান অডিও আপলোড করুন';
};
$('#district').innerHTML=Object.keys(D).map(n=>`<option>${n}</option>`).join('')+'<option hidden>আমার লোকেশন</option>';
$('#district').value=Object.keys(D).find(n=>String(D[n])===String(place))||'আমার লোকেশন';
$('#district').onchange=e=>{place=D[e.target.value];save('place',place);tick()};
$('#gps').onclick=()=>navigator.geolocation.getCurrentPosition(p=>{place=[p.coords.latitude,p.coords.longitude];save('place',place);$('#district').value='আমার লোকেশন';tick()},()=>alert('লোকেশন পাওয়া যায়নি'));

let lastShownDate='';
function updateBangladeshClock(){
 const now=new Date();
 const time=new Intl.DateTimeFormat('bn-BD',{timeZone:'Asia/Dhaka',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}).format(now);
 const date=new Intl.DateTimeFormat('bn-BD',{timeZone:'Asia/Dhaka',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
 $('#bdtime').textContent=time;
 if(date!==lastShownDate){$('#bddate').innerHTML=`<span>${esc(date)}</span><span>${esc(date)}</span>`;lastShownDate=date;}
}
updateBangladeshClock();setInterval(updateBangladeshClock,1000);

try{await data()}catch{$('#msg').textContent='ইন্টারনেট বা Supabase সংযোগ পরীক্ষা করুন'}
document.title=S.siteName||'BBO ONLINE';$('#tag').textContent=S.tagline;
if(S.logo) document.querySelectorAll('img[src="logo.png"]').forEach(i=>i.src=S.logo);
menus();ticker();render();if(channels[0])play(channels[0]);tick();setInterval(tick,1000);
// Refresh public channel and published AI/manual headlines periodically.
setInterval(async()=>{try{await data();ticker();render();}catch(e){console.warn('Background refresh failed',e)}},60000);
addEventListener('resize',ticker);
