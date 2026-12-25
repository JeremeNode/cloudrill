// Study: every term to read, by topic. The complex front, the simple backend, the technical version, and a highlighter that remembers.
{
const A=window.APP,{$,esc,fmt,plain,cap,CARDS,BY,SECT,HEAD,rec,why,plan,plural,day}=A,P=A.games;
const shown=c=>c.k!=="fix",one=id=>id.replace(/^fix-/,"err-"),topic=s=>CARDS.filter(c=>c.s===s&&shown(c)); // an error and its first move are one entry here
const uniq=ids=>[...new Set(ids.map(one))].map(i=>BY[i]).filter(Boolean);

// ---------- highlights: kept on this device and in the account ----------
// M: which text -> {at: when, x: ["0|the words", ...]}; the number says which time those words come up in it
const KEY="cloudrill-marks";let M={},ref=null,sure=false,timer=0,sent="";
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&typeof s==="object")join(s)}catch{}
const tidy=o=>JSON.stringify(Object.keys(o).sort().map(k=>[k,o[k].at,o[k].x]));
function join(r){for(const k in r||{}){const v=r[k];if(/^[tmaw]-/.test(k)&&Array.isArray(v?.x)&&(!M[k]||+v.at>M[k].at))M[k]={at:+v.at||0,x:v.x.filter(s=>typeof s==="string").slice(0,60).map(s=>s.slice(0,700))}}}
function keep(){try{localStorage.setItem(KEY,JSON.stringify(M))}catch{}clearTimeout(timer);if(ref&&sure)timer=setTimeout(push,1000)}
async function push(){clearTimeout(timer);if(!ref||!sure)return;const now=tidy(M);if(now===sent)return;sent=now;try{await ref.set({m:JSON.parse(JSON.stringify(M))})}catch{sent="";timer=setTimeout(push,4000)}}
const online=A.online;A.online=(db,id)=>{online?.(db,id);ref=db.doc(`data/users/${id}/marks`);ref.onSnapshot(s=>{
  const theirs=s.exists?s.data()?.m||{}:{},was=tidy(M);join(theirs);if(!s.metadata.fromCache){sure=true;sent=tidy(Object.fromEntries(Object.entries(theirs).filter(([,v])=>Array.isArray(v?.x))))}
  if(tidy(M)!==was){try{localStorage.setItem(KEY,JSON.stringify(M))}catch{}if(!drag)repaint();if(!$("home").hidden)home()}if(sure&&tidy(M)!==sent)keep();
},()=>{ref=null})};
addEventListener("visibilitychange",()=>{if(document.hidden)push()});
const marked=()=>uniq(Object.keys(M).filter(k=>M[k].x.length).map(k=>k.slice(2))).sort((a,b)=>CARDS.indexOf(a)-CARDS.indexOf(b)),count=()=>Object.values(M).reduce((n,v)=>n+v.x.length,0);

// ---------- the lists ----------
const fresh=()=>{const p=plan();return uniq((p.fresh.length?p.fresh:CARDS.filter(c=>!rec(c.id)[0]).slice(0,+$("npd").value||15)).map(c=>c.id))};
const slips=id=>A.misses(id)*1.5+(rec(id)[0]<3?rec(id)[2]:0),slipping=()=>uniq(CARDS.map(c=>c.id).filter(id=>slips(id)>0).sort((x,y)=>slips(y)-slips(x))); // the worst first
const isToday=()=>plan().fresh.length>0;
function list(k){
  if(k==="today"){const c=fresh();return{name:isToday()?`Today’s ${c.length===1?"new term":c.length+" new terms"}`:`Your next ${c.length} terms`,cards:c,sub:isToday()?"Read these first. The drill asks about them today.":"Get ahead for tomorrow."}}
  if(k==="slip")return{name:"The ones that keep slipping",cards:slipping(),sub:"Read them slowly once. Then let yourself be asked."};
  if(k==="marks")return{name:"Your highlights",cards:marked(),sub:count()===1?"One highlight so far.":`${count()} highlights, in the terms they came from.`};
  const c=topic(+k);return{name:SECT[k],cards:c,sub:`${c.filter(x=>rec(x.id)[0]).length} of ${c.length} met in the drill.`};
}
const minutes=c=>Math.max(1,Math.round(c.reduce((n,x)=>n+(x.t+" "+x.m+" "+why(x.id)+(x.k==="err"?" "+why("fix-"+x.id.slice(4)):"")).split(/\s+/).length,0)/210));

