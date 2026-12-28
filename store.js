// State lives in memory, mirrored to this browser, and synced to the person's private documents (data/users/<id>/...).
// Documents: w0..w15 words, c0..c15 review cards, set (settings), log (per day, per device). Each holds {v:{key:value}}.
const LS='mila1';
const S={w:{},c:{},set:{},log:{}};          // w[id] holds only what the person changed: {n own association, x:1 hidden, t,s,un for words they added, u last edit}
let pend={},have={},ready=false,col=null,busy=false,timer=0,DEV='d',onRemote=()=>{};
try{DEV=localStorage.milaDev||(localStorage.milaDev='d'+Math.random().toString(36).slice(2,8));const o=JSON.parse(localStorage[LS]||'null');if(o){Object.assign(S,o.S);pend=o.pend||{}}}catch{}
function keep(){try{localStorage[LS]=JSON.stringify({S,pend})}catch{}}
let keepT=0;const keepSoon=()=>{clearTimeout(keepT);keepT=setTimeout(keep,120)};
addEventListener('pagehide',keep);
const bucket=id=>parseInt(id.slice(1,4),16)%16;
function put(doc,key,val){(pend[doc]??={})[key]=val;keepSoon();clearTimeout(timer);timer=setTimeout(flush,1200)}
function saveWord(id,w){w.u=Date.now();S.w[id]=w;put('w'+bucket(id),id,w)}
function saveCard(id,c){c.u=Date.now();S.c[id]=c;put('c'+bucket(id),id,c)}
function saveSet(k,v){S.set[k]={v,u:Date.now()};put('set',k,S.set[k])}
const getSet=(k,d)=>S.set[k]?.v??d;
function saveLog(day,delta){const L=(S.log[day]??={}),m=L[DEV]={r:0,ok:0,n:0,x:0,l:0,a:0,...L[DEV]};for(const k in delta)m[k]=Math.max(0,m[k]+delta[k]);put('log','d'+day,L)}
const dayLog=day=>Object.values(S.log[day]||{}).reduce((a,x)=>{for(const k in x)a[k]=(a[k]||0)+x[k];return a},{r:0,ok:0,n:0,x:0,l:0,a:0});
async function flush(){
  if(!col||!ready||busy)return;busy=true;let fail=null;
  for(const d of Object.keys(pend)){
    const v=pend[d];delete pend[d];
    try{have[d]?await col.doc(d).update({v}):await col.doc(d).set({v});have[d]=true}
    catch(e){pend[d]={...v,...pend[d]};fail=e;break}
  }
  busy=false;keep();
  if(fail){note(fail.code==='quota_exceeded'?'אין יותר מקום לשמירה. ההתקדמות נשמרת כרגע רק בדפדפן הזה.':'השמירה לחשבון לא הצליחה כרגע. ההתקדמות שמורה בדפדפן הזה, וננסה שוב.');clearTimeout(timer);if(!['revoked','invalid_argument','quota_exceeded','not_granted'].includes(fail.code))timer=setTimeout(flush,2e4)}
  else{note('');if(Object.keys(pend).length)timer=setTimeout(flush,800)}
}
function take(d,v){
  if(d==='set'){for(const k in v)if(!S.set[k]||S.set[k].u<v[k].u)S.set[k]=v[k]}
  else if(d==='log'){for(const k in v){const L=(S.log[k.slice(1)]??={});for(const dev in v[k])if(!L[dev]||v[k][dev].x>L[dev].x)L[dev]={...v[k][dev]}}}
  else if(d[0]==='w'){for(const k in v)if(!S.w[k]||(S.w[k].u||0)<(v[k].u||0))S.w[k]={...v[k]}}
  else if(d[0]==='c'){for(const k in v)if(!S.c[k]||(S.c[k].u||0)<(v[k].u||0))S.c[k]={...v[k]}}
}
function note(t){const n=document.getElementById('note');n.textContent=t;n.hidden=!t}
// A copy of everything as text, to keep or to move to another device. Loading merges: the newer entry of each kind wins.
const exportAll=()=>JSON.stringify({mila:1,w:S.w,c:S.c,set:S.set,log:S.log});
function importAll(text){
  const o=JSON.parse(text);if(o?.mila!==1)throw Error('not a backup');
  const c={};for(const i in o.c||{})if(/^k[0-9a-f]{9}$/.test(i)&&['s','d','l','due'].every(k=>Number.isFinite(o.c[i][k])))c[i]=o.c[i];
  const w={};for(const i in o.w||{})if(/^k[0-9a-f]{9}$/.test(i))w[i]=o.w[i];
  const log={};for(const d in o.log||{})if(/^\d+$/.test(d))log['d'+d]=o.log[d];
  take('c',c);take('w',w);take('set',o.set||{});take('log',log);
  for(const i in c)put('c'+bucket(i),i,S.c[i]);for(const i in w)put('w'+bucket(i),i,S.w[i]);for(const k in o.set||{})put('set',k,S.set[k]);for(const d in log)put('log',d,S.log[d.slice(1)]);
  keep();return Object.keys(c).length}
async function connect(done){
  if(window.MILA_LOCAL){let ok=false;try{localStorage.milaTry='1';ok=localStorage.milaTry==='1'}catch{}if(!ok)note('המכשיר הזה לא מאפשר לשמור את ההתקדמות. לפני שיוצאים כדאי להעתיק גיבוי במסך "אני".');pend={};return done()}
  const local='ההתקדמות נשמרת רק בדפדפן הזה. כדי לשמור אותה לחשבון, פתחי את הדף מתוך Claude.';
  const slow=setTimeout(()=>{note('עוד לא הצלחנו להגיע לנתונים השמורים. מה שמוצג עכשיו הוא מהדפדפן הזה.');done()},1e4);
  let db=null,uid=null;
  try{[db,uid]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user').then(u=>u?.id())])}catch{}
  if(!db||!uid){clearTimeout(slow);note(local);return done()}
  col=db.collection('data/users/'+uid);
  col.onSnapshot(q=>{
    for(const c of q.docChanges())if(c.type!=='removed'){take(c.doc.id,c.doc.data()?.v||{});have[c.doc.id]=true}
    if(!q.metadata.fromCache){if(!ready){ready=true;clearTimeout(slow);note('')}flush();done()}
    keepSoon();onRemote();
  },()=>{clearTimeout(slow);col=null;note(local);done()});
}
addEventListener('online',flush);
