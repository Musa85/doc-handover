(function(){
const DOTS='.....................';
const dmy=d=>d?d.split('-').reverse().join('.'):'';
const lines=h=>[`الإدارة : ${h.dept}     القسم : ${h.section}     نوع المستند : ${h.kind}     التاريخ : ${dmy(h.date)}`,
 `اسم الموظف : ${h.name}     رقم الموظف : ${h.emp}     التوقيع : ${DOTS}     التحويلة : ${h.ext}`];
const again=h=>['نموذج تسليم المستندات',h.name&&`اسم الموظف : ${h.name}`,h.emp&&`رقم الموظف : ${h.emp}`,`التاريخ : ${dmy(h.date)}`].filter(Boolean).join('     '); // أعلى الصفحات التالية، حتى تعرف الورقة إذا انفصلت
const SIGN=['استلام موظف الأرشيف',`الاسم : ${DOTS}     رقم الموظف : ${DOTS}`,`التاريخ : ${DOTS}     التوقيع : ${DOTS}`];
const COLS=['الرقم','رقم المستند','التاريخ','ملاحظة'];
const HEAD='#bfbfbf',BAND='#e9e9e9'; // سطر أبيض وسطر رمادي
// إلى 32 سندًا مجموعة واحدة، وما زاد فمجموعتان في الصفحة: اليمنى نزولًا ثم اليسرى. والتوقيع يسعه آخر صفحة دائمًا
function paginate(items){if(items.length<=32)return {G:1,pages:[items]};
  const pages=[items.slice(0,78)];for(let i=78;i<items.length;){const left=items.length-i,n=left<=90?80:90;pages.push(items.slice(i,i+n));i+=n}
  return {G:2,pages}}
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('تعذر تحميل مكتبة Excel'));document.head.append(s)});
const LOGO='logo.png';
async function logo(){if(!LOGO)return null;try{const r=await fetch(LOGO);return r.ok?await r.blob():null}catch{return null}}
async function xlsx(items,h){
  if(!window.ExcelJS) await load('vendor/exceljs.min.js');
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('تسليم المستندات',{views:[{showGridLines:false}]});
  const {G,pages}=paginate(items),two=G>1,LAST=two?'J':'E',argb=c=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+c.slice(1).toUpperCase()}});
  ws.columns=(two?[1,27,17,20,9,3,27,17,20,9]:[1,32,26,42,18]).map(width=>({width}));
  const put=(a,v,size,al='center',bold=true)=>{const c=ws.getCell(a);c.value=v;c.font={name:'Arial',size,bold};c.alignment={horizontal:al,vertical:'middle',readingOrder:'rtl',shrinkToFit:false};return c};
  [1,2,3].forEach(r=>ws.getRow(r).height=26);
  ws.mergeCells(`${two?'D':'C'}2:${two?'H':'E'}2`);put(two?'D2':'C2','نموذج تسليم المستندات',22);put(LAST+4,'الجهة المرسلة:',14,'right');ws.getRow(4).height=26;ws.getRow(7).height=15;
  lines(h).forEach((t,i)=>{const r=5+i;ws.mergeCells(`B${r}:${LAST}${r}`);put('B'+r,t,13,'right');ws.getRow(r).height=26});
  const lg=await logo();if(lg)ws.addImage(wb.addImage({buffer:await lg.arrayBuffer(),extension:'png'}),{tl:{col:1.1,row:0.2},ext:{width:150,height:94}});
  const s={style:'thin'},box={left:s,right:s,top:s,bottom:s};
  const sets=two?['JIHG','EDCB']:['EDCB'];
  for(const g of sets)[...g].forEach((c,i)=>{const x=put(c+8,two&&!i?'م':COLS[i],two?14:16);x.border=box;x.fill=argb(HEAD)});ws.getRow(8).height=36;
  let r=9,serial=0;
  pages.forEach((page,p)=>{const n=Math.ceil(page.length/G);
    page.forEach((it,k)=>{const g=sets[Math.floor(k/n)],q=r+k%n;put(g[0]+q,++serial,16);put(g[1]+q,+it.no,16).numFmt='0';put(g[2]+q,dmy(it.date)||null,14);put(g[3]+q,it.note||null,two?12:14).alignment.shrinkToFit=true;for(const c of g){const x=ws.getCell(c+q);x.border=box;if(k%n%2)x.fill=argb(BAND)}ws.getRow(q).height=22});
    r+=n;if(p<pages.length-1)ws.getRow(r-1).addPageBreak()});
  ws.getRow(r++).height=22;SIGN.forEach((t,i)=>{ws.mergeCells(`B${r}:${LAST}${r}`);put('B'+r,t,i?15:18,i?'right':'center',!i);ws.getRow(r).height=32;r++});
  Object.assign(ws.pageSetup,{paperSize:9,orientation:'portrait',...(two?{scale:62}:{fitToPage:true,fitToWidth:1,fitToHeight:1}),horizontalCentered:true,printArea:`B1:${LAST}${r-1}`,printTitlesRow:'8:8',margins:{left:.4,right:.4,top:.55,bottom:.6,header:.25,footer:.3}});
  Object.assign(ws.headerFooter,{differentFirst:true,firstFooter:'&C&P / &N',oddFooter:'&C&P / &N',oddHeader:'&R&"Arial,Bold"&11'+again(h).replace(/&/g,'&&')});
  return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
