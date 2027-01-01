/* FIX226 — cosmetic driver gesture. No effects on vehicle physics. */
(()=>{
"use strict";
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),ease=x=>{x=clamp(x);return x*x*(3-2*x);},ramp=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
function clean(v){return Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&v[0]>=0&&v[0]<=6&&v[1]>=0&&v[1]<=1&&v[2]>=0&&v[2]<=1?v.map(n=>Math.round(n*1000)/1000):null;}
function controller(){
 let start=null,last=null,held=false,age=0,raise=0,smoke=0,exhaleAge=null,initial=false;
 function reset(){start=last=exhaleAge=null;held=initial=false;age=raise=smoke=0;}
 function sample(now=performance.now()){
  if(start===null)return null;
  const dt=clamp((now-(last??now))/1000,0,.2);last=Math.max(last??now,now);
  age=Math.min(6,age+dt);
  const target=age>=5.42&&held&&!initial?1:0;
  raise=target+(raise-target)*Math.exp(-dt*(target?5.8:6.7));
  if(exhaleAge!==null){exhaleAge+=dt;const t=exhaleAge;smoke=t<.24?ramp(0,.24,t):1-ramp(.24,2.1,t);if(t>=2.1)exhaleAge=null;}else smoke=0;
  return [age,raise,smoke];
 }
 function down(now=performance.now()){if(held)return;sample(now);held=true;if(start===null){start=now;last=now;initial=true;}}
 function up(now=performance.now()){if(!held)return;const s=sample(now);held=false;initial=false;if(s&&s[0]>=5.42&&raise>.2)exhaleAge=0;}
 return {sample,peek:()=>start===null?null:[age,raise,smoke],down,up,reset,get active(){return start!==null},get held(){return held},get animating(){return start!==null&&(age<5.99||exhaleAge!==null||(!initial&&held?raise<.998:raise>.001))}};
}
// Animate a deliberate reach from wheel to pocket, the object appearing in
// the hand, a short lighter gesture, then smoothly back to the wheel.
// The grip contact always wins when both hands are needed by the vehicle.
function pose(v){
 if(!v)return {weight:0,cig:false,lip:false,light:false,flame:0,pinch:0,offset:[0,0,0],rot:[0,0,0]};
 const [age,raise,smoke]=v,t=age;
 const pocket=[.205,-.365,-.20],mouth=[.155,-.145,-.235],lower=[.24,-.26,-.32],near=[.075,-.145,-.245];
 const A=(a,b,f)=>a.map((n,i)=>mix(n,b[i],ease(f)));
 let weight=0,offset=lower,rot=[-.34,-.36,.1],cig=false,lip=false,light=false,flame=0,pinch=.22;
 if(t<.68){weight=ramp(0,.68,t);offset=pocket;rot=[-.6,.2,.3];}
 else if(t<1.46){weight=1;offset=A(pocket,mouth,(t-.68)/.78);cig=true;rot=[-.17,-2.77,-.18];}
 else if(t<1.85){weight=1;offset=mouth;cig=true;rot=[-.17,-2.77,-.18];}
 else if(t<2.58){weight=1;offset=A(mouth,pocket,(t-1.85)/.73);lip=true;rot=[-.4,.1,.25];}
 else if(t<3.65){weight=1;offset=A(pocket,near,(t-2.58)/.65);lip=true;light=true;rot=[-.38,-.2,.22];flame=ramp(3.12,3.32,t)*(1-ramp(3.49,3.65,t));pinch=.12;}
 else if(t<4.22){weight=1;offset=A(near,pocket,(t-3.65)/.57);lip=true;light=true;rot=[-.38,-.2,.22];}
 else if(t<4.84){weight=1;offset=A(pocket,mouth,(t-4.22)/.62);lip=true;rot=[-.17,-2.77,-.18];}
 else if(t<5.42){weight=1-ramp(4.84,5.42,t);offset=mouth;cig=true;rot=[-.17,-2.77,-.18];}
 else{weight=raise;offset=mouth;cig=true;rot=[-.17,-2.77,-.18];pinch=.28*raise;}
 return {weight,offset,rot,cig,lip,light,flame,pinch,smoke:smoke||0,lit:t>=3.32};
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
 const puffs=[];for(let i=0;i<10;i++){const m=new T.SpriteMaterial({map:tex,color:0xc2c5ca,transparent:true,opacity:0,depthWrite:false});materials.push(m);const o=new T.Sprite(m);root.add(o);puffs.push(o);}
 const q=new T.Quaternion(),q2=new T.Quaternion(),e=new T.Euler(),tmp=new T.Vector3(),hero=new T.Vector3(),zAxis=new T.Vector3(0,0,1),yAxis=new T.Vector3(0,1,0);
 function hide(){root.visible=false;}
 function update(v,hand,quat,eye,now=0,scale=1,remote=false,custom=null){
   if(!v){hide();return;}root.visible=true;const p=pose(v);
   const h=hand||hero.set(eye.x,eye.y-.15,eye.z-.2);if(quat)q.copy(quat);else q.identity();
   // Model axis X follows the fingers, with a tiny gap from the palm.
   cig.position.copy(tmp.set(.042,.021,-.025).multiplyScalar(scale).applyQuaternion(q).add(h));cig.quaternion.copy(q);if(!remote)cig.quaternion.multiply(q2.setFromAxisAngle(zAxis,.29*(1-p.weight)));else cig.quaternion.slerp(q2.setFromAxisAngle(zAxis,Math.PI*.49),1-p.weight);
   if(custom){cig.position.copy(custom.cigP);cig.quaternion.copy(custom.cigQ);}
   // Keep the pinch point attached to the fingers. The object pivots from
   // upright to the forward cabin direction as the wrist approaches the face,
   // rather than inheriting the sideways pointing direction of the fingers.
   if(p.cig&&!p.lip&&p.weight>0)cig.quaternion.slerp(q2.setFromAxisAngle(yAxis,remote?-Math.PI/2:Math.PI/2),ease(p.weight));
   if(p.lip){cig.position.set(eye.x+.015*scale,eye.y-.116*scale,eye.z+(remote?.052:-.052)*scale);cig.quaternion.setFromEuler(e.set(0,Math.PI/2,0));}
   cig.scale.setScalar(scale);cig.visible=p.cig||p.lip;
   coal.visible=ember.visible=end.visible=p.lit;
   glow.emissiveIntensity=p.lit?.45+1.1*v[1]:0;
   lighter.scale.setScalar(scale);lighter.position.copy(tmp.set(.044,.027,-.023).multiplyScalar(scale).applyQuaternion(q).add(h));lighter.quaternion.copy(q).multiply(q2.setFromEuler(e.set(0,0,-.2)));if(custom){lighter.position.copy(custom.lightP);lighter.quaternion.copy(custom.lightQ);}lighter.visible=p.light;flare.visible=core.visible=p.flame>.03;flare.scale.y=.012*(.85+.14*Math.sin(now*.023))*p.flame;
   for(let i=0;i<puffs.length;i++){const o=puffs[i],f=i/(puffs.length-1),s=v[2];o.visible=s>.03;o.material.opacity=.19*s*(1-f*.65);const travel=f+.42*(1-s),flutter=Math.sin(now*.0018+i*2.35);o.position.set(eye.x+.025+(.025*flutter+.055*travel)*travel,eye.y-.115+.17*travel+.018*Math.cos(i*1.84+now*.0015),eye.z+(remote?1:-1)*(.12+.54*travel));o.scale.set(.047+.097*travel,.030+.048*travel,1);o.material.rotation=.55*flutter+.5*travel;}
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
 const skin=new T.MeshStandardMaterial({color:0xffffff,roughness:.58,metalness:0,vertexColors:true,normalMap,normalScale:new T.Vector2(.16,.16)}),glove=new T.MeshStandardMaterial({color:0x383a40,roughness:.83,metalness:0,vertexColors:true}),nail=new T.MeshStandardMaterial({color:0xffffff,roughness:.45,metalness:0,vertexColors:true});M.push(skin,glove,nail);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),zAxis=V(0,0,1),yAxis=V(0,1,0),xAxis=V(1,0,0);
 const tone=new T.Color(),meshes=[],nails=[];
 function geometry(data){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));g.setAttribute("color",new T.Float32BufferAttribute(data.c,3));if(data.uv)g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));g.setIndex(data.i);g.computeVertexNormals();G.push(g);return g;}
 function addMesh(g,mat,nm){const m=new T.Mesh(g,mat);m.name=nm;root.add(m);meshes.push(m);return m;}
 function skinTone(c,shade){tone.setHex(c).multiplyScalar(shade);return [tone.r,tone.g,tone.b];}
 // Palm: an asymmetrical, softly rounded cross section with a narrower cuff,
 // a fuller thenar pad and a subtle knuckle contour.
 const rings=[[0,.025,.012],[.009,.026,.014],[.021,.030,.015],[.035,.035,.017],[.052,.039,.017],[.068,.039,.015],[.080,.036,.012],[.087,.030,.008],[.090,.010,.003]];
 let palm={p:[],c:[],i:[],uv:[]},seg=32;
 for(let j=0;j<rings.length;j++){const [h,w,d]=rings[j];for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a),z=Math.sin(a),round=t=>Math.sign(t)*Math.pow(Math.abs(t),.78),pad=Math.exp(-(((h-.043)/.029)**2))*Math.max(0,-x)*Math.max(0,-z)*.004;
   palm.p.push(w*round(x),h,d*round(z)-pad);palm.uv.push(i/seg,j/(rings.length-1));palm.c.push(...skinTone(z>0?0xc99c82:0xd8ae96,.94+.06*Math.abs(x)+.018*Math.cos(a*3+j*.5)));
   if(j<rings.length-1){const a0=j*seg+i,b=j*seg+(i+1)%seg,c=a0+seg,d=b+seg;palm.i.push(a0,c,b,b,c,d);}
 }}
 addMesh(geometry(palm),skin,"palm");
 const digits=[
 {x:-.024,l:[.030,.021,.017],r:.0083,name:"index"},
 {x:-.007,l:[.034,.024,.019],r:.0087,name:"middle"},
 {x:.011,l:[.031,.021,.017],r:.0081,name:"ring"},
 {x:.028,l:[.023,.017,.013],r:.0067,name:"little"}
 ];
 function path(d,pose){
   const b=V(d.x,.080-Math.abs(d.x)*.16,.0),[a,m,t]=d.l,keep=pose&&d.name!=="ring"&&d.name!=="little";
   if(keep){
     const x=d.x+(d.name==="index"?.002:-.002);
     return [b,V(x,b.y+a,.001),V(x,b.y+a+m,-.002),V(x,b.y+a+m+t,-.007)];
   }
   const spread=d.x*.08;
   return [b,V(d.x+spread,b.y+a*.76,-a*.46),V(d.x+spread*.3,b.y+a*.60,-a*.80),V(d.x-.004,b.y+a*.09,-.014)];
 }
 function thumbPath(gesture){
   // The thumb lies naturally across the inner edge of the palm.
   return gesture?[V(-.030,.025,-.002),V(-.047,.040,-.004),V(-.058,.050,-.006),V(-.065,.058,-.010)]:[V(-.030,.025,-.002),V(-.048,.043,-.008),V(-.044,.056,-.017),V(-.029,.064,-.021)];
 }
 function tube(points,r,skinColors=true){
   const curve=new T.CatmullRomCurve3(points,false,"centripetal"),N=24,S=14,p=[],c=[],i=[],uv=[],frames=curve.computeFrenetFrames(N,false);
   for(let j=0;j<=N;j++){const t=j/N,h=curve.getPointAt(t),n=frames.normals[j],b=frames.binormals[j];
     // small anatomical knuckle bulges and rounded ends, not cone-shaped fingers
     let radius=r*(.98-.26*t)+r*.065*Math.exp(-(((t-.36)/.092)**2))+r*.055*Math.exp(-(((t-.68)/.085)**2));
     if(t>.85)radius*=Math.sqrt(Math.max(.003,1-((t-.85)/.15)**2));
     if(j===0)radius*=.94;
     for(let k=0;k<S;k++){const a=k/S*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a),pt=h.clone().addScaledVector(n,cs*radius).addScaledVector(b,sn*radius*.90);p.push(pt.x,pt.y,pt.z);uv.push(k/S,t);
       const joint=.037*Math.exp(-(((t-.38)/.035)**2))+.028*Math.exp(-(((t-.69)/.035)**2)),dorsal=(pt.z-h.z)/Math.max(.0001,radius),nailPatch=t>.73&&t<.96&&dorsal>.62&&Math.abs(pt.x-h.x)<radius*.75;
       c.push(...skinTone(nailPatch?0xe5c1b2:pt.z>h.z?0xc99a82:0xd2a28a,.96-joint+.025*Math.cos(a)));
       if(j<N){const a0=j*S+k,b0=j*S+(k+1)%S,c0=a0+S,d0=b0+S;i.push(a0,b0,c0,b0,d0,c0);}
     }
   }
   return {p,c,i,uv,curve,frames};
 }
 // Nails are laid along the final phalanx on the dorsal surface. Their
 // rounded outline and slight convexity remain consistent across poses.
 function nailGeom(points,r){
   const a=points[2],b=points[3],dir=b.clone().sub(a).normalize(),side=V(1,0,0).addScaledVector(dir,-dir.x).normalize(),up=V().crossVectors(side,dir).normalize();
   if(up.z<0)up.negate();
   const center=a.clone().lerp(b,.62).addScaledVector(up,r*.75);
   const p=[],c=[],i=[],N=10,S=14;
   for(let j=0;j<=N;j++){const t=j/N,w=r*.65*Math.pow(Math.sin(Math.PI*t),.55);
     for(let k=0;k<=S;k++){const x=k/S*2-1,pt=center.clone().addScaledVector(dir,(t-.5)*Math.min(.016,a.distanceTo(b)*.74)).addScaledVector(side,x*w).addScaledVector(up,.0012*(1-x*x));p.push(pt.x,pt.y,pt.z);c.push(...skinTone(0xe4c3b4,.95+.05*t));
       if(j<N&&k<S){const n=j*(S+1)+k;i.push(n,n+1,n+S+1,n+1,n+S+2,n+S+1);}
     }
   }return {p,c,i};
 }
 function morphMesh(a,b,mat,name,na=false){
   const g=geometry(a),g2=geometry(b);g.morphAttributes.position=[g2.attributes.position];g.morphAttributes.normal=[g2.attributes.normal];
   const m=addMesh(g,mat,name);m.morphTargetInfluences[0]=0;if(na)nails.push(m);return m;
 }
 for(const d of digits){const a=path(d,false),b=path(d,true);morphMesh(tube(a,d.r),tube(b,d.r),skin,d.name);}
 const ta=thumbPath(false),tb=thumbPath(true),thumb=morphMesh(tube(ta,.0095),tube(tb,.0095),skin,"thumb");
 const cigP=V(),lightP=V(),cigQ=new T.Quaternion(),lightQ=new T.Quaternion();
 let blend=0,last=null;
 function update(p,center,bare,now,steering=null){
   root.visible=true;
   // At the wheel the fingers point up. During the raised gesture, a
   // single continuous rotation turns the palm so its fingers point left.
   q.setFromAxisAngle(zAxis,.19);q2.setFromAxisAngle(zAxis,Math.PI*.52).multiply(q3.setFromAxisAngle(yAxis,Math.PI*.90));
   if(p.light)q2.setFromAxisAngle(zAxis,-.14).multiply(q3.setFromAxisAngle(yAxis,.20));
   root.quaternion.copy(q).slerp(q2,p.weight);if(steering){root.quaternion.copy(steering).multiply(q3.setFromAxisAngle(zAxis,-Math.PI/2));root.scale.set(-1,1,1);}else root.scale.set(1,1,1);
   root.position.copy(center).sub(V(0,.052,0).applyQuaternion(root.quaternion));
   const dt=last===null?1/60:Math.max(0,Math.min(.18,(now-last)/1000));last=now;
   const wanted=!steering&&p.cig?1:0;blend=wanted+(blend-wanted)*Math.exp(-dt*13);
   for(const m of meshes){m.material=nails.includes(m)?nail:bare?skin:glove;if(m.morphTargetInfluences)m.morphTargetInfluences[0]=m===thumb?(!steering&&p.cig?p.weight:0):blend;}
   for(const m of nails)m.visible=bare;
   // The prop is attached at the hand's two extended fingers, never the wheel.
   cigP.copy(V(-.0155,.121,.001).applyQuaternion(root.quaternion).add(root.position));
   cigQ.copy(root.quaternion).multiply(q3.setFromAxisAngle(zAxis,Math.PI/2));
   lightP.copy(V(-.014,.077,-.012).applyQuaternion(root.quaternion).add(root.position));lightQ.copy(root.quaternion);
   return {wrist:root.position,cigP,cigQ,lightP,lightQ};
 }
 function hide(){root.visible=false;last=null;blend=0;}
 function dispose(){root.removeFromParent();for(const g of G)g.dispose();for(const m of M)m.dispose();normalMap.dispose();}
 hide();return {root,update,hide,dispose};
}

window.sl226Gesture={clean,controller,pose,visual,handModel};
})();