// ---------- one term ----------
const short=c=>c.o.x?(/:/.test(c.o.x)?c.o.x.replace(":"," is short for").replace(/^(\d+) is short for/,"$1 is also called"):"Short for "+c.o.x)+".":"";
const tecs=c=>{const f=c.k==="err"&&why("fix-"+c.id.slice(4));return fmt(why(c.id))+(f?" "+fmt(f):"")};
const part=(c,f,html,cls,tag="p")=>`<${tag} class="${cls}" data-b="${f}-${c.id}">${html}</${tag}>`;
function entry(c){
  const s=rec(c.id)[0];
  return `<article class="trm" data-id="${c.id}"><div class="front">${part(c,"t",`<span>${fmt(c.t)}</span>`,"term tnm","h2")}${short(c)?`<p class="xs">${fmt(short(c))}</p>`:""}${s?`<p class="xs st">${s>5?"Locked in":"Learning"}</p>`:""}</div>
  <div class="ans">${part(c,"m",fmt(cap(c.m)),"simp")}${c.k==="err"&&c.o.act?part(c,"a","First move: "+fmt(c.o.act),"act"):""}${part(c,"w",tecs(c),"tec")}</div></article>`;
}

// ---------- the screen ----------
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem("cloudrill-study-"+k);localStorage.setItem("cloudrill-study-"+k,v)}catch{return null}};
let R=null,pen=false,tech=pref("tech")!=="0",drag=null,blocks=[];
function open(k="today",y){
  if(k==="slip"&&!slipping().length||k==="marks"&&!count())k="today";k=String(k);const L=list(k),s=/^\d+$/.test(k)?+k:-1,kind=L.cards[0]?.k||"std";stopReading();
  R={k,s,ids:L.cards.map(c=>c.id),name:L.name};const nx=s>=0&&s<12?s+1:-1;
  const nav=[["today",isToday()?"Today’s new terms":"Your next terms"],...(slipping().length?[["slip","Keeps slipping"]]:[]),...(count()?[["marks","Your highlights"]]:[]),...SECT.map((n,i)=>[String(i),n])];
  A.frame("Study",`<div class="study"><nav class="snav" aria-label="Topics">${nav.map(([i,n])=>`<button data-list="${i}"${i===k?' aria-current="page"':""}>${n}</button>`).join("")}</nav>
  <div class="smain"><h1 class="gh" tabindex="-1">${L.name}</h1><p class="lead">${L.sub} About ${plural(minutes(L.cards),"minute")} to read.</p>
  <div class="sbar" role="toolbar" aria-label="Study tools"><button data-tool="pen" aria-pressed="false"><i class="swatch" aria-hidden="true"></i>Highlight</button><button data-tool="cover" aria-pressed="false">Cover</button><button data-tool="tech" aria-pressed="${tech}">Technical</button><button data-tool="listen" aria-pressed="false">Listen</button></div>
  <p class="shint" id="sHint"></p>
  <div class="slist${tech?"":" plain"}" id="sList"><div class="shd"><span>${HEAD[kind][0]}</span><span>${HEAD[kind][1]}</span></div>${L.cards.map(entry).join("")||`<p class="lead">Nothing here right now.</p>`}</div>
  <div class="send" id="sEnd"><p>${s>=0?`That’s ${L.name.charAt(0).toLowerCase()+L.name.slice(1)}.`:k==="today"?isToday()?"Now see what stuck.":"You’re ahead for tomorrow.":"Now see what stuck."}</p><div class="row">${k==="today"&&isToday()?`<button class="hot" data-act="drill">Start today’s drill</button>`:L.cards.length?`<button class="hot" data-act="quiz">Quiz me on ${s>=0?"this topic":"these"}</button>`:""}${nx>=0?`<button data-list="${nx}">Next: ${SECT[nx]}</button>`:""}<button class="quiet" data-go="home">Done</button></div></div></div></div>`);
  blocks=[...$("sList").querySelectorAll("[data-b]")];repaint();setPen(pen);hint();wire();voices();
  const n=$("game").querySelector(".snav"),on=n.querySelector("[aria-current]");n.scrollLeft=on.offsetLeft-(n.clientWidth-on.offsetWidth)/2; // on a phone the topics are one row you can swipe
  seen();if(y)scrollTo(0,y);
}
function seen(){const e=$("sEnd"),me=R;new IntersectionObserver((x,o)=>{if(!x.some(i=>i.isIntersecting))return;o.disconnect();if(R!==me)return;if(me.k==="today"&&isToday())A.beat("read","today",day());else if(me.s>=0)A.beat("read","s"+me.s,1)},{threshold:.4}).observe(e)}
function hint(){const e=$("sHint");if(!e)return;e.textContent=pen?"Drag across words to highlight them. Tap a highlight to remove it.":$("sList").classList.contains("cover")?"Say each answer in your head first, then tap to uncover it.":count()?"":"To highlight, press Highlight and drag across the words, or select any text.";e.hidden=!e.textContent}

