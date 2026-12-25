// Your own TikTok: the add-on that puts the wall there, and the link that lets both share one memory.
{
const A=window.APP,{$,esc,fmt,CARDS,BY,rec}=A;
let L=null,last=0,file=null,on=false; // L: what the add-on last said (null: it isn’t in this browser)
const phone=()=>/Android|iPhone|iPod|Mobi/i.test(navigator.userAgent)||matchMedia("(pointer:coarse) and (max-width:820px)").matches;
const say=m=>window.postMessage({cloudrill:"page",...m},"*"); // only this window hears it
function hello(){ // tell the add-on what you know and what keeps slipping
  if(Date.now()-last<1500)return;last=Date.now();const know={};for(const c of CARDS){const s=rec(c.id)[0];if(s)know[c.id]=s}
  say({t:"hello",know,miss:CARDS.filter(c=>A.misses(c.id)).map(c=>c.id)});
}
const took=new Set;
addEventListener("message",e=>{
  const d=e.data;if(e.source!==window||d?.cloudrill!=="addon"||d.t!=="state")return;
  const n=x=>Math.max(0,Math.min(1e7,Math.floor(+x)||0));L={right:n(d.right),run:n(d.run),best:n(d.best),today:n(d.today),every:n(d.every)||1,on:d.on!==false};
  const keys=[];for(const [k,id,ok] of Array.isArray(d.news)?d.news:[]){if(typeof k!=="string")continue;keys.push(k);if(took.has(k)||!BY[id])continue;took.add(k);ok?A.fixed(id):A.missed(id)} // a miss on TikTok comes back here
  if(keys.length)say({t:"took",keys});
  if(L.right>(A.got("reel","tiktok")?.[0]||0))A.beat("reel","tiktok",L.right);
  if(!$("home").hidden)A.tiles?.();if(on&&!$("game").hidden)screen();
});
const total=()=>Math.max(L?.right||0,A.got("reel","tiktok")?.[0]||0);

// ---------- pictures ----------
// The wall itself: colour from a video behind it, breaking through a grid of dots.
const COL=[[14,92,104],[36,130,96],[236,190,86],[240,118,92],[196,70,140],[72,74,190]];
const tint=x=>{x=((x%1)+1)%1*COL.length;const i=x|0,f=x-i,a=COL[i],b=COL[(i+1)%COL.length];return`rgb(${a.map((v,j)=>Math.round(v+(b[j]-v)*f))})`};
function paint(cv,t,open){ // open(x,y): how far the wall has opened there, 0 to 1
  const d=Math.min(2,devicePixelRatio||1),r=cv.getBoundingClientRect();if(!r.width)return;
  if(cv.width!==Math.round(r.width*d)||cv.height!==Math.round(r.height*d)){cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d)}
  const g=cv.getContext("2d"),p=16;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,r.width,r.height);
  for(let y=p/2;y<r.height+p;y+=p)for(let x=p/2;x<r.width+p;x+=p){const k=Math.max(0,Math.min(1,open(x/r.width,y/r.height)+Math.sin(x*.021+t*1.1)*.06+Math.sin(y*.05-t*.9+x*.01)*.07));if(k<.05)continue;g.fillStyle=tint(x/r.width*.55+y/r.height*.3+t*.03);const s=k*p*.74;g.beginPath();g.arc(x,y,Math.min(s,p*.72),0,7);g.fill()}
}
function loop(cv,open){let raf=0,was=0;const f=now=>{if(!cv.isConnected)return;raf=requestAnimationFrame(f);if(document.hidden||now-was<48||cv.offsetParent===null)return;was=now;paint(cv,now/1000,open)};paint(cv,2,open);if(!A.still())raf=requestAnimationFrame(f);return()=>cancelAnimationFrame(raf)}

