// Shared by all the games: saved results, sound, the frame around a game, and which terms come up.
{
const A=window.APP,{$,esc,fmt,plain,shuffle,CARDS,BY,rec,view,options,more}=A;
A.games={};A.still=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;

// ---------- results ----------
// One record per thing played: [best, times played, when, minutes]. miss: terms got wrong in games. up: terms to meet next in the drill.
const KEY="cloud-terms-drill-games",KINDS=["drive","call","spot","match","boss","sort","talk","reel","read","lab"];
const blank=z=>({z,miss:{},up:{},...Object.fromEntries(KINDS.map(k=>[k,{}]))});
let G=blank(0),ref=null,sure=false,timer=0,want=false,fails=0;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&typeof s==="object")join(s)}catch{}
const canon=o=>Array.isArray(o)?"["+o.map(canon)+"]":o&&typeof o==="object"?"{"+Object.keys(o).sort().map(k=>k+":"+canon(o[k]))+"}":String(o); // the same whatever order the keys come back in
let sent="";
function keep(){try{localStorage.setItem(KEY,JSON.stringify(G))}catch{}}
function join(r){ // two devices: keep the better result of each; returns true if this one knows something the other doesn’t
  if(!r||typeof r!=="object")return true;
  if((r.z||0)>G.z)G=blank(r.z);if((r.z||0)<G.z)return true;
  for(const k of KINDS)for(const id in r[k]||{}){
    const a=G[k][id],b=(r[k][id]||[]).map(Number);if(b.length<3)continue;
    if(!a)G[k][id]=b;
    else if(k==="lab")G[k][id]=b[2]>a[2]?b:a;
    else{const w=b[0]>a[0]||(b[0]===a[0]&&(b[3]??1e9)<(a[3]??1e9))?b:a;G[k][id]=[w[0],Math.max(a[1],b[1]),Math.max(a[2],b[2]),...(w[3]==null?[]:[w[3]])]}
  }
  for(const k of ["miss","up"])for(const id in r[k]||{})G[k][id]=Math.max(G[k][id]||0,+r[k][id]||0);
  return canon(G)!==canon({...blank(0),...r});
}
function save(){keep();want=true;if(!ref||!sure)return;clearTimeout(timer);timer=setTimeout(flush,1200)}
async function flush(){clearTimeout(timer);if(!ref||!sure||!want)return;want=false;const now=canon(G);if(now===sent)return;try{await ref.set(JSON.parse(JSON.stringify(G)));sent=now;fails=0}catch{want=true;if(++fails<5)timer=setTimeout(flush,2000*fails)}}
A.flush=flush;
A.online=(db,id)=>{
  // what the coach prepared since the last visit: a lesson in the teacher’s own form, why, and what it did
  db.doc(`data/users/${id}/coach`).onSnapshot(s=>{A.note=s.exists?s.data():null;if(!$("home").hidden)A.tiles?.()},()=>{});
  ref=db.doc(`data/users/${id}/games`);ref.onSnapshot(s=>{const more=s.exists?join(s.data()):true;keep();if(!s.metadata.fromCache){sure=true;if(more&&canon(G)!==canon(blank(0)))save()}if(!$("home").hidden)A.tiles?.()},()=>{ref=null})};
A.wipe=()=>{G=blank(Date.now());save()};
A.got=(k,id)=>G[k][id]||null;
A.count=k=>Object.keys(G[k]).length;A.all=k=>Object.values(G[k]);A.misses=id=>G.miss[id]||0;
A.beat=(k,id,score,min)=>{ // returns true for a new best
  const o=G[k][id],better=!o||score>o[0]||(score===o[0]&&min!=null&&min<o[3]);
  G[k][id]=[better?score:o[0],(o?o[1]:0)+1,Date.now(),...(min==null?[]:[better?min:o[3]])];save();return better;
};
A.mark=(k,id,on)=>{G[k][id]=[on?1:0,1,Date.now()];save()};

// ---------- terms ----------
A.queue=ids=>{for(const id of ids)if(BY[id]&&!rec(id)[0])G.up[id]=Date.now();save()};
A.first=()=>new Set(Object.keys(G.up).filter(id=>BY[id]&&!rec(id)[0]));
A.missed=id=>{G.miss[id]=(G.miss[id]||0)+1;if(!rec(id)[0])G.up[id]=Date.now();save()};
A.fixed=id=>{if(G.miss[id]){G.miss[id]=Math.max(0,G.miss[id]-1);if(!G.miss[id])delete G.miss[id];save()}};
const fair=c=>!/^the-/.test(c.id); // "the m in m7g.large" makes no sense on a road sign
A.deck=(test,least=24)=>{ // a deal that never runs out: terms you’ve met, plus the next few you haven’t; misses come round again soon
  const all=CARDS.filter(c=>c.k==="std"&&fair(c)&&test(c)),met=all.filter(c=>rec(c.id)[0]||G.miss[c.id]),un=all.filter(c=>!met.includes(c));
  const pool=[...met,...un.slice(0,Math.max(8,least-met.length))];let q=[];
  const fill=last=>{q=shuffle(pool).sort((a,b)=>(G.miss[b.id]?1:0)*Math.random()-(G.miss[a.id]?1:0)*Math.random());if(q.length>1&&q[0]===last)q.push(q.shift())};
  let last=null;return{next(){if(!q.length)fill(last);return last=q.shift()},again(c,n=3){q=q.filter(x=>x!==c);q.splice(Math.min(n,q.length),0,c)},size:pool.length};
};
A.three=(c,label=x=>x.t)=>{ // always three: if there aren’t two good look-alikes, any other term fills the gap
  const o=options(c,label).filter(x=>x!==c&&fair(x)).slice(0,2),rest=o.length<2?shuffle(CARDS.filter(x=>x.k==="std"&&fair(x)&&x.t!==c.t&&x.m!==c.m&&!o.includes(x))):[];
  return shuffle([c,...o,...rest.slice(0,2-o.length)]);
};

