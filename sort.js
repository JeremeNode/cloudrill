// Sort it: AWS names fall, and each belongs in one of four bins. Wrong ones pile up.
{
const A=window.APP,{$,esc,fmt,shuffle}=A;
const BIN=[["Compute","Runs your code"],["Data","Keeps your things"],["Network","Connects it all"],["Security","Decides who gets in"]];
const THING=[
["EC2",0,"a whole computer you rent"],["Lambda",0,"runs one function, and you pay per run"],["ECS",0,"runs containers, Amazon’s own way"],["EKS",0,"Kubernetes, with its brain looked after for you"],["Fargate",0,"runs containers with no servers to look after"],["Auto Scaling",0,"adds servers when it gets busy"],["Batch",0,"works through big piles of jobs"],["Elastic Beanstalk",0,"you hand over code, it sets up the servers"],["Lightsail",0,"a small server at a fixed price"],
["S3",1,"a huge cupboard for files"],["EBS",1,"a disk for one server"],["EFS",1,"a folder that many servers share"],["RDS",1,"a normal database, looked after for you"],["Aurora",1,"Amazon’s own faster Postgres and MySQL"],["DynamoDB",1,"a giant lookup table"],["ElastiCache",1,"short-term memory for popular answers"],["Redshift",1,"a library for reports over billions of rows"],["Athena",1,"asks questions of files in S3"],["S3 Glacier",1,"a deep, cheap archive"],["Kinesis",1,"a river of events"],["AWS Backup",1,"copies of everything, on a schedule"],["OpenSearch",1,"a search engine for your own data"],["Glue",1,"cleans data and moves it"],
["VPC",2,"your own fenced-off network"],["Route 53",2,"the phone book, also called DNS"],["CloudFront",2,"copies kept close to your visitors"],["Elastic Load Balancing",2,"the doorman who shares visitors out"],["NAT gateway",2,"a one-way door out"],["Internet gateway",2,"the gate to the internet"],["Direct Connect",2,"your own cable to Amazon"],["Transit Gateway",2,"one hub that joins many networks"],["PrivateLink",2,"a private hallway to a service"],["Site-to-Site VPN",2,"a locked tunnel to your office"],["Global Accelerator",2,"a fast lane to the nearest region"],
["IAM",3,"who may do what"],["KMS",3,"the cupboard for encryption keys"],["Secrets Manager",3,"keeps passwords, and changes them for you"],["GuardDuty",3,"watches for burglars"],["WAF",3,"turns away bad web requests"],["Shield",3,"soaks up floods of fake traffic"],["CloudTrail",3,"writes down who did what"],["Inspector",3,"looks for known holes"],["Macie",3,"finds private data in S3"],["Cognito",3,"logins for your own app’s users"],["Security Hub",3,"one list of every warning"],["Certificate Manager",3,"the ID card behind HTTPS"]];
const FULL=4;let S=null,raf=0,last=0;
function start(){
  S={n:0,run:0,stack:[0,0,0,0],bad:[],q:shuffle(THING),phase:"fall",hold:0};
  A.frame("Sort it",`<div class="sorter"><div class="well" id="sWell">${[0,1,2,3].map(i=>`<button class="lane0" data-bin="${i}" tabindex="-1" aria-hidden="true"></button>`).join("")}<div class="fall" id="sBlock"></div><p id="sSay" aria-live="polite"></p></div>
  <div class="bins">${BIN.map(([a,b],i)=>`<button data-bin="${i}"><b>${a}</b><small>${b}</small></button>`).join("")}</div></div>`,true);
  info();drop();A.sfx("page");cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop);say("Drop each one in the right bin","hint");
}
const info=()=>{const b=A.got("sort","run");A.info(`${S.n} sorted${b?.[0]?`, best ${b[0]}`:""}`)};
const say=(t,k)=>{const e=$("sSay");e.innerHTML=t;e.className=k||"";void e.offsetWidth;e.classList.add("on")};
function drop(){if(!S.q.length)S.q=shuffle(THING);S.it=S.q.shift();S.col=1+(Math.random()*2|0);S.x=S.col;S.y=0;S.fast=false;S.T=Math.max(2.4,6.4-S.n*.11);S.phase="fall";const e=$("sBlock");e.textContent=S.it[0];e.className="fall"}
function move(i){if(S?.phase!=="fall")return;S.col=Math.max(0,Math.min(3,i));A.sfx("pick")}
function send(i){if(S?.phase!=="fall")return;S.col=i;S.fast=true;A.sfx("pick")}
function land(){
  const [name,bin,what]=S.it,ok=S.col===bin,e=$("sBlock");
  if(ok){S.n++;S.run++;S.phase="wait";S.hold=.24;e.classList.add("in");const b=document.querySelectorAll(".bins button")[bin];A.joy(b,S.run,{ink:false,label:false,big:false,art:false});b.classList.remove("got");void b.offsetWidth;b.classList.add("got");
    if(S.run%8===0&&S.stack.some(Boolean)){const j=S.stack.indexOf(Math.max(...S.stack));S.stack[j]--;document.querySelectorAll(`.brick[data-c="${j}"]`)[S.stack[j]]?.remove();say("Eight in a row. One brick is gone.")}else if(S.n<4)say(`<b>${name}</b>: ${fmt(what)}`)}
  else{S.run=0;S.bad.push(S.it);const c=S.col;S.stack[c]++;S.phase="wait";S.hold=2.3;A.sfx("bad");A.noise(.3,.12,500);const d=document.createElement("div");d.className="brick";d.dataset.c=c;d.textContent=name;d.style.left=c*25+"%";d.style.bottom=(S.stack[c]-1)*46+"px";$("sWell").append(d);e.classList.add("hide");
    say(`<b>${name}</b> is ${BIN[bin][0].toLowerCase()}: ${fmt(what)}`,"wrong");if(S.stack[c]>=FULL){S.phase="over";setTimeout(over,1500)}}
  info();
}
function loop(t){
  if(!S||!$("sWell"))return;raf=requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000);last=t;if(document.hidden)return;
  if(S.phase==="wait"){S.hold-=dt;if(S.hold<=0)drop();else return}if(S.phase!=="fall")return;
  const w=$("sWell"),W=w.clientWidth/4,H=w.clientHeight-48-S.stack[S.col]*46;S.x+=(S.col-S.x)*Math.min(1,dt*16);S.y+=dt*(S.fast?H*4.2:H/S.T);if(S.y>=H&&Math.abs(S.x-S.col)<.12){S.y=H;S.x=S.col;land()}
  $("sBlock").style.transform=`translate(${S.x*W}px,${Math.min(S.y,H)}px)`;
}
function over(){const n=S.n,bad=S.bad,was=A.got("sort","run")?.[0]||0;S=null;cancelAnimationFrame(raf);const top=A.beat("sort","run",n);A.sfx("lose");
  A.over({name:"Sort it",head:top&&was?"New record":"The pile reached the top",big:n,unit:"sorted",sub:top?(was?`Your old best was ${was}.`:"That’s your first score to beat."):`Your best is ${was}.`,again:"Sort again"});
  const u=[...new Map(bad.map(b=>[b[0],b])).values()];$("game").querySelector(".over").insertAdjacentHTML("beforeend",`<h2>The ones you dropped in the wrong bin</h2>${u.map(([n,b,w])=>`<div class="tr"><span class="term">${esc(n)}</span><span>${BIN[b][0]}: ${fmt(w)}</span></div>`).join("")}`)}
A.games.sort={open:start,click(b){if(b.id==="gAgain")start();else if(b.dataset.bin!=null)send(+b.dataset.bin)},
  key(e){if(!S)return;const k=e.key;if(k==="ArrowLeft")move(S.col-1);else if(k==="ArrowRight")move(S.col+1);else if(k==="ArrowDown"||k===" ")S.fast=true;else if(/^[1-4]$/.test(k))send(k-1);else return;e.preventDefault()},
  close(){S=null;cancelAnimationFrame(raf)},snap:()=>null,get S(){return S},THING};
}
