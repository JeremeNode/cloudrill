// Boss fights: one boss per topic, built from dots. A right answer knocks dots off, a wrong or slow one costs a shield.
{
const A=window.APP,{$,esc,fmt,plain,shuffle,CARDS,BY,SECT,rec}=A;
// Left half of each boss; the right half mirrors it. # body, + shade, o glowing part.
const BOSS=[
["The Fog","........|......##|...#####|..######|.#######|########|##oo####|##oo####|########|####++++|.#######|..##.###|.#...#..|........"],
["The Old Box","########|#+++++++|#+oo++++|#+oo++++|#+++++++|#+++####|#+++++++|########|.....###|....####|..######|.#######|........|........"],
["The Tangle","....####|..######|.#######|.##oo###|.##oo###|.#######|..######|.#######|##.##.##|#..#..#.|#.##.##.|..#..#..|.##.##..|.#..#..."],
["The Crate","..######|..#+++++|..#+++++|########|#+++++++|#+oo++++|#+oo++++|#+++++++|#++++###|#+++++++|########|.##..##.|.##..##.|........"],
["The Hoarder","..######|.#++++++|########|#+++++++|#+oo++++|#+oo++++|#+++++++|########|#.#.#.#.|.#.#.#.#|########|#+++++++|.#######|........"],
["The Phisher","...#####|..######|.###++++|.##+++++|.##+oo++|.##+oo++|.##+++++|.###++++|..###+++|..######|.#######|########|########|###.####"],
["The Outage","......#.|.....##.|....##..|....####|..######|.#######|.##oo###|###oo###|########|########|.###++++|.#######|..######|....####"],
["The Friday Deploy","#.......|.#....##|..#..###|...#####|..######|#.#oo###|.##oo###|..######|########|..######|.#######|#.######|..######|.#..####"],
["The False Alarm","......##|.....###|...#####|..######|..######|..##oo##|..##oo##|..######|.#######|.#######|########|########|......oo|......oo"],
["The Bill",".#######|.#++++++|.#+oo+++|.#+oo+++|.#++++++|.#+#####|.#++++++|.#+#####|.#++++++|.#+++###|.#++++++|.#######|.#.#.#.#|........"],
["The Legacy",".....###|......##|..######|..#+++++|..#+oo++|..#+oo++|..#+++++|..###.##|...#####|########|#.######|#.######|..###...|.####..."],
["The 504","....####|..######|.#######|.#######|########|##ooo###|##ooo###|##ooo###|########|####++++|########|########|##.###.#|#...#..."],
["The Interviewer","...#####|..######|..#+++++|..#+++++|.#ooooo+|.#o+++oo|.#ooooo+|..#+++++|..#++###|..#+++++|...#####|.######o|#######o|#######o"]].map(([name,a])=>({name,art:a.split("|").map(r=>r+[...r].reverse().join(""))}));
const COL={"#":"#e9eaec","+":"#6d727a",o:"#ff4f00"},HP=12;
let B=null,raf=0,cv=null,c=null,W=0,H=0,ro=null,last=0;

function portrait(canvas,s,dim){ // a boss standing still, for the wall
  const b=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);canvas.width=b.width*d;canvas.height=b.height*d;const g=canvas.getContext("2d"),k=Math.min(canvas.width/17,canvas.height/15);
  BOSS[s].art.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch===".")return;g.globalAlpha=dim?.28:1;g.fillStyle=COL[ch];g.beginPath();g.arc(canvas.width/2+(x-7.5)*k,canvas.height/2+(y-6.5)*k,k*.42,0,7);g.fill()}));
}
const pool=s=>CARDS.filter(x=>x.s===s&&!/^the-/.test(x.id));
function list(){
  stop();const won=BOSS.filter((_,s)=>A.got("boss","s"+s)?.[0]).length;
  A.frame("Boss fights",`<div class="gwrap wide0"><h1 class="gh" tabindex="-1">${won===13?"All thirteen are down":"Thirteen bosses stand in the way"}</h1><p class="lead">Each one guards a topic. A right answer knocks pieces off it, and a fast one hits twice as hard. You have three shields.</p>
  <ul class="wall">${BOSS.map((b,s)=>{const g=A.got("boss","s"+s),met=pool(s).filter(x=>rec(x.id)[0]).length;return`<li><button data-boss="${s}"><canvas aria-hidden="true"></canvas><b>${b.name}</b><small>${SECT[s]}</small><small>${g?.[0]?`Beaten ${A.games.call.pips(g[0])}`:g?"It won last time":`You know ${met} of ${pool(s).length}`}</small></button></li>`}).join("")}</ul></div>`);
  document.querySelectorAll(".wall canvas").forEach((e,s)=>portrait(e,s,A.got("boss","s"+s)?.[0]));
}
function fight(s){
  const all=pool(s),b=BOSS[s];
  B={s,hp:HP,shields:3,run:0,miss:[],fly:[],shots:[],shake:0,t:0,phase:"in",deck:mix(all),dots:[],asked:0};
  b.art.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch!==".")B.dots.push({x:x-7.5,y:y-6.5,c:COL[ch],eye:ch==="o"})}));B.all=B.dots.length;
  A.frame("Boss fight",`<div class="fight"><h1 class="sr" tabindex="-1">Fight: ${b.name}</h1><div class="arena"><canvas id="bCv" aria-hidden="true"></canvas><p class="bname">${b.name}</p><p id="bSay" aria-live="polite"></p></div>
  <div class="ask1"><p id="bSide" class="note"></p><p id="bQ"></p><div class="opts" id="bOpts"></div><div id="bAfter" aria-live="assertive"></div></div></div>`);
  cv=$("bCv");fit();ro?.disconnect();ro=new ResizeObserver(()=>cv?.isConnected&&fit());ro.observe(cv.parentNode);A.info("");A.sfx("page");
  last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);setTimeout(()=>B&&B.s===s&&B.phase==="in"&&ask(),A.still()?0:900);
}
function mix(all){let q=[];return{next(){if(!q.length)q=shuffle(all).sort((a,b)=>(rec(a.id)[0]?0:1)-(rec(b.id)[0]?0:1)+(Math.random()-.5)*1.2);return q.shift()},again(x){q.splice(2,0,x)}}}
function fit(){const r=cv.parentNode.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;c=cv.getContext("2d");c.setTransform(d,0,0,d,0,0)}
const spot=()=>({x:W<620?W*.66:W*.7,y:H*.5,k:Math.min(H*.84/14,W*(W<620?.62:.5)/17)}),me=()=>({x:W<620?W*.15:W*.18,y:H*.62});
function ask(){
  const x=B.deck.next(),term=x.k==="std"?Math.random()<.5:x.k==="err"&&Math.random()<.4,label=term?y=>y.t:y=>y.m,o=A.three(x,label);
  B.c=x;B.term=term;B.opts=o;B.right=o.indexOf(x);B.phase="ask";B.t=0;B.asked++;
  const read=(term?x.m.length:o.reduce((n,y)=>n+y.m.length,x.t.length));B.T=Math.max(6.5,11-B.asked*.18)+read/26;
  $("bSide").textContent=term?"What’s it called?":x.k==="fix"?"What’s your first move?":x.k==="int"?"What are they really asking?":x.k==="err"?"What does it mean?":"What is it, simply?";
  $("bQ").className=term?"mean":"term";$("bQ").innerHTML=fmt(term?x.m:x.t);$("bAfter").innerHTML="";
  $("bOpts").innerHTML=o.map((y,i)=>`<button data-hit="${i}"><small>${i+1}</small><span class="${term?"term":""}">${fmt(label(y))}</span><small></small></button>`).join("");
}
function answer(i){
  if(B.phase!=="ask")return;const ok=i===B.right,x=B.c,b=[...$("bOpts").children];b.forEach((e,j)=>{e.disabled=true;if(j===B.right){e.classList.add("ok");e.lastChild.textContent="Correct"}else if(j===i){e.classList.add("no");e.lastChild.textContent="Your pick"}});
  if(ok){
    const fast=B.t<Math.min(4,B.T*.36),dmg=fast||++B.run%3===0?2:1;B.hp=Math.max(0,B.hp-dmg);B.phase="hit";A.fixed(x.id);A.joy(b[B.right],B.row=(B.row||0)+1,{label:false,big:false});say(fast?"Fast! Double hit.":dmg===2?"Three in a row. Double hit.":["Good hit.","Right.","It felt that.","Nice."][Math.random()*4|0]);
    B.shots.push({k:0,from:"me",n:dmg});B.after=()=>B.hp?ask():win();B.wait=A.still()?.5:1.15;
  }else{
    B.run=B.row=0;B.shields--;B.phase="hurt";B.miss.push(x.id);A.missed(x.id);B.deck.again(x);A.sfx("bad");say(i<0?"Too slow!":"Ouch.");B.shots.push({k:0,from:"boss",n:1});B.wait=1e9;
    $("bAfter").innerHTML=`<p><b>${fmt(x.t)}</b>: ${fmt(x.m.charAt(0).toLowerCase()+x.m.slice(1))}</p><button class="hot" id="bNext">${B.shields?"Keep fighting":"See what happened"}</button>`;setTimeout(()=>$("bNext")?.focus({preventScroll:true}),350);
  }
}
const say=t=>{const e=$("bSay");e.textContent=t;e.classList.remove("on");void e.offsetWidth;e.classList.add("on")};
function win(){
  B.phase="end";const s=B.s;boom(B.dots.length);A.sfx("win");A.noise(.8,.14,1200);const sh=B.shields,miss=B.miss;A.beat("boss","s"+s,sh);
  setTimeout(()=>{if(!B)return;stop();const left=BOSS.filter((_,i)=>!A.got("boss","s"+i)?.[0]).length;A.over({name:"Boss fight",head:`${BOSS[s].name} is down`,big:sh,unit:sh===1?"shield left":"shields left",sub:left?`${left} ${left===1?"boss":"bosses"} to go. ${sh===3?"Not a scratch on you.":"Beat it again without losing a shield for a perfect win."}`:"That was the last one. Every topic is yours.",miss,again:"Fight it again",extra:`<button data-boss="wall">Choose another boss</button>`});again=s},A.still()?200:1700);
}
let again=0;
function lose(){const s=B.s,h=B.hp,miss=B.miss;stop();A.sfx("lose");A.beat("boss","s"+s,0);again=s;A.over({name:"Boss fight",head:`${BOSS[s].name} wins this time`,big:h,unit:h===1?"hit short":"hits short",sub:h<4?"So close. The ones that got you are below. Read them once and go again.":"Read the ones below, or let the teacher explain this topic first.",miss,again:"Fight it again",extra:`<button data-boss="wall">Choose another boss</button><button data-boss="teach">Ask the teacher</button>`})}
function boom(n){const {x,y,k}=spot();for(let i=0;i<n&&B.dots.length;i++){const j=Math.random()*B.dots.length|0,d=B.dots[B.phase==="end"?0:j];B.dots.splice(B.dots.indexOf(d),1);const a=Math.atan2(d.y,d.x)+(Math.random()-.5),v=120+Math.random()*320;B.fly.push({x:x+d.x*k,y:y+d.y*k,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120,c:d.c,r:k*.42,life:1.5})}}
function loop(t){
  if(!B||!cv?.isConnected)return;raf=requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000);last=t;if(document.hidden)return;
  if(B.phase==="ask"){B.t+=dt;if(B.t>=B.T)answer(-1)}
  if(B.wait!=null&&B.phase!=="ask"&&(B.wait-=dt)<=0&&B.after){const f=B.after;B.after=null;B.wait=null;f();if(!B)return}
  for(const s of B.shots){s.k+=dt*2.6;if(s.k>=1&&!s.hit){s.hit=true;B.shake=s.from==="me"?10:18;if(s.from==="me"){if(B.phase!=="end"){const want=Math.round(B.all*B.hp/HP);boom(Math.max(0,B.dots.length-want))}A.noise(.25,.1,1600)}else{B.hurt=1;A.noise(.4,.18,500)}}}
  B.shots=B.shots.filter(s=>s.k<1.2);B.shake=A.still()?0:Math.max(0,B.shake-dt*34);B.hurt=Math.max(0,(B.hurt||0)-dt*1.6);
  B.fly=B.fly.filter(d=>{d.life-=dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=620*dt;if(d.y>H-6&&d.vy>0){d.y=H-6;d.vy*=-.4;d.vx*=.7}return d.life>0});
  paint(t/1000);
}
function paint(t){
  c.clearRect(0,0,W,H);c.save();if(B.shake)c.translate((Math.random()-.5)*B.shake,(Math.random()-.5)*B.shake);
  const {x,y,k}=spot(),m=me(),p=B.phase==="ask"?B.t/B.T:0,still=A.still(),bob=still?0:Math.sin(t*2)*k*.35,lean=still?0:p>.75?Math.sin(t*40)*k*.12:0,blink=(t%3.4)<.12;
  c.fillStyle="#ffffff10";for(let gx=14;gx<W;gx+=26)for(let gy=14;gy<H;gy+=26){c.beginPath();c.arc(gx,gy,1.4,0,7);c.fill()}
  for(const d of B.dots){const w=still?0:Math.sin(t*3+d.y*.7)*k*.09;c.fillStyle=d.eye&&!blink?(p>.6?"#ff4f00":d.c):d.eye?"#6d727a":d.c;c.beginPath();c.arc(x+d.x*k+w+lean,y+d.y*k+bob,k*(d.eye&&p>.6?.5:.43),0,7);c.fill()}
  // your server: one light per shield
  const sw=Math.min(74,W*.17),sh=sw*1.24;c.fillStyle=B.hurt?`rgb(${58+B.hurt*197|0},${62+B.hurt*17|0},${68-B.hurt*68|0})`:"#24272c";c.beginPath();c.roundRect(m.x-sw/2,m.y-sh/2,sw,sh,8);c.fill();
  for(let i=0;i<3;i++){const on=i<B.shields;c.fillStyle="#111316";c.beginPath();c.roundRect(m.x-sw*.4,m.y-sh*.4+i*sh*.28,sw*.8,sh*.2,4);c.fill();c.fillStyle=on?"#f0f1f2":"#ff4f00";c.beginPath();c.arc(m.x-sw*.24,m.y-sh*.3+i*sh*.28,sw*.055,0,7);c.fill();if(on){c.fillStyle="#6d727a";c.fillRect(m.x-sw*.08,m.y-sh*.312+i*sh*.28,sw*.38,sh*.03)}}
  for(const s of B.shots){const a=s.from==="me"?m:{x,y},b=s.from==="me"?{x,y}:m,q=Math.min(1,s.k);c.fillStyle=s.from==="me"?"#f0f1f2":"#ff4f00";for(let i=0;i<9*s.n;i++){const j=q-i*.035;if(j<0||j>1)continue;c.beginPath();c.arc(a.x+(b.x-a.x)*j+Math.sin(i*2.1)*7,a.y+(b.y-a.y)*j-Math.sin(j*3.14)*H*.18+Math.cos(i*1.7)*7,k*.42*(1-i*.03),0,7);c.fill()}}
  for(const d of B.fly){c.globalAlpha=Math.min(1,d.life);c.fillStyle=d.c;c.beginPath();c.arc(d.x,d.y,d.r,0,7);c.fill()}c.globalAlpha=1;
  // the boss charges up: a row of dots fills along the floor
  if(B.phase==="ask"){const n=Math.max(18,W/22|0);for(let i=0;i<n;i++){c.fillStyle=i/n<p?"#ff4f00":"#3a3e45";c.beginPath();c.arc(12+(W-24)*i/(n-1),H-10,3.4,0,7);c.fill()}}
  c.restore();
}
function stop(){B=null;cancelAnimationFrame(raf);ro?.disconnect();cv=null}
A.games.boss={
  open:s=>s!=null&&s!==""?fight(+s):list(),BOSS,portrait,fight,
  click(b){const d=b.dataset;
    if(d.boss==="wall")list();else if(d.boss==="teach")A.open("teach");else if(d.boss!=null)fight(+d.boss);
    else if(d.hit!=null)answer(+d.hit);else if(b.id==="bNext"){if(!B)return;B.shields?ask():lose()}else if(b.id==="gAgain")fight(again)},
  key(e){if(B?.phase==="ask"&&/^[1-3]$/.test(e.key)){e.preventDefault();answer(e.key-1)}},
  close:stop,snap:()=>null,next(){const o=BOSS.map((_,s)=>s).filter(s=>!A.got("boss","s"+s)?.[0]);return(o.length?o:[...BOSS.keys()]).sort((a,b)=>pool(b).filter(x=>rec(x.id)[0]).length/pool(b).length-pool(a).filter(x=>rec(x.id)[0]).length/pool(a).length)[0]},
  get B(){return B}
};
}
