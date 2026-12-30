(function(){
const $=s=>document.querySelector(s),{parse,valid,sorted}=Core,KEY='handover-v1';
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
let st={items:[],sort:'scan',head:{dept:'المالية',section:'',kind:'',name:'',emp:'',ext:'',date:today()}};
try{const o=JSON.parse(localStorage.getItem(KEY));if(o?.items)st={...st,...o,head:{...st.head,...o.head}}}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch{ // امتلأت الذاكرة: نستغني عن الصور لا عن الأرقام
  try{localStorage.setItem(KEY,JSON.stringify({...st,items:st.items.map(({img,...r})=>r)}))}catch{say('تعذر الحفظ على الجهاز، صدر الملف الآن','err')}}}
function say(t,c=''){const s=$('#status');s.textContent=t;s.className=c}
// نقرة خفيفة للإضافة، ونقرتان أخفض نغمة للمكرر. الكتم للصوت وحده، والاهتزاز يبقى
let ac;function beep(ok){if(!st.mute)try{ac??=new AudioContext();ac.resume?.();for(const [f,d] of ok?[[880,0]]:[[392,0],[392,.14]]){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+d;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.01);g.gain.exponentialRampToValueAtTime(.0005,t+.09);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.1)}}catch{}navigator.vibrate?.(ok?60:[80,60,80])}
function mute(){const b=$('#mute');b.textContent=st.mute?'الصوت مكتوم':'كتم الصوت';b.setAttribute('aria-pressed',!!st.mute)}
// التأكيد فوق الكاميرا نفسها، لأن عين المستخدم على الورقة لا على القائمة. والقراءة مستمرة تحته
let ft;function flash(ok,no,line,t=1300){const f=$('#flash');f.querySelector('strong').textContent=ok?'✓ تمت الإضافة':'مكرر';f.querySelector('b').textContent=no;f.querySelector('span').textContent=line;f.className='on '+(ok?'ok':'dup');clearTimeout(ft);ft=setTimeout(()=>f.classList.remove('on'),t)}
function render(){
  const l=sorted(st.items,st.sort),ul=$('#list');ul.replaceChildren(...l.map((it,i)=>{const li=document.createElement('li'),b=document.createElement('button'),n=document.createElement('i'),d=document.createElement('b'),s=document.createElement('small');n.textContent=i+1;d.textContent=it.no;s.textContent=it.note||(it.date||'').split('-').reverse().join('/');b.append(n,d,s);b.onclick=()=>edit(it);b.oncontextmenu=e=>{e.preventDefault();edit(it)};li.append(b);return li}));
  $('#count').textContent=st.items.length+' مستند';$('#empty').hidden=!!l.length;$('#hint').hidden=$('#reset').hidden=!l.length;$('#sort').value=st.sort;$('#xlsx').disabled=$('#pdf').disabled=!l.length;
}
const pos=no=>sorted(st.items,st.sort).findIndex(x=>x.no===no)+1;
function add(no,img,date=''){
  if(st.items.some(x=>x.no===no)){say(`مكرر: ${no} موجود برقم ${pos(no)}`,'dup');flash(false,no,`موجود برقم ${pos(no)}`,1800);beep(false);return false}
  const it={no,img,date,note:''};st.items.push(it);emit('add',it);save();render();say(`تمت إضافة ${no}`,'ok');flash(true,no,`${date?date.split('-').reverse().join('/')+' · ':''}العدد ${st.items.length}`);beep(true);return true}
