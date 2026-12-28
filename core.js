// Scheduling (FSRS-5, default weights) and word helpers. No DOM here.
const W=[0.40255,1.18385,3.173,15.69105,7.1949,0.5345,1.4604,0.0046,1.54575,0.1192,1.01925,1.9395,0.11,0.29605,2.2698,0.2315,2.9898,0.51655,0.6621];
const FAC=19/81, DAY=864e5;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

function hash(t){let a=2166136261;for(const c of t){a^=c.codePointAt(0);a=Math.imul(a,16777619)}a^=a>>>15;a=Math.imul(a,2246822507);a^=a>>>13;return a>>>0}
// a study day starts at 4:00 local time
const dayNo=(ts=Date.now())=>Math.floor((ts-new Date(ts).getTimezoneOffset()*6e4-4*36e5)/DAY);
const recallP=(t,s)=>(1+FAC*t/s)**-0.5;
const initD=g=>clamp(W[4]-Math.exp(W[5]*(g-1))+1,1,10);
function nextD(d,g){const x=d+(-W[6]*(g-3))*(10-d)/9;return clamp(W[7]*initD(4)+(1-W[7])*x,1,10)}
const rawInterval=(s,ret)=>s/FAC*(ret**-2-1);
/* card: {s stability, d difficulty, l last review ms, due day number, r reviews, x lapses}; g: 1 again, 2 hard, 3 good, 4 easy */
function review(c,g,ret=.9,now=Date.now(),jitter=0){
  const today=dayNo(now);let s,d;
  if(!c||!c.s){s=W[g-1];d=initD(g)}
  else{
    const t=Math.max(0,today-dayNo(c.l)),R=recallP(t,c.s);d=nextD(c.d,g);
    const short=c.s*Math.exp(W[17]*(g-3+W[18]));
    if(t===0)s=short;
    else if(g===1)s=Math.min(W[11]*c.d**-W[12]*((c.s+1)**W[13]-1)*Math.exp(W[14]*(1-R)),c.s/Math.exp(W[17]*W[18]));
    else s=c.s*(1+Math.exp(W[8])*(11-c.d)*c.s**-W[9]*(Math.exp(W[10]*(1-R))-1)*(g===2?W[15]:1)*(g===4?W[16]:1));
  }
  s=clamp(s,.01,36500);
  let iv=Math.max(1,Math.round(rawInterval(s,ret)));
  if(iv>=4)iv=Math.max(2,Math.round(iv*(1+jitter*.08)));   // small spread so days stay even
  return{s:+s.toFixed(4),d:+d.toFixed(4),l:now,due:today+iv,r:(c?.r||0)+1,x:(c?.x||0)+(g===1&&c?.s?1:0)};
}
const strip=t=>String(t).normalize('NFKD').replace(/[\u0591-\u05BD\u05BF-\u05C7]/g,'').replace(/["'״׳]/g,'').replace(/\s+/g,' ').trim();
function dist(a,b){if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
// Meanings that say the same thing in other words. Such words never appear as wrong answers for one another.
const SAME=['עצוב צער יגון דכדוך דיכאון דכאון התאבל','פחד אימה חרדה בהלה מבוהל פוחד חושש מבועת מפחד מפוחד נבהל פחדן','כעס זעם רוגז הרגיז לעג לגלג הקניט עקיצה','קמצן','מתנה שי מנחה','שקר כזב בדוי שיקר שקרן בדיוני','מהירות מהיר מיהר בחופזה הזדרז מיידי ומיד האיץ','השמיד הרס חיסל החריב השחית השמדה חורבן','הסתיר נסתר סודי חסוי מוסתר כמוס חבוי העלים מוחבא סוד סודות','רצה השתוקק התגעגע משתוקק תאווה תקווה ציפה קיווה','עקשן התעקש עקשנות','פגם ליקוי מום','מעט קצת זעיר קטן קמעה','נעלם התפוגג התנדף','שתק השתתק נדם דמם החריש','סוף סיום קץ','אסון צרה','התלונן תלונה טענה תרעומת','עייף תשוש התעייף','שובבות קונדס קונדסות','יאוש ייאש','ויכוח מחלוקת ריב סכסכן סכסך','ארעי עראי זמני','יבש שומם מדבר שממון','טיפש טיפשי שוטה','עני קבצן','זז הזיז נע מתנועע העביר','ענף זרד','גבוה ענק','תינוק','שיבח הילל','הסית הסתה','זקן קשיש','אור זוהר','סירה רפסודה','מכשול הפרעה','מזג ערבב תערובת','פגם כתם מלוכלך מוכתם מטונף לכלוך'].map(x=>x.split(' '));
const STOP=new Set('של את על לא או אל כל עם בין זה זו הוא היא יש אין שאין שאינו אדם דבר דברים מישהו משהו בדרך כלל לרוב מאוד משמש המשמש המשמשת כינוי מקום סוג כלי חלק אחד כמו לשם גם מן אשר אותו לו מה מי שהוא בהשאלה בעל חסר'.split(' '));
const bare=w=>w.length>4?w.replace(/^[והבלשמכ]/,''):w;
const tokMemo=new Map();
function toks(w){let r=tokMemo.get(w.id);if(r)return r;r=new Set();for(const x of strip(w.s.join(' ')+' '+w.t).split(/[^א-ת]+/))if(x.length>1&&!STOP.has(x)){r.add(x);r.add(bare(x))}SAME.forEach((g,k)=>{if(g.some(x=>r.has(x)))r.add('#'+k)});tokMemo.set(w.id,r);return r}
function near(a,b){const A=toks(a);for(const k of toks(b))if(A.has(k))return true;return false}
function alike(a,b){const x=strip(a.t),y=strip(b.t);return dist(x,y)<=(Math.min(x.length,y.length)>4?2:1)||near(a,b)}
if(typeof module!=='undefined')module.exports={review,recallP,dayNo,alike,near,strip,dist};
