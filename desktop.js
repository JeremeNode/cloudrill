// cloudrill as a desktop app: its icon, its window, a menu, and how many questions are left today on the icon.
{
const A=window.APP,{$}=A;
const LETTER="M149.89 94.03A56.79 56.79 0 1 0 149.89 201.11V172.9A29.85 32.76 0 1 1 149.89 122.24Z";
function icon(win){ // the d on its own: a cloud’s curve and an orange drill. Macs expect some air around the tile, Windows doesn’t
  const c=document.createElement("canvas"),g=c.getContext("2d"),t=win?244:206,m=(256-t)/2;c.width=c.height=256;
  if(!win){g.shadowColor="#0006";g.shadowBlur=9;g.shadowOffsetY=4}
  g.fillStyle="#0d0e10";g.beginPath();g.roundRect(m,m,t,t,t*.224);g.fill();g.shadowColor="transparent";
  g.translate(m,m);g.scale(t/256,t/256);g.fillStyle="#f0f1f2";g.fill(new Path2D(LETTER),"evenodd");g.fillStyle="#ff4f00";g.fillRect(157.89,46.73,26.94,156.54);
  return c.toDataURL("image/png");
}
function toHome(){INTRO.finish();if(!$("play").hidden)$("stop").click();else if(!$("game").hidden){A.leave();A.home()}else if($("home").hidden)A.home()}
const left=()=>{const p=A.plan();return p.due.length+p.fresh.length*2};
async function start(){
  const d=await window.claude?.use?.("desktop");if(!d)return;
  if(!d.fs){ // in Claude itself: offer to install it, where that’s possible. In a plain browser or on a phone the button stays away.
    const b=$("inst"),offer=s=>{
      if(s==="opened"||s==="cancelled")return;const open=s==="installed"&&d.install.open;
      b.hidden=!(open||s==="available");b.textContent=open?"Open the app":"Install as an app";b.onclick=()=>d.install[open?"open":"request"]().then(offer,()=>{});
    };
    return offer(await d.install.state());
  }
  // from here on we’re in the app’s own window
  A.app=true;const quiet=p=>Promise.resolve(p).catch(()=>{}),win=await quiet(d.os.platform())==="win32";
  quiet(d.app.dock.setIcon(icon(win)));
  quiet(d.window.setOptions({width:1240,height:880,minWidth:380,minHeight:560,backgroundColor:"#0d0e10"})); // always the same, or the window would reload
  const go=k=>()=>{toHome();A.open(k)},item=(label,n,click)=>({label,accelerator:"CmdOrCtrl+"+n,click});
  quiet(d.Menu.setApplicationMenu([{role:"editMenu"},{label:"Practice",submenu:[item("Today",0,()=>{toHome();A.home("today")}),item("Today’s drill",1,()=>{toHome();A.drill()}),{type:"separator"},
    item("Study",2,go("study")),item("Teacher",3,go("teach")),item("Scroll",4,go("reel")),item("Drive",5,go("drive")),item("Boss fights",6,go("boss")),item("On call",7,go("call")),item("Interview",8,go("talk"))]}]));
  let was=null;A.badge=()=>{const n=left();if(n!==was){was=n;quiet(d.app.dock.setBadge(n?String(n):""))}};A.badge();
}
A.icon=icon;start().catch(()=>{});
}
