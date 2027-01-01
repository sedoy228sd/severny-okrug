/* Original procedural urban streetscape; deterministic shared map geometry. */
(()=>{"use strict";
const width=5.1,CHUNK=72;
function create(T,world,villageBins,fog,roadX,roadSlope,routeSeed){
 const root=new T.Group();root.name='Городской проспект · кварталы';world.add(root);
 const geos=new Set(),mats=new Set(),textures=new Set(),chunks=new Map(),tmp=new T.Object3D();let groups=new Map(),solids=[],proxies=[],lamps=[],currentChunk=null,frame=null,revision=0;
 let seed=225501;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296},pick=a=>a[Math.floor(rand()*a.length)],range=(a,b)=>a+(b-a)*rand();
 const chunk=s=>Math.floor(s/CHUNK);
 function transformed(x,s){return frame?{x:frame.x+frame.c*x+frame.sn*s,s:frame.s-frame.sn*x+frame.c*s,rot:frame.rot}:{x,s,rot:0};}
 function orient(s){const slope=roadSlope(s),rot=-Math.atan(slope);frame={x:roadX(s),s,c:Math.cos(rot),sn:-Math.sin(rot),rot};}
 function tex(kind){let c=document.createElement('canvas');c.width=c.height=256;let g=c.getContext('2d');const colors={plaster:[183,178,164],brick:[156,105,82],stone:[162,159,147],asphalt:[67,66,63],paving:[143,142,134],roof:[92,95,93],glass:[55,72,78],curtain:[163,143,109],wood:[100,75,54]};const b=colors[kind],im=g.createImageData(256,256);
 for(let i=0;i<im.data.length;i+=4){let n=(rand()-.5)*(kind==='asphalt'?42:22);for(let j=0;j<3;j++)im.data[i+j]=Math.max(0,b[j]+n);im.data[i+3]=255;}g.putImageData(im,0,0);
 if(kind==='brick'){for(let y=0;y<256;y+=18){g.fillStyle='#b9b1a1';g.fillRect(0,y,256,2);for(let x=(y/18%2)*24-48;x<256;x+=48){g.fillRect(x,y,2,18);g.fillStyle='rgba(60,42,38,.10)';g.fillRect(x+2,y+2,46,2);g.fillStyle='#b9b1a1';}}}
 if(kind==='stone'||kind==='paving'){let h=kind==='stone'?64:32,w=kind==='stone'?128:48;g.strokeStyle='rgba(67,66,60,.55)';g.lineWidth=1.5;for(let y=0;y<256;y+=h)for(let x=(y/h%2)*w/2-w;x<256;x+=w)g.strokeRect(x,y,w,h);}
 if(kind==='asphalt'){for(let i=0;i<12;i++){let x=rand()*256,y=rand()*256;g.lineWidth=.6;g.strokeStyle='rgba(24,25,25,.45)';g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=range(-8,8);y+=range(-8,8);g.lineTo(x,y)}g.stroke();}}
 if(kind==='plaster'||kind==='wood'){for(let i=0;i<160;i++){g.fillStyle=kind==='wood'?'rgba(42,27,17,.14)':'rgba(57,44,31,.06)';g.fillRect(rand()*256,rand()*256,range(.5,2),range(2,20));}}
 if(kind==='glass'||kind==='curtain'){for(let i=0;i<15;i++){g.fillStyle=kind==='curtain'?'rgba(70,50,24,.15)':'rgba(175,190,190,.045)';g.fillRect(i*18,0,6,256);}g.fillStyle='rgba(225,229,218,.08)';g.fillRect(0,0,256,72);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;textures.add(t);return t;}
 const tx=Object.fromEntries(['plaster','brick','stone','asphalt','paving','roof','glass','curtain','wood'].map(k=>[k,tex(k)]));
 function mat(color,map=null,emissive=0,roughness=.87){const m=fog(new T.MeshStandardMaterial({color,map,roughness,metalness:0,emissive:emissive?color:0,emissiveIntensity:emissive}));mats.add(m);return m;}
 const M={asphalt:mat(0xb9b8b0,tx.asphalt),pave:mat(0xd0cec1,tx.paving),stone:mat(0xbbb8ad,tx.stone),trim:mat(0xc8c1ad),roof:mat(0x999d9e,tx.roof),dark:mat(0x333e43),frame:mat(0xc3bba8),rail:mat(0x323d40),glass:mat(0x648086,tx.glass,.02,.29),lit:mat(0xe4c393,tx.curtain,.66),lit2:mat(0xe3bc80,tx.curtain,1.04),wood:mat(0xaa9882,tx.wood),grass:mat(0x4c5844),leaf:mat(0x55664a),leaf2:mat(0x6a6f50),white:mat(0xc9c5b8),yellow:mat(0xbda552),lamp:mat(0xffd49b,null,2.2),tyre:mat(0x292a2b),red:mat(0x9b3632,null,.45),steel:mat(0x8e9193),shop:mat(0x6a8177),sign:mat(0x536e85)};
 const walls=[mat(0xd0c2ae,tx.plaster),mat(0xbbb9a8,tx.plaster),mat(0x9a8f81,tx.plaster),mat(0xbdafa5,tx.brick),mat(0xe0c5ae,tx.brick),mat(0xc7c6ba,tx.stone),mat(0xc4b491,tx.plaster),mat(0xb1b5b4,tx.plaster),mat(0xd0b7a9,tx.plaster)];
 const signage=[['ПЕКАРНЯ','#51443a'],['АПТЕКА','#3b5f50'],['ПРОДУКТЫ','#514c41'],['КОФЕ','#4c4a4b'],['ЦВЕТЫ','#53506b'],['АТЕЛЬЕ','#465968']].map(([label,bg])=>{const c=document.createElement('canvas');c.width=512;c.height=96;let g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,96);g.strokeStyle='#d5ccad';g.strokeRect(4,4,504,88);g.font='600 54px Arial';g.fillStyle='#eee4cd';g.textAlign='center';g.textBaseline='middle';g.fillText(label,256,50,465);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.add(t);return mat(0xe4ddca,t,.11,.73);});
 const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,10),fol=new T.IcosahedronGeometry(1,1),plane=new T.PlaneGeometry(1,1);[cube,cyl,fol,plane].forEach(g=>geos.add(g));
 const stem=new T.CylinderGeometry(.07,.16,1,7).rotateZ(.55),stem2=stem.clone().rotateY(Math.PI);geos.add(stem);geos.add(stem2);
 const gable=new T.BufferGeometry();gable.setAttribute('position',new T.Float32BufferAttribute([-.5,0,-.5,.5,0,-.5,0,1,-.5, -.5,0,.5,.5,0,.5,0,1,.5],3));gable.setIndex([0,2,1,3,4,5,0,1,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,4]);gable.computeVertexNormals();geos.add(gable);
 const leafCanvas=document.createElement('canvas');leafCanvas.width=leafCanvas.height=256;const lg=leafCanvas.getContext('2d');for(let i=0;i<1500;i++){const ang=rand()*Math.PI*2,r=Math.sqrt(rand())*115,x=128+Math.cos(ang)*r,y=130+Math.sin(ang)*r*.85;lg.fillStyle=['#435843','#64704b','#4a6342','#79845b','#506343','#627751'][Math.floor(rand()*6)];lg.beginPath();lg.ellipse(x,y,range(1.7,4.7),range(.8,2.4),rand()*6.28,0,6.28);lg.fill();}const leaves=new T.CanvasTexture(leafCanvas);leaves.colorSpace=T.SRGBColorSpace;textures.add(leaves);
 const leafy=fog(new T.MeshStandardMaterial({color:0xc2c3ad,map:leaves,alphaTest:.48,roughness:.96,side:T.DoubleSide}));mats.add(leafy);

 function mesh(g,m,x,s,y,w,d,h,rotation=0){const t=transformed(x,s);const k=g.uuid+'/'+m.uuid;let a=groups.get(k);if(!a){a={g,m,trans:[]};groups.set(k,a);}a.trans.push([t.x,t.s,y,w,d,h,rotation+t.rot]);}
 const box=(m,x,s,y,w,d,h,r=0)=>mesh(cube,M[m]||m,x,s,y,w,d,h,r);
 const tube=(m,x,s,y,w,d,h,r=0)=>mesh(cyl,M[m]||m,x,s,y,w,d,h,r);
 function solid(x,s,w,d){const t=transformed(x,s),c=frame?frame.c:1,sn=frame?frame.sn:0;solids.push({x:t.x,s:t.s,w,d,c,sn});const emit=(x,s)=>{const a=transformed(x,s);proxies.push({x:a.x,s:a.s,radius:.4,village:true});};for(let i=0,n=Math.ceil(w/.8);i<=n;i++){let a=x-w/2+w*i/n;emit(a,s-d/2);emit(a,s+d/2);}for(let i=0,n=Math.ceil(d/.8);i<=n;i++){let a=s-d/2+d*i/n;emit(x-w/2,a);emit(x+w/2,a);}}
 let buildings=0,windows=0,balconies=0,shops=0;
 // Facing direction and tangent in game x,s coordinates.  Textured panel faces are genuine individually recessed bays.
 function facade(cx,cs,len,axis,dir,floors,style,wall,front){const xFace=axis==='x',wallY=floors*3.1+.55,seg=Math.max(3,Math.round(len/2.95)),step=len/seg,faceOffset=0;
 const coords=(u,z)=>xFace?[cx+dir*z,cs+u]:[cx+u,cs+dir*z];
 function piece(m,u,y,w,h,depth=.15,z=0){let [x,s]=coords(u,z);box(m,x,s,y,xFace?depth:w,xFace?w:depth,h);}
 function panel(m,u,y,w,h){let [x,s]=coords(u,0);mesh(plane,m,x,s,y,w,1,h,xFace?dir*Math.PI/2:dir>0?Math.PI:0);}
 // textured material panels create a true inset instead of overlay textures.
 for(let f=0;f<floors;f++){const floorY=.55+f*3.1,doorF=f===0&&front;let high=f===0?2.15:1.55,base=f===0?.34:.86,y=floorY+base+high/2,ww=step*(f===0?.66:.56);
 for(let j=0;j<seg;j++){let u=-len/2+step*(j+.5),entrance=doorF&&j===Math.floor(seg/2),store=doorF&&style%3===0&&!entrance&&(j+style)%3!==1,door=entrance||store,nw=entrance?step*.64:store?step*.76:ww,hh=door?2.45:high,bb=door?0.02:base,yy=floorY+bb+hh/2;
 // Side, header and sill stone panels surround each individual aperture.
 panel(wall,u-(step+nw)/4,floorY+1.55,(step-nw)/2,3.105);
 panel(wall,u+(step+nw)/4,floorY+1.55,(step-nw)/2,3.105);
 if(bb>.05)panel(wall,u,floorY+bb/2,nw,bb+.015);
 if(bb+hh<3.1)panel(wall,u,floorY+(bb+hh+3.1)/2,nw,3.1-bb-hh+.015);
 const win=entrance?'wood':rand()<.08?'lit2':rand()<.28?'lit':'glass';
 piece('dark',u,yy,nw+.12,hh+.14,.12,-.17);piece(win,u,yy,nw-.13,hh-.12,.06,-.105);
 const trim=style%2===0?'trim':'frame';piece(trim,u-nw/2,yy,.085,hh+.17,.13,.06);piece(trim,u+nw/2,yy,.085,hh+.17,.13,.06);piece(trim,u,yy+hh/2,nw+.12,.10,.13,.06);piece(trim,u,yy-hh/2,nw+.17,.11,.24,.1);
 if(!entrance){piece(trim,u,yy,.055,hh,.093,.045);if(f>0)piece(trim,u,yy+.27,nw,.05,.09,.045);}
 if(door){piece('stone',u,floorY-.03,nw+.53,.18,.65,.26);if(store){piece(signage[(style+j)%signage.length],u,floorY+2.71,nw+.30,.32,.28,.21);piece('trim',u,floorY+2.88,nw+.34,.09,.38,.20);shops++;}else{piece('trim',u,floorY+2.73,nw+.4,.13,1.05,.47);piece('lamp',u,floorY+2.64,.25,.08,.28,.4);}}
 if(f>0&&front&&style%3!==1&&((j+f+style)%3===0)){const bw=Math.min(step-.18,nw+.63);piece('stone',u,yy-hh/2-.14,bw,.19,1.13,.53);piece('rail',u,yy-hh/2+.63,bw,.07,.07,1.02);piece('rail',u,yy-hh/2+.09,bw,.05,.05,1.02);for(let k=0;k<5;k++)piece('rail',u-bw/2+k*bw/4,yy-hh/2+.35,.045,.58,.045,1.02);piece('rail',u-bw/2,yy-hh/2+.35,.055,.61,.92,.59);piece('rail',u+bw/2,yy-hh/2+.35,.055,.61,.92,.59);balconies++;}
 if(f>1&&(j+f*3+style)%9===0){piece('steel',u+nw/2+.25,yy-.30,.47,.42,.25,.27);piece('dark',u+nw/2+.25,yy-.30,.36,.33,.06,.43);}
 windows++;
 }
 if(style%2===0||f===0)piece('trim',0,floorY+3.04,len+.12,.115,.22,.11);
 }
 piece('stone',0,.28,len+.05,.56,.27,.005);
 piece('trim',0,wallY,len+.28,.22,.33,.10);piece('stone',0,wallY+.25,len+.60,.18,.56,.20);piece(wall,0,wallY+.49,len,.39,.27,-.015);piece('trim',0,wallY+.71,len+.19,.11,.36,.05);
 for(const u of [-len/2+.30,len/2-.3]){piece('steel',u,wallY/2,.083,wallY,.083,.15);}
 }
 function house(x,s,w,d,floors,style,mainSide){buildings++;const wall=walls[style%walls.length],H=floors*3.1+.55;solid(x,s,w,d);
 // hidden structural core sits behind all apertures, never intersects glass.
 box(wall,x,s,H/2,w-.45,d-.45,H);box('roof',x,s,H+.05,w-.13,d-.13,.15);
 facade(x-w/2,s,d,'x',-1,floors,style,wall,mainSide===-1);facade(x+w/2,s,d,'x',1,floors,style,wall,mainSide===1);
 facade(x,s-d/2,w,'s',-1,floors,style,wall,false);facade(x,s+d/2,w,'s',1,floors,style,wall,false);
 if(style%4===0){mesh(gable,M.roof,x,s,H+.48,w-.25,d-.3,1.58);for(const q of [-1,1]){box('stone',x+q*w*.24,s,H+.85,.86,1.32,.56);}}
 else if(style%4===1){box(wall,x,s,H+.74,w*.82,d*.74,1.04);box('trim',x,s,H+1.30,w*.86,d*.79,.12);}
 else box('roof',x,s,H+.87,w*.39,d*.28,.95);box('stone' ,x+w*.31,s-d*.29,H+1.08,.72,.72,1.15);box('dark',x+w*.31,s-d*.29,H+1.7,.93,.93,.12);}
 // Street furniture, lamp glow, greenery and parked cars (original simple meshes).
 function lamp(x,s,side){let y=6.9;box('stone',x,s,.21,.36,.36,.42);tube('dark',x,s,y/2,.075,.075,y);box('dark',x+side*.66,s,y,1.4,.09,.095);box('dark',x+side*1.35,s,y-.08,.48,.29,.12);box('lamp',x+side*1.35,s,y-.16,.44,.25,.04);const p=transformed(x+side*1.35,s);lamps.push({x:p.x,s:p.s,y:y-.2});solid(x,s,.25,.25);}
 function tree(x,s){const h=range(2.4,3.8),wide=range(.85,1.35),tall=range(1.3,1.9);tube('wood',x,s,h/2,.12,.12,h);for(let n=0;n<4;n++){mesh(n%2?stem:stem2,M.wood,x+(n%2?.28:-.28),s+range(-.3,.3),h*.78,.5,.65,1.5,n*Math.PI/2);}
 for(let i=0;i<8;i++){const ang=i*2.39,rr=range(.45,1.08)*wide,cx=x+Math.sin(ang)*rr,cs=s+Math.cos(ang)*rr,y=h+range(.25,1.45);mesh(fol,M[i%2?'leaf':'leaf2'],cx,cs,y,range(.23,.44)*wide,range(.24,.45)*wide,range(.31,.66)*wide);for(let k=0;k<2;k++)mesh(plane,leafy,cx,cs,y,range(1.5,2.4)*wide,1,tall*range(1.4,1.7),ang+k*Math.PI/2);}solid(x,s,.28,.28);}
 const carColors=[mat(0x3e5365,null,0,.4),mat(0x857a66,null,0,.4),mat(0x8b3e39,null,0,.4),mat(0x6c7776,null,0,.4),mat(0xa6a7a5,null,0,.4)];
 function shell(sections,profile){const v=[],ind=[],n=profile.length;for(const [z,w,bottom,top] of sections){for(const [x,y] of profile)v.push(x*w,bottom+(top-bottom)*y,z);}for(let a=0;a<sections.length-1;a++)for(let j=0;j<n;j++){let b=a*n+j,c=a*n+(j+1)%n;ind.push(b,c,b+n,c,c+n,b+n);}for(let j=1;j<n-1;j++)ind.push(0,j+1,j,(sections.length-1)*n,(sections.length-1)*n+j,(sections.length-1)*n+j+1);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ind);g.computeVertexNormals();geos.add(g);return g;}
 const carBody=shell([[-2.2,.73,.60,.79],[-2.06,.87,.43,.91],[-1.72,.92,.40,.96],[-1.51,.94,.52,.97],[-1.31,.94,.68,.99],[-1.09,.94,.48,.99],[-.84,.93,.35,1.02],[.82,.94,.35,1.02],[1.10,.94,.48,1.01],[1.31,.94,.67,1.00],[1.54,.93,.53,.98],[1.75,.91,.39,.94],[2.07,.85,.43,.90],[2.2,.72,.59,.78]],[[-.83,0],[.83,0],[.99,.23],[1,.68],[.83,.94],[.62,1],[-.62,1],[-.83,.94],[-1,.68],[-.99,.23]]);
 const cabin=shell([[-1.20,.78,.96,1.03],[-.83,.77,1.00,1.32],[-.44,.72,1.02,1.46],[.76,.72,1.02,1.43],[1.23,.75,1.00,1.15],[1.47,.76,1.00,1.03]],[[-1,0],[1,0],[.93,.16],[.73,.90],[.53,1],[-.53,1],[-.73,.90],[-.93,.16]]);
 const carRoof=shell([[-.59,.66,1.405,1.438],[-.43,.68,1.442,1.47],[.73,.68,1.412,1.446],[.91,.62,1.365,1.389]],[[-.85,0],[.85,0],[1,.3],[.84,.85],[.55,1],[-.55,1],[-.84,.85],[-1,.3]]);
 const wheel=new T.CylinderGeometry(1,1,1,20).rotateZ(Math.PI/2);geos.add(wheel);
 function parked(x,s,color){mesh(carBody,color,x,s,0,1,1,1);mesh(cabin,M.glass,x,s,0,1,1,1);mesh(carRoof,color,x,s,0,1,1,1);for(const a of [-1,1]){box(color,x+a*.71,s-.27,1.24,.05,.10,.41);box(color,x+a*.86,s-.55,1.08,.22,.19,.12);box('white',x+a*.57,s-2.09,.78,.40,.13,.13);box('red',x+a*.57,s+2.10,.78,.40,.12,.13);for(const b of [-1,1]){mesh(wheel,M.tyre,x+a*.86,s+b*1.31,.34,.23,.34,.34);mesh(wheel,M.steel,x+a*.988,s+b*1.31,.34,.03,.22,.22);}}box('dark',x,s-2.12,.62,.86,.10,.12);box('white',x,s+2.21,.69,.52,.03,.13);solid(x,s,1.83,4.4);}

 const roadSign=(kind)=>{const c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d');if(kind===0){g.fillStyle='#33678d';g.fillRect(4,4,120,120);g.fillStyle='#e7e5d7';g.beginPath();g.moveTo(64,12);g.lineTo(112,111);g.lineTo(16,111);g.closePath();g.fill();g.fillStyle='#334351';g.beginPath();g.arc(64,41,9,0,Math.PI*2);g.fill();g.lineWidth=7;g.strokeStyle='#334351';g.beginPath();g.moveTo(63,52);g.lineTo(62,76);g.lineTo(48,96);g.moveTo(62,76);g.lineTo(77,98);g.moveTo(63,56);g.lineTo(44,68);g.moveTo(63,56);g.lineTo(81,64);g.stroke();}else{g.fillStyle='#a64c38';g.beginPath();g.arc(64,64,61,0,Math.PI*2);g.fill();g.fillStyle='#ece8d9';g.beginPath();g.arc(64,64,49,0,Math.PI*2);g.fill();g.fillStyle='#272a28';g.textAlign='center';g.textBaseline='middle';g.font='600 62px Arial';g.fillText('40',64,68);}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.add(t);const m=fog(new T.MeshStandardMaterial({map:t,color:0xdfdbcb,transparent:true,alphaTest:.5,side:T.DoubleSide,roughness:.7,emissive:0xaaaaaa,emissiveIntensity:.07}));mats.add(m);return m;};
 const signMat=[roadSign(0),roadSign(1)];
 const gc=document.createElement('canvas');gc.width=gc.height=128;let g=gc.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(255,209,139,.23)');grad.addColorStop(.4,'rgba(255,189,118,.09)');grad.addColorStop(1,'rgba(255,169,94,0)');g.fillStyle=grad;g.fillRect(0,0,128,128);
 const gt=new T.CanvasTexture(gc);gt.colorSpace=T.SRGBColorSpace;textures.add(gt);const glow=new T.MeshBasicMaterial({map:gt,transparent:true,opacity:.75,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,blending:T.AdditiveBlending});mats.add(glow);
 const lights=Array.from({length:4},()=>new T.PointLight(0xffd6a4,125,22,2));lights.forEach(l=>root.add(l));
 function buildChunk(id){
   currentChunk={id,root:new T.Group(),geo:[],meshes:[],solids:[],proxies:[],lamps:[],stats:{},hash:0};currentChunk.root.name='Проспект · участок '+id;root.add(currentChunk.root);
   groups=new Map();solids=[];proxies=[];lamps=[];frame=null;buildings=windows=balconies=shops=0;
   // Same chunk seed for every player in a room irrespective of generation order.
   seed=(Math.imul(id,0x9e3779b1)^Math.imul(Number(routeSeed)||225501,0x85ebca77)^225501)|0;
   const start=id*CHUNK,end=start+CHUNK,stripGroups=new Map();
   function strip(m,a,b,l,r,y,tile=4){if(b<=a)return;let mat=M[m]||m,g=stripGroups.get(mat.uuid);if(!g){g={mat,p:[],uv:[],ind:[]};stripGroups.set(mat.uuid,g);}const n=Math.max(1,Math.ceil((b-a)/1.3)),v=g.p.length/3;for(let i=0;i<=n;i++){const s=a+(b-a)*i/n,x=roadX(s);g.p.push(x+l,y,-s,x+r,y,-s);g.uv.push(l/tile,s/tile,r/tile,s/tile);}for(let i=0;i<n;i++){const j=v+i*2;g.ind.push(j,j+1,j+2,j+1,j+3,j+2);}}
   // Curved strip meshes meet exactly at chunk boundaries; no grid roads.
   strip('grass',start,end,-62,62,-.13,7);strip('asphalt',start,end,-width,width,.005,7);
   for(const side of [-1,1]){const L=side<0?-10.10:width,R=side<0?-width:10.10;strip('pave',start,end,L,R,.065,3.2);
     strip('stone',start,end,side>0?width:-(width+.13),side>0?width+.13:-width,.085,0.9);
     const p0=side<0?-7.15:width+.13,p1=side<0?-(width+.13):7.15;strip('asphalt',start,end,p0,p1,.07,5);}
   for(let s=Math.floor(start/7)*7;s<end;s+=7){strip('white',Math.max(start,s),Math.min(end,s+2.6),-.06,.06,.024,1.4);
     for(const side of [-1,1]){strip('white',Math.max(start,s),Math.min(end,s+6.6),side>0?width-.16:-(width-.06),side>0?width-.06:-(width-.16),.026,1.2);
      strip('white',Math.max(start,s+.8),Math.min(end,s+.88),side>0?width+.23:-7.05,side>0?7.05:-(width+.23),.082,1.1);}}
   // Occasional crosswalk and a local driveway, no cross-grid. Pavement continues through gaps.
   if(id%3===0){const s=start+32;for(let i=0;i<12;i++){let x=-4.5+i*.82;strip('white',s-1.6,s+1.6,x,x+.46,.027,1.2);}for(const side of [-1,1]){orient(s-side*5);const x=side*8.15;tube('steel',x,0,1.16,.045,.045,2.32);mesh(plane,signMat[0],x,0,2.32,.62,1,.62,side>0?Math.PI:0);}frame=null;}
   // Buildings are tangent to a curved road, placed with physical clearance at all corners.
   for(const side of [-1,1]){let pos=start+1.8;
      while(pos<end-13){let d=Math.min(end-pos-1.2,range(15,22)),w=range(12,16),s=pos+d/2;orient(s);
      // Road strips are world-x offsets. Use true normal clearance and check curved corner separation.
      let lateral=side*(11+w/2+range(.4,1.5));for(let pass=0;pass<2;pass++){let lack=0;for(const dx of [-w/2,w/2])for(const ds of [-d/2,d/2]){const p=transformed(lateral+dx,ds);lack=Math.max(lack,10.45-side*(p.x-roadX(p.s)));}lateral+=side*Math.max(0,lack+.15)/Math.max(.7,frame.c);}
      const courtyard=id!==0&&(Math.abs(id)+side)%5===0&&pos===start+1.8;
      if(courtyard){for(let i=0;i<2;i++)tree(lateral+side*1.6,(i-.5)*d*.45);box('stone',lateral+side*w*.43,0,.4,.18,d-.6,.8);solid(lateral+side*w*.43,0,.18,d-.6);}
      else{const style=id===0&&pos===start+1.8?(side===-1?3:6):Math.floor(rand()*walls.length);const curvature=(Math.atan(roadSlope(s+d/2))-Math.atan(roadSlope(s-d/2)))/d;const length=(d-.85)*Math.max(.67,1-Math.max(0,side*curvature)*Math.abs(lateral)*.9);house(lateral,0,w,length,3+Math.floor(rand()*4),style,-side);}
      pos+=d+range(2.5,4.7);}
      for(let s=start+8+(side>0?9:0);s<end;s+=29){orient(s);lamp(side*8.05,0,-side);}
      for(let s=start+16+(side>0?5:0);s<end-5;s+=22){orient(s);tree(side*9.15,0);}
      for(let s=start+7;s<end-4;s+=8.7){if(rand()<.38){orient(s);parked(side*6.15,0,pick(carColors));}}
      for(let s=start+23;s<end-4;s+=35){orient(s);const x=side*8.65;box('wood',x,0,.51,.63,1.75,.10);box('rail',x+side*.25,0,.85,.10,1.75,.48);for(const d of [-1,1])box('dark',x,d*.6,.24,.11,.12,.48);}
   }
   frame=null;
   for(const g of stripGroups.values()){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));geo.setIndex(g.ind);geo.computeVertexNormals();geo.computeBoundingSphere();currentChunk.geo.push(geo);const m=new T.Mesh(geo,g.mat);m.receiveShadow=true;currentChunk.root.add(m);}
   let instances=0;for(const a of groups.values()){const m=new T.InstancedMesh(a.g,a.m,a.trans.length);m.name='Проспект · детали квартала';instances+=a.trans.length;for(let i=0;i<a.trans.length;i++){const [x,s,y,w,d,h,r]=a.trans[i];tmp.position.set(x,y,-s);tmp.scale.set(w,h,d);tmp.rotation.set(0,r,0);tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix);}m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.receiveShadow=true;currentChunk.root.add(m);currentChunk.meshes.push(m);}
   groups.clear();
   for(const p of lamps){const o=new T.Mesh(plane,glow);o.position.set(p.x,.057,-p.s);o.rotation.x=-Math.PI/2;o.scale.set(10,16,1);currentChunk.root.add(o);}
   let hash=2166136261;for(const q of solids){hash=Math.imul(hash^Math.round(q.x*100),16777619);hash=Math.imul(hash^Math.round(q.s*100),16777619);hash=Math.imul(hash^Math.round(q.w*100),16777619);}
   Object.assign(currentChunk,{solids,proxies,lamps,hash:hash>>>0,stats:{buildings,windows,balconies,shops,instances}});chunks.set(id,currentChunk);return currentChunk;
 }
 function drop(id){const c=chunks.get(id);if(!c)return;c.root.removeFromParent();c.meshes.forEach(m=>m.dispose());c.geo.forEach(g=>g.dispose());chunks.delete(id);}
 let last=null;
 function ensure(s){if(!Number.isFinite(s))return;const id=chunk(s);if(id===last)return;last=id;
   const min=id-3,max=id+4;for(const key of chunks.keys())if(key<min||key>max)drop(key);for(let key=min;key<=max;key++)if(!chunks.has(key))buildChunk(key);
   villageBins.clear();for(const c of chunks.values())for(const p of c.proxies){const r=2.6+p.radius;for(let j=Math.floor((p.s-r)/8);j<=Math.floor((p.s+r)/8);j++){if(!villageBins.has(j))villageBins.set(j,[]);villageBins.get(j).push(p);}}
   revision++;
 }
 function road(t,s,camera){ensure(s);const x=camera?.position?.x??roadX(s);const near=[];for(const c of chunks.values()){c.root.visible=Math.abs(c.id*CHUNK+CHUNK/2-s)<290;for(const p of c.lamps)near.push([p,Math.hypot(p.s-s,p.x-x)]);}near.sort((a,b)=>a[1]-b[1]);lights.forEach((l,i)=>{const a=near[i];if(a){l.position.set(a[0].x,a[0].y,-a[0].s);l.intensity=a[1]<55?125:0;}else l.intensity=0;});}
 road.ensure=ensure;road.rebase=()=>{};road.wind=()=>{};road.surface=(s,off)=>({height:0,worldHeight:0,rut:0,edge:width+(Math.abs(off)<7.15?2.05:0)});road.visible=()=>0;
 const forest=()=>{};forest.ensure=ensure;forest.renderRear=(r,c)=>r.render(world,c);forest.renderFront=(r,c)=>r.render(world,c);
 function blocked(x,s,r=.28){for(const c of chunks.values()){if(Math.abs(c.id*CHUNK+CHUNK/2-s)>CHUNK*1.7)continue;for(const p of c.solids){const dx=x-p.x,ds=s-p.s,u=p.c*dx-p.sn*ds,v=p.sn*dx+p.c*ds;if(Math.abs(u)<p.w/2+r&&Math.abs(v)<p.d/2+r)return true;}}return false;}
 function snapshot(){let a={name:'Городской проспект',endless:true,houses:[],villages:[],chunks:[],revision,buildings:0,windows:0,balconies:0,shops:0,instances:0,collisionProxies:0,lamps:0,textures:textures.size};for(const c of chunks.values()){for(const k of Object.keys(c.stats))a[k]+=c.stats[k];a.collisionProxies+=c.proxies.length;a.lamps+=c.lamps.length;a.chunks.push({id:c.id,hash:c.hash,buildings:c.stats.buildings,visible:c.root.visible});}return a;}
 function dispose(){for(const id of [...chunks.keys()])drop(id);root.removeFromParent();geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());villageBins.clear();}
 ensure(0);
 // Diagnostic samples use the exact game route, not a second approximate path.
 const diagnostics=(ss)=>ss.map(s=>({s,x:roadX(s),slope:roadSlope(s)}));
 return {road,forest,village:{update:ensure,snapshot,blocked,get revision(){return revision},batches:[],dispose(){}},snapshot,dispose,diagnostics};
}
window.sl225Street=Object.freeze({width,CHUNK,create});
})();