// ---- الربط بالكمبيوتر. جدول الكمبيوتر هو الأساس، والجوال مرآة له:
// الجوال يرسل عملياته، وما لم يؤكد يبقى في st.out ويعاد. والكمبيوتر يرسل جدوله كاملًا عند الاتصال وعند أي تغيير فيه.
// قائمة الجوال السابقة تحفظ في st.own وترجع بعد الفصل
let link,pair,snapT,parts;const PAIR='handover-pair',LIFE=12*36e5,uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
function emit(op,it){it.id??=uid();if(!st.phone)return mirror();(st.out??=[]).push({k:uid(),op,id:it.id,no:it.no,date:it.date||'',note:(it.note||'').slice(0,100)});flush()}
function flush(){if(link?.peer&&st.phone&&st.out?.length)link.send({ops:st.out.slice(0,20)})}
function mirror(){if(!link||st.phone)return;clearTimeout(snapT);snapT=setTimeout(snap,60)}
function snap(){if(!link?.peer||st.phone)return;const v=uid(),out=[[]];let n=0;for(const it of st.items){it.id??=uid();const r=[it.id,it.no,it.date||'',(it.note||'').slice(0,100)],z=60+r[3].length*3;if(n+z>5000){out.push([]);n=0}out.at(-1).push(r);n+=z}save();out.forEach((rows,i)=>link.send({v,i,n:out.length,rows}))}
function mirrored(m){if(m.i===0)parts=[];parts?.push(m);if(!parts||parts.length!==m.n||parts.some((p,i)=>p.v!==m.v||p.i!==i))return;
  const old=new Map(st.items.map(x=>[x.id,x])),l=parts.flatMap(p=>p.rows).map(([id,no,date,note])=>({id,no,date,note,img:old.get(id)?.no===no?old.get(id).img:undefined}));parts=null;
  for(const o of st.out){const i=l.findIndex(x=>x.id===o.id);if(o.op==='del'){if(i>=0)l.splice(i,1)}else if(i>=0)Object.assign(l[i],{no:o.no,date:o.date,note:o.note});else if(o.op==='add'&&!l.some(x=>x.no===o.no))l.push({id:o.id,no:o.no,date:o.date,note:o.note,img:old.get(o.id)?.img})}
  st.items=l;save();render()}
function banner(on,peer){const b=$('#link'),n=st.out?.length||0;b.hidden=!pair||(!st.phone&&$('#qr').open);b.classList.toggle('off',!peer);document.body.classList.toggle('linked',!!st.phone);b.querySelector('span').textContent=st.phone?(peer?(n?`يرسل للكمبيوتر… باقي ${n}`:'مرتبط، وهذا جدول الكمبيوتر'):`الكمبيوتر غير متصل${n?`، ${n} تنتظر الإرسال`:''}`):(peer?'الجوال مرتبط، صور السندات منه':on?'الجوال غير متصل':'يعيد الاتصال…')}
function connect(role,p){link?.close();pair=p;let on=false;
  link=Link.open(role,p,{state(o,peer){on=o;if(role==='pc'){$('#qrState').textContent=o?'ينتظر الجوال…':'يتصل…';if(peer){Hit('pair');snap();if($('#qr').open){$('#qr').close();say('ارتبط الجوال','ok')}}}banner(o,peer);if(peer)flush()},
    msg(m){if(role==='pc'){if(!Array.isArray(m.ops))return;const ack=m.ops.map(apply);link.send({ack});if(ack.some(a=>a.dup))snap();return}
      if(m.rows)return mirrored(m);
      const done=new Map(m.ack.map(a=>[a.k,a]));for(const x of st.out)if(done.get(x.k)?.dup&&x.op==='add'){st.items=st.items.filter(i=>i.id!==x.id);say(`${x.no} موجود في الكمبيوتر من قبل`,'dup')}
      st.out=st.out.filter(x=>!done.has(x.k));save();render();banner(true,link.peer);flush()},
    replaced(){unlink();say(role==='pc'?'فتح الربط في صفحة أخرى':'ارتبط جوال آخر بالكمبيوتر','err')}});
  banner(false,false)}
