// The teacher: talks, draws a working system on the board, and reacts to what you touch.
//
// A lesson is a list of steps, and an answer from Claude comes back in the same form, one step a line:
//   {say:"words", do:[ops]}                       ops run in order while the words are spoken
//   {try:"what to do", until:"kill"|"traffic"|"add"|"any"}   waits for the student to do it
//   {ask:"question", opts:[a,b,c], right:0, yes:"", no:""}
// ops: ["node",id,kind,col,row,name] col 0-11, row 0-5   ["link",a,b]  ["copy",a,b]  ["zone",id,col0,row0,col1,row1,name]
//      ["run",id,speed]  ["traffic",n]  ["kill",id]  ["up",id]  ["bad",id]  ["good",id]  ["share",a,b,percent]  ["auto",id]  ["heal",id]
//      ["ring",id]  ["note",id,col,row,text]  ["pair",front,back]  ["gone",id]  ["clear"]
// What happens when something breaks is worked out here, by rules, never by the model.
{
const A=window.APP,{$,esc,fmt,plain,BY,CARDS,rec,more}=A;
const ICON={person:"M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.6-6.500 8-6.500s8 2.500 8 6.500",browser:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 2.500 4 5.500 4 9s-1 6.500-4 9c-3-2.500-4-5.500-4-9s1-6.500 4-9z",dns:"M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6",cdn:"M12 12V3M12 12l8-4M12 12l8 5M12 12v9M12 12l-8 5M12 12L4 8",balancer:"M3 12h6M9 12l9-7M9 12h10M9 12l9 7",server:"M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",container:"M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500",function:"M7 4h3l7 16M12 10L7 20",database:"M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3",standby:"M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6",cache:"M13 3L5 14h6l-1 7 8-11h-6z",queue:"M3 6h4v12H3zM10 6h4v12h-4zM17 6h4v12h-4z",worker:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900L7 7M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100",storage:"M4 6l2 14h12l2-14M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3z",lock:"M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",key:"M8 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 13l9-9M16 8l3 3",firewall:"M3 5h18v14H3zM3 10h18M3 15h18M9 5v5M15 10v5M9 15v4",gateway:"M6 21V4h12v17M3 21h18M14.500 12h.01",building:"M5 21V3h14v18M3 21h18M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2",file:"M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",code:"M8 7l-5 5 5 5M16 7l5 5-5 5",alarm:"M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",robot:"M5 8h14v11H5zM12 8V4M9 13h.01M15 13h.01M2 12v4M22 12v4",money:"M3 6h18v12H3zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",clock:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3",cloud:"M7 19a5 5 0 0 1-.600-9.960A6 6 0 0 1 18 9a5 5 0 0 1 0 10z"};
const WORKS=new Set(["dns","cdn","balancer","server","container","function","database","standby","cache","queue","worker","storage","gateway","firewall","building"]);
const DOES=new Set(["server","container","function","building"]); // the ones that carry load
const CAP=7,BASE=5; // requests a second one server can take, and how many arrive at normal traffic

// ---------- the board ----------
let W=null,cv=null,g=null,bw=0,bh=0,tall=false,raf=0,last=0,ro=null;
const blank=()=>({nodes:{},links:[],zones:{},notes:{},src:null,speed:1,traffic:1,dots:[],done:[],shares:{},auto:null,pair:null});
const at=(c,r)=>tall?[(.14+.72*r/5)*bw,(.075+.85*c/11)*bh]:[(.065+.87*c/11)*bw,(.11+.78*r/5)*bh];
const mid=n=>at(n.c,n.r);
function place(n){const [x,y]=mid(n);n.el.style.left=x+"px";n.el.style.top=y+"px"}
function placeZone(z){const a=at(z.b[0],z.b[1]),b=at(z.b[2],z.b[3]),px=tall?52:Math.min(66,bw*.066),py=tall?35:46,up=tall?22:10,l=Math.max(2,Math.min(a[0],b[0])-px),t=Math.max(2,Math.min(a[1],b[1])-py-up);Object.assign(z.el.style,{left:l+"px",top:t+"px",width:Math.min(bw-4-l,Math.abs(a[0]-b[0])+px*2)+"px",height:Math.min(bh-3-t,Math.abs(a[1]-b[1])+py*2+up+4)+"px"})}
function fit(){const b=$("tBoard");if(!b)return;const r=b.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);bw=r.width;bh=r.height;tall=bw<640;b.classList.toggle("tall",tall);cv.width=bw*d;cv.height=bh*d;g=cv.getContext("2d");g.setTransform(d,0,0,d,0,0);
  if(W){Object.values(W.nodes).forEach(place);Object.values(W.zones).forEach(placeZone);Object.values(W.notes).forEach(n=>{const [x,y]=at(n.c,n.r);n.el.style.left=x+"px";n.el.style.top=y+"px"})}home()}
const id0=s=>String(s).slice(0,24),num=(v,a,b)=>Math.max(a,Math.min(b,+v||0));
function op(o,fast){
  if(!Array.isArray(o))return;const [k,id,...x]=o,B=$("tBoard");
  if(k==="clear"){for(const n of [...Object.values(W.nodes),...Object.values(W.zones),...Object.values(W.notes)])n.el.remove();const s=W.speed;W=blank();W.speed=s;$("tPair").hidden=true;tools();return}
  if(k==="node"){
    if(Object.keys(W.nodes).length>16)return;let n=W.nodes[id0(id)];const kind=ICON[x[0]]?x[0]:"server";
    if(!n){n=W.nodes[id0(id)]={id:id0(id),up:true,bad:false,load:0,hits:0};n.el=document.createElement("button");n.el.className="nd";n.el.dataset.nd=n.id;B.append(n.el)}
    let c=num(x[1],0,11),r=num(x[2],0,5);if(n.c==null){const free=(a,b)=>a>=0&&a<=11&&b>=0&&b<=5&&!Object.values(W.nodes).some(o=>o!==n&&Math.abs(o.c-a)<1.5&&Math.abs(o.r-b)<1.4),d=[[0,0],[0,2],[0,-2],[2,0],[-2,0],[2,2],[-2,2],[2,-2],[-2,-2],[0,3.5],[0,-3.5]].find(([a,b])=>free(c+a,r+b));if(d){c+=d[0];r+=d[1]}} // nothing lands on top of something else
    Object.assign(n,{kind,c,r,name:String(x[3]||x[0]).slice(0,34)});
    n.el.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[kind]}"/></svg><span>${esc(n.name)}</span><i></i>`;look(n);place(n);if(!fast)n.el.classList.add("born");go(n,fast);tools();return}
  if(k==="zone"){let z=W.zones[id0(id)];if(!z){z=W.zones[id0(id)]={id:id0(id),el:document.createElement("div")};z.el.className="zn";B.prepend(z.el)}z.b=[num(x[0],0,11),num(x[1],0,5),num(x[2],0,11),num(x[3],0,5)];z.name=String(x[4]||"").slice(0,40);z.el.innerHTML=`<button data-zn="${esc(z.id)}">${esc(z.name)}</button>`;placeZone(z);if(!fast)z.el.classList.add("born");return}
  if(k==="note"){let n=W.notes[id0(id)];if(!n){n=W.notes[id0(id)]={el:document.createElement("p")};n.el.className="nt";B.append(n.el)}n.c=num(x[0],0,11);n.r=num(x[1],0,5);n.el.innerHTML=fmt(String(x[2]||"").slice(0,90));const [px,py]=at(n.c,n.r);n.el.style.left=px+"px";n.el.style.top=py+"px";if(!fast)n.el.classList.add("born");return}
  if(k==="pair"){$("tPair").innerHTML=`<div><small>The complex front</small><p>${fmt(String(id))}</p></div><div><small>The simple backend</small><p>${fmt(String(x[0]||""))}</p></div>`;$("tPair").hidden=false;return}
  if(k==="link"||k==="copy"){const a=W.nodes[id0(id)],b=W.nodes[id0(x[0])];if(a&&b&&!W.links.some(l=>l.a===a&&l.b===b)){W.links.push({a,b,copy:k==="copy",born:fast?0:performance.now(),off:0});go(b,fast)}return}
  if(k==="share"){W.shares[id0(id)+">"+id0(x[0])]=num(x[1],0,100);return}
  if(k==="traffic"){W.traffic=num(id,0,10);tools();return}
  if(k==="gone"){const i=id0(id),n=W.nodes[i];if(n){n.el.remove();delete W.nodes[i];W.links=W.links.filter(l=>l.a!==n&&l.b!==n)}W.zones[i]?.el.remove();delete W.zones[i];W.notes[i]?.el.remove();delete W.notes[i];if(id==="pair")$("tPair").hidden=true;tools();return}
  const n=W.nodes[id0(id)];if(!n)return;
  if(k==="run"){W.src=n;W.speed=num(x[0]||1,.3,3);tools()}
  else if(k==="kill"){n.up=false;n.cut=performance.now();look(n);go(n,fast)}
  else if(k==="up"){n.up=true;look(n);go(n,fast)}
  else if(k==="bad"||k==="good"){n.bad=k==="bad";look(n);go(n,fast)}
  else if(k==="auto")W.auto={lb:n,at:0};
  else if(k==="heal")n.heal=true;
  else if(k==="ring"){go(n,fast);if(!fast){n.el.classList.remove("ring");void n.el.offsetWidth;n.el.classList.add("ring")}}
}
function look(n){n.el.classList.toggle("off",!n.up);n.el.classList.toggle("sick",n.bad&&n.up);n.el.classList.toggle("alive",WORKS.has(n.kind));n.el.setAttribute("aria-label",n.name+(n.up?n.bad?", broken version":"":", switched off")+(WORKS.has(n.kind)?`. Press to switch it ${n.up?"off":"on"}`:""))}
function tools(){
  const has=!!W.src,lb=Object.values(W.nodes).find(n=>n.kind==="balancer");
  $("tTools").hidden=!has;$("tAdd").hidden=!lb||boxes().length>3||!!W.auto;if(+$("tTraffic").value!==W.traffic)$("tTraffic").value=W.traffic;$("tTrafficN").textContent=W.traffic+"×";
}
const boxes=()=>{const lb=Object.values(W.nodes).find(n=>n.kind==="balancer");return lb?W.links.filter(l=>l.a===lb&&!l.copy).map(l=>l.b):[]};
function addBox(){ // one more server behind the load balancer; the others move over
  const b=boxes(),lb=Object.values(W.nodes).find(n=>n.kind==="balancer");if(!lb||!b.length||b.length>3)return null;const like=b[0],id="srv"+Math.random().toString(36).slice(2,6);
  op(["node",id,like.kind,like.c,5,like.name.replace(/ ?[A-D\d]*$/,"")+" "+(b.length+1)]);const all=[...b,W.nodes[id]];all.forEach((n,i)=>{n.r=all.length===1?2:i*5/(all.length-1);place(n)});
  op(["link",lb.id,id]);for(const l of W.links.filter(l=>l.a===like&&!l.copy))op(["link",id,l.b.id]);return W.nodes[id];
}
function dropBox(){const b=boxes().filter(n=>n.id.startsWith("srv"));if(!b.length)return;op(["gone",b.at(-1).id]);const all=boxes();all.forEach((n,i)=>{n.r=all.length===1?2:i*5/(all.length-1);place(n)})}

// ---------- traffic: every dot is one request, and it finds its own way ----------
function next(n){
  const out=W.links.filter(l=>l.a===n&&!l.copy);if(!out.length)return null;
  if(n.kind==="balancer"){const ok=out.filter(l=>l.b.up||performance.now()-l.b.cut<700);if(!ok.length)return false;const w=ok.map(l=>W.shares[n.id+">"+l.b.id]??100/ok.length);let x=Math.random()*w.reduce((a,b)=>a+b,0);return ok[w.findIndex(v=>(x-=v)<0)]||ok[0]}
  const c=out.find(l=>l.b.kind==="cache"&&l.b.up);if(c)return c;const rest=out.filter(l=>l.b.kind!=="cache");return rest.length?rest[Math.random()*rest.length|0]:null;
}
function arrive(d){
  const n=d.l.b,now=performance.now();n.hits++;
  if(!n.up&&n.kind==="cdn"){const l=next(n);if(l){d.l=l;d.k=0;return}} // no nearby copies: straight on to your servers
  if(!n.up){
    if(n.kind==="database"){const s=W.links.find(l=>l.a===n&&l.copy&&l.b.up)?.b;if(s&&now-n.cut>1800){finish(d,true,s);return}}
    if(n.kind==="cache"){const l=W.links.find(l=>l.a===d.l.a&&l.b.kind==="database")||W.links.find(l=>l.a===n&&!l.copy);if(l&&l.b.up){d.l=l;d.k=0;return}}
    return finish(d,false,n);
  }
  if(n.bad)return finish(d,false,n);
  if(n.load>1&&Math.random()>1/n.load)return finish(d,false,n);
  if(n.kind==="cdn"&&Math.random()<.65)return finish(d,true,n);
  if(n.kind==="cache"){if(Math.random()<.8)return finish(d,true,n);const l=W.links.find(l=>l.a===n&&!l.copy)||W.links.find(l=>l.a===d.l.a&&l.b.kind==="database");if(l){d.l=l;d.k=0;return}return finish(d,true,n)}
  if(n.kind==="queue"){n.full=(n.full||0)+1;return finish(d,true,n)}
  const l=next(n);if(l===false)return finish(d,false,n);if(!l)return finish(d,true,n);d.l=l;d.k=0;
}
function finish(d,ok,n){d.gone=true;W.done.push(ok);if(W.done.length>60)W.done.shift();const [x,y]=mid(n);W.puffs=(W.puffs||[]).concat({x,y,t:0,ok}).slice(-40)}
let spawn=0,sec=0;
function tick(t){
  if(!$("tBoard")){raf=0;return}raf=requestAnimationFrame(tick);const dt=Math.min(.05,(t-last)/1000);last=t;if(document.hidden||!W||!g)return;
  if(W.src){
    spawn+=dt*BASE*W.traffic*W.speed;while(spawn>=1){spawn--;if(W.dots.length<240){const dn=W.links.find(l=>l.a===W.src&&l.b.kind==="dns"&&!l.b.up),l=dn||next(W.src);if(l)W.dots.push({l,k:-Math.random()*.1,off:(Math.random()-.5)*9})}}
    sec+=dt;if(sec>.5){for(const n of Object.values(W.nodes)){const cap=n.kind==="database"?CAP*2.6:DOES.has(n.kind)?CAP:0,v=cap?n.hits/sec/cap/W.speed:0;n.load=n.load*.45+v*.55;n.hits=0;const b=n.el.lastChild;b.style.width=cap?Math.min(100,n.load*100)+"%":"0";n.el.classList.toggle("hotload",n.load>1&&n.up)}sec=0;score();
      if(W.auto&&t-W.auto.at>1100){const b=boxes().filter(n=>n.up),avg=b.reduce((a,n)=>a+n.load,0)/(b.length||1);if(avg>.85&&boxes().length<4){W.auto.at=t;const n=addBox();if(n&&!W.auto.said){W.auto.said=true;hear("scaled")}}else if(avg<.3&&boxes().length>2){W.auto.at=t;dropBox()}}}
    for(const n of Object.values(W.nodes))if(n.heal&&!n.up&&t-n.cut>1900){n.up=true;n.load=0;look(n);n.el.classList.remove("born");void n.el.offsetWidth;n.el.classList.add("born");hear("healed",n)}
  }
  const v=(tall?230:300)*W.speed;
  for(const d of W.dots){const a=mid(d.l.a),b=mid(d.l.b);d.k+=v*dt/Math.max(40,Math.hypot(b[0]-a[0],b[1]-a[1]));if(d.k>=1)arrive(d);if(!W.links.includes(d.l))d.gone=true}
  W.dots=W.dots.filter(d=>!d.gone);paint(t,dt);
}
function paint(t,dt){
  g.clearRect(0,0,bw,bh);g.lineWidth=2;
  for(const l of W.links){const a=mid(l.a),b=mid(l.b),k=l.born?Math.min(1,(t-l.born)/520):1;g.strokeStyle="#5b6068";g.setLineDash(l.copy?[3,6]:[]);g.beginPath();g.moveTo(...a);g.lineTo(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k);g.stroke();
    if(l.copy&&l.a.up){const q=(t/1600)%1;g.fillStyle="#a8acb2";g.beginPath();g.arc(a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,2.6,0,7);g.fill()}}
  g.setLineDash([]);
  for(const d of W.dots){if(d.k<0)continue;const a=mid(d.l.a),b=mid(d.l.b),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ox=-(b[1]-a[1])/L*d.off,oy=(b[0]-a[0])/L*d.off;g.fillStyle="#f0f1f2";g.beginPath();g.arc(a[0]+(b[0]-a[0])*d.k+ox,a[1]+(b[1]-a[1])*d.k+oy,3.6,0,7);g.fill()}
  for(const p of W.puffs||[]){p.t+=dt*2.2;if(p.ok){g.strokeStyle=`rgba(240,241,242,${.35*(1-p.t)})`;g.beginPath();g.arc(p.x,p.y,30+p.t*16,0,7);g.stroke()}else{g.fillStyle=`rgba(255,79,0,${1-p.t})`;for(let i=0;i<4;i++){const a=i*1.57+p.x;g.beginPath();g.arc(p.x+Math.cos(a)*(30+p.t*26),p.y+Math.sin(a)*(26+p.t*26)+p.t*p.t*22,4,0,7);g.fill()}}}
  W.puffs=(W.puffs||[]).filter(p=>p.t<1);
}
function score(){const e=$("tOk");if(!W.done.length){e.textContent="";return}const p=Math.round(W.done.filter(Boolean).length/W.done.length*100);e.textContent=p+(tall?"% answered":"% of requests answered");e.className=p<90?"low":""}

// ---------- the teacher on the board ----------
function go(n,fast){const b=$("tBot");if(!b||fast)return;const [x,y]=mid(n);b.style.transform=`translate(${Math.min(bw-54,x+(tall?30:46))}px,${Math.max(4,y-58)}px)`;b.classList.toggle("left",x<(+b.dataset.x||0));b.dataset.x=x}
function home(){const b=$("tBot");if(b){b.style.transform=`translate(12px,${bh-62}px)`;b.dataset.x=0}}

// ---------- voice ----------
// Claude’s voice where the page can use it, the device’s own voice where it can’t, captions always.
const V={T:null,on:true,rate:1,q:[],timer:0,kind:"",fresh:true,mode(){return!this.on||A.muted()?"":this.T?"claude":this.S&&speechSynthesis.getVoices().some(v=>/^en/.test(v.lang))?"device":""},
  S:typeof speechSynthesis!=="undefined",
  say(lines,fresh){
    const m=this.mode();if(fresh&&m!=="claude")this.stop();this.kind=m;
    if(m==="claude"){const L=lines.map(l=>({text:l.text,id:l.id}));(fresh?this.T.speak(L,{rate:this.rate,language:"en"}):this.T.add(L,{rate:this.rate,language:"en"})).catch(e=>this.fail(e));return}
    this.q.push(...lines);if(!this.timer)this.pump();
  },
  pump(){const l=this.q.shift();if(!l){this.timer=0;this.talk(false);this.idle("completed");return}
    this.line(l.id);this.talk(true);const ms=(800+l.text.length*58)/this.rate,nx=()=>{clearTimeout(this.timer);if(this.timer)this.pump()};
    if(this.kind==="device"){const u=new SpeechSynthesisUtterance(l.text);u.lang="en-US";u.rate=this.rate;u.onend=nx;u.onerror=()=>{if(this.timer){this.kind="";clearTimeout(this.timer);this.timer=setTimeout(nx,ms)}};this.timer=setTimeout(nx,ms*3+4000);speechSynthesis.speak(u)}
    else this.timer=setTimeout(nx,ms)},
  stop(){this.q=[];clearTimeout(this.timer);this.timer=0;if(this.S)try{speechSynthesis.cancel()}catch{}if(this.T?.active?.())this.T.stop().catch(()=>{});this.talk(false)},
  fail(e){if(e.code==="stopped")return;if(!K){if(e.code!=="busy"&&e.code!=="no_gesture")this.T=null;if(this.live())this.idle("completed");return}if(["rate_limited","unavailable","not_granted","upstream_error"].includes(e.code)){this.T=null;said("The voice isn’t available right now, so read along with the captions.")}if(e.code==="no_gesture"){pause();return}if(e.code==="busy"){setTimeout(()=>{if(K&&!K.paused){Object.assign(K,{handed:K.i,begun:false,live:false});feed(true)}},700);return}if(!K.paused){K.handed=K.i;feed(true)}},
  talk(on){$("tBot")?.classList.toggle("talk",on)},
  reset(){this.line=line;this.idle=idle;this.live=()=>K?.live}
};
A.voice=V;

// ---------- playing steps ----------
let K=null,L=null,after=null; // K the talk that’s playing, L the lesson it belongs to
const waits=s=>!!(s.try||s.ask),words=s=>plain(String(s.say||"")).replace(/\s+/g," ").trim();
const talk=(steps,o={})=>({key:Math.random().toString(36).slice(2,7),steps,i:0,handed:0,closed:true,paused:false,...o});
function feed(fresh){
  const k=K;if(!k||k.paused)return;const out=[];
  while(k.handed<k.steps.length&&!waits(k.steps[k.handed])){const s=k.steps[k.handed],w=words(s);if(w)out.push({text:w.slice(0,1900),id:k.key+":"+k.handed});else(s.do||[]).forEach(o=>op(o));k.handed++}
  if(out.length){k.live=true;V.say(out,fresh||!k.begun);k.begun=true}else if(!k.live)settle();
}
function line(id){ // a line starts: show its words, and draw while it’s spoken
  const [key,j]=String(id).split(":");V.at=key;if(!K||K.key!==key)return;finishDrawing();const s=K.steps[K.i=+j];caption(s.say);bar();const ops=s.do||[],ms=words(s).length*52/V.rate;
  todo=[...ops];ops.forEach((o,n)=>pens.push(setTimeout(()=>{if(todo[0]===o){todo.shift();op(o)}},A.still()?0:Math.min(ms*.8,ms*(n+.15)/(ops.length+.4)))));
}
let todo=[],pens=[]; // what the current line still has to draw
function finishDrawing(){pens.forEach(clearTimeout);pens=[];for(const o of todo.splice(0))op(o)}
function idle(reason){V.talk(false);const k=K;if(!k||V.at!==k.key||reason==="stopped"||reason==="replaced")return;if(reason==="completed"){k.live=false;settle()}else if(!k.paused)pause()}
function settle(){ // everything handed over has been said
  const k=K;if(!k||k.paused)return;finishDrawing();const s=k.steps[k.handed];
  if(!s){if(k.closed)k.done?.();return}
  if(waits(s)){k.i=k.handed;k.wait=s;bar();(s.do||[]).forEach(o=>op(o));if(s.try){caption(s.try);bubble("Your turn");speakAside(s.try)}else quiz(s)}else feed();
}
function speakAside(t){const m=V.mode();if(m==="claude")V.T.speak(plain(t),{rate:V.rate,language:"en"}).catch(()=>{});else if(m==="device"){const u=new SpeechSynthesisUtterance(plain(t));u.lang="en-US";u.rate=V.rate;speechSynthesis.speak(u)}}
function quiz(s){
  const o=A.shuffle(s.opts.map((t,i)=>({t:String(t),ok:i===(s.right||0)})));caption(s.ask);speakAside(s.ask);k0=s;
  $("tAsk").innerHTML=o.map((x,i)=>`<button data-opt="${x.ok?1:0}">${fmt(x.t)}</button>`).join("");$("tAsk").hidden=false;
}
let k0=null;
function onward(){const k=K;if(!k)return;k.wait=null;bubble("");$("tAsk").hidden=true;k.handed=k.i+1;k.live=false;k.begun=false;feed(true)}
function say(text,then){ // the teacher says one thing outside the script
  const k=talk([{say:text}],{aside:true,done:()=>{K=k.back;then?.()}});k.back=K;K=k;caption(text);feed(true);
}
function pause(){if(!K||K.paused)return;K.paused=true;finishDrawing();V.stop();bar()}
function play(){
  if(!K)return;if(K.aside){K=K.back;if(!K)return}
  if(K.wait&&!K.paused){onward();return} // "skip"
  if(K.paused){K.paused=false;if(K===L?.talk&&L.touched){L.touched=false;rebuild(K.i)}K.handed=K.i;K.begun=false;K.live=false;K.wait=null;bubble("");$("tAsk").hidden=true;feed(true)}else pause();bar();
}
function rebuild(n){W&&op(["clear"],true);home();K.steps.slice(0,n).forEach(s=>(s.do||[]).forEach(o=>op(o,true)))}
function jump(n){if(!L)return;V.stop();finishDrawing();K=L.talk;n=num(n,0,K.steps.length-1);rebuild(n);Object.assign(K,{i:n,handed:n,begun:false,live:false,wait:null,paused:false});$("tAsk").hidden=true;bubble("");feed(true)}
const caption=t=>{const e=$("tCap");if(e)e.innerHTML=fmt(String(t||""))};
const bubble=t=>{const e=$("tTurn");if(e){e.textContent=t;e.hidden=!t}};
const said=t=>{const e=$("tSaid");if(e)e.textContent=t};
function bar(){const k=L?.talk;if(!k||!$("tBar"))return;const p=k.i/Math.max(1,k.steps.length-1)*100;$("tBar").firstChild.style.left=p+"%";$("tBar").setAttribute("aria-valuenow",Math.round(p));
  const on=K&&!K.paused;$("tPlay").textContent=!K||K.paused?"Play":K.wait?"Skip":"Pause";$("tPlay").classList.toggle("hot",!on)}

// ---------- it reacts to what you do, at once ----------
const up=k=>Object.values(W.nodes).filter(n=>n.kind===k&&n.up);
function react(ev,n){
  const lb=Object.values(W.nodes).find(x=>x.kind==="balancer"),b=boxes(),left=b.filter(x=>x.up).length;
  if(ev==="on")return n.kind==="cache"?"It’s back, but empty. It has to learn the popular answers again, so the database stays busy for a moment.":`${n.name} is back, and the traffic finds it again.`;
  if(ev==="add")return"A new server joins, and the load balancer starts sending it people. Nobody had to change the address. That’s horizontal scaling.";
  if(ev==="scaled")return"See that? Nobody pressed anything. The servers got busy, so auto scaling added one by itself.";
  if(ev==="healed")return"And there’s a new one already. You asked for a number of copies, and Kubernetes keeps that promise.";
  if(ev==="zone")return b.length&&left?"A whole building just went dark, and the site is still up, because you kept a copy in another one. That’s high availability.":"Everything was in that one building, so everything is gone. That’s why you spread over two zones.";
  if(ev==="traffic"){const full=[...b,...up("server"),...up("container")].some(x=>x.load>1);return W.traffic>3&&!W.auto&&b.length<4&&b.length?"More people than the servers can handle, so some get turned away. Add a server and watch the orange disappear.":W.auto?"Watch the servers. When they get busy, more will appear.":full?"The one server is full, so the rest are turned away.":W.traffic<2?"Quiet again.":"Still fine. There’s room."}
  if(ev==="off"){
    if(b.includes(n))return left?"The load balancer asks every server if it’s okay. That one stopped answering, so everyone goes to the others.":"That was the last one. The load balancer has nowhere to send people, so they get a 503.";
    if(n.kind==="server"||n.kind==="function"||n.kind==="building")return"That was the only one, so nobody gets in. It’s called a single point of failure.";
    if(n.kind==="container")return n.heal?"Gone. Now watch what happens by itself.":"That copy is gone. The others carry on.";
    if(n.kind==="database"){const s=W.links.some(l=>l.a===n&&l.copy&&l.b.up);return s?"The main database is down. Give it a moment. The standby takes over, and the orange stops. That’s failover.":"The servers are fine, but they can’t look anything up. One database with no standby takes the whole site down."}
    if(n.kind==="standby")return"Nothing changes for your visitors. But now you have no spare, so the next problem will hurt.";
    if(n.kind==="cache")return"Every question now goes to the database. Watch how busy it gets.";
    if(n.kind==="balancer")return"That’s the front door itself. In real life AWS runs several copies of it for you, so this one box is really many machines.";
    if(n.kind==="dns")return"Without the phone book, nobody can find the address. The servers are fine, and nobody can reach them.";
    if(n.kind==="cdn")return"Without the nearby copies, every visitor goes all the way to your servers.";
    if(n.kind==="worker")return"The queue holds everything, and the shop never notices. When the worker comes back, it catches up. That’s loose coupling.";
    if(n.kind==="queue")return"The place to leave work is gone, so new orders have nowhere to go.";
    if(n.kind==="gateway")return"That was the way in from the internet. Everything inside still runs, but nobody outside can reach it.";
    return`${n.name} is off. Follow the dots and see who notices.`}
  return"";
}
function hear(ev,n){ // something changed on the board
  finishDrawing();
  const w=K?.wait?.try,want=K?.wait?.until;
  if(ev==="healed"||ev==="scaled"){if(K?.aside){K.steps.push({say:react(ev,n)});if(K.live)feed();return}if(K&&!K.paused&&!K.wait)return}
  if(w&&(want==="any"||!want||want===ev||(want==="kill"&&(ev==="off"||ev==="zone")))){const t=react(ev,n);bubble("");const k=K;k.wait=null;V.stop();say(t,()=>{if(K!==k)K=k;const s=k.steps[k.i];if(s.then)say(s.then,()=>onward());else onward()});return}
  if(K&&!K.aside)pause();if(L)L.touched=true;
  V.stop();const base=K?.aside?K.back:K;K=base;say(react(ev,n),()=>{
    if(base?.answer&&base.i<base.steps.length-1){Object.assign(base,{paused:false,handed:base.i+1,live:false,begun:false});feed(true)}
    bar();if(L)said("Press Play when you want to carry on with the lesson.")});
}
function poke(id){const n=W.nodes[id];if(!n)return;if(!WORKS.has(n.kind)){n.el.classList.remove("no");void n.el.offsetWidth;n.el.classList.add("no");return}
  n.up=!n.up;n.cut=performance.now();n.load=0;look(n);A.sfx(n.up?"good":"bad");hear(n.up?"on":"off",n)}
function pokeZone(id){const z=W.zones[id];if(!z)return;const [a,b,c,d]=z.b,inside=Object.values(W.nodes).filter(n=>WORKS.has(n.kind)&&n.c>=a&&n.c<=c&&n.r>=b&&n.r<=d);if(!inside.length)return;const off=inside.some(n=>n.up);
  inside.forEach(n=>{n.up=!off;n.cut=performance.now();look(n)});z.el.classList.toggle("dark",off);A.sfx(off?"bad":"good");hear(off?"zone":"on",inside[0])}

// ---------- asking Claude ----------
let sample,mic,ctl=null;
const MANUAL=`You are the teacher in a cloud engineering trainer. You talk, and you draw on a board next to you. The board is a live system: requests really flow through it, and the student can switch parts off.
Reply with ONLY JSON objects, one per line, no other text and no code fence. Each line is one step:
{"say":"spoken words","do":[ops]}
{"try":"one thing for the student to do on the board","until":"kill"}   (until: kill, traffic, add or any)
Rules:
- The first line is the answer in one plain sentence of at most 22 words, as you would say it to a smart 12-year-old. Its "do" starts with ["clear"] if you need a new drawing.
- Then 2 to 6 more lines, at most 34 words each. Say the simple idea first, then the real term for it. Short sentences, everyday words, no markdown.
- If a drawing doesn’t help the question, leave "do" out. Never draw for the sake of it.
- End with one "try" line if there is something on the board worth breaking. Otherwise end with ["pair","the complex front","the simple backend"].
- Be correct. If you aren’t sure of a price, limit or date, say so in the words.
Ops:
["clear"]  ["node",id,kind,col,row,name]  ["link",from,to]  ["copy",database,standby]  ["zone",id,col0,row0,col1,row1,name]  ["run",id of the person or browser]  ["traffic",1-10]  ["kill",id]  ["up",id]  ["bad",id]  ["share",balancer,server,percent]  ["auto",balancer]  ["heal",id]  ["ring",id]  ["note",id,col,row,text]  ["pair",front,back]  ["gone",id]
kinds: ${Object.keys(ICON).join(", ")}
Layout: col 0 (left, where requests start) to 11 (right), row 0 (top) to 5 (bottom). Things in the same column sit at least 2 rows apart. Columns in use are at least 2 apart, better 3. Names have at most 3 words. At most 10 nodes. Add nodes over several lines as you talk about them, and always "run" from the person so the student sees traffic.
How the board behaves: a balancer only sends to servers that are up, a server takes about 1.4 times normal traffic, a database with a "copy" link to a standby fails over after 2 seconds, a cache answers 8 of 10, a cdn answers 2 of 3, a queue accepts work even when its worker is off.`;
const describe=()=>!W||!Object.keys(W.nodes).length?"empty":Object.values(W.nodes).map(n=>`${n.id} (${n.kind}, "${n.name}"${n.up?"":", switched off"}) at ${Math.round(n.c)},${Math.round(n.r)}`).join("; ")+". Links: "+W.links.map(l=>l.a.id+">"+l.b.id).join(", ");
function known(q){ // the drill already knows the plain meaning of 231 terms: say that at once, while Claude thinks
  const t=" "+q.toLowerCase().replace(/[^a-z0-9%./ ]+/g," ")+" ";let best=null;
  for(const c of CARDS){if(c.k!=="std"||/^the-/.test(c.id))continue;for(const w of [plain(c.t).replace(/\s*\(.*\)/,"").toLowerCase(),...(plain(c.t).match(/\(([^)]+)\)/)?.[1].toLowerCase().split(/, ?/)||[])])if(w.length>1&&(t.includes(` ${w} `)||t.includes(` ${w}s `))&&(!best||w.length>best.w.length))best={c,w}}
  return best?.c;
}
async function question(q){
  q=q.trim().slice(0,600);if(!q)return;ctl?.abort();finishDrawing();if(!L&&!$("tBoard"))lesson(null);
  if(L){if(K===L.talk&&!K.paused)pause();L.touched=true}V.stop();bubble("");$("tAsk").hidden=true;$("tPair").hidden=true;$("tQ").value="";said("");
  const c=known(q),k=talk([],{closed:false,answer:true});K=k;
  if(c){const t=plain(c.t)+": "+c.m.charAt(0).toLowerCase()+c.m.slice(1)+".";caption(t);speakAside(t);$("tMore").innerHTML=`<p>${fmt(A.why(c.id))}</p>`}else{caption("Good question. Give me a moment.");$("tMore").innerHTML=""}$("tBot").classList.add("think");
  if(!sample){$("tBot").classList.remove("think");K=L?.talk||null;said(c?"":"Claude isn’t available here, so I can only explain terms from the drill. Try one, like NAT gateway.");bar();return}
  const met=CARDS.filter(x=>x.k==="std"&&rec(x.id)[0]).length,weak=CARDS.filter(x=>rec(x.id)[2]>0).sort((a,b)=>rec(b.id)[2]-rec(a.id)[2]).slice(0,8).map(x=>plain(x.t));
  const prompt=`${MANUAL}\n\nThe student: a beginner who wants to become a senior cloud engineer. They have met ${met} of ${CARDS.filter(x=>x.k==="std").length} terms.${weak.length?" They keep forgetting: "+weak.join(", ")+".":""}\n${L?`They stopped the lesson "${L.name}" to ask this. The last thing you said was: "${words(L.talk.steps[L.talk.i]||{})}"\n`:""}On the board now: ${describe()}\n\nThe student asks: ${q}`;
  ctl=new AbortController();let buf="",n=0,at=0,deep=0,from=0,str=false,skip=false;
  const step=s=>{if(Array.isArray(s?.steps))return s.steps.forEach(step);if(!s||typeof s!=="object"||n>13)return;if(s.do&&!Array.isArray(s.do))delete s.do;if(typeof s.do?.[0]==="string")s.do=[s.do];if(s.ask&&!(Array.isArray(s.opts)&&s.opts.length>1))return;if(!s.say&&!s.try&&!s.do)return;
    if(n++===0)$("tBot")?.classList.remove("think");k.steps.push(s);if(K===k)feed(n===1&&!k.live)};
  const eat=t=>{buf+=t;for(;at<buf.length;at++){const ch=buf[at];if(str){if(skip)skip=false;else if(ch==="\\")skip=true;else if(ch==='"')str=false}else if(ch==='"'&&deep)str=true;else if(ch==="{"){if(!deep++)from=at}else if(ch==="}"&&deep&&!--deep){try{step(JSON.parse(buf.slice(from,at+1)))}catch{}}}}; // each step is used the moment it’s complete
  k.done=()=>{K=L?L.talk:null;bar();said(L?"Press Play to go back to the lesson, or keep playing with the board.":"Tap anything on the board, or ask something else.")};
  try{await sample(prompt,{signal:ctl.signal,cache:false,onText:({delta})=>eat(delta)});k.closed=true;if(!n)throw{code:"empty_completion"};if(K===k&&!k.live)settle()}
  catch(e){$("tBot")?.classList.remove("think");if(e.code==="cancelled")return;k.closed=true;
    const T={not_granted:"You said no to using Claude here, so I can only explain terms from the drill.",rate_limited:"That’s a lot of questions at once, or your Claude usage has run out for now. Try again in a little while.",session_expired:"Please sign in to Claude again, then ask once more."};
    if(["not_granted","sampling_disabled","not_declared","capability_disabled"].includes(e.code))sample=null;if(!n){K=L?.talk||null;said(T[e.code]||"I lost my train of thought. Ask me that once more?");bar()}else if(!k.live)settle()}
}