// ---------- the screen ----------
function screen(){
  const w=A.still()?"":" live";
  const art=`<div class="tokart${w}" aria-hidden="true"><canvas id="tokCv"></canvas><span class="tokq"><b></b><i></i><i></i><i></i></span></div>`;
  A.frame("Your TikTok",`<div class="gwrap tokw">${L?`<div><h1 class="gh" tabindex="-1">Your TikTok is linked</h1>
    <p class="score">${L.right.toLocaleString("en-US")}<small> right ${L.right===1?"answer":"answers"}</small></p>
    <p class="lead">That’s on TikTok so far. Today: ${L.today}. Best run: ${L.best} in a row. What you miss there comes up first here, and what you learn here gets asked there.</p>
    ${L.on?"":`<p class="lead"><b>The wall is switched off.</b> Click cloudrill at the top right of Chrome to switch it on.</p>`}
    <div class="row"><a class="btn hot" href="https://www.tiktok.com/foryou" target="_blank" rel="noopener">Open TikTok</a><button data-go="home">Done</button></div></div>`
  :`<div><h1 class="gh" tabindex="-1">Put the wall on your own TikTok</h1>
    <p class="lead">Your account and your For You page. After every video a cloud question drops down, and the next one plays when you get it right.</p>
    ${A.app?`<p class="lead"><b>Set this one up in Chrome.</b> The wall lives in your browser, not in this app. Open cloudrill on claude.ai in Chrome and choose Your TikTok there. What you answer on TikTok then shows up here too.</p><div class="row"><button data-go="home">Done</button></div>`:phone()?`<p class="lead"><b>You’ll need a computer for this.</b> The TikTok app on a phone can’t be changed from outside. Open this page in Chrome on a computer, or use Scroll here.</p><div class="row"><button class="hot" data-tok="scroll">Open Scroll</button></div>`:`<ol class="steps">
      <li><b>Get the add-on.</b> Unzip it (double-click on a Mac, right-click and Extract All on Windows) and keep the folder somewhere it can stay.<br><button class="hot" data-tok="get" id="tokGet">Download the add-on</button><span class="note" id="tokSaid" role="status"></span></li>
      <li><b>Open Chrome’s extensions page.</b> Paste this in a new tab: <code class="pick" id="tokUrl">chrome://extensions</code> <button class="quiet" data-tok="copy" id="tokCopy">Copy</button></li>
      <li><b>Switch on Developer mode</b>, at the top right of that page.</li>
      <li><b>Click Load unpacked</b>, at the top left, and choose the folder. TikTok opens by itself. Log in as usual and scroll.</li>
      <li><b>Open cloudrill in Chrome</b>, or reload it if it’s open there already, and the two link up.</li></ol>
    <p class="note">It works only on tiktok.com and this page, and it sends nothing anywhere. It isn’t made by TikTok. To switch it off, or to get a question every 2, 3 or 5 videos, click the puzzle piece in Chrome, then cloudrill.</p>`}</div>`}${art}</div>`);
  stop?.();stop=loop($("tokCv"),(x,y)=>.5-Math.hypot((x-.5)*1.1,(y-.5)*.62)*.55+Math.sin(performance.now()/2600)*.25);
}
let stop=null;
async function fetchFile(){if(file)return file;const r=await fetch("addon.json"),j=await r.json();return file={name:j.name,data:Uint8Array.from(atob(j.zip),c=>c.charCodeAt(0))}}
async function get(b){
  const out=t=>{const e=$("tokSaid");if(e)e.textContent=t};b.disabled=true;
  try{const f=await fetchFile(),d=window.claude?.use?await claude.use("downloads"):null;if(!d)throw{code:"unavailable"};await d.save({filename:f.name,data:new Blob([f.data])});out("Saved to your downloads. Now step 2.")}
  catch(e){out(e?.code==="declined"?"Not saved. Press it again when you’re ready.":e?.code==="rate_limited"?"One moment, then try again.":"This view can’t save files. Open this page in Chrome on a computer.")}
  if(b.isConnected)b.disabled=false;
}
async function copy(b){const t="chrome://extensions";let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const s=getSelection(),r=document.createRange();r.selectNodeContents($("tokUrl"));s.removeAllRanges();s.addRange(r);try{ok=document.execCommand("copy")}catch{}}b.textContent=ok?"Copied":"Selected. Press Ctrl or Cmd and C"}
A.games.tok={
  open(){on=true;screen();last=0;hello();if(!L&&!phone())fetchFile().catch(()=>{})},
  click(b){const k=b.dataset.tok;if(k==="get")get(b);else if(k==="copy")copy(b);else if(k==="scroll")A.open("reel")},
  close(){on=false;stop?.();stop=null},snap:()=>({}),resume(){this.open()},hello,total,
  attract:cv=>loop(cv,x=>(x-.36)*1.25),get L(){return L}
};
// after a drill or a game the add-on hears what changed; so does a tab you come back to
document.addEventListener("visibilitychange",()=>{if(!document.hidden)hello()});
}