function apply({k,op,id,no,date,note}){ // على الكمبيوتر. إعادة نفس العملية لا تكررها
  if(typeof id!=='string'||typeof no!=='string'||!valid(no)||!/^(20\d\d-\d\d-\d\d)?$/.test(date)||typeof note!=='string')return {k};
  const it=st.items.find(x=>x.id===id),dup=st.items.some(x=>x.no===no&&x.id!==id);
  if(op==='del'){if(it)st.items=st.items.filter(x=>x!==it)}
  else if(dup)return {k,dup:1};
  else if(it)Object.assign(it,{no,date,note});
  else if(op==='add'){st.items.push({id,no,date,note});say(`وصل من الجوال ${no}`,'ok');beep(true)}
  save();render();return {k}}
function unlink(){link?.close();link=pair=null;sessionStorage.removeItem(PAIR);
  if(st.phone){ // ترجع قائمة الجوال السابقة، ومعها ما لم يصل للكمبيوتر حتى لا يضيع
    const wait=new Set((st.out||[]).filter(x=>x.op!=='del').map(x=>x.id)),own=st.own||[];st.items=[...own,...st.items.filter(x=>wait.has(x.id)&&!own.some(o=>o.no===x.no))]}
  st.phone=false;delete st.pair;st.out=[];st.own=[];last=null;save();render();if($('#qr').open)$('#qr').close();if($('#old').open)$('#old').close();banner()}
function joinPhone(){const p=Link.parse(location.hash);if(!p)return;history.replaceState(null,'',location.pathname+location.search);if(!Link.ready)return;
  if(st.phone&&st.pair?.room===p.room)return connect('phone',p);if(st.phone)unlink();
  const go=move=>{const old=st.items;st.own=move?[]:old;st.items=move?old:[];st.out=[];st.phone=true;st.pair={...p,t:Date.now()};last=null;if(move)for(const it of old)emit('add',it);save();render();connect('phone',p)};
  if(!st.items.length)return go(false);
  $('#old p').textContent=`فيه ${st.items.length} مستند صورتها قبل الربط. إذا بدأت بدونها تبقى محفوظة في الجوال، وترجع بعد الفصل.`;$('#oldMove').onclick=()=>{$('#old').close();go(true)};$('#oldSkip').onclick=()=>{$('#old').close();go(false)};$('#old').showModal()}
$('#pair').onclick=()=>{const p=pair||Link.make();sessionStorage.setItem(PAIR,JSON.stringify(p));const q=qrcode(0,'M');q.addData(Link.url(p));q.make();const n=q.getModuleCount(),c=document.createElement('canvas');c.width=c.height=(n+8)*8;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.width);x.fillStyle='#000';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))x.fillRect((j+4)*8,(i+4)*8,8,8);
  $('#code').replaceChildren(c);$('#qr').showModal();if(!pair)connect('pc',p);else banner(true,link.peer)};
$('#qr').onclose=()=>{if(pair&&!link?.peer)unlink();else banner(true,link?.peer)};
$('#unlink').onclick=unlink;addEventListener('hashchange',joinPhone);
// ---- OCR
let worker;const engine=()=>worker??=(async()=>{const base=new URL('vendor/',location.href).href;const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,workerBlobURL:false});return w})().catch(e=>{worker=null;throw e});
let psm;async function read(c,mode){const w=await engine();if(psm!==mode){await w.setParameters({tessedit_pageseg_mode:mode});psm=mode}return parse((await w.recognize(c)).data.text)}
function prep(c,fw,fh,th){const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height),a=Core.clean(d.data,c.width,c.height,c.width*fw,c.height*fh,th);const t=document.createElement('canvas'),o=document.createElement('canvas');for(const k of [t,o]){k.width=c.width;k.height=c.height}t.getContext('2d').putImageData(d,0,0);const y=o.getContext('2d');y.fillStyle='#fff';y.fillRect(0,0,o.width,o.height);y.translate(o.width/2,o.height/2);y.rotate(-a*Math.PI/180);y.drawImage(t,-o.width/2,-o.height/2);o.angle=a*Math.PI/180;return o}
// اللابتوب على مرحلتين: يجد كلمات العناوين في اللقطة كاملة، ثم يقص المربع وحده من الصورة الأصلية ويكبره ويقرأه
// كل محاولة بتركيبة مختلفة (اتجاه × حساسية × مقاس)، ونبدأ بالتي نجحت آخر مرة. لا تربط اثنتين منها بنفس العداد
let tries=0,hit=0;
async function find(c){const w=await engine();if(psm!=='11'){await w.setParameters({tessedit_pageseg_mode:'11'});psm='11'}
  const t=st.rot===undefined?tries>>1:tries,k0=(t+hit)%2;tries++;const small=draw(c,0,0,c.width,c.height,(t>>1)%2?1800:Math.min(c.width,1300)),p=prep(small,.2,.35,k0?.88:.8),d=(await w.recognize(p,{},{text:true,blocks:true})).data;
  const words=(d.blocks||[]).flatMap(b=>b.paragraphs.flatMap(q=>q.lines.flatMap(l=>l.words))),z=Core.locate(words);if(!z)return null;hit=k0;tries=0;
  const k=c.width/small.width;return {x:z.x*k,y:z.y*k,w:z.w*k,h:z.h*k,angle:p.angle}}