// PDF: كل صفحة ترسم كصورة، فيظهر العربي صحيحًا على أي جهاز
async function pdf(items,h){
  const W=1654,H=2339,M=90,lb=await logo(),img=lb?await createImageBitmap(lb):null;
  const {G,pages}=paginate(items),two=G>1,gap=two?30:0,gw=(W-2*M-gap*(G-1))/G,cs=two?[80,230,180,gw-490]:[180,500,340,454],heads=two?['م',...COLS.slice(1)]:COLS;
  const jpg=[];let serial=0;
  for(let p=0;p<pages.length;p++){
    const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle=x.strokeStyle='#000';x.lineWidth=2;x.direction='rtl';x.textBaseline='middle';
    const T=(t,px,py,size,al='center',b='bold',max)=>{x.font=`${b} ${size}px Arial,"Noto Sans Arabic",sans-serif`;x.textAlign=al;x.fillText(t,px,py,max)};
    let y=M;
    if(!p){if(img)x.drawImage(img,M,M-10,255,160);T('نموذج تسليم المستندات',W/2+80,y+60,52);T('الجهة المرسلة:',W-M,y+175,30,'right');lines(h).forEach((t,k)=>T(t,W-M,y+225+k*50,30,'right','bold',W-2*M));y+=320}else{T(again(h),W-M,y+5,26,'right','bold',W-2*M);y+=36}
    const top=y,n=Math.ceil(pages[p].length/G),th=two?50:58,rh=two?Math.min(56,Math.floor((H-top-th-(p===pages.length-1?235:0)-85)/n)):46;
    for(let g=0;g<G;g++){y=top;
      const row=(vals,hh,size,fill,note=size)=>{let rx=W-M-g*(gw+gap);vals.forEach((v,k)=>{rx-=cs[k];if(fill){x.fillStyle=fill;x.fillRect(rx,y,cs[k],hh);x.fillStyle='#000'}x.strokeRect(rx,y,cs[k],hh);if(v!=='')T(String(v),rx+cs[k]/2,y+hh/2+2,k===3?note:size,'center','bold',cs[k]-12)});y+=hh};
      row(heads,th,two?29:32,HEAD);pages[p].slice(g*n,(g+1)*n).forEach((it,q)=>row([++serial,it.no,dmy(it.date),it.note||''],rh,30,q%2?BAND:'',two?25:30))}
    y=top+th+n*rh;
    if(p===pages.length-1){y+=60;T(SIGN[0],W/2,y,38);T(SIGN[1],W-M,y+75,32,'right','normal');T(SIGN[2],W-M,y+145,32,'right','normal')}
    T(`صفحة ${p+1} من ${pages.length}`,W/2,H-50,26,'center','normal');
    const b=await new Promise(k=>c.toBlob(k,'image/jpeg',.88));jpg.push(new Uint8Array(await b.arrayBuffer()));c.width=0;
  }
  const enc=new TextEncoder(),parts=[],off=[];let len=0;const add=d=>{const u=typeof d==='string'?enc.encode(d):d;parts.push(u);len+=u.length};
  const obj=(n,...d)=>{off[n]=len;add(`${n} 0 obj\n`);d.forEach(add);add('\nendobj\n')};
  add('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${jpg.length}/Kids[${jpg.map((_,k)=>`${3+k*3} 0 R`).join(' ')}]>>`);
  jpg.forEach((j,k)=>{const n=3+k*3,s='q 595 0 0 842 0 0 cm /I Do Q';obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);obj(n+1,`<</Length ${s.length}>>stream\n${s}\nendstream`);obj(n+2,`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`,j,'\nendstream')});
  const xr=len;add(`xref\n0 ${off.length}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer<</Size ${off.length}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
window.Exporter={xlsx,pdf};
})();
