// Play: the games, then the work itself. The teacher’s place is in Study.
{
const A=window.APP,{$,fmt,plain,shuffle}=A,P=A.games;
$("arcade").innerHTML=`<h2 class="pt">Play</h2><p class="pl">Miss a new term here and it comes up first in your next drill.</p>
<div class="tiles">
  <button class="tile dark big drv" data-play="drive"><canvas id="tDrive" aria-hidden="true"></canvas><b>Drive</b><p>It never stops, and it only gets faster. Dodge, jump, and steer to the right answer.</p><span class="hotp">Start driving</span><small id="sDrive"></small></button>
  <button class="tile feed" data-play="reel"><b>Scroll</b><p>True disasters and scary words made simple. It only moves when you answer right.</p><small id="sReel"></small><span class="cards0" aria-hidden="true"><i>$440 million in 45 minutes</i><i><svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg></i></span></button>
  <button class="tile dark tok" data-play="tok"><canvas id="tTok" aria-hidden="true"></canvas><b>Your TikTok</b><p>Your own For You page, with a question wall after every video.</p><small id="sTok"></small></button>
  <button class="tile dark bossy" data-play="boss"><span class="trio" aria-hidden="true"><canvas></canvas><canvas></canvas><canvas></canvas><canvas></canvas></span><b>Boss fights</b><p>Thirteen bosses, one for each topic. Every right answer knocks pieces off them.</p><small id="sBoss"></small></button>
  <button class="tile half" data-play="sort"><span class="pic sortp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>Sort it</b><p>AWS names fall from the sky. Drop each in the right bin.</p><small id="sSort"></small></button>
  <button class="tile half" data-play="match"><span class="pic matchp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><b>60 seconds</b><p>Pair the complex front with the simple backend. Fast.</p><small id="sMatch"></small></button>
</div>
<h3 class="ph">On the job</h3><p class="pl">No multiple choice about words. This is the work itself.</p>
<div class="tiles">
  <button class="tile dark job" data-play="call"><span class="dots" id="tCall" aria-hidden="true">${"<i></i>".repeat(120)}</span><b>On call</b><p>Something just broke. Find out why and fix it before it costs a fortune.</p><small id="sCall"></small></button>
  <button class="tile job" data-play="spot"><span class="pic codep" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>Spot the mistake</b><p>A real config file with one bad line. Find it before it ships.</p><small id="sSpot"></small></button>
  <button class="tile dark job" data-play="talk"><canvas id="tTalk" aria-hidden="true"></canvas><b>Interview</b><p>Three questions, out loud or typed. Claude marks you like a hiring manager.</p><small id="sTalk"></small></button>
</div>`;
$("home").addEventListener("click",e=>{const b=e.target.closest("[data-play]");if(b)A.open(b.dataset.play)});
const of=(k,t)=>`${A.all(k).filter(v=>v[0]>0).length} of ${t}`;
A.tiles=()=>{
  A.badge?.();
  const d=A.got("drive","run"),nx=P.call.next(),L=P.teach.LESSONS,w=L.filter(l=>A.got("talk","l-"+l.id)).length,b=P.boss.next(),iq=P.talk.Q.filter(q=>A.got("talk","q-"+q.id)).length,best=(k,u)=>{const g=A.got(k,"run");return g?`Best: ${g[0].toLocaleString("en-US")} ${u}`:"Not played yet"};
  const far=A.got("drive","far");$("sDrive").textContent=far?`Best: ${far[0].toLocaleString("en-US")} m`:d?"New: now it speeds up. How far can you get?":"How far can you get?";
  $("sTeach").textContent=w?`${w} of ${L.length} lessons watched`:`${L.length} lessons, two or three minutes each`;
  $("sCall").textContent=(A.count("call")?of("call",P.call.total)+" fixed. ":"")+"Next: "+plain(nx.name).replace(/"/g,"");
  $("sBoss").textContent=`${of("boss",13)} beaten. Next: ${P.boss.BOSS[b].name}`;
  const tk=P.tok.total(),lk=P.tok.L;$("sTok").textContent=lk?`Linked. ${tk?tk.toLocaleString("en-US")+(tk===1?" right answer":" right answers")+" there so far":"Scroll away"}`:tk?`${tk.toLocaleString("en-US")} right answers there so far`:"Works in Chrome on a computer";P.tok.hello();
  const f=A.got("reel","run");$("sReel").textContent=f?`Longest run: ${f[0]} in a row`:"13 stories and 200 quick flips";
  $("sSort").textContent=best("sort","sorted");$("sMatch").textContent=best("match","points");$("sSpot").textContent=of("spot",P.spot.total)+" solved";
  $("sTalk").textContent=iq?`${iq} of ${P.talk.total} questions answered`:`${P.talk.total} questions, from junior to senior`;
  document.querySelectorAll(".trio canvas").forEach((e,i)=>P.boss.portrait(e,[b,...[9,11,6,12].filter(x=>x!==b)][i]));P.boss.portrait($("tTalk"),12);
  A.cloud();A.brief();
};
P.drive.attract($("tDrive"));P.tok.attract($("tTok"));
const flick=()=>{const d=[...$("tCall").children],on=new Set(shuffle(d.map((_,i)=>i)).slice(0,31));d.forEach((e,i)=>e.className=on.has(i)?"x":"")};
flick();if(!A.still())setInterval(()=>{if(!document.hidden&&!$("home").hidden)flick()},1300);
}
