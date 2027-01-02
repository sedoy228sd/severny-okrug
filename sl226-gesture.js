/* FIX226 API • smooth gesture — cosmetic driver gesture. No effects on vehicle physics. */
(()=>{
"use strict";
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),ease=x=>{x=clamp(x);return x*x*(3-2*x);},ramp=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
function clean(v){return Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&v[0]>=0&&v[0]<=6&&v[1]>=0&&v[1]<=1&&v[2]>=0&&v[2]<=1?v.map(n=>Math.round(n*1000)/1000):null;}
// The network tuple remains [intro seconds, lift, exhale].
function controller(){
 let last=null,held=false,age=0,raise=0,vel=0,smoke=0,breath=-1,initial=false;
 function reset(){last=null;held=initial=false;age=raise=vel=smoke=0;breath=-1;}
 function sample(now=performance.now()){
  if(last===null)return null;
  const dt=clamp((now-last)*.001,0,.2);last=Math.max(last,now);
  const step=Math.max(0,dt-Math.max(0,5.42-age)/.70);
  age=Math.min(6,age+(dt-step)*.70+step);
  // Exact critically damped spring, preserving velocity on a mid-gesture release.
  const goal=held&&!initial?1:0,w=goal?10:8.6,d=raise-goal,b=vel+w*d,k=Math.exp(-w*step);
  raise=clamp(goal+(d+b*step)*k);vel=(vel-w*b*step)*k;
  if(Math.abs(raise-goal)<.00025&&Math.abs(vel)<.003){raise=goal;vel=0;}
  if(breath>=0){
    breath+=dt;
    smoke=ramp(.15,.55,breath)*(1-ramp(.55,2.38,breath));
    if(breath>=2.38)breath=-1;
  }
  return [age,raise,smoke];
 }
 function down(now=performance.now(),bare=false){if(held)return;sample(now);held=true;if(last===null){last=now;age=bare?.84:0;initial=true;}}
 function up(now=performance.now()){if(!held)return;sample(now);held=initial=false;if(raise>.8&&breath<0)breath=0;}
 return {sample,peek:()=>last===null?null:[age,raise,smoke],down,up,reset,get active(){return last!==null},get held(){return held},get animating(){return last!==null&&(age<6||breath>=0||raise!==(held&&!initial?1:0)||vel!==0)}};
}
const smooth=x=>{x=clamp(x);return x*x*x*(10+x*(6*x-15));};
const phase=(a,b,t)=>smooth((t-a)/(b-a));
const pocket=[.213,-.409,-.199],mouth=[.089,-.118,-.154],spark=[.048,-.169,-.208];
// Curved reach with zero velocity and acceleration at both contacts.
function arc(a,b,f,dx,dy,dz){
 const h=4*f*(1-f);
 return [mix(a[0],b[0],f)+dx*h,mix(a[1],b[1],f)+dy*h,mix(a[2],b[2],f)+dz*h];
}
function intro(a){
 const peel=phase(.33,.68,a),dropGlove=phase(.66,.93,a);
 const reach=phase(0,.35,a)*(1-phase(.65,.84,a));
 const load=phase(.84,1.12,a),lift=phase(1.12,1.58,a);
 const lid=phase(1.53,1.78,a),draw=phase(1.87,2.24,a),stow=phase(2.23,2.61,a);
 const packPos=arc([.19,-.395,-.22],[.046,-.158,-.331],lift,.018,.014,-.032);
 packPos[0]+=.034*stow;packPos[1]-=.35*stow;packPos[2]+=.085*stow;
 const picked=[.061,-.111+.018*phase(1.72,1.87,a)+.086*draw,-.33+.028*draw];
 const grab=phase(.04,.32,a)*(1-phase(.645,.835,a));
 const assist=grab+phase(.84,1.115,a)*(1-phase(2.4,2.77,a));
 const support=a<.84?[-.078+.033*peel,-.119-.032*peel,-.367+.058*peel]:[packPos[0]-.05036,packPos[1]-.006,packPos[2]+.0002745];
 const weight=reach+load;
 const offset=a<.84?arc([-.071,-.127,-.365],[.085,-.153,-.30],peel,0,.012,.014):
   arc([.226,-.361,-.226],[.128,-.142,-.315],lift,.022,.006,-.025);
 return {grab,assist,support,peel,dropGlove,reach,load,lift,lid,draw,stow,packPos,picked,weight,offset};
}
function pose(v){
 if(!v)return {weight:0,cig:false,lip:false,light:false,flame:0,pinch:0,offset:[0,0,0],rot:[0,0,0]};
 const [a,r,smoke]=v,kit=intro(a);
 const t=a<2.33?.58:Math.min(6,.58+(a-2.33)*(4.84/3.09)),up=phase(.58,1.56,t),drop=phase(1.81,2.55,t),
 strike=phase(2.6,3.22,t),away=phase(3.63,4.18,t),back=phase(4.19,4.86,t),
 release=phase(4.9,5.42,t),hold=ease(r);
 const weight=t<5.42?phase(0,.58,t)*(1-release):hold;
 const lip=t>=1.75&&t<4.88,light=t>=2.56&&t<4.19,cig=t>=.55&&!lip;
 const contact=up-drop+back-release+hold,ignition=strike-away;
 const pinch=phase(.34,.58,t)-phase(1.79,2.23,t)+phase(4.2,4.76,t);
 let offset=t<1.81?arc(pocket,mouth,up,.048,.013,-.092):
   t<2.6?arc(mouth,pocket,drop,.026,.008,-.064):
   t<3.63?arc(pocket,spark,strike,.041,.013,-.072):
   t<4.19?arc(spark,pocket,away,.028,.002,-.051):
   arc(pocket,mouth,back,.043,.012,-.067);
 const swing=weight*(1-weight)*4;
 offset[0]+=.058*swing;offset[1]+=.033*swing;
 const flame=phase(3.17,3.28,t)*(1-phase(3.49,3.62,t));
 if(a<2.33){offset=kit.offset;}else if(t<1.56){offset=arc([.128,-.142,-.315],mouth,up,.017,.007,-.017);}
 return {kit,a,weight:a<2.33?kit.weight:weight,offset,rot:[-.4+.23*contact,.1-2.87*contact,.22-.4*contact],
  cig:a>=1.12&&cig,lip,light,flame,pinch:a<2.33?phase(1.55,1.86,a):pinch,contact,ignition,smoke,lit:t>=3.29,
  clock:t,show:phase(1.12,1.2,a),lighterSize:phase(2.56,2.77,t)*(1-phase(4,4.19,t))};
}
function visual(T,parent){
 const root=new T.Group();root.name="sl226 cosmetic props";parent.add(root);
 const geometries=[],materials=[];
 const mat=(color,roughness=.7,metalness=0,extra={})=>{const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra});materials.push(m);return m;};
 const mesh=(g,m,p,x=0,y=0,z=0)=>{geometries.push(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;};
 const paper=mat(0xe4ded3,.93),filter=mat(0xac7846,.88),ring=mat(0xd0c3a9,.76),char=mat(0x403b36,.98),ash=mat(0x77736a,.99),glow=mat(0x782d11,.92,0,{emissive:0xbe460d,emissiveIntensity:.75});
 const cig=new T.Group();cig.name="cigarette prop";root.add(cig);
 const cyl=(p,m,r,len,x,seg=16)=>{const o=mesh(new T.CylinderGeometry(r,r,len,seg,1),m,p,x,0,0);o.rotation.z=-Math.PI/2;return o;};
 cyl(cig,filter,.0037,.023,-.010);cyl(cig,ring,.00378,.0014,.002);cyl(cig,paper,.0037,.052,.0284);
 const coal=cyl(cig,char,.00372,.003,.0558);const ember=cyl(cig,glow,.0031,.0008,.0578);const end=cyl(cig,ash,.0036,.003,.0595);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;const o=mesh(new T.SphereGeometry(.0007,4,3),ash,cig,.059+Math.sin(i*2.7)*.001,.0028*Math.sin(a),.0028*Math.cos(a));o.visible=true;}
 const lighter=new T.Group();lighter.name="decorative lighter prop";root.add(lighter);
 const body=mat(0x39464b,.34,.5),steel=mat(0x8e969b,.32,.82),dark=mat(0x1e2224,.65,.1);
 const box=(p,m,w,h,d,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);
 const sh=new T.Shape(),w=.011,h=.021,r=.003;
 sh.moveTo(-w+r,-h);sh.lineTo(w-r,-h);sh.quadraticCurveTo(w,-h,w,-h+r);sh.lineTo(w,h-r);sh.quadraticCurveTo(w,h,w-r,h);sh.lineTo(-w+r,h);sh.quadraticCurveTo(-w,h,-w,h-r);sh.lineTo(-w,-h+r);sh.quadraticCurveTo(-w,-h,-w+r,-h);
 const shell=new T.ExtrudeGeometry(sh,{depth:.011,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2,steps:1,curveSegments:5});
 shell.translate(0,0,-.0055);mesh(shell,body,lighter);
 box(lighter,steel,.025,.002,.015,0,-.0215,0);
 box(lighter,steel,.024,.011,.014,0,.027,0);
 box(lighter,dark,.009,.005,.012,.005,.032,0);
 for(let i=0;i<3;i++){box(lighter,dark,.0013,.005,.0145,-.008+i*.003,.027,0);}
 const wheel=mesh(new T.CylinderGeometry(.0045,.0045,.011,14),steel,lighter,-.005,.034,0);wheel.rotation.x=Math.PI/2;
 const fmat=new T.MeshBasicMaterial({color:0xeaae54,transparent:true,opacity:.8,depthWrite:false});materials.push(fmat);
 const flare=mesh(new T.SphereGeometry(1,8,7),fmat,lighter,0,.047,0);flare.scale.set(.0028,.012,.0028);
 const fcore=new T.MeshBasicMaterial({color:0xffe6ae,transparent:true,opacity:.75,depthWrite:false});materials.push(fcore);
 const core=mesh(new T.SphereGeometry(1,7,5),fcore,lighter,0,.044,0);core.scale.set(.0017,.006,.0017);
 // Small, diffuse sprites are reused; no per-frame mesh allocation.
 const cv=document.createElement("canvas");cv.width=cv.height=64;const ctx=cv.getContext("2d"),img=ctx.createImageData(64,64);
 const rnd=(x,y)=>{let n=Math.imul(x+149,374761393)+Math.imul(y+71,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
 const noise=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b);return mix(mix(rnd(a,b),rnd(a+1,b),u),mix(rnd(a,b+1),rnd(a+1,b+1),u),v);};
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){const u=(x-31.5)/31.5,v=(y-31.5)/31.5,edge=Math.max(0,1-Math.hypot(u,v)),wisps=clamp(.24+.66*noise(x*.105,y*.093)+.2*noise(x*.21+7,y*.23+5)+.095*noise(x*.48,y*.45)),i=(y*64+x)*4;img.data[i]=203;img.data[i+1]=209;img.data[i+2]=216;img.data[i+3]=255*Math.pow(edge,1.65)*clamp(wisps);}
 ctx.putImageData(img,0,0);const tex=new T.CanvasTexture(cv);
 // Hinged unbranded carton, open rim, foil liner and individual filters.
 const carton=new T.Group(),lid=new T.Group();carton.name='pocket carton';root.add(carton);carton.add(lid);
 const navy=mat(0x263344,.82),card=mat(0xe4ded0,.9),stripe=mat(0x889ba9,.57,.2);
 box(carton,navy,.057,.063,.024,0,0,0);
 box(carton,card,.0575,.024,.0245,0,.019,0);
 box(carton,stripe,.058,.002,.025,0,.004,0);
 box(carton,steel,.054,.007,.021,0,.034,0);
 lid.position.set(0,.031,-.012);
 box(lid,navy,.058,.019,.025,0,.0095,.012);
 box(lid,card,.054,.016,.001,0,.0095,.025);
 for(let i=-3;i<=3;i++)for(let row=-1;row<=1;row++){
   if(i===2&&row===0)continue;
   const f=cyl(carton,filter,.00336,.009,0,8);
   f.rotation.z=0;f.position.set(i*.0075,.041,row*.007);
 }
 const packQ=new T.Quaternion();
 const puffs=[];for(let i=0;i<10;i++){const m=new T.SpriteMaterial({map:tex,color:0xc2c5ca,transparent:true,opacity:0,depthWrite:false});materials.push(m);const o=new T.Sprite(m);root.add(o);puffs.push(o);}
 const q=new T.Quaternion(),q2=new T.Quaternion(),e=new T.Euler(),tmp=new T.Vector3(),hero=new T.Vector3(),zAxis=new T.Vector3(0,0,1),yAxis=new T.Vector3(0,1,0);
 let plumeTime=0,plumeLast=null;
 function hide(){root.visible=false;plumeTime=0;plumeLast=null;}
 function update(v,hand,quat,eye,now=0,scale=1,remote=false,custom=null){
   if(!v){hide();return;}root.visible=true;const p=pose(v);
   const h=hand||hero.set(eye.x,eye.y-.15,eye.z-.2);if(quat)q.copy(quat);else q.identity();
   const sign=remote?1:-1;
   cig.position.copy(tmp.set(.042,.021,-.025).multiplyScalar(scale).applyQuaternion(q).add(h));
   cig.quaternion.copy(q);
   if(custom){cig.position.copy(custom.cigP);cig.quaternion.copy(custom.cigQ);}
   else {
     cig.quaternion.slerp(q2.setFromAxisAngle(zAxis,1.34),1-p.contact);
     cig.quaternion.slerp(q2.setFromAxisAngle(yAxis,-sign*Math.PI/2),p.contact);
     cig.position.lerp(tmp.set(.015,-.106,sign*.153).multiplyScalar(scale).add(eye),phase(.62,1,p.contact));
   }
   if(p.lip){
     cig.position.set(eye.x+.015*scale,eye.y-.106*scale,eye.z+sign*.153*scale);
     cig.quaternion.setFromAxisAngle(yAxis,-sign*Math.PI/2);
   }
   const k=p.kit;
   carton.visible=p.a>=1.12&&p.a<2.61;
   if(carton.visible){
     carton.position.set(k.packPos[0]*(remote?-1:1),k.packPos[1],sign*(-k.packPos[2])).multiplyScalar(scale).add(eye);
     carton.scale.setScalar(scale*phase(1.12,1.2,p.a));
     carton.rotation.y=remote?Math.PI:0;
     lid.rotation.x=-2.08*k.lid*(1-k.stow);
   }
   if(p.a<1.87){
     cig.position.set(k.packPos[0]*(remote?-1:1),k.packPos[1],sign*(-k.packPos[2])).multiplyScalar(scale).add(eye);
     cig.position.x+=(remote?-1:1)*.015*scale;
     cig.position.y+=(.0255+.018*phase(1.72,1.87,p.a))*scale;
     cig.quaternion.setFromAxisAngle(zAxis,-Math.PI/2);
   }else if(!custom&&p.a<2.9){
     const u=phase(2.24,2.9,p.a);
     cig.position.lerp(tmp.set((remote?-1:1)*k.picked[0],k.picked[1]-.0215,sign*(-k.picked[2])).multiplyScalar(scale).add(eye),1-u);
     cig.quaternion.slerp(packQ.setFromAxisAngle(zAxis,-Math.PI/2),1-u);
   }
   cig.scale.setScalar(scale*p.show);cig.visible=p.cig||p.lip;
   for(let i=4;i<cig.children.length;i++)cig.children[i].visible=p.lit;
   coal.visible=ember.visible=end.visible=p.lit;
   glow.emissiveIntensity=p.lit?.39+1.24*ease(v[1])+.8*p.flame:0;
   lighter.scale.setScalar(scale*p.lighterSize);
   lighter.position.copy(tmp.set(.044,.027,-.023).multiplyScalar(scale).applyQuaternion(q).add(h));
   lighter.quaternion.copy(q);
   if(custom){lighter.position.copy(custom.lightP);lighter.quaternion.copy(custom.lightQ);}
   else{
     lighter.position.lerp(tmp.set(.015,-.151,sign*.212).multiplyScalar(scale).add(eye),phase(.55,1,p.ignition));
     lighter.quaternion.slerp(q2.identity(),p.ignition);
   }
   lighter.visible=p.light;flare.visible=core.visible=p.flame>.01;
   flare.scale.y=.012*(.94+.08*Math.sin(now*.023)+.06*Math.sin(now*.041))*p.flame;
   core.scale.y=.006*p.flame;
   wheel.rotation.z=-1.5*phase(3.1,3.22,p.clock);
   const s=v[2];
   if(s<=0){plumeTime=0;plumeLast=null;}
   else{
     if(plumeLast!==null)plumeTime+=clamp((now-plumeLast)*.001,0,.2);
     plumeLast=now;
   }
   for(let i=0;i<puffs.length;i++){
     const o=puffs[i];o.visible=s>.002;if(!o.visible)continue;
     const f=(i+.5)/puffs.length,flutter=Math.sin(now*.0018+i*2.35);
     const travel=.06+f*.33+Math.min(1.05,plumeTime)*(.32+.27*f),spread=.013+.065*travel;
     o.material.opacity=.23*s*(1-f*.62);
     o.position.set(eye.x+scale*(.015+spread*flutter+.05*travel),
       eye.y+scale*(-.106+.126*travel+.033*travel*travel+.012*Math.cos(i*1.84+now*.0015)),
       eye.z+sign*scale*(.146+.51*travel));
     o.scale.set(scale*(.055+.133*travel),scale*(.044+.093*travel),1);o.material.rotation=.55*flutter+.5*travel;
   }
 }
 function dispose(){root.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();tex.dispose();}
 hide();return {root,update,hide,dispose};
}
// Separate anatomically proportioned articulated hand for the cosmetic gesture.
// Coordinates: wrist origin, fingers +Y, palm face -Z. Individual curved
// phalanges, tapered fingertips and separate fingernails, no wheel-grip warping.
function handModel(T,parent){
 const root=new T.Group();root.name="sl226 anatomical gesture hand";parent.add(root);
 const G=[],M=[],grain=new Uint8Array(64*64*4);let seed=49137;for(let i=0;i<grain.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;grain[i]=123+(seed&15);grain[i+1]=123+((seed>>>8)&15);grain[i+2]=255;grain[i+3]=255;}
 const normalMap=new T.DataTexture(grain,64,64);normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;normalMap.needsUpdate=true;
 const skin=new T.MeshStandardMaterial({color:0xffffff,roughness:.58,metalness:0,vertexColors:true,normalMap,normalScale:new T.Vector2(.16,.16)}),glove=new T.MeshStandardMaterial({color:0x383a40,roughness:.83,metalness:0,vertexColors:true}),nail=new T.MeshStandardMaterial({color:0xffffff,roughness:.33,metalness:0,vertexColors:true,side:T.DoubleSide});M.push(skin,glove,nail);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),zAxis=V(0,0,1),yAxis=V(0,1,0),xAxis=V(1,0,0);
 const tone=new T.Color(),meshes=[],nails=[];
 function geometry(data){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));g.setAttribute("color",new T.Float32BufferAttribute(data.c,3));if(data.uv)g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));g.setIndex(data.i);g.computeVertexNormals();G.push(g);return g;}
 function addMesh(g,mat,nm){const m=new T.Mesh(g,mat);m.name=nm;root.add(m);meshes.push(m);return m;}
 // Dimensions in millimetres. Cross sections follow the metacarpal arch.
 const bell=(x,w)=>Math.exp(-((x/w)**2));
 const shape=()=>({p:[],i:[],c:[],uv:[]});
 const pow=(x,e)=>Math.sign(x)*Math.abs(x)**e;
 function surface(g,pt,u,v,base,shade,flush=0){
   g.p.push(pt.x*.001,pt.y*.001,pt.z*.001);
   g.uv.push(u,v);
   tone.setHex(base);
   g.c.push(tone.r*shade*(1+.09*flush),tone.g*shade*(1-.15*flush),tone.b*shade*(1-.12*flush));
 }
 function join(g,n,S,j,k){
   if(j===0||k===0)return;
   const a=n-S-2;
   g.i.push(a,a+S+1,a+1,a+1,a+S+1,n);
 }
 const palm=shape(),knuckles=[-25,-6,13,29];
 const profile=new T.CatmullRomCurve3([[-8,26,15],[0,26,14],[14,29,14.7],[29,34,16],[47,38,16.3],[64,39,14.8],[76,38,12],[82,34,9],[85,26,6],[87,9,.2]].map(a=>V(...a)));
 for(let j=0;j<=54;j++){
   const h=profile.getPoint(j/54),y=h.x;
   for(let k=0;k<=88;k++){
     const a=2*Math.PI*k/88,co=Math.cos(a),si=Math.sin(a);
     let x=h.y*pow(co,.78)-2.5*bell(y-31,20);
     const dorsal=Math.max(0,si),inner=Math.max(0,-si);
     let z=h.z*pow(si,.71)-2.9*(x/38)**2,relief=0,flush=0;
     for(const m of knuckles){
       const d=x-m*(.54+.46*clamp(y/75));
       const bump=bell(d,7.3)*bell(y-74,9);
       relief+=2.6*bump+.78*bell(d,3.8)*bell(y-44,31);
       flush+=bump*dorsal;
     }
     const vein=bell(x-6-4*Math.sin(y*.086),1.8)*bell(y-33,24);
     const pad=bell(x+20,14)*bell(y-31,22);
     const line=bell(y-55-.21*x,1.3)+bell(y-65+.19*x,1.05)+bell(x+11-.4*(y-20)+.012*(y-22)**2,1.25)*bell(y-36,20);
     const fold=bell(y-5+.09*x,1.25)+.6*bell(y-9+.07*x,1);
     z+=dorsal*(relief+.46*vein)-inner*(6*pad+2.3*bell(x-23,12)*bell(y-34,27)-.54*line)+.39*inner*fold;
     const shade=.90+.064*dorsal-.082*inner*(line+fold)-.07*dorsal*vein+.025*Math.sin(.51*x+.17*y);
     surface(palm,V(x,y-6*bell(x-31,10)*phase(45,80,y),z),k/88,j/54,0xc58c72,shade,flush);
     join(palm,j*89+k,88,j,k);
   }
 }
 addMesh(geometry(palm),skin,"palm");
 const digits=[
   ['index',-25,74,[32,22,18],9.3,[-.04,.08,.23],[.63,1.66,2.52]],
   ['middle',-6,76,[35,25,19],9.55,[.00,.07,.19],[.77,1.89,2.66]],
   ['ring',13,74,[32,22,18],8.95,[.51,1.49,2.35],[.86,1.99,2.74]],
   ['little',29,69,[26,17,15],7.65,[.68,1.67,2.54],[.99,2.10,2.85]],
   ['thumb',-22,22,[22,21,19],11.4,[.14,.28,.59],[.48,1.11,1.34]]
 ];
 function digit(data,f){
   const [name,x,y,l,R,open,closed]=data,thumb=name==='thumb';
   const pts=[V(x,y,thumb?-4:0)],S=22,N=48,g=shape(),cap=shape();
   for(let k=0;k<3;k++){
     const angle=mix(closed[k],open[k],f);
     const side=thumb?mix([-.85,-.44,.27][k],[-.91,-.6,-.26][k],f):
      mix(-.072-.003*x,({index:-.042,middle:.02,ring:-.026,little:-.045})[name],f);
     const dir=thumb?V(Math.sin(side),Math.cos(side),-Math.sin(angle)*.69):
        V(side,Math.cos(angle),-Math.sin(angle));
     pts.push(pts[k].clone().addScaledVector(dir.normalize(),l[k]));
   }
   if(f===4){
     // Position the pads against the carton faces in its own frame.
     const hold={
       thumb:[[-62,16,27],[-42,12,25],[-20,8,23],[-1,6,21]],
       index:[[-37,19,-18],[-10,19,-25],[12,17,-22],[33,16,-14]],
       middle:[[-36,0,-19],[-6,0,-25],[18,-1,-22],[36,-2,-9]],
       ring:[[-37,-19,-18],[-8,-18,-24],[14,-18,-21],[34,-18,-10]],
       little:[[-41,-35,-14],[-18,-35,-21],[-2,-35,-20],[14,-34,-17]]
     }[name];
     for(let i=0;i<4;i++){
       const [x,y,z]=hold[i],u=x+80,v=z-43;
       pts[i].set(-y-6,.57*u-.821644*v,-.821644*u-.57*v);
     }
   }
   if(f===2||f===3){
     const gap=f===3?6:0;
     const pose={
       thumb:[[-24,26,-4],[-39,44,-11],[-38,65,-21],[-29.4-gap,90,-32+gap*.5]],
       index:[[-25,74,0],[-24,103,-10],[-18,106,-31],[-15+gap,91,-40-gap*.5]],
       middle:[[-6,76,0],[-5,104,-16],[-6,101,-40],[-8,83,-43]],
       ring:[[13,74,0],[13,96,-22],[11,90,-42],[7,74,-39]],
       little:[[29,69,0],[30,85,-20],[26,77,-34],[20,65,-30]]
     }[name];
     for(let i=0;i<4;i++)pts[i].set(...pose[i]);
   }
   const curve=new T.CatmullRomCurve3(pts,false,'centripetal');
   function section(t){
     const u=t/3,center=curve.getPoint(u),dir=curve.getTangent(u);
     const side=(thumb?V(.75,.35,.47):V(1,0,0));
     side.addScaledVector(dir,-side.dot(dir)).normalize();
     const top=V().crossVectors(side,dir).normalize();
     const joint=bell(t-1,.194)+.79*bell(t-2,.188);
     const rad=R*(1.09-.12*t+.089*joint+.052*bell(t-2.66,.25))*
       Math.sqrt(Math.max(.00002,1-(Math.max(0,t-2.61)/.39)**2));
     return {center,side,top,joint,rad};
   }
   for(let j=0;j<=N;j++){
     const t=3*j/N,{center,side,top,joint,rad}=section(t);
     const fold=bell(t-.99,.052)+.6*bell(t-1.11,.05)+.75*bell(t-2,.05)+.37*bell(t-1.89,.054);
     for(let k=0;k<=S;k++){
       const a=k*2*Math.PI/S,b=Math.sin(a),lateral=Math.cos(a);
       const depth=rad*(.91+.045*joint-.055*fold+(b<0?.075:0));
       const pt=center.clone().addScaledVector(side,rad*lateral).addScaledVector(top,depth*b);
       surface(g,pt,k/S,t/3,0xc88f74,.92-.135*fold*Math.abs(b)-.08*(1-b*b)+.036*b,.75*joint+.38*bell(t-2.8,.4));
       join(g,j*(S+1)+k,S,j,k);
     }
   }
   // The nail follows the same bent terminal phalanx as the finger pad.
   for(let j=0;j<=14;j++){
     const v=j/14,t=2.26+v*.63,{center,side,top,rad}=section(t);
     for(let k=0;k<=12;k++){
       const a=k/6-1,w=.735*a*Math.pow(Math.max(.001,Math.sin(v*Math.PI)),.255);
       const pt=center.clone().addScaledVector(side,rad*w).addScaledVector(top,rad*.915*Math.sqrt(1-w*w)+.19+.23*(1-a*a));
       surface(cap,pt,k/12,v,v>.89?0xf0d4c3:0xdda995,.95-.13*a*a-.13*bell(v,.085));
       if(j&&k){const n=j*13+k;cap.i.push(n-14,n-13,n-1,n-1,n-13,n);}
     }
   }
   return [g,cap];
 }
 // A half-flexed pose keeps the fingers from collapsing when the fist opens.
 function morphMesh(a,b,c,d,e,h,mat,name,na){
   const g=geometry(a),targets=[geometry(b),geometry(c),geometry(d),geometry(e),geometry(h)];
   for(const attr of ['position','normal'])g.morphAttributes[attr]=targets.map(t=>t.attributes[attr]);
   const m=addMesh(g,mat,name);if(na)nails.push(m);
 }
 for(const d of digits){
   const a=digit(d,0),b=digit(d,.5),c=digit(d,1),closed=digit(d,2),spread=digit(d,3),hold=digit(d,4);
   morphMesh(a[0],b[0],c[0],closed[0],spread[0],hold[0],skin,d[0],false);
   morphMesh(a[1],b[1],c[1],closed[1],spread[1],hold[1],nail,d[0]+' nail',true);
 }
 const cigP=V(),lightP=V(),cigQ=new T.Quaternion(),lightQ=new T.Quaternion();
 // Separate flexible shell. The right hand slides out towards the wrist;
 // the cuff and fingers fold as the empty glove drops below the dash.
 const shell=new T.Group();
 shell.name='right glove';root.add(shell);
 const rubber=new T.MeshStandardMaterial({color:0x262a34,roughness:.89});
 const trim=new T.MeshStandardMaterial({color:0xb6b8bf,roughness:.86});
 M.push(rubber,trim);
 for(const part of meshes){
   if(nails.includes(part))continue;
   const proxy=new T.Mesh(part.geometry,rubber);
   shell.add(proxy);
 }
 for(let i=0;i<3;i++){
   const geo=new T.CylinderGeometry(.026,.028,i===0?.025:.003,20);
   G.push(geo);const band=new T.Mesh(geo,i?trim:rubber);
   band.position.y=i?-.021+i*.006:-.01;band.scale.set(i?1.06:1,1,.65);shell.add(band);
 }
 const pin=V(),gripTarget=V(),turnPack=new T.Quaternion();
 const anchor=V(),delta=V(),idle=new T.Quaternion(),face=new T.Quaternion(),lift=new T.Quaternion();
 function update(p,center,bare,now,steering=null,eye=null){
   root.visible=true;
   const contact=p.contact||0,ign=p.ignition||0;
   idle.setFromAxisAngle(zAxis,.19);
   face.setFromAxisAngle(zAxis,1.31).multiply(q3.setFromAxisAngle(yAxis,.37)).multiply(q3.setFromAxisAngle(xAxis,-.23));
   lift.setFromAxisAngle(zAxis,-.21).multiply(q3.setFromAxisAngle(yAxis,.34));
   q.setFromAxisAngle(xAxis,-.44).multiply(q3.setFromAxisAngle(zAxis,.42));
   root.quaternion.copy(idle).slerp(q,p.weight).slerp(face,contact).slerp(lift,ign);
   const k=p.kit,packing=k.lift*(1-phase(2.33,2.94,p.a));
   root.quaternion.slerp(turnPack.setFromAxisAngle(zAxis,1.44),k.reach);
   root.quaternion.slerp(turnPack.setFromAxisAngle(zAxis,2.1).multiply(q3.setFromAxisAngle(yAxis,1.09)),packing);
   shell.visible=!steering&&!bare&&p.a<.93;
   if(shell.visible){
     shell.position.set(-.009*k.peel,.144*k.peel,.009*k.peel);
     shell.scale.set(1.07,1.05-.41*k.peel,1.14-.49*k.peel);
     shell.rotation.z=-.42*k.peel-.91*k.dropGlove;
     shell.rotation.x=-.52*k.dropGlove;
     shell.position.add(delta.set(-.21*k.dropGlove,-.47*k.dropGlove,.04*k.dropGlove).applyQuaternion(q3.copy(root.quaternion).invert()));
   }
   bare=bare||(!steering&&p.a>.33);
   if(steering){root.quaternion.copy(steering).multiply(q3.setFromAxisAngle(xAxis,-.94)).slerp(q2.setFromAxisAngle(zAxis,-1.05).multiply(q3.setFromAxisAngle(yAxis,.26)).multiply(q3.setFromAxisAngle(xAxis,-.23)),k.assist).slerp(q2.setFromAxisAngle(yAxis,-Math.acos(-.57)).multiply(q3.setFromAxisAngle(zAxis,Math.PI/2)),k.assist*(1-k.grab));root.scale.set(-1,1,1);}else root.scale.set(1,1,1);
   root.position.copy(center).sub(delta.set(0,.052,0).applyQuaternion(root.quaternion));
   const precision=steering?0:phase(1.13,1.56,p.a)*(1-phase(2.40,2.95,p.a));
   const support=steering?k.assist*(1-k.grab):0;
   const close=phase(1.70,1.87,p.a);
   const grip=steering?.24*k.assist:p.pinch;
   for(const m of meshes){
     m.material=nails.includes(m)?nail:bare?skin:rubber;
     if(m.morphTargetInfluences){
       const f=m.name.startsWith("thumb")?(steering?.44*k.assist:clamp(.65*grip+.28*ign-.17*p.flame)):grip;
       m.morphTargetInfluences[0]=(1-precision-support)*(1-Math.abs(2*f-1));
       m.morphTargetInfluences[1]=(1-precision-support)*Math.max(0,2*f-1);
       m.morphTargetInfluences[2]=precision*close;
       m.morphTargetInfluences[3]=precision*(1-close);m.morphTargetInfluences[4]=support;
     }
   }
   for(const m of nails)m.visible=bare;
   // Solve the wrist from the grip point, not the other way round, at contact.
   const place=()=>{cigP.set(-.0155,.121,-.002).lerp(pin.set(-.0276,.09455,-.0419),precision).applyQuaternion(root.quaternion).add(root.position);
    lightP.set(-.014,.077,-.012).applyQuaternion(root.quaternion).add(root.position);};
   place();
   if(eye&&!steering){
     const f=phase(.48,1,contact),g=phase(.55,1,ign);
     if(f)root.position.addScaledVector(anchor.set(.015,-.106,-.153).add(eye).sub(cigP),f);
     if(g)root.position.addScaledVector(anchor.set(.015,-.151,-.212).add(eye).sub(lightP),g);
     if(packing){
       const x=1-phase(1.5,1.86,p.a);
       gripTarget.set(k.picked[0]+.019*x,k.picked[1]-.0215+.036*x,k.picked[2]+.019*x).add(eye);
       root.position.addScaledVector(delta.copy(gripTarget).sub(cigP),packing);
     }
     place();
   }
   cigQ.setFromAxisAngle(zAxis,1.34).slerp(q2.setFromAxisAngle(yAxis,Math.PI/2),contact);
   cigQ.slerp(q3.setFromAxisAngle(zAxis,-Math.PI/2),1-phase(2.25,2.98,p.a));
   lightQ.copy(root.quaternion).slerp(q2.identity(),ign);
   return {wrist:root.position,cigP,cigQ,lightP,lightQ};
 }
 function hide(){root.visible=false;}
 function dispose(){root.removeFromParent();for(const g of G)g.dispose();for(const m of M)m.dispose();normalMap.dispose();}
 hide();return {root,update,hide,dispose};
}

window.sl226Gesture={clean,controller,pose,visual,handModel};
})();