function cut(c,z){const o=document.createElement('canvas');o.width=1300;o.height=Math.round(1300*z.h/z.w);const x=o.getContext('2d'),k=1300/z.w;x.fillStyle='#ddd';x.fillRect(0,0,o.width,o.height);x.imageSmoothingQuality='high';
  x.scale(k,k);x.translate(-z.x,-z.y);x.translate(c.width/2,c.height/2);x.rotate(-z.angle);x.drawImage(c,-c.width/2,-c.height/2);return o}
function draw(src,sx,sy,sw,sh,w){const c=document.createElement('canvas');c.width=w;c.height=Math.round(w*sh/sw);const x=c.getContext('2d');x.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);return c}
const thumb=c=>draw(c,0,0,c.width,c.height,360).toDataURL('image/jpeg',.5);
// ---- الكاميرا
// اللابتوب: شاشته المنحنية ترى الورقة مقلوبة، فنجرب الاتجاهين ونثبت على الذي نجح
const desk=!matchMedia('(pointer:coarse)').matches;document.body.classList.toggle('desk',desk);let rot=desk&&st.rot?1:0;
if(desk)$('#tip').textContent='احن الشاشة ومرر السند تحت الكاميرا، أو ارفعه أمامها. يعرف مكان الرقم والتاريخ وحده، ولو كانت الورقة مقلوبة.';
const GAP=desk?2500:1200;
function turn(c){const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const x=o.getContext('2d');x.translate(c.width,c.height);x.rotate(Math.PI);x.drawImage(c,0,0);return o}
async function listCams(){const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'),s=$('#cams');s.hidden=!desk||l.length<2;s.replaceChildren(...l.map((d,i)=>new Option(d.label||'كاميرا '+(i+1),d.deviceId)));s.value=stream?.getVideoTracks()[0].getSettings().deviceId||''}
$('#cams').onchange=e=>{st.cam=e.target.value;save();stop();start()};
const v=$('#video');let stream,run=0,last=null,seen=0,zone=null,far=0,bad=0,reads=0,nos=[],dates=[],lock;
function crop(){ // نفس الإطار الظاهر على الشاشة، بعد حساب object-fit: cover
  const r=v.getBoundingClientRect(),f=$('#frame').getBoundingClientRect(),k=Math[desk?'min':'max'](r.width/v.videoWidth,r.height/v.videoHeight),ox=(v.videoWidth*k-r.width)/2,oy=(v.videoHeight*k-r.height)/2;
  const sw=f.width/k;return draw(v,(f.left-r.left+ox)/k,(f.top-r.top+oy)/k,sw,f.height/k,Math.round(desk?sw:Math.min(1300,Math.max(900,sw))))}
async function start(){
  if(!navigator.mediaDevices?.getUserMedia)return say('الكاميرا المباشرة تحتاج رابط https. استعمل «من صور»','err');
  try{ac??=new AudioContext();ac.resume()}catch{} // الجوال لا يسمح بالصوت إلا إذا بدأ من ضغطة زر
  $('#start').disabled=true;say('جاري تجهيز القارئ…');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{...(desk?st.cam&&{deviceId:{ideal:st.cam}}:{facingMode:{ideal:'environment'}}),width:{ideal:1920},height:{ideal:1080}}});v.srcObject=stream;await v.play();Hit('use');await engine()}
  catch(e){stop();return say(e.name==='NotAllowedError'?'اسمح للكاميرا من إعدادات المتصفح ثم حاول':'تعذر التشغيل: '+(e.message||e),'err')}
  listCams().catch(()=>{});v.classList.toggle('flip',!!rot);
  $('#idle').hidden=true;$('#frame').hidden=$('#stop').hidden=false;
  const t=stream.getVideoTracks()[0];$('#torch').hidden=!t.getCapabilities?.().torch;t.applyConstraints?.({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
  navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{});say(desk?'مرر السند أمام الكاميرا':'صوب على المربع العلوي يسار السند');loop(++run)}
