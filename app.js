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
  st.items.push({no,img,date,note:''});save();render();say(`تمت إضافة ${no}`,'ok');flash(true,no,`${date?date.split('-').reverse().join('/')+' · ':''}العدد ${st.items.length}`);beep(true);return true}
// ---- OCR
let worker;const engine=()=>worker??=(async()=>{const base=new URL('vendor/',location.href).href;const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,workerBlobURL:false});return w})().catch(e=>{worker=null;throw e});
let psm;async function read(c,mode){const w=await engine();if(psm!==mode){await w.setParameters({tessedit_pageseg_mode:mode});psm=mode}return parse((await w.recognize(c)).data.text)}
function prep(c,fw,fh){const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height),a=Core.clean(d.data,c.width,c.height,c.width*fw,c.height*fh);const t=document.createElement('canvas'),o=document.createElement('canvas');for(const k of [t,o]){k.width=c.width;k.height=c.height}t.getContext('2d').putImageData(d,0,0);const y=o.getContext('2d');y.fillStyle='#fff';y.fillRect(0,0,o.width,o.height);y.translate(o.width/2,o.height/2);y.rotate(-a*Math.PI/180);y.drawImage(t,-o.width/2,-o.height/2);o.angle=a*Math.PI/180;return o}
// اللابتوب على مرحلتين: يجد كلمات العناوين في اللقطة كاملة، ثم يقص المربع وحده من الصورة الأصلية ويكبره ويقرأه
let tries=0; // كل محاولتين بمقاس أكبر، للورقة البعيدة
async function find(c){const w=await engine();if(psm!=='11'){await w.setParameters({tessedit_pageseg_mode:'11'});psm='11'}
  const small=draw(c,0,0,c.width,c.height,tries++%4<2?Math.min(c.width,1300):1800),p=prep(small,.2,.35),d=(await w.recognize(p,{},{text:true,blocks:true})).data;
  const words=(d.blocks||[]).flatMap(b=>b.paragraphs.flatMap(q=>q.lines.flatMap(l=>l.words))),z=Core.locate(words);if(!z)return null;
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
const v=$('#video');let stream,run=0,last=null,seen=0,zone=null,far=0,vote=null,votes=0,dates=[],lock;
function crop(){ // نفس الإطار الظاهر على الشاشة، بعد حساب object-fit: cover
  const r=v.getBoundingClientRect(),f=$('#frame').getBoundingClientRect(),k=Math[desk?'min':'max'](r.width/v.videoWidth,r.height/v.videoHeight),ox=(v.videoWidth*k-r.width)/2,oy=(v.videoHeight*k-r.height)/2;
  const sw=f.width/k;return draw(v,(f.left-r.left+ox)/k,(f.top-r.top+oy)/k,sw,f.height/k,Math.round(desk?sw:Math.min(1300,Math.max(900,sw))))}
async function start(){
  if(!navigator.mediaDevices?.getUserMedia)return say('الكاميرا المباشرة تحتاج رابط https. استعمل «من صور»','err');
  try{ac??=new AudioContext();ac.resume()}catch{} // الجوال لا يسمح بالصوت إلا إذا بدأ من ضغطة زر
  $('#start').disabled=true;say('جاري تجهيز القارئ…');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{...(desk?st.cam&&{deviceId:{ideal:st.cam}}:{facingMode:{ideal:'environment'}}),width:{ideal:1920},height:{ideal:1080}}});v.srcObject=stream;await v.play();await engine()}
  catch(e){stop();return say(e.name==='NotAllowedError'?'اسمح للكاميرا من إعدادات المتصفح ثم حاول':'تعذر التشغيل: '+(e.message||e),'err')}
  listCams().catch(()=>{});v.classList.toggle('flip',!!rot);
  $('#idle').hidden=true;$('#frame').hidden=$('#stop').hidden=false;
  const t=stream.getVideoTracks()[0];$('#torch').hidden=!t.getCapabilities?.().torch;t.applyConstraints?.({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
  navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{});say(desk?'مرر السند أمام الكاميرا':'صوب على المربع العلوي يسار السند');loop(++run)}
