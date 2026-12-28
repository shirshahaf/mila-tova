{
const $=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg');
if(!dlg.showModal){dlg.className='old';dlg.showModal=()=>{dlg.setAttribute('open','');dlg.open=true};dlg.close=()=>{dlg.removeAttribute('open');dlg.open=false;dlg.dispatchEvent(new Event('close'))}}   // iOS before 15.4
const h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=n=>n.toLocaleString('he-IL'),count=(n,one,many)=>n===1?one:num(n)+' '+many;
const mix=a=>{a=[...a];for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a};
const any=a=>a[Math.floor(Math.random()*a.length)];
const PER=7;                                                   // new words in one lesson
const UC=[['#58c322','#439a16'],['#1899d6','#1177a8'],['#b566ea','#8c44bd'],['#f0722c','#bf5316'],['#e0559a','#ae3a73'],['#12a594','#0c7d70'],['#5b6ee1','#4050b0'],['#d99a00','#a87700'],['#e04848','#ad2f2f'],['#7a8794','#5a6570']];
const BASE=Object.fromEntries(WORDS.map(([id,t,s,un])=>[id,{id,t,s,un}]));
let view='learn',loading=true,sample=null,ses=null,game=null,tick=0,filt='left',find='',shown=40,draft={},memo=null,scrollNow=true;

/* ---------- words ---------- */
function ids(){if(memo)return memo;memo=Object.keys(BASE).filter(i=>!S.w[i]?.x);for(const i in S.w)if(S.w[i].t&&!S.w[i].x&&!BASE[i])memo.push(i);return memo}
const own={};
function W_(i){const o=S.w[i],b=BASE[i];if(!b)return o?.t?(own[i]={id:i,t:o.t,s:o.s,un:o.un||10,n:o.n}):null;b.n=o?.n;return b}
const C=i=>S.c[i]?.s?S.c[i]:undefined,today=()=>dayNo();
const strength=c=>recallP(Math.max(0,today()-dayNo(c.l)),c.s);
// A word leaves the list for good once it was recalled on NEED different days in a row (a slip starts the count again)
// and the estimate says it would still be remembered, at 90%, two weeks later. After that it is never asked again.
const NEED=3,SOLID=14,CAP=7,BUF=10;                             // CAP: longest wait before it is off; BUF: days a new word needs to get there
const off=i=>!!C(i)?.o,wins=c=>c?c.k??1:0;
function sched(i,g){
  const c=C(i),t=today(),n=review(c,g,+getSet('ret',.9),Date.now(),jitter(i)),last=c?c.kd??dayNo(c.l):null;
  n.k=g===1?0:wins(c)&&last===t?wins(c):wins(c)+1;n.kd=g===1?null:t;
  if(n.k>=NEED&&n.s>=SOLID)n.o=1;
  else{const left=toDay(goal().end)-t;n.due=Math.min(n.due,t+(left>0?clamp(Math.floor(left/Math.max(1,NEED-n.k)),1,CAP):CAP))}
  return n}
const stage=i=>!C(i)?0:off(i)?3:wins(C(i))<2?1:2,hard=i=>(C(i)?.x||0)>=3&&!off(i);
const active_=()=>ids().filter(i=>C(i)&&!off(i)),gone=()=>ids().filter(off);
const seen=()=>ids().filter(C),fresh=()=>ids().filter(i=>!C(i));
const due=()=>active_().filter(i=>C(i).due<=today()).sort((a,b)=>strength(C(a))-strength(C(b)));
const jitter=i=>(hash(i+(C(i)?.r||0))%200)/100-1;
const unitIds=u=>ids().filter(i=>W_(i).un===u);
const units=()=>[...new Set(ids().map(i=>W_(i).un))].sort((a,b)=>a-b);
function curUnit(){for(const u of units())if(unitIds(u).some(i=>!C(i)))return u;return null}

/* ---------- rewards ---------- */
const gems=()=>getSet('gems',0),addGems=n=>saveSet('gems',Math.max(0,gems()+n));
const totXP=()=>Object.keys(S.log).reduce((a,d)=>a+dayLog(d).x,0),level=x=>Math.floor(Math.sqrt(x/60))+1;
const frozen=()=>getSet('frozen',[]);
const active=d=>dayLog(d).x>0||frozen().includes(d);
function streak(){let d=today(),n=0;if(!active(d))d--;while(active(d)){if(!frozen().includes(d))n++;d--}return n}
function useFreeze(){const y=today()-1;if(!active(y)&&active(y-1)&&getSet('freeze',0)>0){saveSet('freeze',getSet('freeze',0)-1);saveSet('frozen',[...frozen(),y].slice(-60));toast('הקפאת הרצף הצילה את הרצף שלך!')}}
const daysTo=()=>{const e=getSet('exam','');if(!e)return null;const[y,m,d]=e.split('-').map(Number);return Math.round((new Date(y,m-1,d,12)-new Date().setHours(12,0,0,0))/DAY)};
// The deadline: every word learned by the end of that day. The line runs evenly from {start, base} to the last word.
const toDay=v=>{const[y,m,d]=v.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/DAY)};
const before=()=>Math.max(0,seen().length-dayLog(today()).n);           // learned up to this morning
const newGoal=end=>({end,start:today(),base:before()});
const goal=()=>getSet('goal',null)||newGoal('2027-01-31');
function plan(){const g=goal(),end=toDay(g.end),t=today(),all=ids().length,got=seen().length,done=gone().length,left=end-t+1,over=left<1;
  const n=end-g.start+1,buf=Math.min(BUF,Math.floor(n/3)),line=d=>d<g.start?0:Math.min(all,g.base+Math.ceil((all-g.base)*(d-g.start+1)/(n-buf)));   // new words stop buf days early, so the last ones can still be repeated
  const target=over?all:line(t),offTarget=over?all:line(t-buf);
  return{end,all,got,done,left,over,target,offTarget,first:g.start+buf,miss:Math.max(0,target-got),daily:over?21:Math.max(0,Math.ceil((all-before())/Math.max(1,left-buf)))}}
const perDay=()=>plan().daily;
const goalL=()=>Math.max(1,Math.ceil(perDay()/PER));
function quests(){const l=dayLog(today()),d=due().length;return[
  {k:'l',ic:'book',t:count(goalL(),'שיעור אחד','שיעורים'),v:l.l,m:goalL(),g:15},
  {k:'r',ic:'redo',t:'20 תשובות נכונות',v:l.ok,m:20,g:10},
  {k:'a',ic:'scale',t:'5 אנלוגיות נכונות',v:l.a,m:5,g:15}]}
const claimed=()=>getSet('claim'+today()%7,{d:0,k:[]}),isClaimed=k=>claimed().d===today()&&claimed().k.includes(k);
function badges(){const n=seen().length,st=gone().length,a=Object.keys(S.log).reduce((s,d)=>s+dayLog(d).a,0),s=Math.max(streak(),getSet('maxStreak',0));return[
  ['צעד ראשון','מילה ראשונה',n,1],['מתחממת','100 מילים',n,100],['חצי דרך','600 מילים',n,600],['כל המילון','כל המילים ירדו מהרשימה',st,ids().length],['שבוע מושלם','7 ימים ברצף',s,7],['חודש שלם','30 ימים ברצף',s,30],['ראש אנלוגי','50 אנלוגיות נכונות',a,50],['רשימה מתקצרת','200 מילים ירדו מהרשימה',st,200]]}

