const C=require('../js/sim.js'),{Sim,nearPath}=C;
function play(seed,pol,R,think,speed,o){const s=new Sim({seed,...o});let plan,wait=0,st=0,react=0;s.log=[];while(!s.over&&st++<60*(o.endless?700:200)){
if(s.state==='idle'&&--wait<=0){react=0;let b=null;const v=s.vent();for(const f of s.fish){const c={x:Math.min(390-R,Math.max(R,f.x)),y:Math.min(640-R,Math.max(R,f.y))};if(v&&Math.abs(Math.hypot(v.x-c.x,v.y-c.y)-R)<45)continue;if(s.pikes.some(k=>!(k.daze>0)&&!(k.gone>0)&&Math.hypot(k.x-c.x,k.y-c.y)<R+40))continue;const n=s.fish.filter(g=>Math.hypot(g.x-c.x,g.y-c.y)<R*.9).length;if(!b||n>b.n)b={...c,n}}if(b){plan={...b,a:0};s.down(b.x+R,b.y)}}
if(s.state==='draw'){plan.a+=speed/R/60;s.move(plan.x+Math.cos(plan.a)*R,plan.y+Math.sin(plan.a)*R)}
if(s.state==='held'){const L=s.loop,d=Math.min(999,...s.pikes.filter(k=>!(k.daze>0)&&!(k.gone>0)&&k.st==='charge').map(k=>nearPath(L.p,k.x,k.y,true).d)),v=s.vent();const ch=s.pikes.some(k=>k.st==='charge');if(ch)L.ct=(L.ct||0)+1/60;
const done=pol.t!=null?L.t>=pol.t:pol.c!=null?(L.ct||0)>=pol.c:pol.k!=null?(L.n-L.n0>=pol.k):false;if(d<(pol.near||85)||s.fuse()<1.2||done||L.t>9||(v&&v.q>1.2&&nearPath(L.p,v.x,v.y,true).d<32))react++;if(react>(pol.t===0?1:13)){s.up();wait=think;react=0}}
s.step();for(const e of s.events){if(e.e==='snap')wait=think;if(e.e==='bank')for(const f of e.fish)s.log.push(f.sid)}s.events.length=0}return s}
const med=a=>a.sort((x,y)=>x-y)[a.length>>1],P={'instant':{t:0},'+2':{k:2},'+4':{k:4},'+6':{k:6},'charge .5s':{c:.5},'charge 1s':{c:1},'near':{near:85}},HANDS={quick:[30,650],average:[50,420],slow:[75,260]};
module.exports={play,med,P,HANDS,C};
if(require.main===module){const [,,h,opt,N]=process.argv,o=JSON.parse(opt||'{}'),n=+N||30;console.log(h,opt,Object.entries(P).map(([k,p])=>{const a=[];for(let i=0;i<n;i++)a.push(play(i*7919+1,p,85,...HANDS[h],o));return k+' '+Math.round(med(a.map(x=>x.score))/1000)+'k/'+Math.round(100*a.filter(x=>x.ropes<=0).length/n)+'%'}).join(' | '))}