// ---------- screens ----------
const LESSONS=window.LESSONS||[];let SPECIAL=null; // the one the coach made
const find=id=>id==="special"?SPECIAL:LESSONS.find(x=>x.id===id);
function list(){
  stopAll();L=null;const done=LESSONS.filter(l=>A.got("talk","l-"+l.id)).length;
  A.frame("Teacher",`<div class="gwrap"><h1 class="gh" tabindex="-1">What do you want to understand?</h1><p class="lead">Ask anything, or pick a lesson. I’ll talk, draw it as a working system, and let you break it.</p>
  ${askBar("Try: what happens if a data center burns down?")}
  <ol class="cases lessons">${LESSONS.map(l=>`<li><button data-lesson="${l.id}"><span>${fmt(l.name)}</span><small>${A.got("talk","l-"+l.id)?"Watched":l.mins+" min"}</small></button></li>`).join("")}</ol><p class="note">${done?`${done} of ${LESSONS.length} watched.`:""}</p></div>`);
}
const askBar=ph=>`<form id="tForm" class="tform"><input id="tQ" placeholder="${esc(ph)}" aria-label="Ask the teacher" autocomplete="off" maxlength="600"><button type="button" id="tMic" ${mic?"":"hidden"} aria-label="Ask out loud">Speak</button><button class="hot">Ask</button></form>`;
function lesson(id){
  const l=find(id);stopAll();
  A.frame(l?"Teacher":"Teacher",`<div class="stage"><h1 class="tname" tabindex="-1">${l?fmt(l.name):"Ask me anything"}</h1>
  <div class="tboard" id="tBoard"><canvas id="tCv" aria-hidden="true"></canvas><span id="tOk"></span><div id="tBot" aria-hidden="true"><i></i><i></i><b></b></div><span id="tTurn" hidden></span></div>
  <p id="tCap" aria-live="polite"></p><div id="tAsk" class="tanswers" hidden></div>
  <div class="fb" id="tPair" hidden></div>
  <div class="tctl"><button id="tPlay" ${l?"":"hidden"}>Play</button><div class="prog" id="tBar" role="slider" aria-label="Place in the lesson" aria-valuemin="0" aria-valuemax="100" tabindex="0" ${l?"":"hidden"}><i></i></div><button class="quiet" id="tRate" aria-label="Speed">${V.rate}×</button><button class="quiet" id="tVoice">${V.on?"Voice on":"Voice off"}</button></div>
  <div class="ttools" id="tTools" hidden><label>Traffic <input type="range" id="tTraffic" min="1" max="10" step="1" value="1"><output id="tTrafficN">1×</output></label><button id="tAdd">Add a server</button><span>Tap anything on the board to switch it off.</span></div>
  ${askBar(l?"Stop me and ask a question":"Ask about anything in the cloud")}<p class="note" id="tSaid" role="status"></p><div id="tMore"></div></div>`);
  cv=$("tCv");W=blank();fit();ro?.disconnect();ro=new ResizeObserver(fit);ro.observe($("tBoard"));last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);home();
  if(l){L={id:l.id,name:l.name,talk:talk(l.steps,{done:()=>finished(l)})};K=L.talk}else L=null;
}
function finished(l){
  A.beat("talk",l.id==="special"?"n-"+l.at:"l-"+l.id,1);A.queue(l.terms||[]);K=null;bar();const nx=LESSONS[(LESSONS.indexOf(l)+1)%LESSONS.length];A.sfx("win");caption("That’s the whole idea. Break a few more things, or ask me about it.");home();
  $("tAsk").innerHTML=`<button class="hot" data-lesson="${nx.id}">Next: ${fmt(nx.name)}</button><button id="tDrive">Test me in the car</button><button id="tList">All lessons</button>`;$("tAsk").hidden=false;$("tPlay").textContent="Play again";
}
function stopAll(){ctl?.abort();V.stop();pens.forEach(clearTimeout);pens=[];todo=[];K=null;ro?.disconnect();cancelAnimationFrame(raf);raf=0;W=null}
V.reset();
A.games.teach={
  open(id){if(id==="ask")lesson(null);else if(id)start(id);else list()},
  click(b){const d=b.dataset;
    if(d.nd)poke(d.nd);else if(d.zn)pokeZone(d.zn);else if(d.lesson)start(d.lesson);
    else if(b.id==="tPlay"){if(!K&&L){jump(0)}else play()}
    else if(d.opt!=null){const s=k0,ok=d.opt==="1";[...$("tAsk").children].forEach(x=>{x.disabled=true;if(x.dataset.opt==="1")x.classList.add("ok");else if(x===b)x.classList.add("no")});const k=K;if(ok)A.joy(b,k.row=(k.row||0)+1,{label:false,big:false});else{k.row=0;A.sfx("bad")}k.wait=null;V.stop();say(ok?s.yes||"Exactly.":s.no||"Not quite. "+s.opts[s.right||0]+".",()=>{K=k;onward()})}
    else if(b.id==="tRate"){V.rate={1:1.25,1.25:1.5,1.5:.85,.85:1}[V.rate]||1;b.textContent=V.rate+"×";V.T?.setRate?.(V.rate)?.catch?.(()=>{})}
    else if(b.id==="tVoice"){V.on=!V.on;b.textContent=V.on?"Voice on":"Voice off";if(K&&!K.paused&&!K.wait){V.stop();K.handed=K.i;K.begun=false;feed(true)}}
    else if(b.id==="tAdd"){if(addBox()){A.sfx("good");tools();hear("add")}}
    else if(b.id==="tMic")dictate(b);else if(b.id==="tDrive")A.open("drive");else if(b.id==="tList")list();
  },
  key(e){if(e.target.matches?.("input"))return;if(e.key===" "&&K&&!e.target.matches?.("button")){e.preventDefault();play()}else if(e.target.id==="tBar"&&/^Arrow(Left|Right)$/.test(e.key)&&L){e.preventDefault();jump(L.talk.i+(e.key==="ArrowRight"?1:-1))}},
  mute(){if(K&&!K.paused&&!K.wait){V.stop();Object.assign(K,{handed:K.i,begun:false,live:false});feed(true)}},
  close(){stopAll();L=null},
  snap:()=>({id:L?.id||null,i:L?.talk.i||0,list:!$("tBoard")}),
  resume(s){if(!s||s.list)return list();lesson(s.id);if(L){K.i=K.handed=Math.min(s.i,K.steps.length-1);rebuild(K.i);K.paused=true;bar();caption("The page was updated. Press Play to carry on.")}},
  special(n){const l={id:"special",name:String(n.name||"Made for you").slice(0,80),mins:1,terms:(n.terms||[]).filter(t=>BY[t]),steps:JSON.parse(JSON.stringify(n.steps)).filter(s=>s&&(s.say||s.try||s.ask&&Array.isArray(s.opts))).slice(0,30),at:n.at};const i=LESSONS.findIndex(x=>x.id==="special");if(i>=0)LESSONS.splice(i,1);SPECIAL=l},
  LESSONS,question,op:o=>op(o),get W(){return W},get K(){return K}
};
function start(id){lesson(id);bar();feed(true);bar()}
let heard="";
function dictate(b){
  if(b.dataset.on){mic.stop().catch(()=>{});return}
  heard="";V.stop();if(L&&K===L.talk&&!K.paused)pause();
  mic.start().then(()=>{}).catch(e=>{b.textContent="Speak";delete b.dataset.on;if(e.code==="not_granted"){mic=null;b.hidden=true}});b.dataset.on=1;b.textContent="Listening";
}
$("game").addEventListener("submit",e=>{if(e.target.id!=="tForm")return;e.preventDefault();const q=$("tQ").value;if(q.trim()){if(!$("tBoard"))lesson(null);question(q)}});
$("game").addEventListener("input",e=>{if(e.target.id==="tTraffic"){W.traffic=+e.target.value;$("tTrafficN").textContent=W.traffic+"×"}});
$("game").addEventListener("change",e=>{if(e.target.id==="tTraffic")setTimeout(()=>W&&hear("traffic"),900)});
$("game").addEventListener("click",e=>{const b=e.target.closest("#tBar");if(b&&L){const r=b.getBoundingClientRect();jump(Math.round((e.clientX-r.left)/r.width*(L.talk.steps.length-1)))}});
const use=n=>{try{return window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}};
use("sample").then(s=>{sample=typeof s==="function"?s:null});
use("tts").then(t=>{if(typeof t?.onLine!=="function")return;V.T=t;t.onLine(({id})=>{if(id){V.line(id);V.talk(true)}});t.onState(({state,reason})=>{if(state==="speaking")V.talk(true);else if(state==="idle"&&V.kind==="claude"&&V.live())V.idle(reason);else if(state==="idle")V.talk(false)})});
use("dictation").then(m=>{if(typeof m?.onPartial!=="function")return;mic=m;if($("tMic"))$("tMic").hidden=false;m.onPartial(({text})=>{if($("tQ"))$("tQ").value=(heard+" "+text).trim()});m.onFinal(({text})=>{heard=(heard+" "+text).trim();if($("tQ"))$("tQ").value=heard});
  m.onState(({state})=>{const b=$("tMic");if(!b)return;if(state==="idle"&&b.dataset.on){delete b.dataset.on;b.textContent="Speak";if(heard){const q=heard;if(!$("tBoard"))lesson(null);question(q)}}})});
}