/* ---------- questions ---------- */
const same=(a,b)=>a.s.some(x=>b.s.includes(x));
function others(i,n,similar){const w=W_(i),x=strip(w.t);let p=ids().filter(o=>o!==i&&!near(w,W_(o))&&!same(w,W_(o)));
  if(p.length>260)p=mix(p).slice(0,similar?260:60);
  if(similar)p=p.map(o=>[dist(x,strip(W_(o).t))+Math.random()*1.6,o]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
  const out=[];for(const o of p){if(out.length>=n)break;if(!out.some(q=>near(W_(q),W_(o))))out.push(o)}return out}
const sense=i=>Math.floor(Math.random()*W_(i).s.length);
const canSpell=i=>/^[א-ת]{3,7}$/.test(strip(W_(i).t));
function fill(q){       // everything random about a question is fixed once, when it comes up
  if(q.ready)return q;q.ready=1;
  if(q.k==='mc'||q.k==='pick'){const c=C(q.i),d=others(q.i,3,c?c.r>1:false);q.si=sense(q.i);q.o=mix([q.i,...d]).map(o=>[o,o===q.i?q.si:sense(o)])}
  if(q.k==='spell'){const L=[...strip(W_(q.i).t)],ex=mix([...'אבגדהוזחטיכלמנסעפצקרשת'].filter(x=>!L.includes(x))).slice(0,Math.max(2,9-L.length));q.keys=mix([...L,...ex]);q.put=[]}
  if(q.k==='pairs'){q.a=mix(q.ids);q.b=mix(q.ids);q.si=Object.fromEntries(q.ids.map(i=>[i,sense(i)]));q.gone=[];q.sel=null}
  if(q.k==='ana')Object.assign(q,analogy(q.mode));
  return q;
}
const clash=(a,b)=>a===b||CONF.some(c=>c.includes(a)&&c.includes(b));
let lastRel=[];
function analogy(mode){
  const ok=k=>REL[k].p.filter(p=>W_(p[0])&&!S.w[p[0]]?.x),rel=any(Object.keys(REL).filter(k=>ok(k).length>3&&!lastRel.includes(k)));lastRel=[rel,...lastRel].slice(0,5);
  const w=p=>C(p[0])?3:1,pick=(L)=>{let t=Math.random()*L.reduce((a,p)=>a+w(p),0);for(const p of L)if((t-=w(p))<=0)return p;return L[0]};   // words already met come up more
  const stem=pick(ok(rel)),right=pick(ok(rel).filter(p=>p[0]!==stem[0]&&p[1]!==stem[1]));
  const far=mix(Object.keys(REL).filter(k=>!clash(k,rel)&&ok(k).length));
  if(mode==='rel')return{rel,stem,o:mix([rel,...far.slice(0,3)])};
  const o=[{p:right,rel}];
  if(!['opp','syn'].includes(rel)&&Math.random()<.45){const t=ok(rel).filter(p=>![stem[0],right[0]].includes(p[0])&&![stem[1],right[1]].includes(p[1]));if(t.length)o.push({p:any(t),rel,flip:1})}   // the classic trap: right link, wrong order
  for(const k of far){if(o.length>=4)break;o.push({p:pick(ok(k)),rel:k,flip:k!=='syn'&&k!=='opp'&&Math.random()<.25?1:0})}
  return{rel,stem,o:mix(o)};
}
const pairTxt=(p,f)=>f?`${h(p[1])} : ${h(W_(p[0]).t)}`:`${h(W_(p[0]).t)} : ${h(p[1])}`;
const link=(k,a,b)=>h(REL[k].s).replace('A',()=>`<b>${h(a)}</b>`).replace('B',()=>`<b>${h(b)}</b>`);

/* ---------- lessons ---------- */
function pickNew(n){const u=curUnit();if(u===null)return[];const p=mix(unitIds(u).filter(i=>!C(i))),out=[];for(const i of p){if(out.length>=n)break;if(!out.some(o=>alike(W_(i),W_(o))))out.push(i)}for(const i of p){if(out.length>=n)break;if(!out.includes(i))out.push(i)}return out}
const revKind=i=>{const r=Math.random();if(wins(C(i))>=NEED-1)return r<.3&&canSpell(i)?'spell':'recall';return r<.42?'recall':r<.6?'mc':r<.82||!canSpell(i)?'pick':'spell'};
function startLesson(kind='lesson'){
  let q=[],nw=[],old=[];
  if(kind==='lesson'){nw=pickNew(PER);old=mix(due().slice(0,7));if(!nw.length&&!old.length)return}
  if(kind==='review')old=mix(due().slice(0,18));
  if(kind==='weak')old=mix(ids().filter(hard)).slice(0,14);
  if(kind==='extra')old=mix(active_()).slice(0,14);
  if(kind==='ana')q=Array.from({length:8},(_,k)=>({k:'ana',mode:k%4===2?'rel':'pair'}));
  if(kind!=='ana'){
    const m=nw.map(i=>({i,k:'meet'})),r=old.map(i=>({i,k:revKind(i),old:1}));
    while(m.length||r.length){if(r.length)q.push(r.shift());if(m.length)q.push(m.shift());if(r.length>m.length)q.push(r.shift())}
    if(!q.length)return;
    const p=mix([...nw,...old]).filter((i,k,a)=>!a.slice(0,k).some(o=>near(W_(o),W_(i)))).slice(0,5);if(p.length>3)q.push({k:'pairs',ids:p,last:1});
    if(kind==='lesson'&&seen().length>=14)q.push({k:'ana',mode:any(['pair','rel']),last:1});
  }
  ses={v:2,kind,day:today(),q,n:0,words:[...new Set([...nw,...old])],nw:nw.length,right:0,asked:0,xp:0,combo:0,best:0,miss:[],t:Date.now(),fb:null,open:null};
  go('lesson');saveSes();Sound.play('page');
}
const cur=()=>fill(ses.q[0]);
function later(q,gap){const end=ses.q.findIndex(x=>x.last),max=end<0?ses.q.length:end;ses.q.splice(Math.min(gap,max),0,q)}
function saveSes(){try{localStorage.milaSes=JSON.stringify(ses)}catch{}}
function gain(x){ses.xp+=x;saveLog(today(),{x})}
function rate(i,g){const c=C(i),first=!c||dayNo(c.l)!==today();const k=sched(i,g);saveCard(i,k);if(k.o&&!c?.o){(ses.off??=[]).push(i);addGems(2)}saveLog(today(),!c?{r:1,ok:1,n:1}:first?{r:1,ok:g>1?1:0}:{})}
function answer(ok,{g,free}={}){     // one place that scores every kind of question
  const q=ses.q[0];ses.n++;
  if(!q.again){ses.asked++;if(ok)ses.right++}
  if(ok){ses.combo++;ses.best=Math.max(ses.best,ses.combo);gain(q.again?1:2);if(!free)Sound.play('good',ses.combo-1)}
  else{ses.combo=0;if(q.i&&!ses.miss.includes(q.i))ses.miss.push(q.i);if(!free)Sound.play('bad')}
  if(q.k==='ana'){if(ok)saveLog(today(),{a:1});return}
  if(q.k==='pairs')return;
  if(q.step==='mc'){          // first test of a new word: not yet scheduled
    if(ok)later({i:q.i,k:canSpell(q.i)&&Math.random()<.4?'spell':'recall',step:'end',slip:q.slip},6);else later({...bare0(q),slip:1},3);return}
  if(ok){const v=g||(q.slip?2:3);rate(q.i,q.slip&&v>2?2:v)}
  else{rate(q.i,1);later({i:q.i,k:'recall',again:1},4)}
}
const bare0=q=>({i:q.i,k:q.k,step:q.step});
function next(){ses.q.shift();ses.fb=null;ses.open=null;draft.assoc=null;if(!ses.q.length)finish();saveSes();render()}
function finish(){
  const b=ses.kind==='lesson'?15:10;gain(b);ses.done=1;ses.gem=ses.kind==='ana'?6:ses.right===ses.asked&&ses.asked?12:8;addGems(ses.gem);
  if(ses.kind==='lesson')saveLog(today(),{l:1});
  const s=streak();if(s>getSet('maxStreak',0))saveSet('maxStreak',s);
  if(ses.node){const d=getSet('nodes',[]);if(!d.includes(ses.node))saveSet('nodes',[...d,ses.node])}
  ses.mins=Math.max(1,Math.round((Date.now()-ses.t)/6e4));Sound.play('win');fetti();
}
function fetti(){$('#fetti').innerHTML=Array.from({length:46},()=>`<i style="left:${Math.random()*100}%;background:${any(['#58c322','#1cb0f6','#ffc800','#ff4b4b','#ce82ff','#ff9600'])};--dx:${Math.random()*160-80}px;--r:${Math.random()*900-450}deg;animation-delay:${Math.random()*.7}s"></i>`).join('');setTimeout(()=>$('#fetti').innerHTML='',3600)}

/* ---------- screens ---------- */
const T=(w)=>`<p class="w ${w.t.length>16?'long':''}">${h(w.t)}</p>`;
const defs=w=>`<ul class="defs ${w.s.length>1?'many':''}">${w.s.map(x=>`<li><span>${h(x)}</span></li>`).join('')}</ul>`;
const mine=w=>w.n?`<p class="mine">${h(w.n)}</p>`:'';
const wear=()=>getSet('wear','');
const say=(inner,mood='happy')=>`<div class="say">${fox(mood,wear())}<div class="talk">${inner}</div></div>`;
const stats=()=>`<div class="stats"><span title="ימים ברצף">${I.flame}${num(streak())}</span><span title="יהלומים">${I.gem}${num(gems())}</span><span title="נקודות היום">${I.medal}${num(dayLog(today()).x)}</span><button data-a="sound" aria-label="צלילים ואווירה">${I.sound}</button></div>`;
const PRAISE=['מעולה!','יפה מאוד!','בול!','איזה זיכרון!','נהדר!','מדויק!'];
function nodesOf(u){const n=Math.ceil(unitIds(u).length/PER),out=[];for(let k=0;k<n;k++){out.push({t:'lesson',k});if(k%3===2)out.push({t:'ana',k});if(k%5===4)out.push({t:'chest',k})}return out}
const words=n=>count(n,'מילה אחת','מילים');
const dial=(v,m,t,sub,c)=>`<div class="dial" style="--c:${c}"><svg viewBox="0 0 120 70" aria-hidden="true"><path class="bg" d="M112 62A52 52 0 0 0 8 62"/>${v?`<path class="fg" pathLength="100" stroke-dasharray="${Math.max(1,m?Math.min(100,v/m*100):100)} 200" d="M112 62A52 52 0 0 0 8 62"/>`:''}<text x="60" y="60" text-anchor="middle">${num(v)}</text></svg><h3>${t}</h3><span>${sub}</span></div>`;
function gauge(){
  const p=plan(),d=due().length,ok=!p.miss&&!d,all=p.done>=p.all,rest=p.got-p.done;
  const todo=[p.miss?count(p.miss,'מילה חדשה אחת','מילים חדשות'):'',d?count(d,'חזרה אחת','חזרות'):''].filter(Boolean).join(' ו־');
  const head=all?'כל המילים ירדו מהרשימה!':p.over?`המועד עבר, ונשארו ${words(p.all-p.done)}`:ok?'עמדת ביעד להיום!':`היום: ${todo}`;
  const sub=all?'אין יותר מה לחזור עליו. כל הכבוד!':p.over?'אפשר לבחור מועד חדש במסך "אני".':p.miss>p.daily&&p.got?`אם זה הרבה ליום אחד, ${p.daily} מילים חדשות ביום מהיום יביאו אותך לאותו מקום.`:ok&&p.got>p.target?`את לפני הקצב ב־${words(p.got-p.target)}.`:'';
  return`<section class="goal" aria-label="היעד שלי"><div class="gt"><h2>${head}</h2>${sub?`<p class="soft">${sub}</p>`:''}</div>
  <div class="dials">${dial(p.got,p.target,'למדת',`מתוך ${num(p.target)} עד היום`,p.miss?'#ff9600':'#58c322')}${dial(p.done,p.offTarget,'ירדו מהרשימה',p.offTarget?`מתוך ${num(p.offTarget)} עד היום`:`הראשונות סביב ${date(p.first)}`,p.done<p.offTarget?'#ff9600':'#58c322')}</div>
  <div class="whole"><div class="meter"><i style="width:${p.done/p.all*100}%;--c:var(--green)"></i><i style="width:${rest/p.all*100}%;--c:var(--gold)"></i></div><p><span>נשארו ברשימה ${num(p.all-p.done)}, מהן ${num(rest)} כבר בחזרות</span><span>${p.over?'':p.left===1?'היום היום האחרון':`${count(p.left,'יום אחד','ימים')} עד ${date(p.end)}, כולל היום`}</span></p></div>
  ${all?'':`<div class="row">${p.got<p.all?'<button class="b go" data-a="lesson">לשיעור הבא</button>':''}${d?'<button class="b blue" data-a="review">לחזרות</button>':''}${p.got<p.all?'<button class="b white" data-a="jump">המקום שלי במסלול</button>':''}</div>`}</section>`;
}
const views={
learn(){
  const cu=curUnit(),nodes=getSet('nodes',[]),q=quests(),open=ses&&!ses.done;
  const card=open?`<div class="due">${fox('happy',wear())}<div><h3>יש לך שיעור פתוח</h3><p class="soft">אפשר להמשיך בדיוק מאיפה שעצרת.</p><button class="b blue" data-a="resume">להמשיך</button></div></div>`
    :'';
  const path=units().map((u,ui)=>{
    const I0=unitIds(u),got=I0.filter(C).length,full=Math.ceil(I0.length/PER),lessonsDone=got===I0.length?full:Math.min(full-1,Math.floor(got/PER)),isCur=u===cu,[c1,c2]=UC[ui%UC.length];
    const all=nodesOf(u),N_len=all.length,N=all.map((n,k)=>{
      const x=Math.round(Math.sin(k*.9)*72)*(ui%2?-1:1),st=`style="--x:${x}px"`,key=u+n.t+n.k;let r;
      if(n.t==='lesson'){const dn=n.k<lessonsDone,now=isCur&&n.k===lessonsDone;r=`<div class="stop ${now?'now':''}" ${st}>${now?`<span class="bubble">${got||ui?'להמשיך':'להתחיל'}</span>`:''}<button class="node ${dn?'done':now?'on':''}" data-a="${now?'lesson':dn?'redo':'locked'}" data-u="${u}" ${now?'id="now"':''} aria-label="שיעור ${n.k+1} ביחידה ${u}${dn?', הושלם':now?'':', נעול'}">${dn?I.check:now?I.star:I.lock}</button></div>`}
      else{const can=n.k<lessonsDone,dn=nodes.includes(key);r=`<div class="stop" ${st}><button class="node ${n.t} ${n.t==='chest'?(can?'':'off'):dn?'done':can?'on':''}" data-a="${!can?'locked':n.t==='chest'?(dn?'':'chest'):'anaNode'}" data-k="${key}" aria-label="${n.t==='chest'?'תיבת אוצר':'אנלוגיות'}${can?'':', נעול'}">${n.t==='chest'?(dn?I.open:I.chest):I.scale}</button></div>`}
      return r}).join('');
    const pal=(isCur?[N_len>4?2:0]:[]).map(p=>`<div class="pal" style="top:${p*88+30}px;${(Math.sin((p+.5)*.9)*(ui%2?-1:1)>0)?'left:2%':'right:2%'}">${fox('happy',wear())}</div>`).join('');
    return`<section style="--u:${c1};--u2:${c2}"><div class="unit"><div><h2>יחידה ${u}</h2><p>${num(got)} מתוך ${num(I0.length)} מילים</p></div><button class="b" data-a="unit" data-u="${u}">המילים</button></div><div class="path">${pal}${N}</div></section>`}).join('');
  return`<div class="page"><div>${stats()}${gauge()}${card}${path}</div><aside class="side"><div class="box"><h2>המשימות להיום</h2>${q.map(x=>{const f=x.v>=x.m;return`<div class="quest" style="color:var(--gtext)">${I[x.ic]}<div style="color:var(--ink)"><b>${x.t}</b><div class="meter"><i style="width:${Math.min(100,x.v/x.m*100)}%"></i></div></div>${isClaimed(x.k)?'<span class="soft">נאסף</span>':f?`<button class="b go" data-a="claim" data-k="${x.k}">פרס</button>`:`<span class="soft">${Math.min(x.v,x.m)}/${x.m}</span>`}</div>`}).join('')}</div></aside></div>`;
},
lesson(){
  if(!ses)return views.learn();
  if(ses.done)return`<div class="lesson"><div class="end">${fox('yay',wear())}<h1>${ses.kind==='ana'?'האנלוגיות הושלמו!':ses.kind==='lesson'?'השיעור הושלם!':'החזרה הושלמה!'}</h1><div class="score"><div style="--c:#c98f00">נקודות<b>${num(ses.xp)}</b></div><div style="--c:#3f9414">דיוק<b>${ses.asked?Math.round(ses.right/ses.asked*100):100}%</b></div><div style="--c:#1487c4">יהלומים<b>${ses.gem}+</b></div></div><p>${ses.best>4?`הרצף הכי ארוך: ${ses.best} תשובות נכונות. `:''}${ses.nw?`הכרת ${count(ses.nw,'מילה חדשה אחת','מילים חדשות')}.`:''}</p>${ses.kind==='lesson'?`<p><b>${plan().miss?`עוד ${words(plan().miss)} חדשות ליעד של היום`:due().length?`נשארו להיום ${count(due().length,'חזרה אחת','חזרות')}`:'עמדת ביעד להיום!'}</b></p>`:''}${ses.off?.length?`<p class="mine"><b>${count(ses.off.length,'מילה אחת ירדה','מילים ירדו')} מהרשימה!</b><br>${ses.off.map(i=>h(W_(i).t)).join(', ')}</p>`:''}${ses.miss.length?`<p class="soft">שווה עוד מבט: ${ses.miss.slice(0,6).map(i=>h(W_(i).t)).join(', ')}</p>`:''}</div><div class="foot"><div><button class="b go wide" data-a="close2">המשך</button></div></div></div>`;
  const q=cur(),w=q.i&&W_(q.i),fb=ses.fb,left=ses.q.length,pc=Math.round(ses.n/(ses.n+left+ses.q.filter(x=>x.k==='meet').length*2)*100);
  let b='',f='';
  if(q.k==='meet'&&!ses.open){b=`<p class="fresh">מילה חדשה</p><h1>מה הפירוש, לדעתך?</h1>${say(T(w))}`;f=`<button class="b go wide" data-a="show">לא מכירה, תראו לי</button><button class="b white wide" data-a="know">אני מכירה אותה</button>`}
  else if(q.k==='meet'&&ses.open==='know'){b=`<h1>צדקת?</h1>${say(T(w))}${defs(w)}`;f=`<button class="b go wide" data-a="knew">כן, ידעתי</button><button class="b white wide" data-a="show">לא בדיוק</button>`}
  else if(q.k==='meet'){b=`<p class="fresh">מילה חדשה</p>${say(T(w))}${defs(w)}<div><label for="assoc"><b>מה היא מזכירה לך?</b></label><textarea id="assoc" rows="2" placeholder="צליל דומה, תמונה מצחיקה, מישהו שאת מכירה">${h(draft.assoc??w.n)}</textarea>${sample?'<button class="link" data-a="ideas">רעיונות מ־Claude</button>':''}<div id="ideas" class="opts"></div></div>`;f='<button class="b go wide" data-a="met">הבנתי</button>'}
  else if(q.k==='mc'){b=`<h1>מה הפירוש?</h1>${say(T(w),fb?(fb.ok?'yay':'sad'):'happy')}<div class="opts">${q.o.map(([o,s],n)=>`<button class="tile ${fb?(o===q.i?'yes':o===fb.o?'no':''):''}" data-n="${n+1}" data-a="opt" data-i="${o}" ${fb?'disabled':''}>${h(W_(o).s[s])}</button>`).join('')}</div>`}
  else if(q.k==='pick'){b=`<h1>איזו מילה מתאימה?</h1>${say(`<p style="font-size:21px">${h(w.s[q.si])}</p>`,fb?(fb.ok?'yay':'sad'):'happy')}<div class="opts">${q.o.map(([o],n)=>`<button class="tile ${fb?(o===q.i?'yes':o===fb.o?'no':''):''}" data-n="${n+1}" data-a="opt" data-i="${o}" ${fb?'disabled':''}><span class="big">${h(W_(o).t)}</span></button>`).join('')}</div>`}
  else if(q.k==='spell'){b=`<h1>הרכיבי את המילה</h1>${say(defs(w),fb?(fb.ok?'yay':'sad'):'happy')}<div class="slots">${q.put.map((k,n)=>`<button class="tile" data-a="unput" data-i="${n}" ${fb?'disabled':''}>${q.keys[k]}</button>`).join('')}</div><div class="keys">${q.keys.map((l,k)=>`<button class="tile ${q.put.includes(k)?'gone':''}" data-a="put" data-i="${k}" ${fb||q.put.includes(k)?'disabled':''}>${l}</button>`).join('')}</div>`;f=`<button class="b go wide" data-a="check" ${q.put.length?'':'disabled'}>בדיקה</button><button class="link" data-a="dunno">לא זוכרת</button>`}
  else if(q.k==='recall'){b=`<h1>${ses.open?'כמה זכרת?':q.again?'ננסה שוב. מה הפירוש?':'מה הפירוש?'}</h1>${say(T(w))}${ses.open?defs(w)+mine(w):'<p class="soft" style="text-align:center">תגידי את הפירוש לעצמך, ואז תחשפי.</p>'}`;
    const iv=g=>{const n=sched(q.i,q.slip&&g>2?2:g),k=n.due-today();return n.o?'יורדת מהרשימה': k===1?'מחר':k<45?`עוד ${k} ימים`:`עוד ${Math.round(k/30)} חודשים`};
    f=ses.open?`<div class="rate"><button class="b red" data-g="1">שכחתי<small>עוד מעט</small></button><button class="b" style="--c:#b36200;--d:#854800" data-g="2">בקושי<small>${iv(2)}</small></button><button class="b go" data-g="3">זכרתי<small>${iv(3)}</small></button><button class="b blue" data-g="4">קל<small>${iv(4)}</small></button></div>`:'<button class="b go wide" data-a="reveal">לחשוף את הפירוש</button>'}
  else if(q.k==='pairs'){const t=(i,k)=>`<button class="tile ${k} ${q.gone.includes(i)?'gone':q.bad?.[k]===i?'no':q.sel?.k===k&&q.sel.i===i?'sel':''}" data-a="pair" data-k="${k}" data-i="${i}" ${q.gone.includes(i)?'disabled':''}>${h(k==='t'?W_(i).t:W_(i).s[q.si[i]])}</button>`;b=`<h1>חברי בין הזוגות</h1><div class="two"><div>${q.a.map(i=>t(i,'t')).join('')}</div><div>${q.b.map(i=>t(i,'d')).join('')}</div></div>`}
  else if(q.k==='ana'){
    if(q.mode==='rel')b=`<h1>מה הקשר בין המילים?</h1>${say(`<p class="colon">${pairTxt(q.stem)}</p>`,fb?(fb.ok?'yay':'sad'):'happy')}<div class="opts">${q.o.map((k,n)=>`<button class="tile ${fb?(k===q.rel?'yes':k===fb.o?'no':''):''}" data-n="${n+1}" data-a="opt" data-i="${k}" ${fb?'disabled':''}><span>${link(k,strip(W_(q.stem[0]).t),q.stem[1])}</span></button>`).join('')}</div>`;
    else b=`<h1>לאיזה זוג יש אותו יחס, באותו הסדר?</h1>${say(`<p class="colon">${pairTxt(q.stem)}</p>`,fb?(fb.ok?'yay':'sad'):'happy')}<div class="opts">${q.o.map((o,n)=>`<button class="tile ${fb?(o.rel===q.rel&&!o.flip?'yes':n==fb.o?'no':''):''}" data-n="${n+1}" data-a="opt" data-i="${n}" ${fb?'disabled':''}><span class="big">${pairTxt(o.p,o.flip)}</span></button>`).join('')}</div>`;
  }
  if(fb){
    let x='';if(q.k==='ana'){const r=q.mode==='pair'&&q.o.find(o=>o.rel===q.rel&&!o.flip).p,c=q.mode==='pair'&&!fb.ok&&q.o[fb.o],ln=(k,p)=>`<p>${link(k,W_(p[0]).t,p[1])}<br><span class="soft">${h(W_(p[0]).t)}: ${h(W_(p[0]).s[p[2]])}</span></p>`;x=`<div class="why2">${ln(q.rel,q.stem)}${r?ln(q.rel,r):''}${c?(c.flip&&c.rel===q.rel?'<p>בחרת בזוג עם הקשר הנכון, אבל בסדר הפוך.</p>':`<p class="soft">בזוג שבחרת: ${link(c.rel,W_(c.p[0]).t,c.p[1])}${c.flip?', והסדר הפוך':''}</p>`):''}</div>`}
    else if(w)x=(!fb.ok||w.s.length>1||q.k!=='mc'?`<div style="color:var(--ink)"><b style="font-family:var(--word)">${h(w.t)}</b>${defs(w)}</div>`:'')+(!fb.ok?mine(w):'');
    f=`<h2>${fb.ok?I.check+fb.p:I.x+'עוד לא'}</h2>${x}<button class="b ${fb.ok?'go':'red'} wide" data-a="next">המשך</button>`}
  return`<div class="lesson"><div class="top"><button data-a="leave" aria-label="יציאה">${I.x}</button><div class="meter" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" aria-label="התקדמות בשיעור"><i style="width:${Math.max(3,pc)}%"></i></div><b>${ses.combo>2?`<span style="color:var(--gtext)">×${ses.combo}</span>`:''}</b></div><div class="ask">${b}</div>${f?`<div class="foot ${fb?(fb.ok?'ok':'bad'):''}"><div>${f}</div></div>`:''}</div>`;
},
practice(){
  const n=active_().length,d=due().length,H=ids().filter(hard).length,c=(a,ic,col,t,s,on=true)=>`<button class="tile act" data-a="${a}" ${on?'':'disabled'}><i style="--c:${col}">${I[ic]}</i><span><b>${t}</b><span class="soft">${s}</span></span></button>`;
  return`<div class="page one">${stats()}<h1>תרגול</h1><div class="grid2">${c('ana','scale','#8c44bd','אנלוגיות','כמו בפסיכומטרי, 8 שאלות')}${c('review','redo','#1487c4','חזרות להיום',d?count(d,'מילה אחת','מילים'):'סיימת להיום',d>0)}${c('extra','star','#3f9414','תרגול מעורב',n?'מילים שעוד ברשימה, בסדר אקראי':'אין עכשיו מילים לתרגל',n>0)}${c('weak','book','#c23030','המילים הקשות',H?count(H,'מילה אחת','מילים')+' ששכחת 3 פעמים':'אין כאלה כרגע',H>0)}${c('sprint','bolt','#b36200','ספרינט',n<8?'צריך 8 מילים בחזרות':`60 שניות. השיא: ${num(getSet('best',0))}`,n>=8)}${c('match','pair','#0c7d70','זוגות מהירים',n<7?'צריך 7 מילים בחזרות':getSet('fast',0)?`השיא: ${getSet('fast')} שניות`:'כמה מהר תסיימי?',n>=7)}</div></div>`;
},
words(){return`<div class="page one">${stats()}<h1>נשארו ${words(ids().length-gone().length)} ברשימה</h1><p class="soft">מילה יורדת מהרשימה אחרי שנזכרת בה בלי טעות ב־3 ימים שונים לפחות, עם מרווחים ביניהם. אחרי זה היא לא חוזרת לתרגול.</p><input id="q" type="search" style="margin-top:14px" placeholder="חיפוש מילה או פירוש" aria-label="חיפוש" value="${h(find)}"><div class="chips">${[['left','הרשימה שלי'],['0','חדשות'],['1','בתחילת הדרך'],['2','כמעט יורדות'],['hard','קשות'],['3','ירדו מהרשימה'],['all','הכול']].map(([k,t])=>`<button data-a="filt" data-k="${k}" aria-pressed="${filt===k}">${t}</button>`).join('')}<select id="un" aria-label="יחידה" style="width:auto"><option value="">כל היחידות</option>${units().map(u=>`<option value="${u}" ${draft.un==u?'selected':''}>יחידה ${u}</option>`).join('')}</select></div><div id="list">${listHtml()}</div><button class="link" data-a="add">להוסיף מילה משלי</button></div>`},
rewards(){
  const o=getSet('own',[]),w=wear(),g=gems(),B=badges();
  return`<div class="page one">${stats()}<h1>הארון של שועי</h1><p class="soft">יהלומים מקבלים על שיעורים, משימות ותיבות אוצר.</p><div class="shop">${Object.entries(WEAR).map(([k,[t,p]])=>`<div>${fox(w===k?'yay':'happy',k)}<b>${t}</b>${o.includes(k)?`<button class="b ${w===k?'white':'blue'}" data-a="wear" data-k="${k}">${w===k?'להוריד':'ללבוש'}</button>`:`<button class="b go" data-a="buy" data-k="${k}" ${g<p?'disabled':''}>${I.gem}${p}</button>`}</div>`).join('')}<div>${I.flame}<b>הקפאת רצף</b><span class="soft">שומרת על הרצף אם פספסת יום. יש לך ${getSet('freeze',0)}</span><button class="b go" data-a="freeze" ${g<50||getSet('freeze',0)>1?'disabled':''}>${I.gem}50</button></div></div>
  <h1>הישגים</h1><div class="grid2">${B.map(([t,s,v,m])=>`<div class="tile act" style="box-shadow:none"><i style="--c:${v>=m?'#fff3c4':'var(--line)'};${v>=m?'':'filter:grayscale(1)'}">${I.medal}</i><span><b>${t}</b><span class="soft">${s}</span><span class="meter" style="display:block;margin-top:6px"><i style="width:${Math.min(100,v/m*100)}%;height:100%;padding:0"></i></span></span></div>`).join('')}</div></div>`;
},
me(){
  const X=totXP(),L=level(X),lo=60*(L-1)**2,hi=60*L*L,t=today(),st=[0,0,0,0];ids().forEach(i=>st[stage(i)]++);const f=Array(14).fill(0);ids().forEach(i=>{const c=C(i);if(c&&!c.o&&c.due<t+14)f[Math.max(0,c.due-t)]++});const mx=Math.max(1,...f);
  let r=0,ok=0;for(let d=t-29;d<=t;d++){const l=dayLog(d);r+=l.r-l.n;ok+=l.ok-l.n}const left=daysTo(),P=plan();
  return`<div class="page one">${stats()}<h1>רמה ${L}</h1><div class="meter" style="margin-top:12px"><i style="width:${(X-lo)/(hi-lo)*100}%"></i></div><p class="soft" style="margin-top:6px">עוד ${num(hi-X)} נקודות לרמה ${L+1}</p>
  <div class="big4"><div><b>${num(seen().length)}</b>מילים שנלמדו</div><div><b>${num(st[3])}</b>ירדו מהרשימה</div><div><b>${r>0?Math.round(ok/r*100)+'%':'אין עדיין'}</b>זכירה בחזרות</div><div><b>${left!==null&&left>=0?num(left):num(getSet('maxStreak',0))}</b>${left!==null&&left>=0?'ימים לבחינה':'שיא הרצף'}</div></div>
  <h2>החזרות בשבועיים הקרובים</h2><div class="cols">${f.map((v,k)=>`<div class="${k?'':'now2'}">${v||''}<i style="height:${v/mx*74}%"></i><span>${new Date((t+k)*DAY+DAY/2).getUTCDate()}</span></div>`).join('')}</div>
  <h2>התוכנית שלי</h2><p class="soft" style="margin-top:6px">${P.done>=P.all?'כל המילים ירדו מהרשימה.':P.got>=P.all?'למדת את כל המילים. נשאר להמשיך בחזרות עד שכולן ירדו.':P.over?'המועד עבר. בחרי מועד חדש והקצב יחושב מחדש.':`כדי לסיים עד ${date(P.end)} צריך ${words(P.daily)} חדשות ביום, ועוד החזרות. המילים החדשות נגמרות כמה ימים לפני המועד, כדי שגם האחרונות יספיקו לחזור ולרדת מהרשימה.`}</p>
  <div class="form"><label for="goal">לסיים את כל המילים עד<input id="goal" type="date" min="${iso(today())}" value="${h(goal().end)}"><span>שינוי המועד מחשב מחדש את היעד היומי, החל מהיום.</span></label><label for="exam">תאריך הבחינה<input id="exam" type="date" data-set="exam" value="${h(getSet('exam',''))}"><span>לספירה לאחור בלבד.</span></label><label for="ret">כמה חשוב לזכור<select id="ret" data-set="ret">${[[.85,'85%, פחות חזרות'],[.9,'90%, מומלץ'],[.95,'95%, הרבה יותר חזרות']].map(([v,x])=>`<option value="${v}" ${+getSet('ret',.9)===v?'selected':''}>${x}</option>`).join('')}</select></label></div>
  <details id="bk"><summary>גיבוי והעברה בין מכשירים</summary><p>${window.MILA_LOCAL?'ההתקדמות נשמרת רק במכשיר הזה. כדאי להעתיק גיבוי מדי פעם ולשמור אותו בפתקים.':'אפשר להעתיק את כל ההתקדמות, או להביא התקדמות מהגרסה לאייפון.'}</p><div class="form" style="margin-bottom:0"><button class="b blue" data-a="copy">להעתיק גיבוי</button><label for="bkt">להדביק כאן גיבוי<textarea id="bkt" rows="3" dir="ltr"></textarea></label><button class="b white" data-a="restore">לטעון את הגיבוי</button></div></details><br>
  <details><summary>למה השיטה עובדת</summary><p><b>נזכרים במקום לקרוא שוב.</b> בחינה עצמית ופיזור לאורך זמן דורגו הכי גבוה מבין עשר שיטות לימוד. <a href="https://www.aft.org/ae/fall2013/dunlosky">Dunlosky, 2013</a></p><p><b>חזרות מתרחקות.</b> בסיכום של 48 ניסויים בלימוד שפה, רווחים ארוכים היו עדיפים במבחן מאוחר. <a href="https://eld.bl.uk/catalog/100152978253_0x000001">Kim &amp; Webb, 2022</a></p><p><b>כמה ימים שונים.</b> פריטים שנזכרו פעם אחת בשלושה מפגשים נשמרו אחרי שבוע ב־68%, לעומת 26% כשנזכרו שלוש פעמים ברצף. <a href="https://journals.sagepub.com/doi/full/10.1177/09637214221100484">Rawson &amp; Dunlosky, 2022</a></p><p><b>אסוציאציה.</b> מילת מפתח יחד עם היזכרות שיפרה את הזכירה אחרי שבוע. <a href="https://link.springer.com/10.3758/s13421-019-00936-2">Miyatsu &amp; McDaniel, 2019</a></p><p><b>תזמון אישי.</b> אלגוריתם FSRS מעריך לכל מילה מתי היא עומדת להישכח. <a href="https://expertium.github.io/Benchmark.html">Expertium</a></p></details></div>`;
},
sprint(){const g=game;if(g.over)return`<div class="lesson"><div class="end">${fox(g.rec?'yay':'happy',wear())}<h1>${g.rec?'שיא חדש! ':''}${num(g.score)} נקודות</h1><p>${num(g.ok)} נכונות מתוך ${num(g.n)}.${g.wrong.length?' המילים שטעית בהן יחזרו כבר היום.':''}</p></div><div class="foot"><div><button class="b go wide" data-a="sprint">עוד פעם</button><button class="b white wide" data-a="leave">סיום</button></div></div></div>`;
  return`<div class="lesson"><div class="top"><button data-a="leave" aria-label="יציאה">${I.x}</button><div class="meter" style="--c:#ff9600"><i id="clock" style="width:${g.t/60*100}%"></i></div><b>${num(g.score)}</b></div><div class="ask"><div class="say">${T(W_(g.i))}</div><div class="opts">${g.o.map(([o,s],n)=>`<button class="tile ${g.miss?(o===g.i?'yes':o===g.miss?'no':''):''}" data-n="${n+1}" data-a="shoot" data-i="${o}">${h(W_(o).s[s])}</button>`).join('')}</div></div></div>`},
match(){const g=game;if(g.over)return`<div class="lesson"><div class="end">${fox('yay',wear())}<h1>${g.rec?'שיא חדש! ':''}${g.t} שניות</h1></div><div class="foot"><div><button class="b go wide" data-a="match">עוד פעם</button><button class="b white wide" data-a="leave">סיום</button></div></div></div>`;
  const t=(i,k)=>`<button class="tile ${k} ${g.gone.includes(i)?'gone':g.bad?.[k]===i?'no':g.sel?.k===k&&g.sel.i===i?'sel':''}" data-a="pair" data-k="${k}" data-i="${i}" ${g.gone.includes(i)?'disabled':''}>${h(k==='t'?W_(i).t:W_(i).s[g.si[i]])}</button>`;
  return`<div class="lesson"><div class="top"><button data-a="leave" aria-label="יציאה">${I.x}</button><b id="secs" style="flex:1">${g.t}</b></div><div class="ask"><div class="two"><div>${g.a.map(i=>t(i,'t')).join('')}</div><div>${g.b.map(i=>t(i,'d')).join('')}</div></div></div></div>`}
};
function listHtml(){
  const q=strip(find),L=ids().filter(i=>(filt==='all'||(filt==='left'?!off(i):filt==='hard'?hard(i):stage(i)==filt))&&(!draft.un||W_(i).un==draft.un)&&(!q||strip(W_(i).t+' '+W_(i).s.join(' ')).includes(q))).sort((a,b)=>strip(W_(a).t).localeCompare(strip(W_(b).t),'he'));
  if(!L.length)return'<p class="soft" style="padding:24px 0">אין מילים שמתאימות לחיפוש.</p>';
  return`<ul class="list">${L.slice(0,shown).map(i=>`<li><button data-a="word" data-i="${i}"><span><b>${h(W_(i).t)}</b><span class="soft">${h(W_(i).s.join(' / '))}</span></span><span class="bars" title="${['חדשה','בתחילת הדרך','כמעט יורדת','ירדה מהרשימה'][stage(i)]}">${[1,2,3].map(k=>`<i class="${stage(i)>=k?'on':''}"></i>`).join('')}</span></button></li>`).join('')}</ul>${L.length>shown?`<button class="b white wide" style="margin-top:14px" data-a="more">עוד מילים (${num(L.length-shown)})</button>`:''}`;
}
const NAV=[['learn','home','למידה'],['practice','dumb','תרגול'],['words','list','מילים'],['rewards','chest','פרסים'],['me','me','אני']];
let lastV='';
function render(){
  document.body.classList.toggle('playing',['lesson','sprint','match'].includes(view));
  app.innerHTML=loading?'<p class="wait">רגע, טוענים את ההתקדמות שלך…</p>':views[view]();
  $('#nav').innerHTML='<div class="logo">מילה טובה</div>'+NAV.map(([k,ic,t])=>`<a href="#${k}" ${view===k?'aria-current="page"':''}>${I[ic]}${t}</a>`).join('');
  if(loading)return;
  if(lastV!==view){lastV=view;scrollTo(0,0)}
  if(view==='lesson'&&ses?.fb)$('.foot .b')?.focus({preventScroll:true});
}
function go(v){clearInterval(tick);tick=0;view=v;if(NAV.some(n=>n[0]===v)&&location.hash!=='#'+v)try{history.replaceState(null,'','#'+v)}catch{}render()}
let toastT;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3000)}

