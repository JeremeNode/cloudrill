// 60 seconds: pair the complex front with the simple backend, as many as you can.
{
const A=window.APP,{$,fmt,shuffle,BY}=A;let M=null,raf=0,last=0;
function start(){
  const d=A.deck(c=>c.t.length<=24&&c.m.length<=56,30);M={left:60,pts:0,n:0,run:0,top:0,miss:[],d,L:Array(5).fill(null),R:Array(5).fill(null),a:null,b:null,lock:false};
  A.frame("60 seconds",`<div class="pairs"><div class="ptop"><div class="prog" id="mBar"><i></i></div><span id="mLeft"></span></div><p id="mPts"></p><div class="two"><div><h1 class="note" tabindex="-1">The complex front</h1><div id="mL"></div></div><div><h2 class="note">The simple backend</h2><div id="mR"></div></div></div></div>`);
  fill();A.sfx("page");cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop);
}
function fill(){ // refill two at a time and shuffle, so a new pair never gives itself away
  const l=[0,1,2,3,4].filter(i=>!M.L[i]),free=[0,1,2,3,4].filter(i=>!M.R[i]);let r=shuffle(free);for(let t=0;t<9&&r.filter((x,k)=>x===l[k]).length>1;t++)r=shuffle(free);const on=new Set([...M.L,...M.R].filter(Boolean).flatMap(id=>[id,...BY[id].clash]));
  for(let k=0;k<l.length;k++){let c,g=0;do c=M.d.next();while((on.has(c.id)||[...on].some(i=>BY[i]?.m===c.m))&&++g<40);on.add(c.id);c.clash.forEach(x=>on.add(x));M.L[l[k]]=M.R[r[k]]=c.id}
  draw();
}
function draw(){const f=(ids,s,sel)=>ids.map((id,i)=>id?`<button data-${s}="${i}" aria-pressed="${sel===i}" class="${s==="l"?"term":""}">${fmt(s==="l"?BY[id].t:BY[id].m)}</button>`:`<button class="done0" disabled></button>`).join("");$("mL").innerHTML=f(M.L,"l",M.a);$("mR").innerHTML=f(M.R,"r",M.b);
  $("mPts").innerHTML=`<b>${M.pts.toLocaleString("en-US")}</b><span>${M.run>1?`${M.run} in a row`:"points"}</span>`}
function pick(side,i){
  if(!M||M.lock)return;if(side==="l")M.a=M.a===i?null:i;else M.b=M.b===i?null:i;
  if(M.a==null||M.b==null){A.sfx("tick");draw();return}
  const x=M.L[M.a],y=M.R[M.b];
  if(x===y){M.run++;M.top=Math.max(M.top,M.run);M.n++;M.pts+=100+Math.min(10,M.run-1)*25;A.joy($(side==="l"?"mL":"mR").children[i],M.run,{ink:false,label:false,big:false,art:false});M.L[M.a]=M.R[M.b]=null;M.a=M.b=null;A.fixed(x);draw();JOY.bump($("mPts").firstChild);if(M.L.filter(Boolean).length<=3){M.lock=true;setTimeout(()=>{if(!M)return;M.lock=false;fill()},A.still()?0:240)}}
  else{M.run=0;M.left=Math.max(0,M.left-3);M.miss.push(x);A.missed(x);A.sfx("bad");draw();const e=[$("mL").children[M.a],$("mR").children[M.b]];M.a=M.b=null;M.lock=true;e.forEach(q=>q.classList.add("no"));setTimeout(()=>{if(!M)return;M.lock=false;draw()},460)}
}
function loop(t){if(!M||!$("mBar"))return;raf=requestAnimationFrame(loop);const dt=Math.min(.1,(t-last)/1000);last=t;if(document.hidden)return;const s=Math.ceil(M.left);M.left-=dt;if(Math.ceil(M.left)<s&&M.left<5)A.sfx("tick");$("mBar").firstChild.style.left=Math.max(0,100-M.left/60*100)+"%";$("mLeft").textContent=Math.max(0,Math.ceil(M.left))+" s";if(M.left<=0)over()}
function over(){const m=M,was=A.got("match","run")?.[0]||0;M=null;cancelAnimationFrame(raf);const top=A.beat("match","run",m.pts);A.sfx(top?"win":"lose");A.over({name:"60 seconds",head:top&&was?"New record":"Time",big:m.pts.toLocaleString("en-US"),unit:"points",sub:`${m.n} ${m.n===1?"pair":"pairs"}, ${m.top} in a row at best. ${was?(top?`Your old best was ${was.toLocaleString("en-US")}.`:`Your best is ${was.toLocaleString("en-US")}.`):""}`,miss:m.miss,again:"60 more seconds"})}
A.games.match={open:start,click(b){if(b.id==="gAgain")start();else if(b.dataset.l!=null)pick("l",+b.dataset.l);else if(b.dataset.r!=null)pick("r",+b.dataset.r)},close(){M=null;cancelAnimationFrame(raf)},snap:()=>null,get M(){return M}};
}