// ---------- painting ----------
const find=(t,x)=>{const out=[];for(const m of x||[]){const c=m.indexOf("|"),w=m.slice(c+1);if(c<0||!w)continue;let n=+m.slice(0,c)||0,i=t.indexOf(w);while(n-->0&&i>=0){const j=t.indexOf(w,i+1);if(j<0)break;i=j}if(i>=0)out.push([i,i+w.length])}return tie(t,out)};
const tie=(t,r)=>{const o=[];for(const [s,e] of r.filter(([s,e])=>e>s).sort((a,c)=>a[0]-c[0])){const l=o.at(-1);if(l&&(s<=l[1]||!t.slice(l[1],s).trim()))l[1]=Math.max(l[1],e);else o.push([s,e])}return o}; // neighbours with only a space between them become one
const words=(t,r)=>r.map(([s,e])=>{const w=t.slice(s,e);let n=0,i=t.indexOf(w);while(i>=0&&i<s){n++;i=t.indexOf(w,i+1)}return n+"|"+w});
const box=document.createElement("p"),full=b=>{const t=b.textContent;if(b.dataset.part==null)return[t,0];box.innerHTML=tecs(BY[b.dataset.b.slice(2)]);const f=box.textContent,i=f.indexOf(t);return i<0?[t,0]:[f,i]}; // the drill shows an error and its first move apart; here they are one text
const saved=b=>{const [t,o]=full(b),n=b.textContent.length;return find(t,M[b.dataset.b]?.x).map(([s,e])=>[Math.max(0,s-o),Math.min(n,e-o)]).filter(([s,e])=>e>s)};
const clean=b=>b.innerHTML.replace(/<\/?mark\b[^>]*>/g,"");
function paint(b,r,now){
  b.innerHTML=clean(b);if(!r.length)return;const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),nodes=[];let at=0,n;while(n=w.nextNode()){nodes.push([n,at,at+n.data.length]);at+=n.data.length}
  for(const [node,a,z] of nodes)for(const [s,e] of [...r].reverse()){const f=Math.max(s,a),l=Math.min(e,z);if(l<=f)continue;const m=document.createElement("mark");m.className="hl"+(now?" now":"");const q=document.createRange();q.setStart(node,f-a);q.setEnd(node,l-a);q.surroundContents(m)}
}
const repaint=()=>{for(const b of blocks)if(b.isConnected)paint(b,saved(b))};
function store(b,r){const had=count(),k=b.dataset.b,[t,o]=full(b),n=o+b.textContent.length,rest=find(t,M[k]?.x).flatMap(([s,e])=>[[s,Math.min(e,o)],[Math.max(s,n),e]]);M[k]={at:Date.now(),x:words(t,tie(t,[...rest,...r.map(([s,e])=>[s+o,e+o])]))};paint(b,saved(b));keep();if(!had!==!count())hint()}
A.hl=(id,html)=>{const b=document.createElement("span");b.dataset.b="w-"+one(id);if(/^(err|fix)-/.test(id))b.dataset.part="";b.innerHTML=html;paint(b,saved(b));return b.outerHTML}; // the drill and the games show your highlights too