/* ---------- dialogs ---------- */
function wordDlg(i){const w=i?W_(i):null,c=i&&C(i),mineW=i&&!BASE[i];
  dlg.innerHTML=`<form data-f="word" data-i="${i||''}">${w&&!mineW?`${T(w)}${defs(w)}<p class="soft">יחידה ${w.un} במילון${!c?'. עוד לא נלמדה':off(i)?'. ירדה מהרשימה ולא תחזור לתרגול':`. נזכרת בה ב־${Math.min(NEED,wins(c))} מתוך ${NEED} ימים. החזרה הבאה: ${c.due<=today()?'היום':date(c.due)}`}</p>${i&&off(i)?`<button type="button" class="b blue" data-a="back" data-i="${i}">להחזיר לרשימה</button>`:''}`:`<h2>${i?'עריכה':'מילה משלי'}</h2><label for="wt">מילה<input id="wt" required value="${h(w?.t)}"></label><label for="wd">פירוש<textarea id="wd" rows="2" required>${h(w?.s.join('\n'))}</textarea></label>`}<label for="wn">האסוציאציה שלי<textarea id="wn" rows="2">${h(w?.n)}</textarea></label><div class="row"><button class="b go">שמירה</button><button type="button" class="b white" data-a="x">סגירה</button></div>${i?`<button type="button" class="link" data-a="hide" data-i="${i}">להוציא את המילה מהלימוד</button>`:''}</form>`;dlg.showModal()}
