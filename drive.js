// Drive: a road that never ends and never stops getting faster. Between questions you dodge, jump and duck.
// At each question the three lanes hold three answers, and only the right one is open.
{
const A=window.APP,{$,fmt,shuffle,BY}=A;
// Each level is a new AWS region, with its own sky.
const WORLD=[
 {code:"us-east-1",place:"Virginia",sky:["#08090b","#3a1204"],sun:"#ff4f00",sx:.5,ground:"#0a0b0d",led:"#ff4f00"},
 {code:"eu-west-1",place:"Ireland",sky:["#04110f","#0f3b33"],sun:"#e9eaec",sx:.72,ground:"#07100f",led:"#7fe0c4"},
 {code:"ap-northeast-1",place:"Tokyo",sky:["#0d0714","#4a1030"],sun:"#ff3b30",sx:.34,ground:"#0c0810",led:"#ff8ab0"},
 {code:"sa-east-1",place:"São Paulo",sky:["#071420","#1f4f6b"],sun:"#ffd23f",sx:.62,ground:"#08111a",led:"#ffd23f"},
 {code:"eu-north-1",place:"Stockholm",sky:["#060a18","#23406e"],sun:"#cfe4ff",sx:.42,ground:"#080c16",led:"#9cc4ff"},
 {code:"ap-southeast-2",place:"Sydney",sky:["#1a0d10","#8a3512"],sun:"#ffb347",sx:.56,ground:"#120b0b",led:"#ffb347"}];

// ---------- how it gets harder ----------
// All of it follows n, the right answers so far, and none of it ever levels off.
const START=l=>l<5?(l-1)*2:6+(l-4)*3; // right answers to reach level l: two each at first, then three
const level=n=>n<6?1+(n>>1):4+Math.floor((n-6)/3);
const pace=n=>14*(1+1.35*(1-Math.exp(-n/11))+.014*n); // metres a second
const space=n=>.43+.87*Math.exp(-n/13); // seconds between one thing in your way and the next
const think=(n,words)=>{const k=Math.exp(-n/24);return 1.5+3.3*k+words*(.09+.11*k)}; // seconds to read and choose
const ADDS={2:["Low walls. Swipe up to jump.","Low walls. Press up to jump."],3:["Low beams. Swipe down to duck.","Low beams. Press down to duck."],4:"Traffic. Pass it on the free side.",5:"From here the road stays busy while you read.",6:"Some of the traffic is coming at you.",7:"The wrong answers now look alike.",8:"Power cut. You’ll see less of the road."};
const touch=()=>matchMedia("(hover:none)").matches,said=l=>{const t=ADDS[l]||"Nothing new. Just faster.";return Array.isArray(t)?t[touch()?0:1]:t};
const JUMP=.62,DUCK=.62,PEAK=.86,OPENS=.42; // seconds, seconds, lanes high, and how long before the gate the lanes lock
// Power-ups do what the cloud service they’re named after does.
const POWER={
 standby:["Standby","A copy follows you. If you crash, it takes over."],
 scaling:["Auto Scaling","More copies of you while it’s busy. Nothing can hurt them."],
 cache:["Cache","The answer is kept close, so the next question slows down."]};

let D=null,raf=0,hum=null,cv=null,cx=null,W=0,H=0,ro=null,last=0;

// ---------- drawing ----------
// Everything on the road is at (x lanes from the middle, h lanes up, z metres ahead). The car sits at z=1.
// The camera hangs BACK metres behind it: far enough that you see things in time to do something about them.
const BACK=4,NEAR=-.7,FAR=95,far1=z=>1+(z-1)/BACK;
const lane=()=>Math.min(W*.3,H*.46,250),size=z=>lane()/far1(z);
const px=(x,z)=>W/2+x*size(z),py=(h,z)=>H*.4+(H*.44)/far1(z)-h*size(z);
function poly(c,p,fill){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill()}
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const mix=(a,b,k)=>{const x=rgb(a),y=rgb(b);return`rgb(${x.map((v,i)=>Math.round(v+(y[i]-v)*k)).join(",")})`};
const hex=(a,b,k)=>{const x=rgb(a),y=rgb(b);return"#"+x.map((v,i)=>Math.round(v+(y[i]-v)*k).toString(16).padStart(2,"0")).join("")};
const between=(a,b,k)=>k>=1?b:{...b,sky:[hex(a.sky[0],b.sky[0],k),hex(a.sky[1],b.sky[1],k)],sun:hex(a.sun,b.sun,k),sx:a.sx+(b.sx-a.sx)*k,ground:hex(a.ground,b.ground,k),led:hex(a.led,b.led,k)};
let sight=80;const near=z=>Math.max(0,Math.min(1,1.15-z/sight)); // things fade in from the dark
function scene(c,s){ // s: x, y, low, tilt, trip, w the region, gates, things, dots, bits, many, ghost, rush, dark, shake…
  const w=s.w,g=c.createLinearGradient(0,0,0,H*.42);g.addColorStop(0,w.sky[0]);g.addColorStop(1,w.sky[1]);c.fillStyle=g;c.fillRect(0,0,W,H);
  sight=80-44*(s.dark||0);const hy=H*.4,camx=s.x*.32;c.save();if(s.shake)c.translate((Math.random()-.5)*s.shake,(Math.random()-.5)*s.shake);c.translate(-camx*lane()*.12,(s.y||0)*H*.012);
  const R=Math.min(W*.13,H*.17);c.fillStyle=w.sun;c.beginPath();c.arc(W*w.sx,hy-R*.42,R,0,7);c.fill();
  // skyline: a row of racks with lit windows, the same every time
  for(let i=-2;i<34;i++){const bw=W/30,x=i*bw,r=((i*7919)%13+13)%13/13,bh=H*(.025+.065*r);c.fillStyle=w.ground;c.fillRect(x,hy-bh,bw*.92,bh+2);c.fillStyle=i%5?"#ffffff2e":w.led;for(let k=0;k<3;k++)if((i*31+k*17)%4)c.fillRect(x+bw*(.18+.24*k),hy-bh+4+((i+k)%3)*5,2.2,2.2)}
  if(s.dark){c.globalAlpha=.8*s.dark;c.fillStyle="#050607";c.fillRect(-W,-H*.1,W*3,hy+H*.1);c.globalAlpha=1}
  c.fillStyle=w.ground;c.fillRect(-W,hy,W*3,H);
  const X=(x,z)=>px(x-camx,z),q=(x0,x1,z0,z1,fill)=>poly(c,[[X(x0,z0),py(0,z0)],[X(x1,z0),py(0,z0)],[X(x1,z1),py(0,z1)],[X(x0,z1),py(0,z1)]],fill);
  q(-1.62,1.62,-1,400,"#1b1d21");
  const glow=c.createLinearGradient(0,hy,0,H*.8);glow.addColorStop(0,w.sun+(s.dark>.5?"18":"55"));glow.addColorStop(1,w.sun+"00");q(-1.62,1.62,1,400,glow);
  q(-1.62,-1.56,-1,400,"#c2c5ca");q(1.56,1.62,-1,400,"#c2c5ca");
  for(let k=20;k>=0;k--){const z=-3+k*5-(s.trip%5),e=z+2.3;if(e<NEAR)continue;for(const x of [-.5,.5])q(x-.018,x+.018,Math.max(z,NEAR),e,`rgba(240,241,242,${.7*near(z)})`)}
  // far things first
  const list=[];for(let k=0;k<14;k++){const z=-6+k*8-(s.trip%8),n=Math.floor(s.trip/8)+k;list.push([z,()=>{for(const side of [-1,1])rack(c,X,side,z,n*2+(side>0?1:0),w)}])}
  const at=o=>o.s-s.trip+1;
  for(const o of s.gates||[]){const z=at(o);if(z>NEAR&&z<FAR)list.push([z,()=>gate(c,X,z,o,w)])}
  for(const o of s.things||[]){const z=at(o);if(z<FAR&&z+(LONG[o.k]||0)>NEAR)list.push([z,()=>DRAW[o.k](c,X,z,o,w)])}
  for(const o of s.dots||[]){const z=at(o);if(z>NEAR&&z<FAR)list.push([z,()=>bead(c,X,z,o)])}
  if(s.ghost!=null)list.push([1.01,()=>{c.globalAlpha=.42;car(c,X(s.ghost,1),py(0,1),lane()*.62,{trip:s.trip,faint:true});c.globalAlpha=1}]);
  if(s.many>0)for(const x of [-1,0,1])if(Math.abs(x-s.x)>.5)list.push([1.005,()=>car(c,X(x,1),py(0,1),lane()*.66,{...s,tilt:0,spin:0})]);
  if(!(s.safe>0&&!A.still()&&Math.sin(s.safe*34)>.35))list.push([1,()=>car(c,X(s.x,1),py(0,1),lane()*.66,s)]);
  list.sort((a,b)=>b[0]-a[0]).forEach(t=>t[1]());
  for(const d of s.bits||[]){c.globalAlpha=Math.max(0,Math.min(1,d.life));c.fillStyle=d.c;c.beginPath();c.arc(d.x,d.y,d.r,0,7);c.fill()}c.globalAlpha=1;
  const rush=s.boost?1:s.rush||0;
  if(rush>.15&&!A.still()){c.strokeStyle=`rgba(255,255,255,${.05+.2*rush})`;c.lineWidth=1.5+rush;for(let i=0;i<4+rush*12;i++){const a=Math.random()*6.28,r0=W*(.3+Math.random()*.2),r1=r0+W*(.05+.09*rush);c.beginPath();c.moveTo(W/2+Math.cos(a)*r0,hy+Math.sin(a)*r0*.7);c.lineTo(W/2+Math.cos(a)*r1,hy+Math.sin(a)*r1*.7);c.stroke()}}
  c.restore();
}
function rack(c,X,side,z,n,w){
  const hgt=1.5+((n*37)%5)*.28,a=2.25,b=3.7,z1=z+5,k=near(z);if(z1<=NEAR)return;
  const zz=Math.max(z,NEAR),face=mix(w.ground,"#2a2d33",k),flank=mix(w.ground,"#17191d",k);
  poly(c,[[X(side*a,zz),py(0,zz)],[X(side*a,zz),py(hgt,zz)],[X(side*a,z1),py(hgt,z1)],[X(side*a,z1),py(0,z1)]],flank);
  for(let r=0;r<5;r++){const h=hgt*(.16+.17*r),on=(n+r)%3===0;c.strokeStyle=on?w.led:`rgba(240,241,242,${.32*k})`;c.globalAlpha=on?k:1;c.lineWidth=Math.max(.6,size(zz)*.012);const e=z1-.7,f=Math.max(z+.6,NEAR);if(e>f){c.beginPath();c.moveTo(X(side*a,f),py(h,f));c.lineTo(X(side*a,e),py(h,e));c.stroke()}c.globalAlpha=1}
  if(z<NEAR)return;
  poly(c,[[X(side*a,zz),py(0,zz)],[X(side*a,zz),py(hgt,zz)],[X(side*b,zz),py(hgt,zz)],[X(side*b,zz),py(0,zz)]],face);
  const s=size(zz);if(s>9)for(let r=0;r<6;r++)for(let i=0;i<4;i++){const v=(n*13+r*7+i*5)%9;c.fillStyle=v===0?w.led:`rgba(240,241,242,${(v<5?.6:.16)*k})`;c.beginPath();c.arc(X(side*(a+.25+i*.3),zz),py(hgt*(.14+.145*r),zz),s*.032,0,7);c.fill()}
}
// warning stripes inside a rectangle on the screen
function stripes(c,l,y1,r,y0,st,a,b){
  c.save();c.beginPath();c.rect(l,y1,r-l,y0-y1);c.clip();c.fillStyle=a;c.fillRect(l,y1,r-l,y0-y1);
  for(let x=l-(y0-y1)-st*2;x<r+st;x+=st*2)poly(c,[[x,y0],[x+st,y0],[x+st+(y0-y1),y1],[x+(y0-y1),y1]],b);c.restore();
}
function gate(c,X,z,g,w){
  const k=near(z),top=1.12,s=size(z);
  for(let i=0;i<3;i++){const lift=(g.open[i]||0)*top;if(lift<top-.02)stripes(c,X(i-1.46,z),py(top,z),X(i-.54,z),py(lift,z),s*.26,mix(w.ground,"#e9eaec",k),mix(w.ground,"#ff4f00",k))}
  c.fillStyle=mix(w.ground,"#f0f1f2",k);for(const x of [-1.5,-.5,.5,1.5])c.fillRect(X(x,z)-s*.04,py(top+.16,z),s*.08,py(0,z)-py(top+.16,z));
  c.fillRect(X(-1.62,z),py(top+.2,z),X(1.62,z)-X(-1.62,z),s*.12);
}
function block(c,X,x0,x1,h0,h1,z,len,top,flank){ // the top and the side of a box; the front is drawn by whoever calls
  const z0=Math.max(z,NEAR),z1=Math.max(z+len,NEAR+.02);
  if(X(x1,z1)>X(x1,z0)+.4)poly(c,[[X(x1,z0),py(h0,z0)],[X(x1,z0),py(h1,z0)],[X(x1,z1),py(h1,z1)],[X(x1,z1),py(h0,z1)]],flank);
  if(X(x0,z1)<X(x0,z0)-.4)poly(c,[[X(x0,z0),py(h0,z0)],[X(x0,z0),py(h1,z0)],[X(x0,z1),py(h1,z1)],[X(x0,z1),py(h0,z1)]],flank);
  if(py(h1,z1)<py(h1,z0))poly(c,[[X(x0,z0),py(h1,z0)],[X(x1,z0),py(h1,z0)],[X(x1,z1),py(h1,z1)],[X(x0,z1),py(h1,z1)]],top);
  return z0;
}
const LONG={truck:8,wall:1.2,barrier:.7}; // metres
const DRAW={
 barrier(c,X,z,o,w){if(z<NEAR)return;const k=near(z),s=size(z),x0=o.x-.4,x1=o.x+.4;c.fillStyle=mix(w.ground,"#9a9ea5",k);for(const x of [x0+.08,x1-.16])c.fillRect(X(x,z),py(.2,z),s*.08,s*.2);
  block(c,X,x0,x1,.12,.36,z,LONG.barrier,mix(w.ground,"#c2c5ca",k),mix(w.ground,"#7d8188",k));stripes(c,X(x0,z),py(.36,z),X(x1,z),py(.12,z),s*.14,mix(w.ground,"#f0f1f2",k),mix(w.ground,"#ff4f00",k));
  c.fillStyle=mix(w.ground,"#ffd9c7",k);for(const x of [x0+.06,x1-.06]){c.beginPath();c.arc(X(x,z),py(.42,z),s*.035,0,7);c.fill()}},
 wall(c,X,z,o,w){if(z<NEAR)return;const k=near(z),s=size(z);block(c,X,-1.54,1.54,0,.3,z,LONG.wall,mix(w.ground,"#f0f1f2",k),mix(w.ground,"#7d8188",k));stripes(c,X(-1.54,z),py(.3,z),X(1.54,z),py(0,z),s*.2,mix(w.ground,"#f0f1f2",k),mix(w.ground,"#ff4f00",k))},
 beam(c,X,z,o,w){if(z<NEAR)return;const k=near(z),s=size(z),l=X(-1.56,z),r=X(1.56,z);c.fillStyle=mix(w.ground,"#c2c5ca",k);for(const x of [-1.6,1.6])c.fillRect(X(x,z)-s*.05,py(1.3,z),s*.1,py(0,z)-py(1.3,z));
  stripes(c,l,py(.5,z),r,py(.24,z),s*.24,mix(w.ground,"#f0f1f2",k),mix(w.ground,"#ff4f00",k));c.fillStyle=mix(w.ground,"#dfe1e5",k);for(const h of [.74,1,1.26])c.fillRect(l,py(h,z),r-l,s*.07)},
 truck(c,X,z,o,w){ // a server rack on wheels
  const k=near(z),x0=o.x-.41,x1=o.x+.41,z0=block(c,X,x0,x1,.1,1.06,z,LONG.truck,mix(w.ground,"#5a5e66",k),mix(w.ground,"#23262b",k)),s=size(z0),l=X(x0,z0),r=X(x1,z0),e=z+LONG.truck-.6,f=Math.max(z+.6,NEAR+.1);
  const side=X(x1,e)>X(x1,f)?x1:X(x0,e)<X(x0,f)?x0:null;if(side!=null&&e>f)for(let j=0;j<4;j++){c.strokeStyle=(o.n+j)%4?"#ffffff38":w.led;c.lineWidth=Math.max(.6,s*.02);c.beginPath();c.moveTo(X(side,f),py(.3+.2*j,f));c.lineTo(X(side,e),py(.3+.2*j,e));c.stroke()} // its lights, down the side you can see
  if(z<NEAR)return;
  c.fillStyle="#050607";for(const x of [x0+.06,x1-.22])c.fillRect(X(x,z0),py(.16,z0),s*.16,s*.16);c.fillStyle=mix(w.ground,"#363a41",k);c.fillRect(l,py(1.06,z0),r-l,s*.96);c.fillStyle=mix(w.ground,"#0d0e10",k);c.fillRect(l+s*.07,py(.98,z0),r-l-s*.14,s*.6);
  for(let j=0;j<4;j++)for(let i=0;i<5;i++){const v=(o.n*7+j*5+i*3)%7;c.fillStyle=mix(w.ground,v===0?w.led:v<4?"#e9eaec":"#50545a",k);c.beginPath();c.arc(l+(r-l)*(.2+.15*i),py(.9-.14*j,z0),s*.026,0,7);c.fill()}
  if(o.u){const a=.16+.5*k;for(const x of [x0+.12,x1-.12]){const cxx=X(x,z0),cy=py(.24,z0),g=c.createRadialGradient(cxx,cy,0,cxx,cy,s*.42);g.addColorStop(0,`rgba(255,250,230,${a})`);g.addColorStop(1,"rgba(255,250,230,0)");c.fillStyle=g;c.fillRect(cxx-s*.42,cy-s*.42,s*.84,s*.84);c.fillStyle=mix(w.ground,"#fffbe9",Math.min(1,k*1.4));c.beginPath();c.arc(cxx,cy,s*.06,0,7);c.fill()}}
  else{c.fillStyle=mix(w.ground,"#ff4f00",k);c.fillRect(l+s*.04,py(.3,z0),s*.2,s*.07);c.fillRect(r-s*.24,py(.3,z0),s*.2,s*.07)}},
 mark(c,X,z,o,w){if(z<NEAR)return;const s=size(z),y=py(0,z);poly(c,[[X(-1.56,z),y],[X(1.56,z),y],[X(1.56,z+1.6),py(0,z+1.6)],[X(-1.56,z+1.6),py(0,z+1.6)]],"#ff4f00");if(s>12){c.font=`600 ${Math.min(44,s*.26)}px Geist,sans-serif`;c.textAlign="center";c.textBaseline="bottom";c.fillStyle="#fff";c.fillText("Your best",X(0,z),y-s*.1)}},
 power(c,X,z,o,w){ // a white disc with a sign on it
  if(z<NEAR)return;const s=size(z),h=.42+Math.sin((o.s+D?.trip||0)*.35)*.05,x=X(o.x,z),y=py(h,z),r=s*.24;c.fillStyle="#0006";c.beginPath();c.ellipse(x,py(0,z),r*.9,r*.24,0,0,7);c.fill();
  const g=c.createRadialGradient(x,y,r*.6,x,y,r*2);g.addColorStop(0,"#ffffff66");g.addColorStop(1,"#ffffff00");c.fillStyle=g;c.fillRect(x-r*2,y-r*2,r*4,r*4);c.fillStyle="#fff";c.beginPath();c.arc(x,y,r,0,7);c.fill();sign(c,o.p,x,y,r)}
};
function sign(c,p,x,y,r){c.fillStyle="#0d0e10";c.strokeStyle="#0d0e10";c.lineWidth=r*.16;const dot=(a,b,q,f)=>{c.beginPath();c.arc(x+a*r,y+b*r,q*r,0,7);f?c.stroke():c.fill()};
  if(p==="scaling"){dot(-.46,.05,.2);dot(0,.05,.2);dot(.46,.05,.2)}else if(p==="standby"){dot(-.2,0,.34);dot(.3,0,.3,1)}else{dot(0,0,.5,1);c.beginPath();c.moveTo(x,y-r*.28);c.lineTo(x,y);c.lineTo(x+r*.22,y+r*.12);c.stroke()}}
function bead(c,X,z,o){const s=size(z),k=near(z),x=X(o.x,z),y=py(o.h,z);c.globalAlpha=k*.35;c.fillStyle="#000";c.beginPath();c.ellipse(x,py(0,z),s*.08,s*.025,0,0,7);c.fill();c.globalAlpha=k;c.fillStyle="#ff4f00";c.beginPath();c.arc(x,y,s*.095,0,7);c.fill();c.fillStyle="#ffd9c7";c.beginPath();c.arc(x-s*.026,y-s*.03,s*.03,0,7);c.fill();c.globalAlpha=1}
function car(c,x,y,w,s){ // seen from behind: aluminium body, black glass, one orange light bar
  const h=w*.4,up=(s.y||0)*lane(),R=(a,b,cc,d,r,fill)=>{c.fillStyle=fill;c.beginPath();c.roundRect(a*w,-b*h,cc*w,d*h,r*w);c.fill()};
  c.save();c.translate(x,y);const a0=c.globalAlpha;c.globalAlpha=.5*a0;c.fillStyle="#000";c.beginPath();c.ellipse(0,h*.02,w*.56*(1-.3*(s.y||0)),h*.13,0,0,7);c.fill();c.globalAlpha=a0;
  c.translate(0,-up);c.rotate((s.tilt||0)*.09+(s.spin||0)-(up?(s.vy||0)*.02:0));c.translate(0,A.still()?0:Math.sin(s.trip*2.2)*h*.012);const flat=s.flat??1;c.scale(1+(1-flat)*.16,flat);
  R(-.47,.36,.16,.4,.03,"#050607");R(.31,.36,.16,.4,.03,"#050607"); // tyres
  poly(c,[[-w*.5,-h*.2],[-w*.5,-h*.62],[-w*.36,-h*.74],[w*.36,-h*.74],[w*.5,-h*.62],[w*.5,-h*.2],[w*.45,-h*.12],[-w*.45,-h*.12]],"#dfe1e5");
  poly(c,[[-w*.36,-h*.72],[-w*.25,-h*1.12],[w*.25,-h*1.12],[w*.36,-h*.72]],"#c5c8cd");
  poly(c,[[-w*.31,-h*.74],[-w*.215,-h*1.06],[w*.215,-h*1.06],[w*.31,-h*.74]],"#101215");
  poly(c,[[-w*.29,-h*.76],[-w*.2,-h*1.04],[-w*.06,-h*1.04],[-w*.15,-h*.76]],"#ffffff1c");
  R(-.5,.42,1,.24,.02,"#16181b");R(-.47,.57,.94,.1,.02,"#ff4f00");
  if(!s.faint){c.globalAlpha=s.brake?.75:.32;const g=c.createRadialGradient(0,-h*.5,w*.05,0,-h*.5,w*.7);g.addColorStop(0,"#ff4f00");g.addColorStop(1,"#ff4f0000");c.fillStyle=g;c.fillRect(-w,-h*.5-w,w*2,w*2);c.globalAlpha=a0}
  R(-.15,.4,.3,.17,.012,"#f0f1f2");c.fillStyle="#0d0e10";c.font=`600 ${w*.043}px Geist,sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillText("CLOUDRILL",0,-h*.308);
  if(s.boost)for(const e of [-.28,.28]){const f=h*(.3+Math.random()*.25);poly(c,[[(e-.05)*w,-h*.14],[(e+.05)*w,-h*.14],[e*w,-h*.14+f]],"#ffb27a")}
  c.restore();
}
function fit(){const b=cv.parentNode.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);W=b.width;H=b.height;cv.width=W*d;cv.height=H*d;cx=cv.getContext("2d");cx.setTransform(d,0,0,d,0,0)}
function burst(n,x,y,cols,pow){for(let i=0;i<n;i++){const a=-Math.random()*Math.PI,v=pow*(.3+Math.random());D.bits.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:2+Math.random()*5,c:cols[i%cols.length],life:1.2})}}

// ---------- the road ahead ----------
const any=a=>a[Math.random()*a.length|0];
function row(l,first,from,tight){ // one row across the road, and the lane and the move that get you past it. Tight: no time to land and jump again
  const kinds=["one"];if(l>1)kinds.push("two","wall","wall");if(l>2)kinds.push("beam","beam");if(l>3)kinds.push("truck","truck","two");if(l>5)kinds.push("coming","coming","squeeze");if(tight)for(const k of ["wall","wall","squeeze"])if(kinds.includes(k))kinds.splice(kinds.indexOf(k),1);
  const k=first&&{2:"wall",3:"beam",4:"truck",6:"coming"}[l]||any(kinds),others=[-1,0,1].filter(x=>x!==from),step=any(others.filter(x=>Math.abs(x-from)===1));
  if(k==="wall"||k==="beam")return{put:[{k}],x:from,move:k==="wall"?"jump":"duck"};
  if(k==="one")return{put:[{k:"barrier",x:from}],x:step};
  if(k==="two")return{put:[-1,0,1].filter(x=>x!==step).map(x=>({k:"barrier",x})),x:step};
  if(k==="squeeze")return{put:[-1,0,1].map(x=>({k:x===step?"barrier":"truck",x})),x:step,move:"jump"}; // two trucks and a barrier: over it, in the one lane left
  const more=l>6&&Math.random()<.6?others.find(x=>x!==step):null;return{put:[{k:"truck",x:from,coming:k==="coming"},...(more==null?[]:[{k:l>8?"truck":"barrier",x:more}])],x:step};
}
let serial=0;
function lay(){ // the next stretch: things to get past, then a question, then its gate. Times are in seconds from now
  const n=D.passed,l=level(n),v=pace(n),c=D.deck.next(),opts=l>=7?A.three(c):wide(c);
  const words=(c.m+" "+opts.map(o=>o.t).join(" ")).split(/\s+/).length,read=think(n,words);
  const gap=space(n),t0=n?1.1:1.7,busy=Math.min(8,3+n*.2),ask=t0+busy,end=ask+read;
  const until=Math.min(l>=5?ask+read*.5:ask-.3,end-1.45),at=t=>D.trip+v*t;let t=t0,first=n===START(l),x=D.lane-1;
  const gift=n%4===3?Math.max(1,Math.floor((until-t0)/gap/2)):-1;let i=0,up=false;
  while(t<=until){
    const r=row(l,first,x,up&&gap<.7);first=false;up=r.move==="jump";
    for(const o of r.put)D.things.push({k:o.k,x:o.k==="wall"||o.k==="beam"?null:o.x,s:at(t),meet:o.coming?at(t):0,u:o.coming?1:0,n:++serial});
    // the dots show the way through
    for(let j=-2;j<=2;j++){const d=t+j*.1,p=(j*.1+JUMP/2)/JUMP,h=r.move==="jump"?Math.max(.2,4*PEAK*p*(1-p)):r.move==="duck"&&Math.abs(j)<2?.1:.22;if(i===gift&&!r.move){if(!j)D.things.push({k:"power",p:Object.keys(POWER)[D.gifts++%3],x:r.x,s:at(d),n:++serial})}else D.dots.push({x:r.x,h,s:at(d)})}
    x=r.x;i++;t+=gap*(.94+Math.random()*.3);
  }
  D.next={c,opts,right:opts.indexOf(c)};D.ask=at(ask);D.gate={s:at(end),open:[0,0,0]};D.gates.push(D.gate);D.phase="run";
}
function wide(c){ // three answers from different topics: easier to tell apart
  const far=shuffle(D.deck.all.filter(x=>x.s!==c.s&&x.t.length<=24&&x.m!==c.m&&x.t!==c.t)).slice(0,2);return far.length<2?A.three(c):shuffle([c,...far]);
}

// ---------- playing ----------
const got=k=>(A.got("drive",k)||[0])[0],metres=n=>Math.floor(n).toLocaleString("en-US");
let moves={};try{moves=JSON.parse(localStorage.getItem("cloudrill-moves"))||{}}catch{} // the moves you’ve already learned
function start(){
  const test=c=>c.t.length<=30&&c.m.length<=96;
  D={lane:1,x:0,y:0,air:-1,low:0,flat:1,tilt:0,trip:0,v:7,k:1,passed:0,run:0,bags:3,got:0,chain:0,miss:[],seen:[],things:[],dots:[],gates:[],bits:[],gifts:0,shake:0,safe:0,many:0,ghost:null,dark:0,phase:"run",price:50,due:50,deck:A.deck(test),w:WORLD[0],from:WORLD[0],to:WORLD[0],fade:1};
  D.deck.all=A.CARDS.filter(c=>c.k==="std"&&!/^the-/.test(c.id)&&test(c));if(got("far")>=150)D.things.push({k:"mark",s:got("far")});
  A.frame("Drive",`<div class="road"><canvas id="dCv" aria-hidden="true"></canvas>
    <div class="dhud"><div class="bags" id="dBags"></div><p id="dNote" role="status"></p><div class="beads"><i></i><b id="dGot">0</b></div></div>
    <div class="dbig" id="dBig" aria-live="polite"></div>
    <div class="dq away" id="dBox"><p id="dQ" aria-live="polite"></p><div class="signs" id="dSigns"></div></div>
    <div class="pads">${[0,1,2].map(i=>`<button data-lane="${i}" tabindex="-1" aria-label="Lane ${i+1}"></button>`).join("")}</div>
    <div class="dhint" id="dHint" hidden></div>
    <div class="dsay" id="dSay" aria-live="assertive" hidden></div></div>`,true);
  cv=$("dCv");fit();ro?.disconnect();ro=new ResizeObserver(()=>cv?.isConnected&&fit());ro.observe(cv.parentNode);
  hum?.stop();hum=A.engine();bags();banner("Level 1",touch()?"Swipe to change lanes. Follow the dots.":"Steer with the arrow keys. Follow the dots.");lay();A.sfx("page");
  cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop);
}
function bags(){$("dBags").innerHTML=Array.from({length:Math.max(3,D.bags)},(_,i)=>`<i class="${i<D.bags?"on":""}"></i>`).join("")+`<span>${D.bags===1?"Last airbag":D.bags+" airbags"}</span>`}
function note(t){const e=$("dNote");e.textContent=t;e.classList.remove("on");void e.offsetWidth;e.classList.add("on")}
function banner(a,b){const e=$("dBig");e.innerHTML=`<b>${a}</b><p>${b}</p>`;e.classList.remove("on");void e.offsetWidth;e.classList.add("on")}
function ask(){
  const {c,opts,right}=D.next;Object.assign(D,{c,opts,right,phase:"ask",boost:false,many:0});D.seen.push(c.id);
  $("dQ").innerHTML=fmt(c.m);$("dSigns").className="signs";$("dSigns").innerHTML=opts.map((o,i)=>`<button data-lane="${i}"><small>${i+1}</small><span lang="en">${fmt(o.t)}</span></button>`).join("");
  $("dBig").classList.remove("on");$("dBox").classList.remove("away");mark();A.sfx("page");
}
function mark(){[...$("dSigns").children].forEach((b,i)=>{b.classList.toggle("here",i===D.lane);b.setAttribute("aria-pressed",i===D.lane)})}
const secs=()=>D.gate?(D.gate.s-D.trip)/D.v:99;
function steer(i){
  if(!D||D.paused||D.phase==="crash")return;i=Math.max(0,Math.min(2,i));const asking=D.phase==="ask";if(asking&&secs()<OPENS)return;
  if(i===D.lane)return;D.lane=i;D.boost=false;A.sfx("pick");if(asking)mark();
}
function jump(){if(!D||D.paused||D.phase==="crash")return;if(D.air>=0){D.want=.16;return}D.air=0;D.low=0;done("jump");A.blip(300,.13,.035,520)}
function duck(){if(!D||D.paused||D.phase==="crash")return;if(D.air>=0)D.air=Math.max(D.air,JUMP*.8);D.low=DUCK;done("duck");A.noise(.16,.045,600)}
function done(m){if(D.hold===m){D.hold=null;$("dHint").hidden=true}if(!moves[m]&&D.things.some(t=>t.k===(m==="jump"?"wall":"beam")&&t.s-D.trip<D.v*1.4)){moves[m]=1;try{localStorage.setItem("cloudrill-moves",JSON.stringify(moves))}catch{}}}
function teach(m){ // the first wall and the first beam come in slow motion, until you make the move
  D.hold=m;const e=$("dHint");e.innerHTML=`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${m==="jump"?"M20 33V8M9 19 20 8l11 11":"M20 7v25M9 21l11 11 11-11"}"/></svg>${touch()?"Swipe ":"Press "}${m==="jump"?"up":"down"}`;e.hidden=false;
}
function loop(t){
  if(!D||!cv?.isConnected){hum?.stop();return}
  const dt=Math.max(0,Math.min(.05,(t-last)/1000));last=t;raf=requestAnimationFrame(loop);
  if(document.hidden){if(!D.paused&&D.phase!=="crash")pause();return}
  if(!D.paused)step(dt);if(!D)return;
  D.bits=D.bits.filter(d=>{d.life-=dt*.8;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=700*dt;return d.life>0});D.shake=A.still()?0:Math.max(0,D.shake-dt*40);
  scene(cx,D);
}
function step(real){
  if(D.phase==="crash"){D.spin*=.96;return}
  const slow=D.hold?.1:D.cache&&D.phase==="ask"?.6:1;D.k+=(slow-D.k)*Math.min(1,real*(D.hold?14:7));const dt=real*D.k,l=level(D.passed),goal=pace(D.passed)*(D.boost?2.6:1);
  D.v+=(goal-D.v)*Math.min(1,dt*(D.boost?6:1.5));D.trip+=D.v*dt;D.rush=Math.max(0,Math.min(1,(D.v-17)/22));
  const dx=D.lane-1-D.x;D.x+=dx*Math.min(1,dt*(13+D.passed*.12));D.tilt=Math.max(-1,Math.min(1,dx*1.6));
  if(D.air>=0){D.air+=dt;if(D.air>=JUMP){D.air=-1;D.y=0;D.flat=.78;A.noise(.07,.06,320);if(D.want>0){D.want=0;jump()}}else{const p=D.air/JUMP;D.y=4*PEAK*p*(1-p);D.vy=1-2*p}}
  D.want=Math.max(0,(D.want||0)-dt);D.low=Math.max(0,D.low-dt);D.flat+=((D.low>0&&D.y<.2?.5:1)-D.flat)*Math.min(1,dt*20);
  D.safe=Math.max(0,D.safe-dt);D.many=Math.max(0,D.many-dt);if(D.ghost!=null){const to=D.lane===1?(D.side||1):0;D.ghost+=(to-D.ghost)*Math.min(1,dt*7);if(D.lane!==1)D.side=D.lane-1>0?-1:1}
  D.dark+=((l>=8&&D.passed%2===0?1:0)-D.dark)*Math.min(1,dt*2);if(D.fade<1){D.fade=Math.min(1,D.fade+dt*.7);D.w=between(D.from,D.to,D.fade)}
  hum.set(Math.min(1.5,(D.v-8)/24));A.info(`Level ${l}${W>520&&got("far")?`, best ${metres(got("far"))} m`:""}`);const m=metres(D.trip)+" m";if($("dFar")?.textContent!==m)far(m);
  // what the car meets
  for(const t of D.things){
    if(t.u)t.s=t.meet+.32*(t.meet-D.trip);const z=t.s-D.trip+1;
    if(!moves.jump&&t.k==="wall"&&!t.told&&z-1<D.v*.42){t.told=1;teach("jump")}else if(!moves.duck&&t.k==="beam"&&!t.told&&z-1<D.v*.4){t.told=1;teach("duck")}
    if(t.done||z>1.05)continue;const on=t.x==null||Math.abs(D.x-t.x)<.6;
    if(t.k==="truck"){if(z<1.05-LONG.truck)t.done=1;else if(on)bump(t);continue}
    t.done=1;if(t.k==="mark"){if(!D.record){D.record=1;note("New record. Keep going.");A.sfx("win")}continue}
    if(t.k==="power"){if(on||D.many>0)power(t);continue}
    if(on&&(t.k==="beam"?!(D.low>0&&D.y<.12):D.y<.26))bump(t);
    if(!D||D.phase==="crash")return;
  }
  for(const d of D.dots)if(!d.done&&d.s-D.trip<=.1){d.done=1;if(D.many>0||Math.abs(D.x-d.x)<.55&&Math.abs(D.y-d.h)<.5)take(d)}
  const gone=o=>o.s-D.trip>-4;D.things=D.things.filter(t=>!t.off&&gone(t));D.dots=D.dots.filter(d=>!d.done&&gone(d));D.gates=D.gates.filter(g=>g.s-D.trip>-1);D.quiet=(D.quiet||0)+dt;
  if(D.phase==="run"&&D.trip>=D.ask)ask();
  if(D.phase==="ask"){const s=secs();if(s<OPENS){$("dSigns").classList.add("shut");D.gate.open[D.right]=Math.min(1,D.gate.open[D.right]+dt*4)}if(D.gate.s-D.trip<=.05)D.lane===D.right?pass():crash()}
}
function far(m){let e=$("dFar");if(!e){e=document.createElement("b");e.id="dFar";$("gInfo").after(e)}e.textContent=m}
function take(d){
  D.got++;D.chain=D.quiet<.45?D.chain+1:0;D.quiet=0;A.blip(523*2**([0,2,4,7,9,12,14,16][Math.min(7,D.chain%16)]/12),.07,.03);$("dGot").textContent=D.got;
  if(D.got<D.due)return;note(D.bags<5?`${D.price} dots. That’s an airbag.`:"Airbags are full.");if(D.bags<5){D.bags++;bags();A.sfx("good")}D.price+=25;D.due=D.got+D.price; // each one costs more than the last
}
function power(t){
  const [name,what]=POWER[t.p];t.off=1;if(t.p==="standby"){D.ghost=D.lane===1?1:0;D.side=1}else if(t.p==="scaling")D.many=7;else D.cache=true;
  banner(name,what);A.sfx("win");burst(18,px(D.x*.68,1),py(.4,1),["#fff","#ff4f00"],240);
}
function hurt(x){D.shake=26;A.sfx("bad");A.noise(.5,.2,700);burst(34,px(x*.68,1),py(.4,1),["#ff4f00","#f0f1f2","#9a9ea5"],Math.max(260,H*.7))}
function bump(t){ // hitting something on the road doesn’t stop you, but it costs an airbag
  if(t.off)return;t.off=1;if(D.hold){D.hold=null;$("dHint").hidden=true}if(D.safe>0)return;if(D.many>0){burst(14,px((t.x??D.x)*.68,1),py(.3,1),["#f0f1f2","#ff4f00"],260);A.noise(.18,.1,900);return}
  hurt(D.x);D.run=0;D.v*=.45;D.safe=1.8;D.boost=false;
  if(D.ghost!=null){D.x=D.ghost;D.lane=Math.round(D.ghost)+1;D.ghost=null;if(D.phase==="ask")mark();note("Failover. Your standby took over.");return}
  D.bags--;bags();if(D.bags<1)return wreck("You’re out of airbags.","");
  note({barrier:"Barrier! That cost an airbag.",wall:touch()?"Swipe up to jump a wall.":"Press up to jump a wall.",beam:touch()?"Swipe down to duck a beam.":"Press down to duck a beam.",truck:"Truck! That cost an airbag."}[t.k]);
}
function pass(){
  D.phase="run";D.passed++;D.run++;D.cache=false;D.boost=false;A.fixed(D.c.id);A.noise(.35,.05,900);
  const b=$("dSigns").children[D.right];b.classList.add("yes");A.joy(b,D.run,{ink:false,label:false,big:false,art:false});setTimeout(()=>D&&D.phase==="run"&&$("dBox")?.classList.add("away"),340);
  if(D.passed===START(level(D.passed))){const l=level(D.passed);D.from=D.w;D.to=WORLD[(l-1)%WORLD.length];D.fade=0;setTimeout(()=>D&&D.phase==="run"&&$("dBig")&&banner("Level "+l,`${said(l)}<br><small>${D.to.code} is ${D.to.place}</small>`),420)}
  else if(D.run%6===0&&D.bags<5){D.bags++;bags();note("Six in a row. That’s an airbag.")}
  lay();
}
function crash(){ // the wrong lane: stop here, because this is the moment you learn something
  const c=D.c,o=D.opts[D.lane],spare=D.ghost!=null;D.run=0;if(spare)D.ghost=null;else D.bags--;D.miss.push(c.id);A.missed(c.id);D.deck.again(c);D.cache=false;D.spin=D.lane>1?.24:-.24;hurt(D.x);bags();
  const s=$("dSigns").children;s[D.right].classList.add("yes");s[D.lane].classList.add("no");
  const why=`<p><span class="term">${fmt(c.t)}</span> was the open gate.</p><p>You hit <span class="term">${fmt(o.t)}</span>: ${fmt(o.m.charAt(0).toLowerCase()+o.m.slice(1))}</p>`;
  if(D.bags<1)wreck("Wrecked.",why);else stop(`<b>${spare?"Failover!":"Crash!"}</b>${spare?"<p>Your standby takes over, so you keep your airbags.</p>":""}${why}<button class="hot" id="dGo">Keep driving</button>`);
}
function stop(html,wait=A.still()?0:750){D.phase="crash";D.boost=false;D.brake=true;D.spin??=0;D.hold=null;$("dHint").hidden=true;hum.stop();const g=D;setTimeout(()=>{if(D===g&&$("dSay")){$("dSay").innerHTML=html;$("dSay").hidden=false;D.shown=performance.now();$("dSay").querySelector("button").focus({preventScroll:true})}},wait)}
function wreck(head,why){ // once in a run, one right answer brings you back
  if(D.saved)return stop(`<b>${head}</b>${why}<button class="hot" id="dEnd">See your run</button>`);
  const pool=[...new Set(D.seen)].filter(i=>i!==D.c?.id).map(i=>BY[i]),c=any(pool.length?pool:D.deck.all.slice(0,12)),o=A.three(c,x=>x.m);D.last={c,o};
  stop(`<b>${head}</b>${why}<p class="save">Get this right and you keep your run.<br><span class="term">${fmt(c.t)}</span> is:</p><div class="tries">${o.map((x,i)=>`<button data-save="${i}">${fmt(x.m)}</button>`).join("")}</div>`);
}
function rescue(i){
  const {c,o}=D.last,ok=o[i]===c,b=$("dSay").querySelectorAll("[data-save]");D.saved=true;b.forEach((x,j)=>{x.disabled=true;if(o[j]===c)x.classList.add("yes");else if(j===i)x.classList.add("no")});
  if(ok){A.fixed(c.id);A.joy(b[i],3,{label:false,big:false,art:false});D.bags=1;setTimeout(()=>D&&D.phase==="crash"&&go(),900)}
  else{D.miss.push(c.id);A.missed(c.id);A.sfx("bad");$("dSay").insertAdjacentHTML("beforeend",'<button class="hot" id="dEnd">See your run</button>');$("dEnd").focus({preventScroll:true})}
}
function go(){ // back on the road, with a clear stretch first
  Object.assign(D,{spin:0,brake:false,shake:0,safe:2,air:-1,y:0,low:0,flat:1,v:6,k:1,things:D.things.filter(t=>t.k==="mark"&&t.s>D.trip),dots:[],gates:[]});$("dSay").hidden=true;$("dBox").classList.add("away");bags();lay();
}
function pause(){if(!D||D.paused||D.phase==="crash")return;D.paused=true;hum.stop();$("dSay").innerHTML='<b>Paused</b><button class="hot" id="dOn">Keep driving</button>';$("dSay").hidden=false;$("dOn").focus({preventScroll:true})}
function on(){D.paused=false;D.safe=Math.max(D.safe,1.5);$("dSay").hidden=true;last=performance.now()}
function keep(){const m=Math.floor(D.trip),was=got("far");return{m,was,top:A.beat("drive","far",m)&&m>0,n:D.passed,gates:A.beat("drive","run",D.passed)}}
function end(){
  hum.stop();cancelAnimationFrame(raf);const {m,was,top,n}=keep(),l=level(n),d=D;D=null;A.sfx(top?"win":"lose");
  A.over({name:"Drive",head:top&&was?"New record":n?["Off the road","You were getting quick","That was fast","What a run"][Math.min(3,(l-1)/2|0)]:"Everybody hits the first one",big:metres(m),unit:"m",
    sub:`You reached level ${l} with ${A.plural(n,"right answer")} and ${A.plural(d.got,"dot")}. ${top?was?`Your old best was ${metres(was)} m.`:"That’s your first distance to beat.":`Your best is ${metres(was)} m.`}`,miss:d.miss,again:"Drive again"});
}
function press(b){const i=+b.dataset.lane;if(i!==D.lane)steer(i);else if(b.closest(".signs"))D.boost=D.phase==="ask"&&secs()>1;else jump()} // your own answer again: put your foot down
A.games.drive={
  open:start,
  click(b){
    if(b.id==="gAgain")return start();if(!D)return;if(b.id==="dOn")return on();if(["dGo","dEnd"].includes(b.id)||b.dataset.save){if(performance.now()-D.shown<350)return} // a late swipe shouldn’t press anything
    if(b.id==="dGo")go();else if(b.id==="dEnd")end();else if(b.dataset.save)rescue(+b.dataset.save);
    else if(b.dataset.lane!=null)press(b);
  },
  key(e){
    if(!D)return;const k=e.key.toLowerCase();if(k==="p"||k==="escape"){D.paused?on():pause();return}
    if(D.phase==="crash"){const b=$("dSay").querySelectorAll("[data-save]:not(:disabled)")["123".indexOf(k)];if(b&&"123".includes(k))b.click();return}if(D.paused)return;
    if(k==="arrowleft"||k==="a")steer(D.lane-1);else if(k==="arrowright"||k==="d")steer(D.lane+1);else if("123".includes(k))steer(k-1);else if(k==="arrowup"||k==="w"||k===" ")jump();else if(k==="arrowdown"||k==="s")duck();
    else if(k==="enter"){if(D.phase==="ask"&&secs()>1)D.boost=true}else return;e.preventDefault()},
  close(){if(D&&D.trip>30)keep();D=null;cancelAnimationFrame(raf);hum?.stop();ro?.disconnect();cv=null}, // leaving in the middle still counts
  snap:()=>null,scene,WORLD,
  test:{get D(){return D},space,think,START,step,steer,jump,duck,go,rescue,end,pace,level,secs,halt(){cancelAnimationFrame(raf)},draw:()=>scene(cx,D)},
  // the moving picture on the Play page: a lap that shows what you do
  attract(canvas){
    let on=false,id=0,then=0,trip=0,g=canvas.getContext("2d");const LAP=150,beads=(x,s,n)=>Array.from({length:n},(_,i)=>({x,h:.22,s:s+i*1.7})),
      lap=[{k:"truck",x:0,s:34,n:3},{k:"barrier",x:1,s:35,n:1},{k:"barrier",x:-1,s:62,n:1},{k:"wall",x:null,s:86,n:1}],gems=[...beads(0,12,7),...beads(-1,30,6),...beads(0,56,7),...[0,1,2,3,4].map(i=>({x:0,h:.22+2.2*(i/4)*(1-i/4),s:81+i*2.6})),...beads(1,104,8)],
      path=[[0,0],[24,0],[30,-1],[50,-1],[57,0],[96,0],[103,1],[140,1],[150,0]];
    const draw=()=>{const b=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!b.width)return;if(canvas.width!==Math.round(b.width*d)){canvas.width=Math.round(b.width*d);canvas.height=Math.round(b.height*d)}
      const save=[W,H];W=b.width;H=b.height;g.setTransform(d,0,0,d,0,0);const p=trip%LAP,j=path.findIndex(q=>q[0]>p),[a,x0]=path[j-1],[z,x1]=path[j],u=(p-a)/(z-a),x=x0+(x1-x0)*u*u*(3-2*u),up=(p-79)/14,near=o=>[o,{...o,s:o.s+LAP}];
      scene(g,{x,y:up>0&&up<1?4*PEAK*up*(1-up):0,tilt:(x1-x0)*Math.sin(u*Math.PI)*.8,trip:p,w:WORLD[0],things:lap.flatMap(near),dots:gems.flatMap(near).filter(o=>o.s>p),gates:[{s:132,open:[0,0,Math.max(0,Math.min(1,(p-122)/7))]}],bits:[]});[W,H]=save};
    const tick=t=>{if(!on||!canvas.isConnected)return;trip+=Math.max(0,Math.min(.05,(t-then)/1000))*17;then=t;if(!document.hidden&&!$("home").hidden)draw();id=requestAnimationFrame(tick)};
    draw();new ResizeObserver(draw).observe(canvas);if(A.still())return;
    new IntersectionObserver(e=>{const v=e.at(-1).isIntersecting;if(v&&!on){on=true;then=performance.now();id=requestAnimationFrame(tick)}else if(!v){on=false;cancelAnimationFrame(id)}}).observe(canvas);
  }
};
// swipes: act the moment the finger has moved, and keep going if it changes direction
let sx=null,sy=0,moved=false;const mine=e=>D&&!D.paused&&D.phase!=="crash"&&e.target.closest?.(".road");
addEventListener("touchstart",e=>{moved=false;sx=mine(e)?e.touches[0].clientX:null;sy=e.touches[0].clientY},{passive:true});
addEventListener("touchmove",e=>{if(sx==null||!mine(e))return;const t=e.touches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.max(Math.abs(dx),Math.abs(dy))<26)return;if(Math.abs(dx)>Math.abs(dy))steer(D.lane+Math.sign(dx));else dy<0?jump():duck();moved=true;sx=t.clientX;sy=t.clientY},{passive:true});
// a tap right after a swipe would never become a click, so taps count when the finger leaves
addEventListener("touchend",e=>{const b=e.target.closest?.("[data-lane]");if(sx!=null&&!moved&&b&&mine(e)){e.preventDefault();press(b)}sx=null},{passive:false});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
}
