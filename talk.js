// The interview room: a question, your answer out loud or typed, and Claude marks it against points a hiring manager listens for.
// [id, kind, level 1-3, question, points, terms]
{
const A=window.APP,{$,esc,fmt,plain,shuffle,BY}=A;
const Q=[
["url","Concept",1,"What happens when you type a URL into a browser and press Enter?",["DNS turns the name into an address, and the answer is cached for its TTL","A TCP connection and a TLS handshake on port 443","A load balancer picks a healthy server","The app reads a cache or a database and builds the response","Says where it could fail, or where a CDN fits in"],["dns","tls-the-s-in-https","load-balancer","cache-redis"]],
["sgacl","Concept",2,"What’s the difference between a security group and a network ACL?",["Security groups sit on the resource, ACLs on the whole subnet","Security groups are stateful, so replies get back in. ACLs are stateless","Security groups only allow. ACLs can also deny","ACL rules are read in number order","In practice: security groups every day, ACLs as a rough extra layer"],["security-group","network-acl"]],
["subnets","Concept",1,"Explain public and private subnets. Why would you use both?",["A public subnet has a route to an internet gateway","Load balancers go in public, apps and databases in private","Private machines go out through NAT, and nobody can come in","It limits what an attacker can reach","Mentions VPC endpoints to avoid NAT cost"],["public-subnet","private-subnet","nat-gateway","internet-gateway"]],
["vmc","Concept",1,"How is a container different from a virtual machine?",["A VM has its own operating system, a container shares the host’s kernel","Containers start in about a second, VMs in minutes","An image packs the app with everything it needs","VMs isolate more strongly","Containers often run on top of VMs, so it isn’t either or"],["container","virtual-machine-ec2","image"]],
["iac","Concept",2,"What is infrastructure as code, and why bother?",["You describe what you want in files, kept in git","Changes are reviewed, and you can see who changed what","The same files build the same environment again","Plan shows the change before apply makes it","Knows about state and drift"],["infrastructure-as-code-terraform","terraform-plan","state-terraform","drift"]],
["idem","Concept",2,"What does idempotent mean, and when has it mattered?",["Doing it twice has the same result as doing it once","It matters because messages and requests get retried","Gives an example, such as charging a card once","Knows a way to do it, such as an idempotency key"],["idempotent","queue-sqs","exponential-backoff-with-jitter"]],
["504","Fix it",2,"Our site started returning 504s ten minutes ago. Talk me through what you do.",["A 504 means something behind the load balancer is too slow","Asks what changed, and checks recent releases","Looks at response times, then logs or traces, to find the slow part","Checks the database: slow queries and connections","Reduces the pain first, by rolling back or switching something off, then fixes the cause"],["err-504","p99-latency","index","connection-pool"]],
["crash","Fix it",2,"A pod is in CrashLoopBackOff. What do you do?",["Runs kubectl describe for the reason and the exit code","Reads the logs of the crashed one, with --previous","Exit code 137 with OOMKilled means memory","Checks for a missing setting or secret, or a bad probe","Rolls back if it began with a release"],["err-crashloopbackoff","err-oomkilled","exit-code-137","liveness-probe"]],
["denied","Fix it",3,"An app gets AccessDenied even though its policy allows the action. Why could that be?",["An explicit deny somewhere wins over any allow","A service control policy or permission boundary limits it","The resource has its own policy, or the KMS key does","The policy names the wrong thing, such as the bucket and not its objects","It’s running as a different role than you think. Checks CloudTrail"],["explicit-deny","scp","permission-boundary","cloudtrail"]],
["timed","Fix it",1,"What’s the difference between connection timed out and connection refused?",["Timed out: the message was dropped on the way, usually by a firewall or route","Refused: it arrived, and nothing was listening on that port","For a timeout, checks security groups, ACLs and routes","For refused, checks that the program is running and on which port"],["err-connection-timed-out","err-connection-refused","security-group"]],
["bill","Fix it",2,"Our cloud bill doubled last month. Where do you look first?",["Cost Explorer by service, by day and by tag, to see what grew and when","Matches the jump with a change or with real growth","Knows the usual suspects: idle machines, NAT and egress, logs, snapshots","Turns off and right-sizes first, commits to a discount last","Sets budgets and tags so it doesn’t surprise anyone again"],["finops","right-sizing","egress","tagging","savings-plan"]],
["zone","Design",2,"Design a web app that keeps working when a data center goes dark.",["Asks about traffic, how long it may be down, and how much data it may lose","A load balancer over at least two zones","Servers in an auto scaling group, at least one per zone, holding no state","A database with a standby in another zone, plus backups","Tests it by switching a zone off, and mentions what it costs"],["high-availability","availability-zone","auto-scaling-group","multi-az-standby","rto"]],
["images","Design",3,"Users will upload a million photos a day. Design it.",["Uploads go straight to object storage with a presigned URL, not through the app","An event puts a message on a queue, and workers make the thumbnails","Failed messages go to a dead letter queue, and work can safely run twice","A CDN serves the pictures","Lifecycle rules move old photos somewhere cheaper"],["object-storage","queue-sqs","dead-letter-queue","cdn","lifecycle-rule"]],
["k8s","Design",3,"New product, five engineers. Kubernetes or serverless?",["Asks about traffic, team skills and what the product does","Serverless for a small team and spiky traffic, with nothing to run at night","Kubernetes when there are many services, steady load or a need to move between clouds","Knows the middle road: managed containers such as Fargate","Picks one, and says what would change their mind"],["kubernetes","serverless-function-lambda","managed-service","cold-start"]],
["deploy","Design",2,"How do you put out a new version with no downtime?",["Rolling, blue-green or canary, and can say what each one is","Health checks decide who gets traffic","Goes back automatically when errors rise","Database changes work with the old and the new version","Feature flags separate shipping from switching on"],["canary-release","blue-green-release","feature-flag","readiness-probe"]],
["dr","Design",3,"Budget is tight. How would you plan for losing a whole region?",["Starts with RTO and RPO, because they decide the cost","Backups copied to another region as the cheap base","Pilot light as the next step up","Infrastructure as code, so it can be rebuilt","Practises the restore. An untested backup doesn’t count"],["disaster-recovery","rto","rpo","pilot-light","backup-and-restore"]],
["outage","About you",2,"Tell me about an outage you handled.",["Says what broke and who was affected","Says what they did themselves","Limited the damage first, then looked for the cause","Gives a result with a number, such as minutes or customers","Says what changed afterwards, without blaming anyone"],["mttr","blameless-postmortem","runbook"]],
["disagree","About you",2,"Tell me about a time you disagreed with a teammate about something technical.",["A real situation, told shortly","Shows they understood the other side","Used evidence, such as a test or numbers","Says how it ended, and that the work went on","What they learned"],["devops"]],
["dontknow","About you",1,"What do you do when I ask you something you don’t know?",["Says so, plainly","Reasons out loud from what they do know","Says how they’d find out","Never bluffs"],["int-something-you-ve-never-heard-of"]],
["secrets","Concept",2,"How do you handle passwords and keys for an application?",["Never in code, images or git","Kept in a secrets manager and fetched when the app runs","A role with least privilege instead of long-lived keys","They’re changed regularly, and use is logged","Knows what to do first if one leaks: switch it off"],["secrets-manager","role","least-privilege","access-key"]]
].map(([id,kind,level,q,points,terms])=>({id,kind,level,q,points,terms}));
const by=Object.fromEntries(Q.map(q=>[q.id,q])),LV=["","junior","mid-level","senior"];
let I=null,sample=null,tts=null,mic=null,ctl=null,level=1,aloud=false,heard="",clock=0;
const use=n=>{try{return window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}};
use("sample").then(s=>{sample=typeof s?.json==="function"?s:null});use("tts").then(t=>{tts=typeof t?.speak==="function"?t:null;if(tts&&$("iLoud"))$("iLoud").hidden=false});use("dictation").then(m=>{mic=typeof m?.onFinal==="function"?m:null;if($("iMic")&&mic)$("iMic").hidden=false});
const pickQ=()=>{const o=Q.filter(q=>q.level<=level),a=o.filter(q=>!A.got("talk","q-"+q.id));return shuffle(a.length?a:o)};
function lobby(){
  stop();const done=Q.filter(q=>A.got("talk","q-"+q.id)),good=done.filter(q=>A.got("talk","q-"+q.id)[0]>=4).length;
  A.frame("Interview",`<div class="gwrap"><div class="inter"><canvas id="iCv" aria-hidden="true"></canvas><div><h1 class="gh" tabindex="-1">Sit down. Let’s talk.</h1><p>I ask, you answer the way you would in the room, and I mark it like a hiring manager. Then I ask one more, because they always do.</p></div></div>
  <fieldset class="lv"><legend>What job is it?</legend>${[1,2,3].map(l=>`<button data-lv="${l}" aria-pressed="${l===level}">${["","Junior","Mid-level","Senior"][l]}</button>`).join("")}</fieldset>
  <div class="row"><button class="hot" id="iGo">Start: three questions</button></div>
  <p class="note" style="margin-top:10px">${sample===null&&!window.claude?"Claude isn’t available here, so you’ll mark yourself against the same points.":"Claude marks your answers, which counts toward your Claude usage."} ${done.length?`${done.length} of ${Q.length} asked so far, ${good} strong.`:""}</p>
  <h2 class="ih">Or pick one</h2><ol class="cases">${Q.map(q=>{const g=A.got("talk","q-"+q.id);return`<li><button data-iq="${q.id}"><span>${fmt(q.q)}</span><small>${q.kind}, ${LV[q.level]}${g?`, ${g[0]} of 5`:""}</small></button></li>`}).join("")}</ol></div>`);
  A.games.boss.portrait($("iCv"),12);
}
function begin(ids){I={ids,n:0,marks:[],stage:"ask"};question()}
const cur=()=>by[I.ids[I.n]];
function question(){I.follow=null;I.stage="ask";I.text="";I.mark=null;room(cur().q)}
function room(q){
  I.q=q;A.frame("Interview",`<div class="gwrap iroom"><div class="inter small"><canvas id="iCv" aria-hidden="true"></canvas><div><p class="note">${I.follow?"One more thing":`Question ${I.n+1} of ${I.ids.length}`}</p><h1 class="iq" tabindex="-1">${fmt(q)}</h1></div></div>
  <form id="iForm"><textarea id="iText" rows="7" aria-label="Your answer" placeholder="Answer as if I were sitting across from you. Short is fine." maxlength="4000">${esc(I.text||"")}</textarea>
  <div class="row"><button class="hot">That’s my answer</button><button type="button" id="iMic" ${mic?"":"hidden"}>Answer out loud</button><button type="button" id="iLoud" class="quiet" ${tts?"":"hidden"}>${aloud?"Reading aloud":"Read it to me"}</button><button type="button" id="iHint" class="quiet">I’m stuck</button></div></form><p id="iNote" class="note" role="status"></p><div id="iOut" aria-live="polite"></div></div>`);
  A.games.boss.portrait($("iCv"),12);A.info("");clock=Date.now();if(aloud)speak(q);$("iText").focus({preventScroll:true});
}
const speak=t=>tts?.speak(plain(t),{voice:"rounded",language:"en"}).catch(()=>{});
async function send(){
  const t=$("iText").value.trim();if(t.length<8){$("iNote").textContent="Say a bit more. Even a guess gives us something to work with.";return}
  I.text=t;const q=cur(),secs=Math.round((Date.now()-clock)/1000);tts?.stop?.().catch(()=>{});[...$("iForm").elements].forEach(e=>e.disabled=true);
  if(!sample)return self(q);
  $("iNote").textContent="";$("iOut").innerHTML=`<p class="think0"><i></i><i></i><i></i> Reading your answer</p>`;$("iOut").scrollIntoView({block:"nearest"});
  const prompt=`You are interviewing for a ${LV[level]} cloud engineer job. You are fair, warm and exact, like the best hiring manager someone could have. The candidate is new to cloud and training hard.
Question: ${I.follow?`${q.q}\nTheir first answer: ${I.first}\nYour follow-up: ${I.q}`:q.q}
What a strong answer covers:\n${q.points.map(p=>"- "+plain(p)).join("\n")}
Their answer, ${/spoken/.test(I.how||"")?"spoken and turned into text, so ignore spelling":"typed"} (took ${secs} seconds):
"""${t}"""
Mark it for a ${LV[level]} candidate. Judge the ideas, not the grammar. Don’t invent things they didn’t say. If they say something wrong, name it and correct it.
Reply with only this JSON object:
{"score":1-5 (3 = acceptable for this level, 5 = would impress),"verdict":"one short sentence, spoken to them","good":["up to 2 short things that worked, quoting their own words where you can"],"missing":["up to 3 short things a strong answer adds, most important first"],"wrong":["anything incorrect, corrected in one sentence, or empty"],"better":"a stronger answer in 3 to 5 spoken sentences, in plain words a person would really say","${I.follow?"":`follow":"one natural follow-up question, max 20 words`}"}`;
  ctl=new AbortController();const mine=I;
  try{const r=await sample.json(prompt,{cache:false,signal:ctl.signal});if(I!==mine||!$("iOut"))return;marked(q,{score:Math.max(1,Math.min(5,Math.round(+r.score)||1)),verdict:r.verdict,good:[].concat(r.good||[]),missing:[].concat(r.missing||[]),wrong:[].concat(r.wrong||[]),better:r.better,follow:r.follow})}
  catch(e){if(e.code==="cancelled"||I!==mine||!$("iOut"))return;$("iOut").innerHTML="";if(["not_granted","sampling_disabled","not_declared","capability_disabled"].includes(e.code)){sample=null;return self(q)}
    [...$("iForm").elements].forEach(x=>x.disabled=false);$("iNote").textContent=e.code==="rate_limited"?"Claude has reached a usage limit for now. Try again later, or press \"I’m stuck\" to mark yourself.":"I couldn’t read that one. Send it again?"}
}
const li=a=>a.filter(Boolean).slice(0,3).map(x=>`<li>${fmt(String(x).slice(0,320))}</li>`).join("");
function marked(q,m){
  I.mark=m;if(!I.follow){I.marks.push({id:q.id,score:m.score,missing:m.missing});A.beat("talk","q-"+q.id,m.score);if(m.score<4)A.queue(q.terms)}if(m.score<3)A.sfx("tick");
  $("iOut").innerHTML=`<div class="mark"><p class="big0"><b>${m.score}</b><span>of 5</span></p><p class="ver">${fmt(String(m.verdict||""))}</p></div>
  ${m.good.length?`<h3>What worked</h3><ul>${li(m.good)}</ul>`:""}${m.wrong.filter(Boolean).length?`<h3>Not quite right</h3><ul>${li(m.wrong)}</ul>`:""}${m.missing.length?`<h3>What I was still waiting for</h3><ul>${li(m.missing)}</ul>`:""}
  ${m.better?`<h3>A stronger answer</h3><blockquote>${fmt(String(m.better))}</blockquote>`:""}
  <div class="row">${m.follow&&!I.follow?`<button class="hot" id="iFollow">Take the follow-up</button><button id="iNext">${I.n+1<I.ids.length?"Next question":"Finish"}</button>`:`<button class="hot" id="iNext">${I.n+1<I.ids.length?"Next question":"Finish"}</button>`}${tts&&m.better?`<button class="quiet" id="iHear">Hear the stronger answer</button>`:""}</div>`;
  if(m.score>2)A.joy($("iOut").querySelector(".big0"),m.score,{ink:false,label:false,big:false,art:false,wave:m.score>=4});
  $("iOut").scrollIntoView({block:"start",behavior:A.still()?"auto":"smooth"});
}
function self(q){ // no Claude: mark yourself against the same points
  $("iOut").innerHTML=`<h3>What a strong answer covers</h3><p class="note">Tick what you really said.</p><div class="ticks">${q.points.map((p,i)=>`<label><input type="checkbox" data-pt="${i}"><span>${fmt(p)}</span></label>`).join("")}</div><div class="row"><button class="hot" id="iSelf">Mark it</button></div>`;$("iOut").scrollIntoView({block:"nearest"});
}
function finish(){
  const m=I.marks,avg=m.length?m.reduce((a,x)=>a+x.score,0)/m.length:0,ids=I.ids,head=!m.length?"Come back when you’re ready":avg>=4?"You’d get a yes":avg>=3?"A maybe, leaning yes":"Not yet, and that’s fine";const terms=[...new Set(m.filter(x=>x.score<4).flatMap(x=>by[x.id].terms))].filter(t=>BY[t]);
  I=null;A.over({name:"Interview",head,big:avg?avg.toFixed(1):"0",unit:"of 5",sub:avg>=4?`For a ${LV[level]} job, that was strong. ${level<3?"Try the next level up.":""}`:"Read the terms below, then answer the same questions again tomorrow. The second time is where it sticks.",miss:terms,again:"Three more questions",extra:`<button data-iq="lobby">All questions</button>`});
}
function stop(){ctl?.abort();tts?.stop?.().catch(()=>{});I=null}
A.games.talk={
  open(id){if(id&&by[id])begin([id]);else lobby()},
  click(b){const d=b.dataset;
    if(d.lv){level=+d.lv;document.querySelectorAll("[data-lv]").forEach(x=>x.setAttribute("aria-pressed",+x.dataset.lv===level))}
    else if(d.iq==="lobby")lobby();else if(d.iq){level=Math.max(level,by[d.iq].level);begin([d.iq])}
    else if(b.id==="iGo"||b.id==="gAgain")begin(pickQ().slice(0,3).map(q=>q.id));
    else if(b.id==="iNext"){if(++I.n<I.ids.length)question();else finish()}
    else if(b.id==="iFollow"){I.first=I.text;I.follow=I.mark.follow;I.text="";room(I.follow)}
    else if(b.id==="iHint"){const q=cur();$("iNote").textContent="";[...$("iForm").elements].forEach(e=>e.disabled=true);self(q)}
    else if(b.id==="iSelf"){const q=cur(),n=document.querySelectorAll("[data-pt]:checked").length,sc=Math.max(1,Math.round(n/q.points.length*5)),miss=[...document.querySelectorAll("[data-pt]:not(:checked)")].map(x=>q.points[x.dataset.pt]);marked(q,{score:sc,verdict:`You covered ${n} of ${q.points.length} points.`,good:[],wrong:[],missing:miss})}
    else if(b.id==="iLoud"){aloud=!aloud;b.textContent=aloud?"Reading aloud":"Read it to me";aloud?speak(I.q):tts?.stop().catch(()=>{})}
    else if(b.id==="iHear")speak(I.mark.better);
    else if(b.id==="iMic")dictate(b)},
  close:stop,snap:()=>I&&{I:{...I,text:$("iText")?.value??I.text},level},resume(s){if(!s?.I)return lobby();I=s.I;level=s.level||1;const t=I.text;room(I.follow||cur().q);if(I.mark){$("iText").value=t;[...$("iForm").elements].forEach(e=>e.disabled=true);const m=I.mark;I.marks=I.marks.filter(x=>x.id!==cur().id);marked(cur(),m)}},
  Q,total:Q.length,get I(){return I}
};
let bound=false;
function dictate(b){
  if(b.dataset.on){mic.stop().catch(()=>{});return}
  if(!bound){bound=true;mic.onPartial(({text})=>{if($("iText")&&$("iMic")?.dataset.on)$("iText").value=(heard+" "+text).trim()});mic.onFinal(({text})=>{if(!$("iMic")?.dataset.on)return;heard=(heard+" "+text).trim();$("iText").value=heard});mic.onState(({state})=>{const e=$("iMic");if(e&&state==="idle"&&e.dataset.on){delete e.dataset.on;e.textContent="Keep talking"}})}
  heard=$("iText").value.trim();I.how="spoken";mic.start().catch(e=>{delete b.dataset.on;b.textContent="Answer out loud";if(e.code==="not_granted")b.hidden=true});b.dataset.on=1;b.textContent="Listening. Tap to stop";
}
$("game").addEventListener("submit",e=>{if(e.target.id==="iForm"){e.preventDefault();send()}});
}