const date=d=>{const x=new Date(d*DAY+DAY/2);return x.getUTCDate()+'.'+(x.getUTCMonth()+1)};
const iso=d=>new Date(d*DAY+DAY/2).toISOString().slice(0,10);
const AMBS=[['','שקט'],['rain','גשם על החלון'],['waves','גלים'],['fire','אח מבוערת'],['chimes','פעמוני רוח'],['brown','רעש חום']];
function soundDlg(){dlg.innerHTML=`<form data-f="x"><h2>צלילים ואווירה</h2><p class="soft">רקע רגוע שממשיך להתנגן בזמן השיעור.</p><div class="chips" style="margin:0">${AMBS.map(([k,t])=>`<button type="button" data-a="amb" data-k="${k}" aria-pressed="${getSet('amb','')===k}">${t}</button>`).join('')}</div><label for="vol">עוצמה<input id="vol" type="range" min="0" max="1" step=".05" value="${getSet('vol',.6)}"></label><div class="chips" style="margin:0"><button type="button" data-a="sfx" aria-pressed="${getSet('sfx','1')!=='0'}">צלילי נגיעה ותשובות</button></div><p class="soft">באייפון, אם לא שומעים כלום, כדאי לבדוק שמצב שקט כבוי.</p><button type="button" class="b go" data-a="x">סגירה</button></form>`;if(!dlg.open)dlg.showModal()}
function prize(n,t){Sound.play('chest');fetti();dlg.innerHTML=`<div class="dl">${I.open}<h1>${n} יהלומים!</h1><p>${t}</p><button class="b go wide" data-a="x">איזה כיף</button></div>`;dlg.showModal()}
dlg.addEventListener('submit',e=>{e.preventDefault();const f=e.target.dataset;if(f.f!=='word')return dlg.close();
  const n=$('#wn').value.trim();let i=f.i;
  if($('#wt')){const t=$('#wt').value.trim(),s=$('#wd').value.split('\n').map(x=>x.trim()).filter(Boolean);if(!t||!s.length)return;i=i||'k'+Array.from({length:9},()=>Math.floor(Math.random()*16).toString(16)).join('');tokMemo.delete(i);saveWord(i,{...S.w[i],t,s,n,un:10})}else saveWord(i,{...S.w[i],n});
  memo=null;dlg.close();render();toast('נשמר')});