// ---------- sound ----------
let ctx=null,mute=false;try{mute=localStorage.getItem(KEY+"-mute")==="1"}catch{}
const SND={page:[[880,0,.11],[660,.13,.11],[880,.26,.14]],good:[[523,0,.08],[784,.07,.16]],bad:[[150,0,.22,"triangle",2]],tick:[[1100,0,.025]],win:[[523,0,.1],[659,.1,.1],[784,.2,.1],[1047,.3,.28]],pick:[[330,0,.04]],lose:[[392,0,.14],[330,.14,.14],[262,.28,.34]]};
const audio=()=>{if(mute)return null;try{ctx??=new AudioContext();if(ctx.state==="suspended")ctx.resume();return ctx}catch{return null}};
A.sfx=k=>{const c=audio();if(!c)return;const t=c.currentTime;for(const [f,at,d,type="sine",vol=1] of SND[k]||[]){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(.05*vol,t+at+.008);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);o.connect(g).connect(c.destination);o.start(t+at);o.stop(t+at+d+.03)}};
A.blip=(f,d,vol,to=f)=>{const c=audio();if(!c)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(f,t);if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.03)}; // one short note
A.muted=()=>mute;
A.mute=v=>{mute=v;try{localStorage.setItem(KEY+"-mute",mute?"1":"0")}catch{}};
A.joy=(el,run=1,o={})=>JOY.hit({el,run,ac:audio(),...o}); // a right answer; returns true when it stops for a milestone
A.noise=(d,vol,freq)=>{const c=audio();if(!c)return;const b=c.createBuffer(1,c.sampleRate*d,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*(1-i/x.length)**2;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type="lowpass";f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(c.destination);s.start()};
A.engine=()=>{ // a low hum; set(0..1) raises it, stop() ends it
  let o=null,g=null;return{set(k){const c=audio();if(!c){this.stop();return}if(!o){o=c.createOscillator();g=c.createGain();const f=c.createBiquadFilter();o.type="sawtooth";f.type="lowpass";f.frequency.value=260;g.gain.value=0;o.connect(f).connect(g).connect(c.destination);o.start()}o.frequency.setTargetAtTime(46+k*62,c.currentTime,.08);g.gain.setTargetAtTime(.016+k*.012,c.currentTime,.1)},stop(){try{o?.stop()}catch{}o=g=null}}};

// ---------- the frame around a game ----------
let now=null; // which game is open
A.frame=(title,body,full)=>{
  if($("game").hidden)view("game");
  $("game").className=full?"full":"";document.documentElement.classList.toggle("night",!!full);
  $("game").innerHTML=`<div class="gtop"><button class="quiet leave" data-go="home" aria-label="Leave" title="Leave"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button><b>${title}</b><span id="gInfo"></span><button class="quiet spk" data-go="sound"${heard()}>${$("snd").innerHTML}</button></div>${body}`;
  scrollTo(0,0);$("game").querySelector("h1")?.focus({preventScroll:true});
};
A.info=t=>{const e=$("gInfo");if(e&&e.textContent!==t)e.textContent=t};
A.changed=()=>{};
const heard=()=>` aria-pressed="${!mute}" aria-label="${mute?"Sound is off":"Sound is on"}"`;
A.open=(k,arg)=>{if(now&&now!==k)A.games[now].close?.();now=k;A.games[k].open(arg)};
A.leave=()=>{if(now){A.games[now].close?.();now=null}document.documentElement.classList.remove("night");flush()};
A.snap=()=>now&&A.games[now].snap?{k:now,s:A.games[now].snap()}:null;
A.resume=d=>{if(!d||!A.games[d.k]?.resume)return false;now=d.k;try{A.games[d.k].resume(d.s)}catch{now=null;return false}return true};
A.over=({name,head,big,unit,sub,miss=[],again="Play again",extra=""})=>{ // the results screen the arcade games share
  const list=[...new Set(miss)].filter(i=>BY[i]);
  A.frame(name,`<div class="gwrap over"><h1 class="gh" tabindex="-1">${head}</h1><p class="score">${big}<small> ${unit}</small></p><p class="lead">${sub}</p>
  <div class="row"><button class="hot" id="gAgain">${again}</button><button data-go="home">Done</button>${extra}</div>
  ${list.length?`<h2>${list.length===1?"The one that got you":"The ones that got you"}</h2>${list.map(i=>`<div class="tr"><span class="term">${fmt(BY[i].t)}</span><span>${fmt(BY[i].m)}</span>${more([i])}</div>`).join("")}<p class="note">New ones among these come up first in your next drill.</p>`:""}</div>`);
  $("gAgain").focus({preventScroll:true});
};
$("game").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const go=b.dataset.go;
  if(go==="home"){A.leave();A.home();return}
  if(go==="sound"){A.mute(!mute);b.setAttribute("aria-pressed",!mute);b.setAttribute("aria-label",mute?"Sound is off":"Sound is on");if(!mute)A.sfx("good");if(now)A.games[now].mute?.();return}
  if(now)A.games[now].click?.(b,e);
});
addEventListener("keydown",e=>{if($("game").hidden||!now||e.metaKey||e.ctrlKey||e.altKey)return;A.games[now].key?.(e)});
}
