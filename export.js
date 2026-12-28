(function(){
const DOTS='.....................';
const dmy=d=>d?d.split('-').reverse().join('.'):'';
const lines=h=>[`الإدارة : ${h.dept}     القسم : ${h.section}     نوع المستند : ${h.kind}     التاريخ : ${dmy(h.date)}`,
 `اسم الموظف : ${h.name}     رقم الموظف : ${h.emp}     التوقيع : ${DOTS}     التحويلة : ${h.ext}`];
const again=h=>['نموذج تسليم المستندات',h.name&&`اسم الموظف : ${h.name}`,h.emp&&`رقم الموظف : ${h.emp}`,`التاريخ : ${dmy(h.date)}`].filter(Boolean).join('     '); // أعلى الصفحات التالية، حتى تعرف الورقة إذا انفصلت
const SIGN=['استلام موظف الأرشيف',`الاسم : ${DOTS}     رقم الموظف : ${DOTS}`,`التاريخ : ${DOTS}     التوقيع : ${DOTS}`];
const COLS=['الرقم','رقم المستند','التاريخ','ملاحظة'];
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('تعذر تحميل مكتبة Excel'));document.head.append(s)});
const LOGO='logo.png';
async function logo(){if(!LOGO)return null;try{const r=await fetch(LOGO);return r.ok?await r.blob():null}catch{return null}}
async function xlsx(items,h){
  if(!window.ExcelJS) await load('vendor/exceljs.min.js');
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('تسليم المستندات',{views:[{showGridLines:false}]});
  ws.columns=[{width:1},{width:32},{width:26},{width:42},{width:18}];
  const put=(a,v,size,al='center',bold=true)=>{const c=ws.getCell(a);c.value=v;c.font={name:'Arial',size,bold};c.alignment={horizontal:al,vertical:'middle',readingOrder:'rtl',shrinkToFit:false};return c};
  [1,2,3].forEach(r=>ws.getRow(r).height=26);
  ws.mergeCells('C2:E2');put('C2','نموذج تسليم المستندات',22);put('E4','الجهة المرسلة:',14,'right');
  lines(h).forEach((t,i)=>{const r=5+i;ws.mergeCells(`B${r}:E${r}`);put('B'+r,t,13,'right');ws.getRow(r).height=26});
  const lg=await logo();if(lg)ws.addImage(wb.addImage({buffer:await lg.arrayBuffer(),extension:'png'}),{tl:{col:1.1,row:0.2},ext:{width:150,height:94}});
  const s={style:'thin'},box={left:s,right:s,top:s,bottom:s};
  ['E','D','C','B'].forEach((c,i)=>{const x=put(c+8,COLS[i],16);x.border=box;x.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFBFBFBF'}}});ws.getRow(8).height=36;
  items.forEach((it,i)=>{const r=9+i;put('E'+r,i+1,16);put('D'+r,+it.no,16).numFmt='0';put('C'+r,dmy(it.date)||null,14);put('B'+r,it.note||null,14);'BCDE'.split('').forEach(c=>ws.getCell(c+r).border=box);ws.getRow(r).height=22});
  let r=10+items.length;SIGN.forEach((t,i)=>{ws.mergeCells(`B${r}:E${r}`);put('B'+r,t,i?15:18,i?'right':'center',!i);ws.getRow(r).height=32;r++});
  Object.assign(ws.pageSetup,{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,horizontalCentered:true,printArea:`B1:E${r-1}`,printTitlesRow:'8:8',margins:{left:.4,right:.4,top:.55,bottom:.6,header:.25,footer:.3}});
  Object.assign(ws.headerFooter,{differentFirst:true,firstFooter:'&C&P / &N',oddFooter:'&C&P / &N',oddHeader:'&R&"Arial,Bold"&11'+again(h).replace(/&/g,'&&')});
  return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
// PDF: كل صفحة ترسم كصورة، فيظهر العربي صحيحًا على أي جهاز
async function pdf(items,h){
  const W=1654,H=2339,M=90,RH=46,lb=await logo(),img=lb?await createImageBitmap(lb):null;
  const FIRST=38,NEXT=43,SIGN_ROWS=6,pages=[];let i=0;
  do{const n=pages.length?NEXT:FIRST;pages.push(items.slice(i,i+n));i+=n}while(i<items.length);
  if(pages.at(-1).length>(pages.length>1?NEXT:FIRST)-SIGN_ROWS)pages.push([]);
  const jpg=[];let serial=0;const cw=[180,500,340,454];
  for(let p=0;p<pages.length;p++){
    const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle=x.strokeStyle='#000';x.lineWidth=2;x.direction='rtl';x.textBaseline='middle';
    const T=(t,px,py,size,al='center',b='bold',max)=>{x.font=`${b} ${size}px Arial,"Noto Sans Arabic",sans-serif`;x.textAlign=al;x.fillText(t,px,py,max)};
    let y=M;
    if(!p){if(img)x.drawImage(img,M,M-10,255,160);T('نموذج تسليم المستندات',W/2+80,y+60,52);T('الجهة المرسلة:',W-M,y+175,30,'right');lines(h).forEach((t,k)=>T(t,W-M,y+225+k*50,30,'right','bold',W-2*M));y+=320}else{T(again(h),W-M,y+5,26,'right','bold',W-2*M);y+=36}
    if(pages[p].length||!p){const row=(vals,hh,size,fill)=>{let rx=W-M;vals.forEach((v,k)=>{rx-=cw[k];if(fill){x.fillStyle='#bfbfbf';x.fillRect(rx,y,cw[k],hh);x.fillStyle='#000'}x.strokeRect(rx,y,cw[k],hh);if(v!=='')T(String(v),rx+cw[k]/2,y+hh/2+2,size,'center','bold',cw[k]-20)});y+=hh};
      row(COLS,58,32,true);for(const it of pages[p])row([++serial,it.no,dmy(it.date),it.note||''],RH,30)}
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