dlg.addEventListener('close',()=>{if(!['lesson','sprint','match'].includes(view))render()});

/* ---------- Claude: ideas for associations only, never meanings ---------- */
async function ideas(b){const i=cur().i,w=W_(i),box=$('#ideas');b.disabled=true;box.textContent='חושבים…';
  try{const r=await sample.json(`אני לומדת אוצר מילים לפסיכומטרי. המילה: "${w.t}". הפירוש לפי המילון שלי: "${w.s.join('; ')}".\nהצע שלוש אסוציאציות קצרות בעברית שיעזרו לזכור בדיוק את הפירוש הזה, בלי להוסיף פירושים אחרים. כל אחת מקשרת בין הצליל או הצורה של המילה למשמעות בתמונה מוחשית אחת, עד 15 מילים.\nהחזר רק מערך JSON של שלוש מחרוזות.`);
    if(!$('#ideas')||cur()?.i!==i)return;$('#ideas').innerHTML=(Array.isArray(r)?r:[]).slice(0,3).map((x,n)=>`<button class="tile" data-n="${n+1}" data-a="useidea"><span>${h(typeof x==='string'?x:'')}</span></button>`).join('')||'לא התקבלה הצעה.'}
  catch(e){if(['not_granted','sampling_disabled','not_declared','capability_disabled'].includes(e.code)){sample=null;b.remove()}const x=$('#ideas');if(x)x.textContent=e.code==='rate_limited'?'הגעת למגבלת השימוש כרגע. אפשר לנסות מאוחר יותר.':'לא הצלחנו להביא רעיונות. אפשר לכתוב אחד משלך.'}
  b.disabled=false}
