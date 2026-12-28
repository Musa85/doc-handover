// منطق القراءة: بلا واجهة، حتى يمكن اختباره وحده
(function(g){
const LABEL=/[o0]cu?m\w*\s*n[o0]\s*[^\w\s]*\s*(.*)$/i;
const valid=s=>/^[1-9]\d{8,9}$/.test(s);
// labeled: الرقم بجانب Document No. loose: رقم وحيد بلا العنوان، ويكفي معه Posting Date دليلًا على المربع الصحيح
const DATE='(\\d\\d)[/:.,]? ?(\\d\\d)[/:.,]? ?(20\\d\\d)(?!\\d)',POST=new RegExp('(?:post|[o0]?sting)\\w*\\W*dat\\w*[^\\d\\n]*'+DATE,'i'),ANY=new RegExp('(?<!\\d)'+DATE);
// إذا ضاع عنوان Posting: التاريخ الثاني تحت رقم المستند هو تاريخ الترحيل، فترتيب المربع ثابت
function date(text){let m=text.match(POST);
  if(!m){const l=text.split('\n'),i=l.findIndex(x=>/[^\d](?:[1-9]\d{8,9})(?!\d)/.test(' '+x)),d=i<0?[]:l.slice(i+1,i+5).map(x=>x.match(ANY)).filter(Boolean);m=d.length===2?d[1]:null}
  if(!m)return '';const [,d,mo,y]=m,t=new Date(Date.UTC(y,mo-1,d));return t.getUTCDate()==d&&t.getUTCMonth()==mo-1?`${y}-${mo}-${d}`:''}
function parse(text){
  for(const line of text.split('\n')){
    const m=line.match(LABEL); if(!m) continue;
    const d=m[1].match(/^[^0-9A-Za-z]*(?:[lI]\s+)?(\d+)(?![\dA-Za-z])/);
    return d&&valid(d[1])?{no:d[1],labeled:true,date:date(text)}:null; // العنوان ظاهر والرقم غير واضح: ننتظر لقطة أوضح
  }
  const all=[...new Set(text.match(/(?<![\w+.,\/-])\d+(?![\w.,\/-])/g)||[])].filter(valid);
  return all.length===1?{no:all[0],labeled:false,date:date(text)}:null;
}
function sorted(items,mode){const a=[...items];return mode==='asc'?a.sort((x,y)=>x.no-y.no):mode==='desc'?a.sort((x,y)=>y.no-x.no):a}
// تنظيف اللقطة: عتبة محلية (تلغي الظل)، ثم حذف الأجزاء المتصلة الكبيرة (خطوط الجدول والرسوم)، ثم حساب الميلان
// بلا هذا يحسب tesseract مربع الجدول صورة ولا يقرأ ما بداخله
function clean(px,W,H,maxW,maxH,th=.8){ // th أعلى = يلتقط الخط الرفيع الباهت
  const N=W*H,g=new Uint8Array(N),I=new Uint32Array((W+1)*(H+1));
  for(let i=0;i<N;i++)g[i]=(px[i*4]*77+px[i*4+1]*150+px[i*4+2]*29)>>8;
  for(let y=0;y<H;y++){let s=0;for(let x=0;x<W;x++){s+=g[y*W+x];I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+s}}
  const R=Math.max(12,Math.round(W/50)),b=new Uint8Array(N);
  for(let y=0;y<H;y++){const y0=Math.max(0,y-R),y1=Math.min(H,y+R+1);for(let x=0;x<W;x++){const x0=Math.max(0,x-R),x1=Math.min(W,x+R+1),m=(I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/((x1-x0)*(y1-y0));if(g[y*W+x]<m*th)b[y*W+x]=1}}
  const q=new Int32Array(N),pts=[];
  for(let i=0;i<N;i++){if(b[i]!==1)continue;let h=0,t=0,x0=W,x1=0,y0=H,y1=0;q[t++]=i;b[i]=2;
    while(h<t){const p=q[h++],x=p%W,y=(p-x)/W;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const k=Y*W+X;if(b[k]===1){b[k]=2;q[t++]=k}}}
    const w=x1-x0+1,hh=y1-y0+1;
    if(t<8||w>maxW||hh>maxH)for(let k=0;k<t;k++)b[q[k]]=0;else if(hh>8)pts.push((x0+x1)/2,y1)}
  // الميلان: الزاوية التي تتجمع عندها قواعد الحروف في أقل عدد من الأسطر
  let best=-1,ang=0;for(let a=-12;a<=12;a+=.5){const s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180),bin=new Map();let v=0;for(let i=0;i<pts.length;i+=2){const k=Math.round((pts[i+1]*c-pts[i]*s)/4);bin.set(k,(bin.get(k)||0)+1)}for(const n of bin.values())v+=n*n;if(v>best){best=v;ang=a}}
  for(let i=0;i<N;i++){px[i*4]=px[i*4+1]=px[i*4+2]=b[i]?0:255;px[i*4+3]=255}
  return ang}
// مكان المربع في الصورة: من كلمات العناوين Document (ثلاث مرات) و Posting. يكفي سطران منها
function locate(words){
  const k=words.filter(w=>/^\W*([dp]?[o0]cum|post[il1]n)/i.test(w.text));if(k.length<2)return null;
  const h=k.map(w=>w.bbox.y1-w.bbox.y0).sort((a,b)=>a-b)[k.length>>1],xs=k.map(w=>w.bbox.x0).sort((a,b)=>a-b),x=xs[xs.length>>1];
  const c=k.filter(w=>Math.abs(w.bbox.x0-x)<h*3);if(c.length<2)return null; // عناوين المربع تحت بعضها، بخلاف Document Header في اليمين
  const y0=Math.min(...c.map(w=>w.bbox.y0)),y1=Math.max(...c.map(w=>w.bbox.y1)),post=c.some(w=>/post/i.test(w.text));
  return {x:x-h*1.5,y:y0-h*4,w:h*22,h:y1-y0+h*(post?6:11),text:h}}
// أكثر قيمة تكررت: مرتان على الأقل، وبفارق قراءتين عن أي قيمة تنافسها
function leader(list){const n={};for(const x of list)n[x]=(n[x]||0)+1;const o=Object.entries(n).sort((a,b)=>b[1]-a[1]);return o.length&&o[0][1]>=2&&o[0][1]-(o[1]?.[1]||0)>=2?o[0][0]:null}
g.Core={leader,clean,locate,parse,valid,sorted};
})(typeof window==='undefined'?globalThis:window);
