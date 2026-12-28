// Soft, synthesised sounds. Nothing plays before the first tap, as browsers require.
const Sound=(()=>{
  let c=null,out=null,amb=null,ambKind='',wet=null;
  const vol=()=>+getSet('vol',.6),on=()=>getSet('sfx','1')!=='0';
  function ctx(){
    if(!c){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;c=new A();out=c.createGain();out.gain.value=vol();out.connect(c.destination);
      // short warm room, so taps feel close and soft
      const n=c.sampleRate*1.3,b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3.2}
      wet=c.createConvolver();wet.buffer=b;const g=c.createGain();g.gain.value=.22;wet.connect(g);g.connect(out)}
    if(c.state!=='running')c.resume();return c}
  function tone(f,t,len,g,type='sine',slide){const o=c.createOscillator(),a=c.createGain(),s=c.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(slide)o.frequency.exponentialRampToValueAtTime(slide,s+len);a.gain.setValueAtTime(0,s);a.gain.linearRampToValueAtTime(g,s+.008);a.gain.exponentialRampToValueAtTime(.0001,s+len);o.connect(a);a.connect(out);a.connect(wet);o.start(s);o.stop(s+len+.05)}
  function brush(t,len,g,f,q=1,to){const n=Math.floor(c.sampleRate*len),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/n)**1.5;const s=c.createBufferSource(),l=c.createBiquadFilter(),a=c.createGain(),w=c.currentTime+t;s.buffer=b;l.type='bandpass';l.frequency.setValueAtTime(f,w);if(to)l.frequency.exponentialRampToValueAtTime(to,w+len);l.Q.value=q;a.gain.value=g;s.connect(l);l.connect(a);a.connect(out);a.connect(wet);s.start(w)}
  const bell=(f,t,g=.16)=>{tone(f,t,.9,g);tone(f*2.76,t,.35,g*.25);tone(f*4,t,.16,g*.12)};   // kalimba-like
  const SCALE=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.5];
  const fx={
    tap(){tone(190+Math.random()*50,0,.09,.22,'sine',95);brush(0,.03,.12,2600,.8)},
    letter(k=0){tone(330+k*28,0,.08,.16,'sine',210);brush(0,.025,.12,3400,1)},
    page(){brush(0,.26,.16,1500,.6,4200)},
    good(k=0){const i=Math.min(k,5);bell(SCALE[i],0);bell(SCALE[i+2],.1)},
    bad(){tone(233,0,.34,.13,'triangle',196);tone(196,.12,.4,.1,'triangle',164)},
    win(){[0,2,3,5,7].forEach((n,k)=>bell(SCALE[n],k*.13,.15));brush(.5,.9,.07,5200,.5,8000)},
    coin(){bell(1318,0,.09);bell(1760,.07,.09)},
    chest(){tone(130,0,.18,.25,'sine',80);brush(.1,.5,.12,900,.7,3600);[0,3,5,7].forEach((n,k)=>bell(SCALE[n],.35+k*.09,.12))}
  };
  function loop(sec,fill){const n=Math.floor(c.sampleRate*sec),b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);fill(d,n);const x=Math.floor(c.sampleRate*.6);for(let i=0;i<x;i++){const p=i/x;d[i]=d[i]*Math.sqrt(p)+d[n-x+i]*Math.sqrt(1-p)}}const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopEnd=sec-.6;return s}
  const brown=(d,n,g)=>{let v=0;for(let i=0;i<n;i++){v=(v+(Math.random()*2-1)*.02)/1.02;d[i]=v*g}};
  const drops=(d,n,per,g,lo,hi,len)=>{for(let k=0;k<n/c.sampleRate*per;k++){const p=Math.floor(Math.random()*n),f=lo+Math.random()*(hi-lo),L=Math.floor(len*(0.5+Math.random())*c.sampleRate),a=g*Math.random()**2;for(let i=0;i<L&&p+i<n;i++)d[p+i]+=Math.sin(6.283*f*i/c.sampleRate)*a*Math.exp(-6*i/L)}};
  const AMB={
    rain(d,n){let y=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;y+=.35*(w-y);d[i]=y*.1}drops(d,n,38,.12,900,3800,.012);drops(d,n,3,.1,300,800,.05)},
    waves(d,n){brown(d,n,3);for(let i=0;i<n;i++){const t=i/n*3;d[i]=(d[i]+(Math.random()*2-1)*.035)*(.22+.78*Math.sin(Math.PI*(t%1))**2)}},
    fire(d,n){brown(d,n,1.5);for(let k=0;k<n/c.sampleRate*9;k++){const p=Math.floor(Math.random()*n),L=60+Math.random()*500|0,a=.35*Math.random()**3;for(let i=0;i<L&&p+i<n;i++)d[p+i]+=(Math.random()*2-1)*a*Math.exp(-7*i/L)}},
    brown(d,n){brown(d,n,3.2)},
    chimes(d,n){brown(d,n,.5);const F=[392,440,523.25,587.33,659.25,783.99];for(let k=0;k<n/c.sampleRate*.7;k++){const p=Math.floor(Math.random()*n*.86),f=F[Math.random()*6|0],a=.05+Math.random()*.05,L=c.sampleRate*3|0;for(let i=0;i<L&&p+i<n;i++)d[p+i]+=(Math.sin(6.283*f*i/c.sampleRate)+.25*Math.sin(6.283*f*2.76*i/c.sampleRate)*Math.exp(-6*i/L))*a*Math.min(1,i/200)*Math.exp(-4*i/L)}}
  };
  function ambient(kind){
    if(amb){const o=amb;o.g.gain.linearRampToValueAtTime(0,c.currentTime+.8);setTimeout(()=>{try{o.s.stop()}catch{}},900);amb=null}
    ambKind=kind;if(!kind||!AMB[kind]||!ctx())return;
    const s=loop(kind==='waves'?21:14,AMB[kind]),g=c.createGain();g.gain.value=0;g.gain.linearRampToValueAtTime(.8,c.currentTime+1.5);s.connect(g);g.connect(out);s.start();amb={s,g};
  }
  return{play(n,a){if(on()&&ctx())try{fx[n](a)}catch{}},ambient,get kind(){return ambKind},wake(){if(ctx()&&!amb&&getSet('amb','')&&!ambKind)ambient(getSet('amb',''))},volume(){if(out)out.gain.value=vol()},hush(h){if(c)h?c.suspend():c.resume()}};
})();
document.addEventListener('visibilitychange',()=>Sound.hush(document.hidden));