function keepAssoc(){const t=$('#assoc');if(!t)return;const i=cur().i,v=t.value.trim();if(v!==(W_(i).n||''))saveWord(i,{...S.w[i],n:v})}

/* ---------- games ---------- */
function sprintNext(){const g=game;if(!g.bag.length)g.bag=mix(active_());g.i=g.bag.pop();g.miss=null;g.o=mix([g.i,...others(g.i,3,false)]).map(o=>[o,sense(o)])}
function sprint(){game={t:60,score:0,combo:0,ok:0,n:0,wrong:[],bag:[]};sprintNext();go('sprint');tick=setInterval(()=>{const g=game;g.t--;if(g.t<=0){clearInterval(tick);g.over=1;saveLog(today(),{x:Math.min(30,g.ok)});if(g.score>getSet('best',0)){saveSet('best',g.score);g.rec=1;fetti()}Sound.play('win');render()}else{const c=$('#clock');if(c)c.style.width=g.t/60*100+'%'}},1000)}
function shoot(o){const g=game;if(g.miss||g.over)return;g.n++;if(o===g.i){g.ok++;g.combo++;g.score+=10+Math.min(10,g.combo-1)*2;Sound.play('good',g.combo-1);sprintNext();render()}
  else{g.combo=0;g.miss=o;Sound.play('bad');if(!g.wrong.includes(g.i))g.wrong.push(g.i);const c=C(g.i);if(c&&c.due>today())saveCard(g.i,{...c,due:today()});render();setTimeout(()=>{if(game===g&&!g.over&&view==='sprint'){sprintNext();render()}},1400)}}