function stop(){run++;stream?.getTracks().forEach(t=>t.stop());stream=null;lock?.release?.();$('#idle').hidden=false;$('#start').disabled=false;$('#frame').hidden=$('#stop').hidden=$('#torch').hidden=$('#cams').hidden=true;last=zone=null;nos=[];dates=[]}
// كاميرا اللابتوب: نأخذ ثلاث لقطات متقاربة ونقرأ أوضحها، فلا نضيع الوقت في لقطة مهزوزة
const TH=[.88,.8,.93]; // حساسية القراءة: تتبدل عند الفشل، وتثبت على التي نجحت مع هذه الكاميرا
function sharp(c){const s=draw(c,c.width*.15,c.height*.15,c.width*.7,c.height*.7,420),d=s.getContext('2d').getImageData(0,0,s.width,s.height).data,W=s.width*4;let t=0;for(let i=W+4;i<d.length-W-4;i+=8){const k=4*d[i+1]-d[i-3]-d[i+5]-d[i+1-W]-d[i+1+W];t+=k*k}return t}
async function best(){let b,m=-1;for(let i=0;i<3;i++){if(i)await new Promise(r=>setTimeout(r,40));if(!v.videoWidth)break;const c=crop(),s=sharp(c);if(s>m){m=s;b=c}}return b}
async function loop(id){
  while(id===run){
    if(document.hidden||$('#dlg').open||$('#miss').open||$('#old').open||!v.videoWidth){await new Promise(r=>setTimeout(r,250));continue}
    let c=desk?await best():crop();if(id!==run||!c)return;if(rot)c=turn(c);let r=null;try{if(!desk)r=await read(prep(c,.2,.35),'6');else{zone??=await find(c);if(zone){const z=cut(c,zone);r=await read(prep(z,.2,.35,TH[reads%3]),'6');if(!r?.date)reads++;if(r){c=z;far=0;bad=0}else if(++bad>=3){zone=null;bad=0;if(++far>=2)say('قرب الورقة من الكاميرا قليلًا')}}}}catch(e){stop();return say('توقف القارئ، شغل الكاميرا من جديد','err')}
    if(id!==run)return;
    if(!r){if(Date.now()-seen>GAP){last=null;nos=[];dates=[];$('#frame').className='';if(desk&&!zone)rot=st.rot===undefined?tries%2:tries%5===4?1-st.rot:st.rot}await new Promise(r=>setTimeout(r,30));continue}
    seen=Date.now();if(desk&&r.date){v.classList.toggle('flip',!!rot);if(st.rot!==rot){st.rot=rot;save()}}
    if(r.no===last){nos=[];dates=[];continue}
    nos.push(r.no);if(r.date)dates.push(r.date);
    const no=Core.leader(nos),date=Core.leader(dates); // لا ينزل الرقم دون التاريخ، وكل منهما بقراءتين متطابقتين على الأقل
    if(!no)continue;
    if(!date&&!(r.labeled&&st.items.some(x=>x.no===no))){if(nos.length>=4&&!r.date)say(`${no}: أظهر Posting Date داخل الإطار`);continue}
    nos=[];dates=[];
    last=no;$('#frame').className=add(no,thumb(c),date||'')?'ok':'dup'}
}
// ---- صور جاهزة
async function photos(files){let ok=0,dup=0,bad=[];const cam=!!stream;if(cam)stop();
  for(const [i,f] of files.entries()){say(`قراءة الصورة ${i+1} من ${files.length}…`);
    try{const b=await createImageBitmap(f),c=draw(b,0,0,b.width,b.height,Math.min(2400,Math.max(1600,b.width)));p=prep(c,.08,.08);let r=await read(p,'6');if(!r?.date)r=await read(p,'11')||r;
      if(r?.date)add(r.no,thumb(c),r.date)?ok++:dup++;else bad.push(f.name)}catch{bad.push(f.name)}}
  say(`أضيف ${ok}، مكرر ${dup}، لم يقرأ ${bad.length}`+(bad.length?': '+bad.slice(0,3).join('، '):''),bad.length?'err':'ok')}
