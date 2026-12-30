// المحرك (vendor) من ذاكرة الجوال دائمًا. وبقية الصفحة من الشبكة أولًا، فتصل التحديثات للزملاء وحدها، ومن الذاكرة عند انقطاع الإنترنت
const C='handover-4',CORE=['./','style.css','core.js','export.js','app.js','link.js','vendor/qrcode.js','icon.png','logo.png','manifest.json','vendor/tesseract.min.js','vendor/worker.min.js','vendor/exceljs.min.js','vendor/eng.traineddata.gz'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('handover-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
const net=q=>fetch(q).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(q,k))}return r});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(u.pathname.includes('/view/'))return e.respondWith(caches.open('pdf-view').then(c=>c.match(e.request.url)).then(r=>r||Response.redirect(registration.scope))); // ملف PDF المعروض
if(u.pathname.includes('/vendor/'))return e.respondWith(caches.match(e.request).then(h=>h||net(e.request)));
e.respondWith((async()=>{const h=await caches.match(e.request),n=net(e.request);if(!h)return n;n.catch(()=>{});return Promise.race([n.catch(()=>h),new Promise(r=>setTimeout(()=>r(h),3000))])})())});