function match(){const a=mix(active_()).filter((i,k,A)=>!A.slice(0,k).some(o=>near(W_(o),W_(i)))).slice(0,6);game={t:0,a,b:mix(a),si:Object.fromEntries(a.map(i=>[i,sense(i)])),gone:[],sel:null};go('match');tick=setInterval(()=>{game.t++;const c=$('#secs');if(c)c.textContent=game.t},1000)}
function pair(k,i){const g=view==='match'?game:cur();if(g.bad)return;if(!g.sel||g.sel.k===k){g.sel={k,i};Sound.play('tap');return render()}
  if(g.sel.i===i){g.gone.push(i);g.sel=null;Sound.play('good',g.gone.length-1);if(g.gone.length===g.a.length){if(view==='match'){clearInterval(tick);g.over=1;saveLog(today(),{x:6});const f=getSet('fast',0);if(!f||g.t<f){saveSet('fast',Math.max(1,g.t));g.rec=1;fetti()}Sound.play('win')}else{answer(!g.err,{free:1});return setTimeout(()=>{if(ses?.q[0]===g)next()},450),render()}}}
  else{g.err=1;Sound.play('bad');g.bad={[k]:i,[g.sel.k]:g.sel.i};g.sel=null;setTimeout(()=>{g.bad=null;if(['match','lesson'].includes(view))render()},600)}render()}

