// Scroll: an endless feed of short clips. The next one stays locked until you answer right.
// A clip is a list of shots, one per spoken line: {say, and one picture}
//   n [from,to,before,after] a number racing up   t big words   code a typed command   dots [all,special,"one"|"die"|"dark"]   boss a boss sprite   front / back the flip
{
const A=window.APP,{$,esc,fmt,plain,shuffle,BY,CARDS,rec,why}=A;
const CLIPS=[
{id:"knight",tag:"True story",terms:["cd","rolling-release"],src:["Knight Capital, 2012","https://en.wikipedia.org/wiki/Knight_Capital_Group"],shots:[
 {say:"This company lost 440 million dollars before lunch.",n:[0,440000000,"$",""]},
 {say:"In August 2012, Knight Capital put new code on eight trading servers. By hand. And somebody missed one.",dots:[8,1,"one"]},
 {say:"Seven servers ran the new code. The eighth woke up an old program that hadn’t been used since 2003.",t:"1 of 8 was wrong"},
 {say:"It bought and sold shares as fast as it could. Four million trades in about 45 minutes.",n:[0,4000000,""," trades"]},
 {say:"The lesson is boring, and it’s worth 440 million dollars. Never copy code by hand.",front:"Automated deployments with verification on every host",back:"Let a machine do it, and check that all of them got it"}],
 q:["What would have saved them?",["An automated release that checks every server","Faster trading computers","A second office"]]},
{id:"gitlab",tag:"True story",terms:["backup-and-restore","rpo"],src:["GitLab’s own report, 2017","https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/"],shots:[
 {say:"It’s late. A tired engineer types one command, on the wrong server.",t:"23:27"},
 {say:"He thinks he’s wiping the spare database. It’s the real one.",code:"$ rm -rf /var/opt/gitlab/postgresql/data"},
 {say:"He stops it, but it’s too late. Of about 300 gigabytes, four and a half are left.",dots:[200,3,"die"]},
 {say:"No problem. They have five kinds of backup. They try all five. Not one of them works.",dots:[5,0,"dark"]},
 {say:"What saves them is luck: a copy somebody had made by hand, six hours earlier.",t:"6 hours of data, gone"},
 {say:"A backup you’ve never restored isn’t a backup. It’s a wish.",front:"Regularly tested restores with a defined RPO",back:"Practise getting it back, before you need it"}],
 q:["Five kinds of backup and none worked. What was missing?",["Practising the restore","A sixth kind of backup","A bigger disk"]]},
{id:"s3",tag:"True story",terms:["blast-radius","single-point-of-failure"],src:["Amazon’s own report, 2017","https://aws.amazon.com/message/41926"],shots:[
 {say:"One typo took down a big part of the internet.",t:"One typo"},
 {say:"February 2017. An engineer at Amazon wants to switch off a few servers. One thing in the command is wrong, and far more of them go dark.",dots:[120,9,"dark"]},
 {say:"They were holding up S3, where a huge number of websites keep their files. It took about four hours to come back.",n:[0,4,""," hours"]},
 {say:"And the best part? Amazon couldn’t change its own status page to say so. The status page needed S3.",t:"All good here!"},
 {say:"So here’s the rule. Never plug the fire alarm into the thing that burns.",front:"No circular dependencies between a system and its monitoring",back:"The alarm must not need the thing it’s watching"}],
 q:["Why couldn’t they update the status page?",["It needed S3, the thing that was down","Nobody was awake","It had been hacked"]]},
{id:"facebook",tag:"True story",terms:["dns","blast-radius"],src:["Facebook’s own report, 2021","https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/"],shots:[
 {say:"Facebook once locked itself out of the internet. And staff said, out of its own buildings.",boss:6},
 {say:"October 2021. A routine command was meant to measure the network. Instead, it switched the whole network off.",code:"> check backbone capacity"},
 {say:"A safety tool should have stopped it. The safety tool had a bug.",t:"The safety net had a hole"},
 {say:"Their DNS servers told the internet: don’t send people here. Facebook, Instagram and WhatsApp were gone for about six hours.",n:[0,6,""," hours"]},
 {say:"With everything on one network, even the door badges stopped working. Keep a way in that doesn’t need the thing you’re fixing.",front:"Out-of-band access",back:"A spare key, kept outside the house"}],
 q:["Why could nobody find Facebook?",["Its DNS had dropped off the internet","The servers had burned down","Somebody deleted the app"]]},
{id:"codespaces",tag:"True story",terms:["least-privilege","backup-and-restore"],src:["InfoWorld on Code Spaces, 2014","https://www.infoworld.com/article/2608076/murder-in-the-amazon-cloud.html"],shots:[
 {say:"This company was seven years old. It was dead twelve hours later.",n:[0,12,""," hours"]},
 {say:"June 2014. An attacker gets into Code Spaces' Amazon account, and asks for money.",boss:5},
 {say:"They try to take the account back. So the attacker starts deleting. Servers. Data. Backups.",dots:[160,6,"die"]},
 {say:"The backups could be reached from the same account. There was nothing left to go back to.",t:"One key opened everything"},
 {say:"So keep one copy where that key doesn’t work.",front:"Backups isolated in a separate account",back:"Keep the spare in a house with a different lock"}],
 q:["What would have saved Code Spaces?",["Backups the attacker couldn’t reach","More servers","A better logo"]]},
{id:"cloudflare",tag:"True story",terms:["canary-release","waf"],src:["Cloudflare’s own report, 2019","https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019"],shots:[
 {say:"One new rule. And 82 percent of the traffic was gone.",n:[0,82,"-","%"]},
 {say:"July 2019. Cloudflare sits in front of a huge number of websites. They add one rule, to catch attackers.",code:"+ new firewall rule"},
 {say:"The rule was a search pattern that got stuck thinking in circles. Every processor, everywhere, hit 100 percent.",dots:[200,200,"one"]},
 {say:"It had gone out to the whole world at once. It took 27 minutes to undo.",n:[0,27,""," minutes"]},
 {say:"The same rule on one percent of servers would have been a funny story, not a famous one.",front:"Canary release with progressive rollout",back:"Let a few try it first"}],
 q:["How do you stop one bad change from hitting everyone?",["Send it to a small part first","Only make changes at night","Test it twice on your laptop"]]},
{id:"ovh",tag:"True story",terms:["availability-zone","disaster-recovery"],src:["The Register on OVH, 2021","https://www.theregister.com/2021/03/10/ovh/"],shots:[
 {say:"The cloud caught fire. No, really.",boss:0},
 {say:"March 2021, just before one in the morning. A data center in Strasbourg is burning. All five floors of it.",t:"00:46"},
 {say:"Nobody was hurt. But 3.6 million websites went dark.",n:[0,3600000,""," websites"]},
 {say:"Some of them had no copy anywhere else. For them, that was it.",dots:[180,40,"die"]},
 {say:"The cloud is a building. Keep a copy in another one.",front:"Off-site backups and multi-AZ redundancy",back:"Never keep the spare in the same building"}],
 q:["What do you call a separate building with its own power, in the same region?",["An Availability Zone","A subnet","A pod"]]},
{id:"unisuper",tag:"True story",terms:["blast-radius","backup-and-restore"],src:["The Register on UniSuper, 2024","https://www.theregister.com/2024/05/09/unisuper_google_cloud_outage_caused"],shots:[
 {say:"Google once deleted a pension fund’s whole cloud. By accident.",boss:9},
 {say:"May 2024. UniSuper looks after the pensions of more than half a million Australians. One day, its systems are simply gone.",n:[0,500000,""," people locked out"]},
 {say:"They had a second copy, in a second region. It was deleted too, because both belonged to the same subscription.",dots:[2,0,"dark"]},
 {say:"What saved them was one more backup, kept with a different company.",t:"Copy number three"},
 {say:"Two copies aren’t enough if one mistake can reach them both.",front:"Protect against account-level failure",back:"Keep one copy where a single mistake can’t reach"}],
 q:["Why didn’t the second region help?",["Both copies hung on the same account","The second region was too slow","It was in the wrong country"]]},
{id:"october",tag:"True story",terms:["dns","region"],src:["Amazon on the October 2025 outage","https://aws.amazon.com/message/101925/"],shots:[
 {say:"In October 2025, a big part of the internet forgot an address.",t:"???"},
 {say:"Two programs at Amazon were updating the same entry in the phone book. The slow one overwrote the fast one, and the entry ended up empty.",dots:[2,1,"one"]},
 {say:"The computers behind it were fine. Nobody could find them.",boss:11},
 {say:"It took about 15 hours until things were back to normal.",n:[0,15,""," hours"]},
 {say:"That’s why engineers say it so often: it’s always DNS.",front:"A race condition in DNS automation",back:"Two people edited the same page at the same time"}],
 q:["The servers were fine. So what was broken?",["The DNS entry that points to them","The electricity","The database’s password"]]},
{id:"pov",tag:"It could be you",terms:["access-key","role"],shots:[
 {say:"You push your code at twenty to ten at night. Your AWS key is in it.",t:"21:40"},
 {say:"Bots read every public commit. Yours finds a new owner within minutes.",code:"AKIA................"},
 {say:"By breakfast you’re paying for 96 giant servers, in a city you’ve never been to.",dots:[96,90,"one"]},
 {say:"You want to delete the servers. Don’t. More will appear. Switch the key off first.",t:"Key first"},
 {say:"Change the lock, then clean the house.",front:"Revoke the credential, then remediate",back:"Change the lock, then clean up"}],
 q:["Your key has leaked. What do you do first?",["Switch the key off","Delete the servers","Delete the commit"]]},
{id:"errors",tag:"In 20 seconds",terms:["err-connection-timed-out","err-connection-refused","err-503"],shots:[
 {say:"Four errors you can read like a senior.",t:"4 errors"},
 {say:"Timed out. You knocked, and nobody even heard you. Something on the way blocked it.",front:"Connection timed out",back:"Blocked on the way"},
 {say:"Refused. You reached the door, and nobody was home.",front:"Connection refused",back:"You got there. Nobody was listening"},
 {say:"503. The doorman has nobody healthy to send you to.",front:"503 Service Unavailable",back:"No healthy servers"},
 {say:"504. Somebody is home, and they’re far too slow.",front:"504 Gateway Timeout",back:"Too slow to answer"}],
 q:["\"Connection timed out\" usually means:",["Something on the way blocked you","You typed the wrong password","The server said no"]]},
{id:"nines",tag:"In 20 seconds",terms:["99-9-uptime","99-99-uptime"],shots:[
 {say:"99 percent sounds amazing. It means being down for more than three days a year.",n:[0,3.65,""," days down"]},
 {say:"Add a nine. 99.9 percent is almost nine hours a year.",n:[0,8.8,""," hours down"]},
 {say:"One more. 99.99 percent is 53 minutes. In a whole year.",n:[0,53,""," minutes down"]},
 {say:"Every extra nine costs far more than the last one. So a senior asks: how many do you really need?",front:"Availability target",back:"How long may it be down?"}],
 q:["99.9% uptime allows about how much downtime a year?",["Almost nine hours","53 minutes","Three days"]]},
{id:"trick",tag:"In 20 seconds",terms:["single-point-of-failure","high-availability"],shots:[
 {say:"One question makes you sound senior in any design interview.",t:"Ready?"},
 {say:"Point at any box on the drawing, and ask it.",t:"What if this one dies?"},
 {say:"If the answer is, then everything stops, you’ve found a single point of failure.",dots:[1,1,"one"]},
 {say:"Add a second one. Move your finger to the next box. Ask again.",dots:[2,0,"one"]},
 {say:"That’s it. That’s most of high availability.",front:"Eliminate single points of failure",back:"Never have only one"}],
 q:["What do you call the one box that takes everything down with it?",["A single point of failure","A load balancer","A cold start"]]}];
const byId=Object.fromEntries(CLIPS.map(c=>[c.id,c]));
let R=null,cv=null,g=null,raf=0,mine=[],store=null;

// ---------- the feed decides what’s next ----------
const LAST="cloudrill-feed";let seenAt={};try{seenAt=JSON.parse(localStorage.getItem(LAST))||{}}catch{}
function nextClip(){
  const i=R.n;if(mine.length&&i&&i%4===3)return{kind:"mine",v:mine[(R.m=(R.m||0)+1)%mine.length]};
  if(i%3===0){const c=[...CLIPS].sort((a,b)=>(seenAt[a.id]||0)-(seenAt[b.id]||0));const fresh=c.filter(x=>!seenAt[x.id]);const p=(fresh.length?fresh:c.slice(0,4));return{kind:"story",c:fresh.length?p[0]:shuffle(p)[0]}}
  const t=R.deck.next(),m=t.m.charAt(0).toLowerCase()+t.m.slice(1);return{kind:"term",id:t.id,shots:[{say:plain(t.t).replace(/\s*\(.*\)/,"")+".",front:t.t},{say:"It’s simple. "+m+".",front:t.t,back:t.m,now:true}]};
}
// Asking about something from a few clips back is what makes it stick.
function nextQuestion(again){
  const c=R.clip;if(!again&&c.kind==="story"){const [q,o]=c.c.q;return{q,opts:o.map((t,i)=>({t,ok:!i})),id:c.c.terms[0]}}
  const old=R.seen.filter((x,i)=>x.asked===0&&i<R.seen.length-1&&x.id!==R.lastQ),cur=R.seen.at(-1),pick=again?null:old.length&&Math.random()<.62?old[0]:c.kind==="term"?cur:old[0];
  let t=pick?BY[pick.id]:null;if(pick)pick.asked++;if(!t)do t=R.deck.next();while(t.id===R.lastQ&&R.deck.size>1);R.lastQ=t.id;
  const term=Math.random()<.4,o=A.three(t,term?x=>x.t:x=>x.m);return{q:term?t.m:t.t,mono:!term,ask:term?"What’s that called?":"What is it, simply?",back:pick&&pick!==cur,opts:o.map(x=>({t:term?x.t:x.m,ok:x===t,mono:term})),id:t.id};
}

// ---------- screen ----------
const V=()=>A.voice;
function start(){
  R={n:0,run:0,top:0,right:0,seen:[],t0:Date.now(),deck:A.deck(c=>c.t.length<=34&&c.m.length<=80,30),live:false};
  A.frame("Scroll",`<div class="reelbox"><div class="reel" id="rReel"><div class="clip" id="rClip"><canvas id="rCv" aria-hidden="true"></canvas><div class="rtag" id="rTag"></div><div class="rbig" id="rBig"></div><p class="rcap" id="rCap" aria-live="off"></p><div class="rvid" id="rVid"></div></div>
  <div class="rbars" id="rBars"></div><div class="gate" id="rGate" hidden></div><p class="rlock" id="rLock" hidden>Locked. Answer to keep scrolling.</p></div>
  <aside class="rside"><p class="rrun"><b id="rRun">0</b><span>in a row</span></p><p class="note">The next clip opens when you answer right.</p><label class="addv"><input type="file" id="rFile" accept="video/*" multiple><span>Add my own videos</span></label><p class="note" id="rMine"></p><button class="quiet" id="rTok">Use my real TikTok</button></aside></div>`,true);
  cv=$("rCv");fit();const v=V();v.line=line;v.idle=idle;v.live=()=>R?.live;info();load().then(info);play(nextClip());cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
}
const info=()=>{if(!R||!$("rRun"))return;$("rRun").textContent=R.run;A.info(R.right?`${R.right} unlocked`:"");$("rMine").innerHTML=mine.length?`${mine.length} of your videos ${mine.length===1?"is":"are"} in the feed, on this device only. <button class="quiet" id="rClear">Remove</button>`:"Yours stay on this device and turn up as a reward between clips."};
function fit(){const b=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=b.width*d;cv.height=b.height*d;g=cv.getContext("2d");g.setTransform(d,0,0,d,0,0);R.w=b.width;R.h=b.height}
function play(c){
  R.clip=c;R.j=-1;R.n++;$("rGate").hidden=true;$("rLock").hidden=true;$("rVid").innerHTML="";$("rCap").innerHTML="";$("rBig").innerHTML="";R.shot=null;
  const box=$("rClip");box.className="clip";if(R.n>1&&!A.still()){void box.offsetWidth;box.classList.add("up")}
  if(c.kind==="mine")return video(c.v);
  const shots=c.kind==="story"?c.c.shots:c.shots;if(c.kind==="story"){seenAt[c.c.id]=Date.now();try{localStorage.setItem(LAST,JSON.stringify(seenAt))}catch{}c.c.terms.forEach(id=>BY[id]?.k==="std"&&R.seen.push({id,asked:0}))}else R.seen.push({id:c.id,asked:0});
  R.shots=shots;$("rTag").textContent=c.kind==="story"?c.c.tag:"The complex front";$("rBars").innerHTML=shots.map(()=>"<i><b></b></i>").join("");
  R.key=Math.random().toString(36).slice(2,6);R.live=true;V().say(shots.map((s,i)=>({text:s.say,id:R.key+":"+i})),true);
}
function line(id){const [k,j]=String(id).split(":");if(!R||R.key!==k)return;R.j=+j;show(R.shots[R.j]);[...$("rBars").children].forEach((e,i)=>e.className=i<R.j?"done1":i===R.j?"now1":"")}
function idle(reason){if(!R||!R.live||reason==="stopped"||reason==="replaced")return;R.live=false;[...$("rBars").children].forEach(e=>e.className="done1");gate(false)}
function show(s){
  R.shot=s;R.at=performance.now();const ms=(500+s.say.length*56)/V().rate;R.ms=ms;const back=!!s.back,b=$("rBig");$("rClip").classList.toggle("hotbg",!!(back&&s.now));$("rTag").textContent=back&&s.now?"The simple backend":R.clip.kind==="story"?R.clip.c.tag:"The complex front";
  b.className="rbig"+(s.code?" mono":"")+(s.front&&!(back&&s.now)&&R.clip.kind==="term"?" term":"")+(s.n?" num":"");b.innerHTML=s.t?esc(s.t):s.front&&!(back&&s.now)?fmt(s.front):back&&s.now?fmt(s.back):"";size();
  if(back&&!s.now)setTimeout(()=>{if(R?.shot!==s)return;$("rClip").classList.add("hotbg");$("rTag").textContent="The simple backend";b.className="rbig";b.innerHTML=fmt(s.back);size()},ms*(R.clip.c?.id==="errors"?.32:.46));
  const w=s.say.split(" ");$("rCap").innerHTML=w.map(x=>`<span>${esc(x.replace(/'/g,"’"))}</span>`).join(" ");const sp=[...$("rCap").children],per=ms/w.length;sp.forEach((e,i)=>setTimeout(()=>{if(R?.shot===s)e.className="on"},i*per*.92));
  R.dots=s.dots?lay(s.dots):null;
}
function size(){const b=$("rBig");let f=Math.min(R.w*.2,92);b.style.fontSize=f+"px";while(f>20&&(b.scrollWidth>b.clientWidth+1||b.scrollHeight>R.h*.46))b.style.fontSize=(f-=3)+"px"}
function lay([all,special,mode]){const W=R.w*.8,H=R.h*.36,c=Math.min(all,Math.max(1,Math.round(Math.sqrt(all*W/H)))),r=Math.ceil(all/c),p=Math.min(W/c,H/r,R.w*.3),x0=(R.w-p*(c-1))/2,y0=R.h*.36-p*(r-1)/2,pick=new Set(shuffle([...Array(all).keys()]).slice(0,special));return Array.from({length:all},(_,i)=>({x:x0+(i%c)*p,y:y0+(i/c|0)*p,r:p*.36,s:pick.has(i),mode,d:Math.random(),vx:(Math.random()-.5)*160}))}
function tick(t){
  if(!R||!cv?.isConnected)return;raf=requestAnimationFrame(tick);if(document.hidden)return;if(Math.abs(cv.getBoundingClientRect().width-R.w)>1)fit();g.clearRect(0,0,R.w,R.h);
  const s=R.shot,k=s?Math.min(1,(t-R.at)/R.ms):0,b=$("rBig");
  if(s?.n){const [a,z,pre,post]=s.n,e=1-(1-Math.min(1,k*1.7))**3,v=a+(z-a)*e,x=pre+(z%1?v.toFixed(z<4?2:1):Math.round(v).toLocaleString("en-US"))+post;if(b.textContent!==x){b.textContent=x;if(!R.fitN||k<.08||k>.6)size()}}
  if(s?.code){const n=Math.floor(s.code.length*Math.min(1,k*1.8)),x=s.code.slice(0,n)+(t%900<450?"▌":" ");if(b.textContent!==x)b.textContent=x;if(k<.05)size()}
  if(R.dots)for(const d of R.dots){let y=d.y,x=d.x,c="#e9eaec",o=1;const z=Math.max(0,(k-.3-d.d*.25)*3);if(d.mode==="one"){if(d.s&&k>.28+d.d*.2)c="#ff4f00"}else if(d.mode==="dark"){if(!d.s&&z>0)c=z<.4?"#ff4f00":"#33373d"}else if(d.mode==="die"&&!d.s&&z>0){const q=z*.8;y+=q*q*620;x+=d.vx*q;c="#ff4f00";o=Math.max(0,1-q)}if(o<=0)continue;g.globalAlpha=o;g.fillStyle=c;g.beginPath();g.arc(x,y,d.r,0,7);g.fill()}g.globalAlpha=1;
  if(s?.boss!=null){const a=A.games.boss.BOSS[s.boss].art,p=R.w*.82/17,sh=A.still()?0:Math.sin(t/40)*(k<.25?5:1);a.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==="."||(x+y*.7)/26>k*3)return;g.fillStyle={"#":"#e9eaec","+":"#6d727a",o:t%3300<130?"#6d727a":"#ff4f00"}[ch];g.beginPath();g.arc(R.w/2+(x-7.5)*p+sh,R.h*.36+(y-6.5)*p,p*.43,0,7);g.fill()}))}
}
// ---------- the gate ----------
function gate(again){
  const q=R.q=nextQuestion(again);const o=shuffle(q.opts);R.open=false;
  const src=!again&&R.clip.kind==="story"&&R.clip.c.src;
  $("rGate").innerHTML=`<p class="gsmall">${q.back?"From a few clips ago":q.ask||"Unlock the next one"}</p><p class="gq ${q.mono?"term":""}">${fmt(q.q)}</p><div class="gopts">${o.map((x,i)=>`<button data-r="${x.ok?1:0}" class="${x.mono?"term":""}"><small>${i+1}</small><span>${fmt(x.t)}</span></button>`).join("")}</div><div id="rAfter"></div>${src?`<a class="rsrc" href="${esc(src[1])}" target="_blank" rel="noopener">Source: ${fmt(src[0])}</a>`:""}`;
  $("rGate").hidden=false;$("rGate").classList.remove("in");void $("rGate").offsetWidth;$("rGate").classList.add("in");
}
function answer(b){
  if(!R||R.open)return;const ok=b.dataset.r==="1",id=R.q.id;[...$("rGate").querySelectorAll("[data-r]")].forEach(x=>{x.disabled=true;if(x.dataset.r==="1")x.classList.add("ok");else if(x===b)x.classList.add("no")});R.open=true;
  if(ok){R.run++;R.right++;R.top=Math.max(R.top,R.run);if(BY[id])A.fixed(id);const big=A.joy(b,R.run,{label:!$("rRun").offsetParent}),me=R;info();JOY.bump($("rRun"));if(R.right%15===0)return setTimeout(()=>R===me&&rest(),big?1000:650);setTimeout(()=>R===me&&play(nextClip()),big?1000:A.still()?500:650)}
  else{R.run=0;A.sfx("bad");if(BY[id]){A.missed(id);const c=BY[id];$("rAfter").innerHTML=`<p><b>${fmt(c.t)}</b>: ${fmt(c.m.charAt(0).toLowerCase()+c.m.slice(1))}</p>`}else $("rAfter").innerHTML="";$("rAfter").insertAdjacentHTML("beforeend",`<button class="hot" id="rTry">Try a different one</button>`);$("rTry").focus({preventScroll:true});info()}
}
function rest(){ // a good place to stop, said once every fifteen
  if(!R)return;save();const m=Math.max(1,Math.round((Date.now()-R.t0)/6e4));$("rGate").innerHTML=`<p class="gsmall">A good place to stop</p><p class="gq">${R.right} right answers in ${m} ${m===1?"minute":"minutes"}.</p><p>A break is when your memory puts it away. The feed will still be here.</p><div class="row"><button class="hot" id="rStop">Stop here</button><button id="rMore">Keep scrolling</button></div>`;
}
const save=()=>{if(R?.top)A.beat("reel","run",R.top)};
function video({url}){
  $("rTag").textContent="Your video";$("rBars").innerHTML="";R.live=false;const v=document.createElement("video");Object.assign(v,{src:url,playsInline:true,autoplay:true,controls:false});v.setAttribute("playsinline","");$("rVid").append(v);const b=document.createElement("button");b.textContent="Done watching";b.id="rDone";$("rVid").append(b);
  const end=()=>{if(R?.clip.v?.url===url&&$("rGate").hidden){v.pause();gate(false)}};v.onended=end;v.onerror=()=>{$("rTag").textContent="That video won’t play here";end()};v.onclick=()=>v.paused?v.play():v.pause();v.play().catch(()=>{v.controls=true});
}
// ---------- your own videos stay in this browser ----------
const db=()=>store??=new Promise((r,j)=>{const q=indexedDB.open("cloudrill-videos",1);q.onupgradeneeded=()=>q.result.createObjectStore("v",{keyPath:"id"});q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const tx=async(mode,f)=>{const d=await db();return new Promise((r,j)=>{const t=d.transaction("v",mode),q=f(t.objectStore("v"));t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>j(t.error)})};
async function load(){if(mine.length)return;try{const a=await tx("readonly",s=>s.getAll());mine=a.map(x=>({id:x.id,url:URL.createObjectURL(x.blob)}))}catch{}}
async function add(files){for(const f of files){if(!/^video\//.test(f.type)||f.size>120e6||mine.length>=60)continue;const id=Date.now()+"-"+Math.random().toString(36).slice(2,7);mine.push({id,url:URL.createObjectURL(f)});try{await tx("readwrite",s=>s.put({id,blob:f}))}catch{}}info()}
async function clear(){mine.forEach(m=>URL.revokeObjectURL(m.url));mine=[];try{await tx("readwrite",s=>s.clear())}catch{}info()}
$("game").addEventListener("change",e=>{if(e.target.id==="rFile"){add([...e.target.files]);e.target.value=""}});
let y0=null;const nudge=()=>{if(!R||$("rGate").hidden)return;const e=$("rLock"),b=$("rReel");e.hidden=false;b.classList.remove("bump");void b.offsetWidth;b.classList.add("bump");clearTimeout(nudge.t);nudge.t=setTimeout(()=>{if($("rLock"))$("rLock").hidden=true},1500)};
addEventListener("touchstart",e=>{y0=R&&e.target.closest?.(".reel")?e.touches[0].clientY:null},{passive:true});addEventListener("touchend",e=>{if(y0!=null&&R&&y0-e.changedTouches[0].clientY>60)skip();y0=null},{passive:true});
let wheel=0;addEventListener("wheel",e=>{if(!R||e.deltaY<30||Date.now()-wheel<900||!e.target.closest?.(".reel"))return;wheel=Date.now();skip()},{passive:true});
function skip(){if(!R)return;if(!$("rGate").hidden)return nudge();if(R.clip.kind==="mine"){$("rDone")?.click();return}R.live=false;V().stop();gate(false)} // swiping early brings the question, not the next clip
A.games.reel={
  open:start,click(b){if(b.dataset.r!=null)answer(b);else if(b.id==="rTry")gate(true);else if(b.id==="rMore")play(nextClip());else if(b.id==="rStop"){A.leave();A.home()}else if(b.id==="rDone"){b.parentNode.querySelector("video")?.pause();gate(false)}else if(b.id==="rClear")clear();else if(b.id==="rTok")A.open("tok")},
  key(e){if(!R||e.target.matches?.("input"))return;if(/^[1-3]$/.test(e.key)&&!$("rGate").hidden){const b=$("rGate").querySelectorAll("[data-r]")[e.key-1];if(b&&!b.disabled){e.preventDefault();b.click()}}else if(e.key==="ArrowDown"||e.key===" "&&!e.target.matches?.("button")){e.preventDefault();skip()}},
  mute(){if(!R?.live)return;const j=Math.max(0,R.j);V().stop();R.live=true;V().say(R.shots.slice(j).map((s,i)=>({text:s.say,id:R.key+":"+(i+j)})),true)},
  close(){save();V().stop();V().reset();$("rVid")?.querySelector("video")?.pause();R=null;cancelAnimationFrame(raf);cv=null},snap:()=>({}),resume:start,CLIPS,get R(){return R},add
};
}
