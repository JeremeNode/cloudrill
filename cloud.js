// Your cloud: one dot for every term. Pale until you meet it, bigger as it sticks, orange when it's for today.
{
const A=window.APP,{$,fmt,plain,cap,CARDS,BY,rec,plan,day}=A,NS="http://www.w3.org/2000/svg",N=CARDS.length;
const PUFFS=[[-.3,.05,.17],[.02,-.1,.23],[.31,.06,.165]]; // three circles on a flat base: how deep a point lies inside it
const deep=(x,y)=>Math.max(...PUFFS.map(([a,b,r])=>r-Math.hypot(x-a,y-b)),.13-Math.hypot(x-Math.max(-.36,Math.min(.36,x)),y-.14));
let p=.06,spots=[];
for(;p>.015;p-=.0002){spots=[];for(let j=-24;j<24;j++)for(let i=-32;i<32;i++){const x=(i+.5)*p,y=(j+.5)*p,d=deep(x,y);if(d>p*.1)spots.push([x,y,d,i])}if(spots.length>=N)break} // the widest grid that still has a place for every term
spots=spots.sort((a,b)=>b[2]-a[2]).slice(0,N).sort((a,b)=>a[3]-b[3]||b[1]-a[1]); // it fills from the left, topic by topic
const S=1000,xs=spots.map(s=>s[0]),ys=spots.map(s=>s[1]),x0=Math.min(...xs)-p*.6,y0=Math.min(...ys)-p*.6,svg=$("cloud"),cap0=$("cCap");
svg.setAttribute("viewBox",[x0,y0,Math.max(...xs)+p*.6-x0,Math.max(...ys)+p*.6-y0].map(v=>(v*S).toFixed(1)).join(" "));
const dots=spots.map(([x,y],i)=>{const c=document.createElementNS(NS,"circle");c.setAttribute("cx",(x*S).toFixed(1));c.setAttribute("cy",(y*S).toFixed(1));svg.append(c);return{c,x,y,id:CARDS[i].id,lit:Math.max(0,Math.min(1,.55-x*.7-y*1.8)),was:""}});
let key="",first=true;
A.cloud=()=>{
  const pl=plan(),t=day(),now=new Set([...pl.due,...pl.fresh].map(c=>c.id));let met=0,due=0;const calm=A.still?.(),fresh=[];
  for(const d of dots){const k=rec(d.id)[0],o=now.has(d.id);if(k)met++;if(o)due++;const is=(k?"met":"")+(o?" due":""),r=k||o?p*(.3+.19*Math.min(k,6)/6):p*(.2+.2*d.lit);
    const grew=d.was!==is&&!first&&!calm&&k;if(grew)fresh.push(d.c);d.c.setAttribute("class",is.trim()+(grew?" pop":""));d.c.setAttribute("r",(r*S).toFixed(1));d.was=is}
  fresh.forEach((c,i)=>c.style.setProperty("--w",Math.round(180+i*Math.min(34,900/fresh.length))+"ms"));first=false; // what you learned since you last looked pops in, one after another
 const left=N-met-(pl.fresh.length);
  key=[met?`<span class="key met">${met} met</span>`:"",due?`<span class="key due">${due} for today</span>`:"",left>0?`<span class="key">${left} to go</span>`:""].join("");
  svg.setAttribute("aria-label",`A cloud of ${N} dots, one for every term: ${met} met, ${due} for today, ${left} to go`);if(!at)cap0.innerHTML=key;
};
// point at a dot to see which term it is; press it to read it
let at=null;
function near(e){const b=svg.getBoundingClientRect(),v=svg.viewBox.baseVal,x=(v.x+(e.clientX-b.left)/b.width*v.width)/S,y=(v.y+(e.clientY-b.top)/b.height*v.height)/S;let best=null,far=p*(e.pointerType==="touch"?1.5:.9);for(const d of dots){const q=Math.hypot(d.x-x,d.y-y);if(q<far){far=q;best=d}}return best}
function look(d){if(d===at)return;at?.c.classList.remove("at");at=d;if(!d){cap0.innerHTML=key;return}d.c.classList.add("at");const c=BY[d.id];cap0.innerHTML=`<span><b class="term">${fmt(c.t)}</b><br>${c.k==="fix"?"First move: ":""}${fmt(cap(c.m))}</span>${matchMedia("(pointer:coarse)").matches?`<button data-term="${c.id}">Read it</button>`:""}`}
svg.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||e.buttons)look(near(e))});svg.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")look(near(e))});
svg.addEventListener("pointerleave",e=>{if(e.pointerType!=="touch")look(null)});
cap0.addEventListener("click",e=>{const b=e.target.closest("[data-term]");if(b){look(null);A.term(b.dataset.term)}});
svg.addEventListener("click",e=>{const d=near(e);if(d&&!matchMedia("(pointer:coarse)").matches){look(null);A.term(d.id)}});
}
