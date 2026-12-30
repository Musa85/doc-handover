// ربط الجوال بالكمبيوتر. المفتاح يولد في الكمبيوتر وينتقل داخل رمز QR (بعد #، فلا يصل لأي خادم)، والوسيط يمرر كلامًا مشفرًا فقط
(function(){
const RELAY=location.hostname==='musa85.github.io'?'wss://handover-link.doc-handover.workers.dev':`${location.protocol==='https:'?'wss':'ws'}://${location.host}/relay`; // خارج GitHub: وسيط التجربة المحلي
// عداد استعمال مجهول: اسم الحدث فقط، بلا معرف للجهاز ولا بيانات. كل حدث مرة في كل فتح للصفحة، وفشله لا يؤثر على شيء
const sent=new Set();window.Hit=e=>{if(sent.has(e))return;sent.add(e);let d=0;try{const t=new Date().toDateString();if(e==='open'&&localStorage.getItem('hit-day')!==t){localStorage.setItem('hit-day',t);d=1}}catch{}
  fetch(RELAY.replace(/^ws/,'http')+'/hit',{method:'POST',body:JSON.stringify({e,d,b:navigator.webdriver?1:0}),keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{})};
const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join(''),rnd=n=>crypto.getRandomValues(new Uint8Array(n)),enc=new TextEncoder(),dec=new TextDecoder();
const make=()=>({room:hex(rnd(16)),key:b64(rnd(32))}),url=p=>`${location.origin}${location.pathname}#p=${p.room}.${p.key}`;
function parse(h){const m=h.match(/^#p=([0-9a-f]{32})\.([\w-]{43})$/);return m&&{room:m[1],key:m[2]}}
// on: {state(متصل بالوسيط, الطرف الآخر موجود), msg(كائن), replaced()}
function open(role,pair,on){
  let ws,dead=false,wait=1000,ping,retry,heard=0,peer=false,chain=Promise.resolve();const other=role==='pc'?'phone':'pc';
  const key=crypto.subtle.importKey('raw',un(pair.key),'AES-GCM',false,['encrypt','decrypt']),aad=r=>enc.encode(pair.room+':'+r);
  function go(){clearTimeout(retry);if(dead||(ws&&ws.readyState<2))return;ws=new WebSocket(`${RELAY}/r/${pair.room}?role=${role}`);ws.binaryType='arraybuffer';const me=ws;
    ws.onopen=()=>{wait=1000;clearInterval(ping);heard=Date.now();ping=setInterval(()=>{if(me.readyState!==1)return;if(Date.now()-heard>45000)return me.close();me.send('ping')},20000)};
    ws.onmessage=e=>{heard=Date.now();if(typeof e.data==='string'){if(e.data.startsWith('peer:')){peer=e.data==='peer:1';on.state(true,peer)}return}
      const d=new Uint8Array(e.data);chain=chain.then(async()=>{let o;try{o=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12),additionalData:aad(other)},await key,d.slice(12))))}catch{return} // رسالة لا يفتحها المفتاح: تهمل
        on.msg(o)}).catch(()=>{})};
    ws.onclose=e=>{clearInterval(ping);if(dead)return;peer=false;on.state(false,false);if(e.code===4001){dead=true;return on.replaced()}if(!frozen)retry=setTimeout(go,wait);wait=Math.min(wait*2,15000)}}
  // الصفحة المجمدة في الخلفية تبقي اتصالها مفتوحًا فيظن الطرف الآخر أنها حية، فنقفله ونعيده عند الرجوع
  let frozen=false;const hide=()=>{frozen=true;clearTimeout(retry);ws.close()},show=()=>{if(document.hidden)return;frozen=false;wait=1000;go()};
  addEventListener('pagehide',hide);addEventListener('pageshow',show);document.addEventListener('visibilitychange',show);
  go();
  let sends=Promise.resolve(); // بالترتيب، فلا تسبق رسالة أختها أثناء التشفير
  const send1=async o=>{const iv=rnd(12),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(role)},await key,enc.encode(JSON.stringify(o))));if(ws.readyState!==1)return false;const m=new Uint8Array(12+c.length);m.set(iv);m.set(c,12);ws.send(m);return true};
  return {send(o){return sends=sends.then(()=>send1(o)).catch(()=>false)},
    get peer(){return peer},close(){dead=true;clearTimeout(retry);removeEventListener('pagehide',hide);removeEventListener('pageshow',show);document.removeEventListener('visibilitychange',show);clearInterval(ping);ws.close()}}}
window.Link={make,url,parse,open,ready:!!RELAY&&!!crypto.subtle};
})();