function stop(){run++;stream?.getTracks().forEach(t=>t.stop());stream=null;lock?.release?.();$('#idle').hidden=false;$('#start').disabled=false;$('#frame').hidden=$('#stop').hidden=$('#torch').hidden=$('#cams').hidden=true;last=vote=zone=null}
async function loop(id){
  while(id===run){
    if(document.hidden||$('#dlg').open||$('#miss').open||!v.videoWidth){await new Promise(r=>setTimeout(r,250));continue}
    let c=crop();if(rot)c=turn(c);let r=null;try{if(!desk)r=await read(prep(c,.2,.35),'6');else{zone??=await find(c);if(zone){const z=cut(c,zone);r=await read(prep(z,.2,.35),'6');if(r){c=z;far=0}else{zone=null;if(++far>=3)say('قرب الورقة من الكاميرا قليلًا')}}}}catch(e){stop();return say('توقف القارئ، شغل الكاميرا من جديد','err')}
    if(id!==run)return;
    if(!r){if(Date.now()-seen>GAP){last=vote=null;$('#frame').className='';if(desk)rot=1-rot}await new Promise(r=>setTimeout(r,30));continue}
    seen=Date.now();if(desk&&r.date){v.classList.toggle('flip',!!rot);if(+!!st.rot!==rot){st.rot=rot;save()}}
    if(r.no===last)continue;
    if(vote!==r.no){vote=r.no;votes=0;dates=[]}votes++;if(r.date)dates.push(r.date);
    if(votes<2)continue; // الرقم والتاريخ كلاهما بقراءتين متطابقتين، ولا ينزل أحدهما دون الآخر
    const date=dates.find((d,i)=>dates.indexOf(d)!==i),dup=st.items.some(x=>x.no===r.no);
    if(!date&&!(dup&&r.labeled)){if(votes>=4&&r.labeled)say(`${r.no}: أظهر Posting Date داخل الإطار`);continue}
    last=r.no;$('#frame').className=add(r.no,thumb(c),date)?'ok':'dup'}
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
  if(mode==='reset'){st.items=[];st.dateSet=false;st.head.date=today();last=null;save();fill();render();dlg.close();return say('بدأ تسليم جديد')}
  const no=$('#dNo').value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s/g,'');
  if(!valid(no))return $('#dErr').textContent='الرقم لازم يكون 9 أو 10 خانات';
  const d=st.items.find(x=>x.no===no&&x!==cur);if(d)return $('#dErr').textContent=`مكرر: موجود برقم ${pos(no)}`;
  const note=$('#dNote').value.trim(),date=$('#dDate').value;if(cur)Object.assign(cur,{no,note,date});else st.items.push({no,note,date});save();render();dlg.close()};
$('#dDel').onclick=()=>{st.items=st.items.filter(x=>x!==cur);save();render();dlg.close();say(`حذف ${cur.no}`)};
$('#dlg form').onsubmit=e=>{if(e.submitter?.value!=='x'){e.preventDefault();$('#dOk').click()}};
$('#reset').onclick=()=>{mode='reset';dlg.querySelector('h2').textContent=`يمسح ${st.items.length} مستند من هذا الجهاز. تأكد أنك صدرت الملف.`;dlg.querySelector('img').hidden=$('#fNo').hidden=$('#fDate').hidden=$('#fNote').hidden=$('#dDel').hidden=true;$('#dErr').textContent='';$('#dOk').textContent='امسح';dlg.showModal()};
// ---- التصدير
async function out(kind){const b=$('#'+kind);b.disabled=true;try{
  const blob=await Exporter[kind](sorted(st.items,st.sort),st.head),name=`تسليم المستندات ${st.head.date||today()}.${kind}`,file=new File([blob],name,{type:blob.type});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);say('تم تجهيز الملف','ok')
}catch(e){say('تعذر التصدير: '+e.message,'err')}finally{b.disabled=false}}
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
let light=false;$('#torch').onclick=()=>stream?.getVideoTracks()[0].applyConstraints({advanced:[{torch:light=!light}]}).catch(()=>{});
$('#mute').onclick=()=>{st.mute=!st.mute;save();mute();if(!st.mute)beep(true)};mute();
freshDate();fill();render();if(!st.head.name)$('#info').open=true;
navigator.serviceWorker?.register('sw.js').catch(()=>{});
})();