// ---------- the highlighter: works with a mouse, a finger or a pen ----------
function wordAt(b,x,y){ // the word of this text nearest to a point
  const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),q=document.createRange();let n,at=0,best=null,far=1e9;
  while(n=w.nextNode()){for(const m of n.data.matchAll(/\S+/g)){q.setStart(n,m.index);q.setEnd(n,m.index+m[0].length);for(const r of q.getClientRects()){const d=Math.max(r.left-x,x-r.right,0)+Math.max(r.top-y,y-r.bottom,0)*3;if(d<far){far=d;best=[at+m.index,at+m.index+m[0].length]}}}at+=n.data.length}
  if(!best)return null;const t=b.textContent;let [s,e]=best;while(s>0&&/\S/.test(t[s-1]))s--;while(e<t.length&&/\S/.test(t[e]))e++;return{b,s,e,far};
}
function under(x,y){ // the text under a point, or the closest one in that column
  let b=document.elementFromPoint(x,y)?.closest?.("[data-b]");if(b&&!blocks.includes(b))b=null;
  if(!b){let far=1e9;for(const k of blocks){const r=k.getBoundingClientRect();if(!r.height||r.bottom<0||r.top>innerHeight)continue;const d=Math.max(r.left-x,x-r.right,0)+Math.max(r.top-y,y-r.bottom,0);if(d<far){far=d;b=k}}if(far>60)return null}
  return b&&hidden(b)?null:b?wordAt(b,x,y):null;
}
const hidden=b=>{const a=b.closest(".ans");return!!a&&$("sList").classList.contains("cover")&&!a.classList.contains("open")};
const trim=(b,s,e)=>{const t=b.textContent;while(s<e&&/[\s(“"]/.test(t[s]))s++;while(e>s&&/[\s,.;:!?)”"]/.test(t[e-1]))e--;return[s,e]}; // no loose commas at the ends
function reach(a,z){ // everything between two words, column by column
  let i=blocks.indexOf(a.b),j=blocks.indexOf(z.b);if(i>j||i===j&&a.s>z.s){[a,z]=[z,a];[i,j]=[j,i]}
  if(i===j)return[[a.b,...trim(a.b,Math.min(a.s,z.s),Math.max(a.e,z.e))]];
  const r=a.b.getBoundingClientRect(),out=[];for(let k=i;k<=j;k++){const b=blocks[k],q=b.getBoundingClientRect();if(!q.height||hidden(b)||k!==i&&k!==j&&(q.right<=r.left||q.left>=r.right))continue;out.push([b,...trim(b,k===i?a.s:0,k===j?z.e:b.textContent.length)])}return out;
}
function wire(){
  const L=$("sList");
  L.addEventListener("pointerdown",e=>{
    if(!pen||e.button||drag)return;const cov=e.target.closest(".ans");if(cov&&L.classList.contains("cover")&&!cov.classList.contains("open"))return;
    const w=under(e.clientX,e.clientY);if(!w||w.far>40)return;e.preventDefault();getSelection().removeAllRanges();drag={id:e.pointerId,a:w,z:w,x:e.clientX,y:e.clientY,on:e.target.closest("mark.hl"),moved:false,was:[]};try{L.setPointerCapture(e.pointerId)}catch{}
  });
  L.addEventListener("pointermove",e=>{
    if(!drag||e.pointerId!==drag.id)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;drag.moved=true;
    const w=under(e.clientX,e.clientY);if(!w||w.b===drag.z.b&&w.s===drag.z.s&&drag.was.length)return;drag.z=w;const r=reach(drag.a,w);
    for(const b of drag.was)if(!r.some(x=>x[0]===b))paint(b,saved(b));for(const [b,s,x] of r)paint(b,tie(b.textContent,[...saved(b),[s,x]]),true);drag.was=r.map(x=>x[0]);
  });
  const end=e=>{
    if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;for(const b of d.was)paint(b,saved(b));if(e.type==="pointercancel")return; // the finger was scrolling
    if(d.moved)for(const [b,s,x] of reach(d.a,d.z))store(b,[...saved(b),[s,x]]);
    else{const b=d.a.b,r=saved(b),hit=r.findIndex(([s,x])=>d.a.s<x&&d.a.e>s);if(hit>=0&&d.on)r.splice(hit,1);else r.push(trim(b,d.a.s,d.a.e));store(b,r)}
    A.sfx("pick");
  };
  L.addEventListener("pointerup",end);L.addEventListener("pointercancel",end);
  L.addEventListener("click",e=>{
    const a=e.target.closest(".ans");if(a&&L.classList.contains("cover")&&!a.classList.contains("open")){e.stopPropagation();uncover(a)}
  });
  L.addEventListener("keydown",e=>{const a=e.target.closest(".ans");if(a&&(e.key==="Enter"||e.key===" ")&&L.classList.contains("cover")&&!a.classList.contains("open")){e.preventDefault();uncover(a)}});
}
function setPen(on){pen=on;$("sList").classList.toggle("pen",on);press("pen",on);hideChip();hint()}
const press=(t,on)=>$("game").querySelector(`[data-tool="${t}"]`)?.setAttribute("aria-pressed",on);
// with the highlighter put away, selecting text the usual way offers it too, here and under any answer
const pool=()=>R?blocks:[...document.querySelectorAll("#after [data-b],#end [data-b],#game [data-b]")].filter(b=>b.offsetParent);
document.addEventListener("click",e=>{const m=e.target.closest?.("mark.hl"),b=m?.closest("[data-b]");if(!b||R&&pen||!getSelection().isCollapsed)return;const w=wordAt(b,e.clientX,e.clientY);if(w)chip(m.getBoundingClientRect(),"Remove highlight",()=>store(b,saved(b).filter(([s,x])=>!(w.s<x&&w.e>s))))});
function picked(){
  const s=getSelection();if(!s.rangeCount||s.isCollapsed)return null;const q=s.getRangeAt(0),out=[];
  for(const b of pool()){if(!q.intersectsNode(b)||hidden(b))continue;const h=document.createRange();h.selectNodeContents(b);const f=(n,o,d)=>{if(!b.contains(n))return d;const p=document.createRange();p.selectNodeContents(b);p.setEnd(n,o);return p.toString().length};
    let a=f(q.startContainer,q.startOffset,0),z=f(q.endContainer,q.endOffset,b.textContent.length);const t=b.textContent;while(a>0&&/\w/.test(t[a-1])&&/\w/.test(t[a]||""))a--;while(z<t.length&&/\w/.test(t[z])&&/\w/.test(t[z-1]||""))z++;[a,z]=trim(b,a,z);if(z>a)out.push([b,a,z])}
  return out.length?{r:out,box:q.getBoundingClientRect()}:null;
}
let wait=0;document.addEventListener("selectionchange",()=>{clearTimeout(wait);if(R&&pen||drag)return;wait=setTimeout(()=>{if(R&&pen)return;const p=picked();if(!p){if(tag.dataset.for==="pick")hideChip();return}const all=p.r.every(([b,a,z])=>saved(b).some(([s,e])=>s<=a&&e>=z));
  chip(p.box,all?"Remove highlight":"Highlight",()=>{for(const [b,a,z] of p.r){const r=saved(b);store(b,all?r.flatMap(([s,e])=>e<=a||s>=z?[[s,e]]:[[s,a],[z,e]].filter(([x,y])=>y>x).map(([x,y])=>trim(b,x,y))):[...r,[a,z]])}getSelection().removeAllRanges();A.sfx("pick")},"pick")},220)});
let act=null;const tag=document.createElement("div");tag.className="schip";tag.id="sChip";tag.hidden=true;document.body.append(tag);
tag.addEventListener("click",()=>{const f=act;hideChip();f?.()});
function chip(r,label,fn,kind=""){const c=tag,touch=matchMedia("(pointer:coarse)").matches;act=fn;c.innerHTML=`<button>${label}</button>`;c.dataset.for=kind;c.hidden=false;const w=c.offsetWidth,h=c.offsetHeight;
  if(touch){c.style.left=(innerWidth-w)/2+"px";c.style.top=innerHeight-h-22+"px"}else{c.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+"px";c.style.top=(r.top>h+70?r.top-h-8:r.bottom+8)+"px"}} // on a phone it waits at the bottom, clear of the phone’s own menu
function hideChip(){tag.hidden=true;tag.dataset.for="";act=null}
document.addEventListener("mousedown",e=>{if(tag.contains(e.target))e.preventDefault();else hideChip()});
addEventListener("scroll",()=>{if(!tag.hidden&&!matchMedia("(pointer:coarse)").matches)hideChip();if(R){const b=$("game").querySelector(".sbar");b?.classList.toggle("stuck",b.getBoundingClientRect().top<54&&scrollY>20)}},{passive:true});

// ---------- cover, and listen ----------
function uncover(a){a.classList.add("open");a.removeAttribute("role");a.removeAttribute("tabindex");a.removeAttribute("aria-label");A.sfx("tick")}
function cover(on){const L=$("sList");hold(()=>{L.classList.toggle("cover",on);press("cover",on);for(const a of L.querySelectorAll(".ans")){a.classList.remove("open");for(const [k,v] of [["role","button"],["tabindex","0"],["aria-label","Show the answer"]])on?a.setAttribute(k,v):a.removeAttribute(k)}hint()})}
function hold(fn){const r=[...$("sList").querySelectorAll(".trm")].find(r=>r.getBoundingClientRect().bottom>130),y=r?.getBoundingClientRect().top;fn();if(r)scrollBy({top:r.getBoundingClientRect().top-y,behavior:"instant"})} // the term you were on stays where it was
let read=null;
function voices(){const ok=()=>A.muted()||A.voice.mode()!=="",b=$("game").querySelector('[data-tool="listen"]'),me=R;b.hidden=!ok();if(b.hidden)for(const t of [500,2000,5000])setTimeout(()=>{if(R===me&&b.isConnected)b.hidden=!ok()},t)}
function listen(){
  if(read)return stopReading();if(A.muted()){A.mute(false);const b=$("game").querySelector('[data-go="sound"]');b?.setAttribute("aria-pressed",true);b?.setAttribute("aria-label","Sound is on")}
  const rows=[...$("sList").querySelectorAll(".trm")],from=Math.max(0,rows.findIndex(r=>r.getBoundingClientRect().bottom>190)),v=A.voice;if(!rows.length)return;
  read={key:Math.random().toString(36).slice(2,6),rows,next:from};press("listen",true);$("sList").classList.add("reading");v.line=id=>{const [k,i]=String(id).split(":");if(read?.key===k)follow(+i)};v.idle=why=>{if(!read||why==="stopped"||why==="replaced")return;if(why==="completed"&&read.next<read.rows.length)more();else stopReading()};v.live=()=>!!read;more();
}
function more(){ // a few at a time, so stopping early costs nothing
  const lines=[];for(let i=read.next;i<Math.min(read.next+6,read.rows.length);i++){const c=BY[read.rows[i].dataset.id];lines.push({text:`${plain(c.t).replace(/"/g,"")}. ${cap(plain(c.m))}.`,id:read.key+":"+i});if(tech&&why(c.id))lines.push({text:plain(why(c.id)),id:read.key+":"+i})}
  const first=!read.on;read.on=true;read.next=Math.min(read.next+6,read.rows.length);A.voice.say(lines,first||A.voice.kind==="claude");
}
function follow(i){for(const r of read.rows)r.classList.toggle("on",r===read.rows[i]);const e=read.rows[i],r=e.getBoundingClientRect();if(r.top<130||r.bottom>innerHeight-40)scrollTo({top:scrollY+r.top-Math.max(150,innerHeight*.28),behavior:A.still()?"auto":"smooth"})}
function stopReading(){if(!read)return;const r=read;read=null;A.voice.stop();A.voice.reset();r.rows.forEach(e=>e.classList.remove("on"));$("sList")?.classList.remove("reading");press("listen",false)}

P.study={
  open,click(b){
    const d=b.dataset;if(d.list!=null)return open(d.list);
    if(d.tool==="pen")setPen(!pen);else if(d.tool==="cover")cover(!$("sList").classList.contains("cover"));else if(d.tool==="listen")listen();
    else if(d.tool==="tech"){tech=!tech;pref("tech",tech?"1":"0");hold(()=>$("sList").classList.toggle("plain",!tech));press("tech",tech)}
    else if(d.act==="drill"){A.leave();A.drill()}else if(d.act==="quiz"){const {s,ids,name}=R;A.leave();s>=0?A.test(s):A.test(-2,name,ids)}
  },
  mute(){if(A.muted())stopReading()},close(){stopReading();push();R=null;blocks=[]},snap:()=>R&&{k:R.k,y:Math.round(scrollY)},resume(s){open(s?.k,s?.y)},
  get R(){return R},get M(){return M},store,saved,count,marked,fresh
};
A.unread=()=>{if(plan().fresh.length<3||(A.got("read","today")?.[0]||0)>=day())return null;const c=fresh();return{n:c.length,min:minutes(c)}}; // today’s new terms, until you’ve read them

// ---------- its place on the main page ----------
$("study").innerHTML=`<h2 class="pt">Study</h2><p class="pl">Every term in plain words, with the technical version underneath.</p>
<div class="sgrid"><div class="today0"><h3 id="tdName"></h3><dl id="tdList"></dl><p id="tdMore"></p><button data-list="today">Read them</button></div>
<div class="index"><input id="find" type="search" placeholder="Find a term" aria-label="Find a term" autocomplete="off"><div id="found" hidden></div><div id="sects"><button class="srow own" data-list="marks" hidden><span>Your highlights</span><small id="nMarks"></small></button><button class="srow own" data-list="slip" hidden><span>Keeps slipping</span><small id="nSlip"></small></button>${SECT.map((n,s)=>`<button class="srow" data-list="${s}"><span>${n}</span><span class="meter"><i id="m${s}"></i></span><small id="n${s}"></small></button>`).join("")}</div><button id="all">Quiz me on everything</button></div></div>
<button class="tile teacher" data-play="teach"><span class="face0" aria-hidden="true"><i></i><i></i><b></b></span><span><b>Rather have it explained?</b><p>The teacher talks, draws a working system, and lets you break it. Pick a lesson, or ask anything.</p><small id="sTeach"></small></span><span class="hotp">Open the teacher</span></button>`;
$("study").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.id==="all")A.test(-1);else if(b.dataset.term)A.term(b.dataset.term);else if(b.dataset.list!=null)A.open("study",b.dataset.list)});
A.term=id=>{const c=BY[one(id)];A.open("study",c.s);const r=$("sList").querySelector(`[data-id="${c.id}"]`);r?.scrollIntoView({block:"center"});r?.classList.add("flash")}; // open a topic at one term
$("find").addEventListener("input",()=>{
  const q=$("find").value.trim().toLowerCase(),f=$("found");f.hidden=!q;$("sects").hidden=$("all").hidden=!!q;if(!q)return;
  const word=new RegExp("(^|[^a-z0-9])"+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i"),bare=q.replace(/[^a-z0-9]/g,""); // from the start of a word, so “nat” doesn’t find “encryption at rest”
  const rank=c=>{const t=plain(c.t);return t.toLowerCase().startsWith(q)?0:word.test(t)||bare&&[...c.ok].some(w=>w.startsWith(bare))?1:word.test(plain(c.m))?2:word.test(plain(why(c.id)))?3:9},hit=CARDS.filter(shown).map(c=>[rank(c),c]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  f.innerHTML=hit.length?hit.slice(0,8).map(c=>`<button class="srow hit" data-term="${c.id}"><span class="term">${fmt(c.t)}</span><span>${fmt(cap(c.m))}</span></button>`).join("")+(hit.length>8?`<p class="note">And ${hit.length-8} more. Type a little more to narrow it down.</p>`:""):`<p class="note" id="none">No term matches that.</p>`;
});
function home(){
  const c=fresh(),n=matchMedia("(max-width:820px)").matches?4:8,h=count(),s=slipping().length;
  SECT.forEach((_,i)=>{const a=topic(i),m=a.filter(x=>rec(x.id)[0]).length;$("n"+i).textContent=`${m} of ${a.length}`;$("m"+i).style.width=m/a.length*100+"%"}); // an error and its first move count once
  $("tdName").textContent=!c.length?"You’ve met every term":isToday()?`Today’s ${c.length===1?"new term":c.length+" new terms"}`:`Your next ${c.length} terms`;$("study").querySelector(".today0 button").hidden=!c.length;
  $("tdList").innerHTML=c.slice(0,n).map(x=>`<div><dt>${fmt(x.t)}</dt><dd>${fmt(cap(x.m))}</dd></div>`).join("");$("tdMore").textContent=c.length>n?`and ${c.length-n} more`:"";
  $("nMarks").textContent=h;$("nMarks").parentNode.hidden=!h;$("nSlip").textContent=s;$("nSlip").parentNode.hidden=!s;
}
const tiles=A.tiles;A.tiles=()=>{tiles();home()};
}