// ---- تعديل وإدخال يدوي
const dlg=$('#dlg');let cur;
function edit(it){if(dlg.open)return;cur=it;dlg.querySelector('h2').textContent=it?'تعديل المستند':'إدخال يدوي';$('#dNo').value=it?.no||'';$('#dNote').value=it?.note||'';$('#dDate').value=it?.date||'';$('#dErr').textContent='';$('#dDel').hidden=!it;const i=dlg.querySelector('img');i.hidden=!it?.img;if(it?.img)i.src=it.img;$('#fNo').hidden=$('#fDate').hidden=$('#fNote').hidden=false;$('#dOk').textContent='حفظ';mode='edit';dlg.showModal()}
let mode='edit';
$('#dOk').onclick=()=>{
  if(mode==='reset'){window.caches?.delete('pdf-view');st.items=[];st.dateSet=false;st.head.date=today();last=null;save();fill();render();mirror();dlg.close();return say('بدأ تسليم جديد')}
  const no=$('#dNo').value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s/g,'');
  if(!valid(no))return $('#dErr').textContent='الرقم لازم يكون 9 أو 10 خانات';
  const d=st.items.find(x=>x.no===no&&x!==cur);if(d)return $('#dErr').textContent=`مكرر: موجود برقم ${pos(no)}`;
  const note=$('#dNote').value.trim(),date=$('#dDate').value;if(cur){Object.assign(cur,{no,note,date});emit('set',cur)}else{const it={no,note,date};st.items.push(it);emit('add',it);Hit('use')}save();render();dlg.close()};