/* ---------- actions ---------- */
const fbOK=o=>({ok:1,p:any(PRAISE),o});
const act={
  lesson(){startLesson()},review(){startLesson('review')},weak(){startLesson('weak')},extra(){startLesson('extra')},ana(){startLesson('ana')},anaNode(b){startLesson('ana');ses.node=b.dataset.k;saveSes()},
  redo(b){const L=mix(unitIds(+b.dataset.u).filter(i=>C(i)&&!off(i))).slice(0,14);if(!L.length)return toast('כל המילים שלמדת ביחידה הזאת כבר ירדו מהרשימה');startLesson('extra');ses.q=L.map(i=>({i,k:revKind(i)}));ses.words=L;saveSes();render()},
  locked(){Sound.play('tap');toast('זה ייפתח כשתגיעי לשם במסלול')},''(){},
  chest(b){const d=getSet('nodes',[]),k=b.dataset.k;if(d.includes(k))return;const n=15+Math.floor(Math.random()*26);saveSet('nodes',[...d,k]);addGems(n);prize(n,'תיבת אוצר על הדרך שעשית.')},
  claim(b){const k=b.dataset.k,q=quests().find(x=>x.k===k);if(!q||q.v<q.m||isClaimed(k))return;const c=claimed();saveSet('claim'+today()%7,{d:today(),k:[...(c.d===today()?c.k:[]),k]});addGems(q.g);prize(q.g,'השלמת משימה יומית.')},
  jump(){$('#now')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})},
  resume(){go('lesson')},leave(){if(ses?.done){ses=null;saveSes()}go(view==='lesson'?'learn':'practice')},close2(){const k=ses.kind;ses=null;saveSes();go(k==='lesson'||k==='review'?'learn':'practice');Sound.play('coin')},
  show(){ses.open='learn';Sound.play('page');render()},know(){ses.open='know';Sound.play('page');render()},
  knew(){const i=cur().i;ses.n++;ses.asked++;ses.right++;ses.combo++;gain(2);rate(i,4);Sound.play('good',ses.combo-1);next()},
  met(){keepAssoc();const i=cur().i;ses.n++;later({i,k:Math.random()<.65?'mc':'pick',step:'mc'},4);next();Sound.play('tap')},
  opt(b){if(ses.fb)return;const q=cur(),o=b.dataset.i,ok=q.k==='ana'?(q.mode==='rel'?o===q.rel:q.o[o].rel===q.rel&&!q.o[o].flip):o===q.i;ses.fb=ok?fbOK(o):{ok:0,o};answer(ok);saveSes();render()},
  put(b){const q=cur();q.put.push(+b.dataset.i);Sound.play('letter',q.put.length);render()},unput(b){cur().put.splice(+b.dataset.i,1);Sound.play('tap');render()},
  check(){const q=cur(),ok=q.put.map(k=>q.keys[k]).join('')===strip(W_(q.i).t);ses.fb=ok?fbOK():{ok:0};answer(ok);saveSes();render()},dunno(){ses.fb={ok:0};answer(false);saveSes();render()},
  reveal(){ses.open=1;Sound.play('page');render()},next(){Sound.play('tap');next()},pair(b){pair(b.dataset.k,b.dataset.i)},
  ideas,useidea(b){$('#assoc').value=b.textContent;draft.assoc=b.textContent;Sound.play('tap')},
  filt(b){filt=b.dataset.k;shown=40;render()},more(){shown+=60;$('#list').innerHTML=listHtml()},unit(b){draft.un=b.dataset.u;filt='all';find='';go('words')},
  word(b){wordDlg(b.dataset.i)},add(){wordDlg()},x(){dlg.close()},hide(b){const i=b.dataset.i;saveWord(i,{...S.w[i],x:1});if(ses){ses=null;saveSes()}memo=null;dlg.close();render();toast('המילה הוצאה מהלימוד')},
  buy(b){const k=b.dataset.k,p=WEAR[k][1];if(gems()<p)return;addGems(-p);saveSet('own',[...getSet('own',[]),k]);saveSet('wear',k);Sound.play('chest');fetti();render()},wear(b){saveSet('wear',wear()===b.dataset.k?'':b.dataset.k);Sound.play('tap');render()},freeze(){if(gems()<50)return;addGems(-50);saveSet('freeze',getSet('freeze',0)+1);Sound.play('coin');render()},
  back(b){const i=b.dataset.i,c={...C(i),k:0,kd:null,due:today()};delete c.o;saveCard(i,c);dlg.close();toast('המילה חזרה לרשימה')},
  async copy(){const t=exportAll();try{await navigator.clipboard.writeText(t);toast('הגיבוי הועתק. אפשר להדביק אותו בפתקים')}catch{const x=$('#bkt');x.value=t;x.focus();x.select();toast('לא הצלחנו להעתיק לבד. הטקסט מסומן, אפשר לבחור "העתק"')}},
  restore(){let n;try{n=importAll($('#bkt').value.trim())}catch{return toast('הטקסט הזה לא נראה כמו גיבוי של האפליקציה')}memo=null;ses=null;saveSes();render();toast(`הגיבוי נטען: ${words(n)}`)},
  sound:soundDlg,amb(b){saveSet('amb',b.dataset.k);Sound.ambient(b.dataset.k);soundDlg()},sfx(){saveSet('sfx',getSet('sfx','1')==='0'?'1':'0');Sound.play('tap');soundDlg()},
  sprint,match,shoot(b){shoot(b.dataset.i)}};
document.addEventListener('click',e=>{Sound.wake();const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.g){const g=+b.dataset.g;answer(g>1,{g});return next()}
  if(b.dataset.a!==undefined)act[b.dataset.a]?.(b)});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){find=t.value;shown=40;$('#list').innerHTML=listHtml()}else if(t.id==='assoc')draft.assoc=t.value;else if(t.id==='vol'){S.set.vol={v:t.value,u:Date.now()};Sound.volume()}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.set){saveSet(t.dataset.set,t.value);render();$('#'+t.id)?.focus({preventScroll:true})}else if(t.id==='vol'){saveSet('vol',t.value);Sound.play('good')}else if(t.id==='goal'){if(t.value&&toDay(t.value)>=today())saveSet('goal',newGoal(t.value));else toast('צריך לבחור תאריך מהיום והלאה');render()}else if(t.id==='un'){draft.un=t.value;shown=40;$('#list').innerHTML=listHtml()}});
addEventListener('keydown',e=>{if(dlg.open||!['lesson','sprint'].includes(view)||/TEXTAREA|INPUT|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;const n=+e.key;
  if(n){const b=document.querySelector(`.rate [data-g="${n}"], .opts .tile:not(:disabled)[data-n="${n}"]`);if(b){e.preventDefault();b.click()}}
  else if((e.key===' '||e.key==='Enter')&&e.target.tagName!=='BUTTON'){const b=$('.foot .b:not(:disabled)');if(b&&!b.dataset.g){e.preventDefault();b.click()}}});
addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(NAV.some(n=>n[0]===v)&&v!==view)go(v)});

/* ---------- boot ---------- */
onRemote=()=>{memo=null;if(!loading&&NAV.some(n=>n[0]===view)&&!dlg.open&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))render()};
const hot=window.claude?.hot;hot?.snapshot(()=>({view:['sprint','match'].includes(view)?'practice':view,ses,draft}));
const start=d=>{
  try{ses=d?.ses||JSON.parse(localStorage.milaSes||'null')}catch{}
  if(d?.draft)draft=d.draft;loading=!Object.keys(S.log).length&&!!window.claude?.use&&!window.MILA_LOCAL;const v=location.hash.slice(1);view=NAV.some(n=>n[0]===v)?v:'learn';
  const check=()=>{memo=null;if(ses&&(ses.v!==2||ses.day!==today()||ses.done||!ses.q?.length||ses.q.some(q=>q.i&&(!W_(q.i)||q.old&&off(q.i)))))ses=null;if(d?.view==='lesson'&&ses)view='lesson'};check();render();
  let once=false;connect(()=>{if(once)return;once=true;loading=false;useFreeze();if((ready||!col)&&!getSet('goal',null))saveSet('goal',newGoal('2027-01-31'));if(view!=='lesson')render()});
};
hot?.ready?hot.ready(start):start(hot?.data);
if(!window.MILA_LOCAL)window.claude?.use?.('sample').then(s=>{sample=s},()=>{});
}
