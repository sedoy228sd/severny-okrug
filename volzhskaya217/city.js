/* Volzhskaya Sloboda — source GLB retained, exact vertex compaction, spatial tree instancing. */
(()=>{"use strict";
const ROOT='./volzhskaya217/', SHIFT_X=-21, SHIFT_Z=-450, SPAWN=465;
const files={"map":["map.00.gzpart","map.01.gzpart","map.02.gzpart","map.03.gzpart","map.04.gzpart","map.05.gzpart","map.06.gzpart","map.07.gzpart","map.08.gzpart","map.09.gzpart","map.10.gzpart"],"grid":["grid.00.gzpart"]};
const expected={map:"e99a28af7141f12d0ab3b69d02f1ad30851de42a8892d63e81e7f74de6a4a955",grid:"ce4c1ec771fffe1e064db626f1af519b53d1ad42e5c50f4bd3331c95fdd7d9ec"}; // filled by packer
async function binary(parts,signal,hash){
 const chunks=await Promise.all(parts.map(async name=>{const r=await fetch(ROOT+name,{signal});if(!r.ok)throw Error('HTTP '+r.status+' '+name);return r.arrayBuffer()}));
 const stream=new ReadableStream({
  pull(controller){
   if(signal.aborted)return controller.error(signal.reason||Error('Отменено'));
   if(!chunks.length)return controller.close();
   controller.enqueue(new Uint8Array(chunks.shift()));
  }
 }).pipeThrough(new DecompressionStream('gzip'));
 const b=await new Response(stream).arrayBuffer();const actual=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("");if(actual!==hash)throw Error("Повреждён файл карты");return b;
}
function grid(buffer){
 const h=new DataView(buffer);const x0=h.getFloat32(0,true),z0=h.getFloat32(4,true),step=h.getFloat32(8,true),w=h.getUint32(16,true),ht=h.getUint32(20,true),values=new Uint8Array(buffer,24);
 if(values.length!==w*ht*3)throw Error('Неверная сетка карты');
 function sample(x,s,k){
  const u=(x-SHIFT_X-x0)/step,v=(-s-SHIFT_Z-z0)/step;
  const i=Math.round(u),j=Math.round(v);if(i<0||j<0||i>=w||j>=ht)return k===1?255:0;
  return values[(j*w+i)*3+k];
 }
 return {blocked:(x,s,r=.28)=>sample(x,s,0)/16<r+.25,road:(x,s)=>sample(x,s,1)/16-.35,height:(x,s)=>sample(x,s,2)/100};
}
async function deserialize(T,buffer,signal){
 const dv=new DataView(buffer);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength)throw Error('Неверный GLB');
 const jsLen=dv.getUint32(12,true),d=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsLen))),bin=28+jsLen;
 const imgs=await Promise.all(d.images.map(async a=>{const v=d.bufferViews[a.bufferView];return createImageBitmap(new Blob([new Uint8Array(buffer,bin+(v.byteOffset||0),v.byteLength)],{type:a.mimeType}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})}));
 if(signal.aborted){imgs.forEach(b=>b.close());throw Error('Отменено')}
 const textures=d.textures.map((a,i)=>{const tex=new T.Texture(imgs[a.source]);tex.name=d.images[a.source].name||'city'+i;tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;});
 const factor=(m,k,f)=>Number.isFinite(m[k])?m[k]:f;
 const materials=d.materials.map(a=>{const p=a.pbrMetallicRoughness||{},color=p.baseColorFactor||[1,1,1,1],map=p.baseColorTexture?textures[p.baseColorTexture.index]:null,normalMap=a.normalTexture?textures[a.normalTexture.index]:null;if(map)map.colorSpace=T.SRGBColorSpace;
 const m=new T.MeshStandardMaterial({name:a.name,vertexColors:true,color:new T.Color().setRGB(color[0],color[1],color[2]),opacity:color[3],map,normalMap,side:a.doubleSided?T.DoubleSide:T.FrontSide,metalness:factor(p,'metallicFactor',1),roughness:factor(p,'roughnessFactor',1),alphaTest:a.alphaMode==='MASK'?factor(a,'alphaCutoff',.5):0,transparent:a.alphaMode==='BLEND'});
 if(a.normalTexture?.scale!==undefined)m.normalScale.setScalar(a.normalTexture.scale);return m;});
 const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array};
 function attr(i){const a=d.accessors[i],v=d.bufferViews[a.bufferView],n=sizes[a.type],C=types[a.componentType];if(v.byteStride)throw Error('Unexpected interleaved buffer');return new T.BufferAttribute(new C(buffer,bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*n),n,!!a.normalized)}
 const key={POSITION:'position',NORMAL:'normal',COLOR_0:'color',TEXCOORD_0:'uv',TANGENT:'tangent'};
 const meshes=d.meshes.map(m=>m.primitives.map(p=>{const g=new T.BufferGeometry();for(const [k,v] of Object.entries(p.attributes))if(key[k])g.setAttribute(key[k],attr(v));if(p.indices!==undefined)g.setIndex(attr(p.indices));const a=d.accessors[p.attributes.POSITION];g.boundingBox=new T.Box3(new T.Vector3(...a.min),new T.Vector3(...a.max));g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());return [g,materials[p.material]];}));
 const root=new T.Group();root.name='Волжская слобода';root.position.set(SHIFT_X,0,SHIFT_Z);
 const counts=new Map();for(const n of d.nodes)counts.set(n.mesh,(counts.get(n.mesh)||0)+1);
 const tmp=new T.Object3D(),batches=new Map();let instances=0;
 function matrix(n){tmp.position.fromArray(n.translation||[0,0,0]);tmp.quaternion.fromArray(n.rotation||[0,0,0,1]);tmp.scale.fromArray(n.scale||[1,1,1]);if(n.matrix){tmp.matrix.fromArray(n.matrix);return tmp.matrix;}tmp.updateMatrix();return tmp.matrix}
 for(const i of d.scenes[d.scene||0].nodes){const n=d.nodes[i];if(n.mesh===undefined)continue;const mat=matrix(n);if(counts.get(n.mesh)>1){const p=n.translation||[0,0,0],id=n.mesh+'|'+Math.floor(p[0]/64)+'|'+Math.floor(p[2]/64);let batch=batches.get(id);if(!batch)batches.set(id,batch={mesh:n.mesh,transforms:[]});batch.transforms.push(mat.clone());instances++;}else for(const [g,m] of meshes[n.mesh]){const o=new T.Mesh(g,m);o.name=n.name;o.matrixAutoUpdate=false;o.matrix.copy(mat);o.receiveShadow=true;root.add(o)}}
 for(const {mesh,transforms} of batches.values())for(const [g,m] of meshes[mesh]){const o=new T.InstancedMesh(g,m,transforms.length);for(let i=0;i<transforms.length;i++)o.setMatrixAt(i,transforms[i]);o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();o.receiveShadow=true;root.add(o);}
 let disposed=false;return {root,stats:{nodes:d.nodes.length,instances,batches:batches.size,meshes:meshes.length,geometries:meshes.reduce((n,k)=>n+k.length,0),drawObjects:root.children.length},dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const p of meshes)for(const [g] of p)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();imgs.forEach(b=>b.close());root.clear();}};
}
function create(T,world){
 const ctl=new AbortController();let map=null,data=null,error=null,closed=false,readyFlag=false;
 const panel=document.createElement('div');panel.id='sl217Loading';panel.style.cssText='position:fixed;inset:0;z-index:2147483640;background:#111b24;display:grid;place-items:center;color:#fff;text-align:center;font:600 16px system-ui;padding:20px';panel.innerHTML='<div><h2>Волжская слобода</h2><p>Загружаем город и коллизии…</p><p style="font-size:13px;font-weight:400;color:#b1c2ce">Первая загрузка может занять чуть больше времени.</p></div>';document.body.append(panel);
 const ready=Promise.all([binary(files.map,ctl.signal,expected.map),binary(files.grid,ctl.signal,expected.grid)]).then(async([g,b])=>{if(closed)return;data=grid(b);map=await deserialize(T,g,ctl.signal);if(closed){map.dispose();return;}world.add(map.root);world.updateMatrixWorld(true);panel.querySelector("p").textContent="Подготавливаем графику города…";await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(closed)return;readyFlag=true;panel.remove();window.isReady=true;return map.stats;}).catch(e=>{if(closed)return;error=String(e);panel.innerHTML='<div><h2>Не удалось загрузить город</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button style="padding:10px 24px;border-radius:8px">Повторить</button></div>';panel.querySelector('button').onclick=()=>location.reload();console.error('FIX217 map',e);});
 const blocked=(x,s,r)=>!data||data.blocked(x,s,r),roadDistance=(x,s)=>data?data.road(x,s):0,height=(x,s)=>data?data.height(x,s):0;
 const road=()=>{};road.ensure=road.rebase=road.wind=()=>{};road.surface=(s,off)=>({height:height(off-6,s),worldHeight:height(off-6,s),rut:0,edge:Math.abs(off)-roadDistance(off-6,s)});road.visible=()=>0;
 const forest=()=>{};forest.ensure=()=>{};forest.renderRear=forest.renderFront=(r,c)=>r.render(world,c);
 const snapshot=()=>({name:'Волжская слобода',ready:readyFlag,error,spawn:{x:-6,s:SPAWN},bounds:{left:-741,right:719,bottom:0,top:930},houses:[],villages:[],...map?.stats});
 function hullBlocked(x,s,c,p){const si=Math.sin(c.body),co=Math.cos(c.body),w=p.halfW||.85,tail=p.tail||2,nose=p.nose||2;if(!blocked(x,s,Math.hypot(w,Math.max(tail,nose))+.35))return false;for(const dx of [-w,0,w])for(let j=0;j<=Math.ceil((tail+nose)/.7);j++){const dz=-tail+(tail+nose)*j/Math.ceil((tail+nose)/.7);if(blocked(x+co*dx+si*dz,s-si*dx+co*dz,.3))return true;}return false;}
 return {ready,get loaded(){return readyFlag},road,forest,blocked,roadDistance,height,hullBlocked,snapshot,village:{update(){},snapshot,blocked,revision:0,batches:[],dispose(){}},dispose(){if(closed)return;closed=true;readyFlag=false;ctl.abort();panel.remove();map?.dispose();map=data=null;}};
}
window.sl217City={create,spawn:SPAWN,x0:SHIFT_X,z0:SHIFT_Z};
})();
