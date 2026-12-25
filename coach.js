// The coach: turns the day into three steps, decides what deserves your time now and what can wait, and keeps your place on the ladder.
{
const A=window.APP,{$,esc,fmt,plain,CARDS,BY,SECT,rec,plan,day}=A,P=A.games;
const std=CARDS.filter(c=>c.k==="std");
// ---------- judgment ----------
const weak=()=>{const w={};for(const c of CARDS){const r=rec(c.id),g=A.misses(c.id),v=(r[0]&&r[0]<4?r[2]:0)+g*1.5;if(v>0)w[c.id]=v}return w}; // forgotten in the drill, or missed in a game
const load=(terms,w)=>terms.reduce((n,t)=>n+(w[t]||0),0),names=(terms,w,n=2)=>terms.filter(t=>w[t]).sort((a,b)=>w[b]-w[a]).slice(0,n).map(t=>`<b>${fmt(BY[t].t)}</b>`).join(" and ");
const PATH=[["teach","down"],["drive"],["reel"],["call","bad-deploy"],["teach","url"],["boss",0],["spot","cron"],["teach","vpc"],["sort"],["call","slow-query"],["teach","iam"],["match"],["call","wrong-door"],["boss",1],["teach","data"],["spot","sg"],["call","expired-cert"],["teach","k8s"],["call","oom"],["boss",2],["teach","ship"],["spot","plan"],["talk","url"],["teach","money"],["call","disk-full"]];
const did=([k,a])=>k==="teach"?A.got("talk","l-"+a):k==="call"||k==="spot"?A.got(k,a):k==="boss"?A.got("boss","s"+a)?.[0]:k==="talk"?A.got("talk","q-"+a):A.got(k,"run");
const DO={ // what to call it, and why now when there’s nothing more pressing
  teach:a=>{const l=P.teach.LESSONS.find(x=>x.id===a);return[`Watch: ${l.name}`,"You’ll see it run, and the words will make sense afterwards.","Watch it"]},
  call:a=>{const c=P.call.CALLS.find(x=>x.id===a);return[`Fix: ${plain(c.name).replace(/"/g,"")}`,"Knowing words isn’t the job. This is.","Take the pager"]},
  spot:a=>[`Find the bad line in a ${P.spot.S.find(x=>x.id===a).kind} file`,"It’s a kind of file you’ll see at work every week.","Find it"],
  boss:a=>[`Fight ${P.boss.BOSS[a].name}`,`It guards ${SECT[a].toLowerCase()}, and you know enough to win.`,"Fight"],
  drive:()=>["Go for a drive","Fast answers make terms stick better than rereading them.","Drive"],reel:()=>["Scroll the feed","True disasters, short enough to finish. Each one costs you a right answer.","Scroll"],match:()=>["Race for 60 seconds","Speed is what’s missing now, not knowledge.","Race"],sort:()=>["Sort the AWS names","You’ll hear these names every day, and this is the quickest way to place them.","Sort"],talk:a=>[`Answer: ${P.talk.Q.find(x=>x.id===a).q}`,"Saying it out loud is a different skill from knowing it.","Sit down"]};
function choose(){
  const w=weak(),c=[];
  if(Object.keys(w).length>=2){ // something keeps slipping: find the one thing that covers most of it
    P.call.CALLS.forEach(x=>c.push([load(x.terms,w)*(A.got("call",x.id)?.[0]===3?.3:1),"call",x.id,x.terms]));
    P.teach.LESSONS.forEach(x=>c.push([load(x.terms,w)*(A.got("talk","l-"+x.id)?.5:1.15),"teach",x.id,x.terms]));
    P.spot.S.forEach(x=>c.push([load(x.terms,w)*(A.got("spot",x.id)?.4:.9),"spot",x.id,x.terms]));
    const [v,k,a,t]=c.sort((x,y)=>y[0]-x[0])[0];if(v>=2.5){const d=DO[k](a);return{k,a,title:d[0],go:d[2],why:`You keep missing ${names(t,w)}. This uses ${t.filter(x=>w[x]).length>1?"both":"it"}.`}}
  }
  const n=PATH.find(p=>!did(p))||["drive"],d=DO[n[0]](n[1]);return{k:n[0],a:n[1],title:d[0],go:d[2],why:d[1]};
}
function waits(){ // say what not to do, and why
  const w=weak(),s=SECT.map((n,i)=>{const a=std.filter(c=>c.s===i),m=a.filter(c=>rec(c.id)[0]);return{n,all:a.length,met:m.length,firm:m.filter(c=>rec(c.id)[0]>2).length,bad:a.filter(c=>w[c.id]).length}}).filter(x=>x.all);
  const strong=s.filter(x=>x.met===x.all&&x.firm/x.all>.7&&!x.bad).sort((a,b)=>b.all-a.all)[0];if(strong)return`<b>${strong.n}</b> can wait. You know all ${strong.all} and they’re holding.`;
  const now=s.findIndex(x=>x.met<x.all),later=s[Math.max(now+2,3)];return later&&later.met<later.all/2?`<b>${later.n}</b> can wait. It gets much easier after ${s[Math.max(0,now)].n.toLowerCase()}.`:"";
}
// ---------- the day, in three steps ----------
const MINS={call:6,boss:4,spot:1,drive:5,reel:5,match:1,sort:3,talk:6},mins=x=>x.k==="teach"?P.teach.LESSONS.find(l=>l.id===x.a)?.mins||3:MINS[x.k]||3,time=n=>n===1?"1 minute":n+" minutes";
const slot=x=>x.k==="teach"?A.got("talk",x.a==="special"?"n-"+x.at:"l-"+x.a):x.k==="call"||x.k==="spot"?A.got(x.k,x.a):x.k==="boss"?A.got("boss","s"+x.a):x.k==="talk"?A.got("talk","q-"+x.a):A.got(x.k,"run"),tries=x=>slot(x)?.[1]||0;
let pick=null,mine=null;try{mine=JSON.parse(localStorage.getItem("cloudrill-pick"))}catch{} // the third step you took today: {d: day, x: what, n: times played before}
const local=ms=>Math.floor((ms-new Date(ms).getTimezoneOffset()*6e4)/864e5),FUN=["drive","call","spot","match","boss","sort","talk","reel"];
function used(){ // what you’ve put your terms to use on today, if anything
  if(mine?.d===day()&&mine.x&&tries(mine.x)>mine.n)return mine.x.title;
  let top=null;for(const k of FUN)for(const v of A.all(k))if(v[1]&&local(v[2])===day()&&(!top||v[2]>top[1]))top=[k,v[2]];
  return top&&{drive:"Went for a drive",call:"Worked an outage",spot:"Read a config file",match:"Raced for 60 seconds",boss:"Fought a boss",sort:"Sorted AWS names",talk:"Learned with the teacher",reel:"Scrolled"}[top[0]];
}
function steps(){
  const p=plan(),q=p.due.length+p.fresh.length*2,u=A.unread?.(),read=(A.got("read","today")?.[0]||0)>=day(),n=A.answered()[0],note=A.note,done=used(),out=[];
  pick=note&&!A.got("talk","n-"+note.at)&&Array.isArray(note.steps)&&note.steps.length?{k:"teach",a:"special",at:note.at,title:`The lesson I made you: ${String(note.name||"one more time").slice(0,60)}`,go:"Play it",why:String(note.why||"").slice(0,220)}:{...choose(),raw:true};
  if(u)out.push({id:"read",name:`Read ${A.plural(u.n,"new term")}`,min:u.min,say:"Read first, and the drill stops being guesswork.",go:"Read them"});
  else if(read)out.push({id:"read",name:"Read today’s new terms",done:true,go:"Again"});
  const bits=[];if(p.due.length)bits.push(A.plural(p.due.length,"term")+" to review");if(p.fresh.length)bits.push(A.plural(p.fresh.length,"new term")+", each asked twice");
  const more=Math.min(10,p.left);
  out.push(q?{id:"drill",name:n?`${q} more ${q===1?"question":"questions"}`:`Answer ${A.plural(q,"question")}`,min:Math.max(1,Math.round(q*.3)),say:A.cap(bits.join(", plus "))+"."+(p.paused?" New terms are paused until you’ve caught up.":A.CARDS.some(c=>rec(c.id)[0])?"":" Guess when you don’t know. Guessing wrong and then seeing the answer still helps it stick."),go:n?"Carry on":"Start"}
    :{id:"drill",name:n?`Answered ${A.plural(n,"question")}`:"Nothing to review today",done:true,go:more?`${more} more`:""});
  const made=pick.a==="special";out.push(done&&!made?{id:"use",name:done,done:true}:{id:"use",name:pick.title,min:mins(pick),say:pick.why,raw:pick.raw,go:pick.go});
  if(done&&out.every(x=>x.done))out.push({id:"use",name:pick.title,min:mins(pick),say:"If you want more. "+pick.why,raw:pick.raw,go:pick.go,extra:true});
  out.forEach((x,i)=>{x.no=i+1});return out;
}
const say=x=>x.raw&&x.say.includes("<b>")?x.say:fmt(x.say), // only the coach’s own sentences carry markup
TICK='<svg viewBox="0 0 20 20" role="img" aria-label="Done"><path d="m4 10.500 4 4 8-9"/></svg>';
function rows(el,list){ // the first step that isn’t done stands out
  const now=list.find(x=>!x.done&&!x.extra);
  el.innerHTML=list.map(x=>`<li class="${x===now?"now":x.done?"did":""}"><i>${x.done?TICK:x.extra?"":x.no}</i><div><b>${fmt(x.name)}</b>${x.done?"":`<p>${x===now?`${A.cap(time(x.min))}. ${say(x)}`:x.extra?say(x):x.min+" min"}</p>`}</div>${x.go?`<button${x.id==="drill"?' id="go"':""} data-step="${x.id}"${x===now?' class="hot"':""}>${x.go}</button>`:"<span></span>"}${x.id==="use"&&!x.done&&Object.keys(weak()).length>=3?`<button class="deep" data-step="mine">Or let me make you a lesson from your mistakes</button>`:""}</li>`).join("");
  return now;
}
function today(){
  const list=steps(),left=list.filter(x=>!x.done&&!x.extra),m=left.reduce((n,x)=>n+x.min,0),met=CARDS.some(c=>rec(c.id)[0]),p=plan(),t=day();
  rows($("plan"),list);$("dayT").textContent=left.length?`${time(m)} ${left.length<list.length?"left ":""}today`:"Done for today";
  let tail="";if(!left.length||!p.due.length&&!p.fresh.length&&met){const next=Math.min(...CARDS.map(c=>rec(c.id)).filter(r=>r[0]).map(r=>r[1])),n=CARDS.filter(c=>rec(c.id)[0]&&rec(c.id)[1]<=next).length,f=Math.min(A.perDay(),p.left);tail=`Next up: ${A.plural(n,"term")} to review ${next===t+1?"tomorrow":"on "+A.dateOf(next)}${f?`, and ${A.plural(f,"new one")}`:""}.`}
  $("dayS").textContent=!met?"Read a few terms, get asked about them, then put them to use. That’s the whole method.":left.length?"":tail;$("dayS").hidden=!$("dayS").textContent;
  const bad=weak(),slip=Object.keys(bad).sort((a,b)=>bad[b]-bad[a]),said=list.some(x=>x.id==="use"&&!x.done&&/keep missing/.test(x.say)); // say it once: in the third step, or here
  const w=slip.length>1&&!said?`You keep missing ${names(slip,bad)}. <button data-step="slip">Look at ${slip.length===2?"both":"them"} again</button>${slip.length>2?`, or <button data-step="mine">let me make you a lesson</button>`:""}.`:met?waits():"",log=A.note?.log;$("coach").innerHTML=w||log?.length?`<div class="wait"><span class="face0 mini" aria-hidden="true"><i></i><i></i><b></b></span><div><p>${w}</p>${log?.length?`<details class="more"><summary>What I did while you were away</summary>${log.slice(0,8).map(x=>`<p>${fmt(String(x).slice(0,240))}</p>`).join("")}</details>`:""}</div></div>`:"";
}
function act(e){
  const b=e.target.closest("[data-step]");if(!b)return;const k=b.dataset.step;
  if(k==="read")A.open("study","today");else if(k==="drill")A.drill();
  else if(k==="use"){mine={d:day(),x:{k:pick.k,a:pick.a,at:pick.at,title:pick.title},n:tries(pick)};try{localStorage.setItem("cloudrill-pick",JSON.stringify(mine))}catch{}if(pick.a==="special")P.teach.special(A.note);A.open(pick.k,pick.a)}
  else if(k==="slip")A.open("study","slip");
  else if(k==="mine"){const w=weak(),t=Object.keys(w).sort((a,b)=>w[b]-w[a]).slice(0,4).map(i=>plain(BY[i].t));A.open("teach","ask");P.teach.question(`I keep forgetting these: ${t.join(", ")}. Teach me them together in one small system I can break, and tell me how to tell them apart.`)}
}
$("today").addEventListener("click",act);$("ePlan").addEventListener("click",act);
A.next=el=>rows(el,steps().filter(x=>!x.done&&!x.extra)); // after a session: what’s left of the day, if anything
// ---------- the ladder ----------
const LAB={
 page:["Put a page on the real internet","About 30 minutes, a few cents at most",["In Billing, make a budget of $5 with an email alert. Always do this first.","In S3, create a bucket and leave Block Public Access on. Upload an `index.html`.","In CloudFront, create a distribution with that bucket as the origin. Let only CloudFront read the bucket (origin access control), and set the default root object to `index.html`.","Wait until it’s deployed, then open the address that ends in `cloudfront.net`.","Say it out loud: why is the bucket private when the page is public?"],"Clean up: disable the distribution, delete it, then empty and delete the bucket."],
 box:["Build a network, then break it","About an hour, a few cents",["In VPC, choose \"VPC and more\" with public and private subnets. Set NAT gateways to none, because they cost about $33 a month each.","Launch a `t3.micro` in the public subnet. In user data: `dnf install -y nginx && systemctl enable --now nginx`, under a first line of `#!/bin/bash`.","Allow port 80 from your own IP only. Give it a role with `AmazonSSMManagedInstanceCore`, so you can get in with Session Manager and need no port 22.","Open its public address. Now delete the port 80 rule and reload: it hangs, then times out. Put the rule back.","In Session Manager, run `sudo systemctl stop nginx` and reload: refused, at once. You’ve now seen the two most useful errors there are."],"Clean up: terminate the server, then delete the VPC."],
 code:["Build it again, from a file","An evening, a few cents",["Install Terraform and the AWS CLI, and sign in without a long-lived key.","Write a `main.tf` that builds what you clicked together last time.","Run `terraform init`, then `terraform plan`. Read every line before `terraform apply`.","Change a tag by hand in the console and run plan again. That difference is drift.","Run `terraform destroy`, then apply again. Everything is back in minutes.","Put it on GitHub without the state file or any keys. That’s your first portfolio piece."],"Clean up: `terraform destroy`."],
 fail:["Run two copies, and kill one","A weekend, about a dollar if you delete it the same day",["With Terraform, build a load balancer over two zones and an auto scaling group with at least two servers.","In a terminal, ask for the page once a second: `while true; do curl -s -o /dev/null -w \"%{http_code}\\n\" http://YOUR-ADDRESS; sleep 1; done`","Terminate one server. Watch that window. How many requests failed, and for how long?","Write half a page: what happened, when, and what you’d improve.","That’s your outage story for interviews, and it’s a true one."],"Clean up the same day: `terraform destroy`. A load balancer costs money every hour it exists."]};
const met=()=>CARDS.filter(c=>rec(c.id)[0]).length,lock=()=>CARDS.filter(c=>rec(c.id)[0]>5).length,n=(k,t)=>A.all(k).filter(t).length;
const GOT={met:["Terms you’ve met",met],lock:["Terms locked in",lock],lesson:["Lessons watched",()=>P.teach.LESSONS.filter(l=>A.got("talk","l-"+l.id)).length],call:["Outages fixed",()=>n("call",v=>v[0]>0)],pace:["Outages fixed at senior pace",()=>n("call",v=>v[0]>2)],boss:["Bosses beaten",()=>n("boss",v=>v[0]>0)],spot:["Mistakes spotted",()=>n("spot",v=>v[0]>0)],talk:["Interview answers of 4 or better",()=>P.talk.Q.filter(q=>(A.got("talk","q-"+q.id)||[0])[0]>=4).length],drive:["Right answers in one drive",()=>A.got("drive","run")?.[0]||0]};
const RANK=[["Intern"],["Junior engineer",{met:60,lesson:3,call:2,boss:2},"page"],["Cloud engineer",{met:150,lesson:8,call:6,boss:6,spot:9},"box"],["Senior engineer",{met:CARDS.length,lock:80,pace:6,boss:13,spot:18,talk:6},"code"],["Cloud master",{lock:200,pace:12,drive:25,talk:15},"fail"]];
const ok=i=>Object.entries(RANK[i][1]).every(([k,v])=>GOT[k][1]()>=v)&&A.got("lab",RANK[i][2])?.[0]>0;
const rank=()=>{let r=0;while(r+1<RANK.length&&ok(r+1))r++;return r};
function ladder(){
  const r=rank(),nx=RANK[r+1],parts=nx?Object.entries(nx[1]).map(([k,v])=>[GOT[k][0],Math.min(v,GOT[k][1]()),v]):[],lab=nx&&A.got("lab",nx[2])?.[0]>0,share=nx?(parts.reduce((a,[,x,v])=>a+x/v,0)+(lab?1:0))/(parts.length+1):0;
  const open=$("ladder").querySelector("details.lab")?.open;
  $("ladder").innerHTML=`<h2 class="pt">${r===4?"You’re a cloud master":`You’re ${/^[AEIOU]/.test(RANK[r][0])?"an":"a"} ${RANK[r][0].toLowerCase()}`}</h2>
  <div class="steps0"><div class="prog"><i style="left:${(r+share)/4*100}%"></i></div><ol>${RANK.map(([n],i)=>`<li class="${i<=r?"on":""}">${n}</li>`).join("")}</ol></div>
  ${nx?`<p class="note">To become a ${nx[0].toLowerCase()}:</p><div class="needs">${parts.map(([t,x,v])=>`<div class="by"><span>${t}</span><span class="meter"><i style="width:${x/v*100}%"></i></span><span>${x} of ${v}</span></div>`).join("")}</div>
  <details class="lab"${open?" open":""}><summary><b>And one real thing: ${fmt(LAB[nx[2]][0]).toLowerCase()}</b><small>${LAB[nx[2]][1]}</small></summary><ol>${LAB[nx[2]][2].map(x=>`<li>${fmt(x)}</li>`).join("")}</ol><p>${fmt(LAB[nx[2]][3])}</p><label><input type="checkbox" data-lab="${nx[2]}"${lab?" checked":""}> I built it, and I cleaned it up</label></details>`:`<p class="lead">271 terms, twelve outages, thirteen bosses and four real builds. Go and get the job.</p>`}`;
}
$("ladder").addEventListener("change",e=>{const k=e.target.dataset.lab;if(k){const was=rank();A.mark("lab",k,e.target.checked);if(rank()>was)A.sfx("win");ladder()}});
A.brief=()=>{today();ladder()};A.rank=rank;A.choose=choose;
}