$('#dDel').onclick=()=>{emit('del',cur);st.items=st.items.filter(x=>x!==cur);save();render();dlg.close();say(`حذف ${cur.no}`)};
$('#dlg form').onsubmit=e=>{if(e.submitter?.value!=='x'){e.preventDefault();$('#dOk').click()}};
$('#reset').onclick=()=>{mode='reset';dlg.querySelector('h2').textContent=`يمسح ${st.items.length} مستند من هذا الجهاز. تأكد أنك صدرت الملف.`;dlg.querySelector('img').hidden=$('#fNo').hidden=$('#fDate').hidden=$('#fNote').hidden=$('#dDel').hidden=true;$('#dErr').textContent='';$('#dOk').textContent='امسح';dlg.showModal()};
// ---- التصدير
// الكمبيوتر يعرض PDF في تبويب جديد، ومنه يطبع أو يحمل. الملف في ذاكرة الجهاز فقط ويقدمه sw.js باسمه الصحيح، وإلا فرابط blob
async function view(w,blob,name){let url;try{const u=new URL('view/'+encodeURIComponent(name),location.href.split('#')[0]).href;await caches.delete('pdf-view');await (await caches.open('pdf-view')).put(u,new Response(blob,{headers:{'Content-Type':'application/pdf','Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(name)}`}}));
  if(navigator.serviceWorker?.controller){const r=await fetch(u);if(r.ok&&r.headers.get('Content-Type')==='application/pdf')url=u}}catch{}
  w.location.replace(url||URL.createObjectURL(blob))}
async function out(kind){const b=$('#'+kind);b.disabled=true;
  const w=desk&&kind==='pdf'?window.open('about:blank'):null;if(w)try{w.document.title='تسليم المستندات';w.document.body.textContent='يجهز الملف…'}catch{} // يفتح مع الضغطة نفسها، وإلا منعه المتصفح
  try{
  const blob=await Exporter[kind](sorted(st.items,st.sort),st.head);Hit('export');const name=`تسليم المستندات ${st.head.date||today()}.${kind}`,file=new File([blob],name,{type:blob.type});
  if(w&&!w.closed){await view(w,blob,name);return say('فتح الملف في تبويب جديد، ومنه تطبع أو تحمل','ok')}
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);say('تم تجهيز الملف','ok')
}catch(e){w?.close();say('تعذر التصدير: '+e.message,'err')}finally{b.disabled=false}}
const inputs=[...document.querySelectorAll('#info input')];
// تنبيه قبل التصدير إذا بقيت خانة فارغة في بيانات النموذج
const miss=$('#miss');let want;const blank=()=>inputs.filter(i=>!i.value.trim());
function ask(kind){freshDate();const b=blank();if(!b.length)return out(kind);want=kind;miss.querySelector('p').textContent='لم تعبأ: '+b.map(i=>i.closest('label').firstChild.textContent.trim()).join('، ')+'.';miss.showModal()}
$('#xlsx').onclick=()=>ask('xlsx');$('#pdf').onclick=()=>ask('pdf');
$('#missGo').onclick=()=>{miss.close();out(want)};
$('#missFill').onclick=()=>{miss.close();$('#info').open=true;const i=blank()[0];i?.focus({preventScroll:true});i?.scrollIntoView({block:'center'})};
// تاريخ النموذج = يوم التصدير، ما لم يغيره الزميل بيده. ومسح الجدول يرجعه تلقائيًا
function freshDate(){if(st.dateSet||st.head.date===today())return;st.head.date=today();save();fill()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)freshDate()});
function fill(){inputs.forEach(i=>i.value=st.head[i.name]||'')}inputs.forEach(i=>i.oninput=()=>{st.head[i.name]=i.value;if(i.name==='date')st.dateSet=!!i.value;save()});
$('#sort').onchange=e=>{st.sort=e.target.value;save();render()};$('#start').onclick=start;$('#stop').onclick=()=>{stop();say('توقفت الكاميرا')};$('#manual').onclick=()=>edit(null);
$('#photos').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(f.length)await photos(f)};
if(Link.ready){$('#pair').hidden=!desk;let p;try{p=JSON.parse(sessionStorage.getItem(PAIR))}catch{}if(st.phone&&!(st.pair&&Date.now()-st.pair.t<LIFE))unlink();if(Link.parse(location.hash))joinPhone();else if(st.phone)connect('phone',st.pair);else if(p&&desk)connect('pc',p)}else if(st.phone)unlink();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});
let light=false;$('#torch').onclick=()=>stream?.getVideoTracks()[0].applyConstraints({advanced:[{torch:light=!light}]}).catch(()=>{});
$('#mute').onclick=()=>{st.mute=!st.mute;save();mute();if(!st.mute)beep(true)};mute();
freshDate();fill();render();if(!st.head.name)$('#info').open=true;
Hit('open');
navigator.serviceWorker?.register('sw.js').catch(()=>{});
})();
