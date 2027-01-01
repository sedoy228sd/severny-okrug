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
function addDetails(T,root,meshes,shrubs,terrain){
 // One vertex-coloured mesh per sector, shared by flowers, river markers and boats.
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const sectors=new Map(),color=new T.Color();
 let part,seed=219,planters=0;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 // Local texture for the walkway only. Other Trim surfaces share the original material.
 const [walk,trim]=meshes[6][0],vertices=walk.attributes.position;
 const uv=new Float32Array(vertices.count*2),pixels=new Uint8Array(256*256*4);
 for(let i=0;i<vertices.count;i++){
  uv[i*2]=vertices.getX(i)/3.2;uv[i*2+1]=vertices.getZ(i)/3.2;
 }
 walk.setAttribute('uv',new T.BufferAttribute(uv,2));
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const row=y>>5,col=(x+32*(row%2))%256,edge=Math.min(col%64,y%32);
  const shade=edge===0?144:edge===1?250:222+12*Math.sin(row*17+(col>>6)*23)+random()*16;
  const k=(y*256+x)*4;
  pixels[k]=pixels[k+1]=pixels[k+2]=shade;pixels[k+3]=255;
 }
 const tiles=new T.DataTexture(pixels,256,256);
 tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.generateMipmaps=true;
 tiles.magFilter=T.LinearFilter;tiles.minFilter=T.LinearMipmapLinearFilter;tiles.needsUpdate=true;
 const paving=trim.clone();paving.map=tiles;
 root.children.find(o=>o.geometry===walk).material=paving;
 function sector(x,z){
  const key=Math.floor(x/160)+'|'+Math.floor(z/160);
  if(!sectors.has(key))sectors.set(key,{positions:[],colors:[]});
  part=sectors.get(key);
 }
 function tri(a,b,c,paint){
  part.positions.push(...a,...b,...c);color.setHex(paint);
  for(let i=0;i<3;i++)part.colors.push(color.r,color.g,color.b);
 }
 function quad(a,b,c,d,paint){tri(a,b,c,paint);tri(a,c,d,paint)}
 function ring(x,y,z,r,n=8){
  return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y,z+r*Math.sin(i*2*Math.PI/n)]);
 }
 function sides(low,high,paint){
  for(let i=0;i<low.length;i++){const j=(i+1)%low.length;quad(low[i],low[j],high[j],high[i],paint)}
 }
 function cap(row,paint){for(let j=2;j<row.length;j++)tri(row[0],row[j-1],row[j],paint)}
 function bloom(x,y,z,size,paint){
  const r=ring(x,y,z,size,5);
  for(let i=0;i<5;i++)tri(r[i],r[(i+1)%5],[x,y+size*.65,z],paint);
 }
 const petals=[0xffdd72,0xfff5da,0xf56a54,0xcbb1ff];
 // The promenade's wood mesh has seven 24-vertex slats per bench.
 const slats=meshes[121][0][0].attributes.position;
 for(let i=24;i<slats.count;i+=7*24){
  const x=slats.getX(i),z=slats.getZ(i),dx=slats.getX(i+1)-x,dz=slats.getZ(i+1)-z;
  for(const f of [1.36,-.36]){
   const px=x+dx*f,pz=z+dz*f;
   if(terrain.blocked(px+SHIFT_X,-pz-SHIFT_Z,.4))continue;
   sector(px,pz);planters++;
   cap(ring(px,.054,pz,.4),0x655344);
   const lip=ring(px,.61,pz,.44);
   sides(ring(px,.045,pz,.31),lip,0x99513a);
   sides(lip,ring(px,.69,pz,.445),0xd69566);cap(ring(px,.69,pz,.445),0x453327);
   for(let k=0;k<22;k++){
    const angle=2.4*k,r=.37*Math.sqrt(k/22),a=px+r*Math.cos(angle),b=pz+r*Math.sin(angle);
    const y=.91+random()*.12-r*.42;
    tri([a-.04,.67,b],[a+.04,.67,b],[a,y,b],0x39593a);
    bloom(a,y-.065,b,.155,k%2?0x497339:0x78963f);
    bloom(a,y,b,.097,petals[(planters+k%2)%4]);
   }
   break;
  }
 }
 // Match each lamp head with its 32 base vertices in the boulevard mesh.
 const poles=meshes[7][0][0].attributes.position,lamps=meshes[8][0][0].attributes.position;
 let banners=0,base=0;
 for(let i=0;i<lamps.count;i+=24){
  let x=0,z=0;
  for(let n=0;n<32&&base<poles.count;base++){
   if(poles.getY(base)!==0)continue;
   x+=poles.getX(base)/32;z+=poles.getZ(base)/32;n++;
  }
  if(i%48)continue;
  const dx=((lamps.getX(i)+lamps.getX(i+4))/2-x)/1.4;
  const dz=((lamps.getZ(i)+lamps.getZ(i+4))/2-z)/1.4;
  if(Math.abs(Math.hypot(dx,dz)-1)>.01)continue;
  sector(x,z);
  const cloth=banners++%2?0x176979:0xac4632;
  const point=(u,y,v=0)=>[x+dx*u-dz*v,y,z+dz*u+dx*v];
  const strip=(l,r,top,bottom,paint,v=0)=>quad(point(l,top,v),point(r,top,v),point(r,bottom,v),point(l,bottom,v),paint);
  strip(.02,1.17,5.32,5.26,0x393839);
  strip(.16,1.1,5.26,3.76,cloth);
  tri(point(.16,3.76),point(1.1,3.76),point(.63,3.51),cloth);
  for(const v of [-.009,.009]){
   strip(.16,1.1,5.19,5.14,0xf4ce76,v);
   for(let k=0;k<12;k++){
    const sun=a=>point(.63+.234*Math.cos(a),4.67+.234*Math.sin(a),v);
    tri(point(.63,4.67,v),sun(k*Math.PI/6),sun((k+1)*Math.PI/6),0xffcf64);
   }
   for(const h of [4.22,4.05]){
    const wave=(u,y)=>point(.17+.92*u,h+y+.047*Math.sin(u*Math.PI*2),v);
    for(let k=0;k<8;k++)quad(wave(k/8,0),wave((k+1)/8,0),wave((k+1)/8,.065),wave(k/8,.065),0xfff5d6);
   }
  }
 }
 // The water surface in this GLB is at y=-2.
 const boats=[[-414,30,.68],[-357,101,-.2],[-285,133,.35],[-242,188,-.34],[-132,184,.16],[-15,239,-.6],[53,232,.36],[100,245,-.4],[179,218,.72],[261,157,.24],[326,112,-.45],[395,51,.92],[450,-17,.16]];
 boats.forEach(([x,z,angle],i)=>{
  sector(x,z);
  const paint=[0xb54232,0x2c7399,0x25847d,0xe0a14f][i%4];
  const at=(a,y,b=0)=>[x+a*Math.cos(angle)-b*Math.sin(angle),y-2,z+a*Math.sin(angle)+b*Math.cos(angle)];
  const hull=(y,s)=>[[-3,-1],[.7,-1.22],[2.6,-.72],[3.9,0],[2.6,.72],[.7,1.22],[-3,1]].map(([a,b])=>at(a*s,y,b*s));
  sides(hull(-.22,.8),hull(.64,1),paint);sides(hull(.64,1),hull(.82,1),0xfff4d7);
  cap(hull(.82,1),0xbd8957);
  sides(ring(x,-1.18,z,.072,5),ring(x,6.6,z,.045,5),0x504c44);
  const tip=at(-.08,8.3),foot=at(-.08,1.55),end=at(-3.12,1.65),middle=at(-.95,4,.36);
  tri(tip,foot,middle,0xfff9e6);tri(middle,foot,end,0xf3eee1);tri(tip,middle,end,0xfff9e6);
  tri(at(.15,7.1),at(.15,1.4),at(3.42,1.24),0xfff3d8);
  tri(at(.15,1.4),at(.15,1.05),at(3.42,1.24),paint);
  tri(at(0,8.6),at(-1.18,8.36),at(0,8.08),paint);
  for(const offset of [-8,8]){
   const [a,,b]=at(offset,0,4);
   sides(ring(a,-2.12,b,.38),ring(a,-1.52,b,.23),0xff562e);
   sides(ring(a,-1.52,b,.23),ring(a,-1.39,b,.19),0xfff9ea);
   bloom(a,-1.39,b,.2,0xff562e);
  }
 });
 for(const [x,z] of shrubs){
  sector(x,z);
  const paint=petals[Math.floor(random()*4)];
  for(let i=0;i<24;i++){
   const angle=i*2.4,r=.48+.62*random(),a=x+Math.cos(angle)*r,b=z+Math.sin(angle)*r;
   const h=.16+random()*.27;
   for(let j=-1;j<=1;j++){
    const c=Math.cos(angle+j),s=Math.sin(angle+j);
    tri([a-.055*c,0,b-.055*s],[a+.055*c,0,b+.055*s],[a+s*.14,h,b-c*.14],j?0x758337:0x9c9f50);
   }
   if(i%4===0){tri([a-.018,0,b],[a+.018,0,b],[a,h,b],0x59732e);bloom(a,h-.02,b,.064,paint)}
  }
 }
 const objects=[];
 for(const {positions,colors} of sectors.values()){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(positions),3));
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(colors),3));
  g.computeVertexNormals();
  const o=new T.Mesh(g,material);o.name='Волга · детали';root.add(o);objects.push(o);
 }
 return {stats:{banners,boats:boats.length,planters,tufts:shrubs.length*24},dispose(){for(const o of objects)o.geometry.dispose();material.dispose();tiles.dispose();paving.dispose()}};
}
async function deserialize(T,buffer,signal,terrain){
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
 // Local X/Z on leafy_grass, filtered against the collision grid and street/river triangles (1.35 m margin).
 const shrubsXZ=[
  [-305,-292.8],[-306,-289.4],[-306.4,-290.5],[-206.7,-296.4],[-204.1,-293.6],[-207.2,-296.4],[-331.3,-283],[-332.9,-280.3],[-334.4,-283.7],[-383.8,-274.9],
  [-385.2,-278.2],[-362.3,-278],[-360.9,-277.9],[-364.1,-275.7],[-205.9,-289.4],[-203.6,-290],[-404.2,-263.8],[-404.2,-266],[-404.2,-264.4],[-499.8,-250],
  [-500.6,-250.2],[-430.4,-255.2],[-431.1,-255.3],[-429.9,-252.1],[-485.3,-238.1],[-486.7,-236.7],[-484.4,-239.4],[-419,-251.1],[-420.5,-250.4],[-417.2,-250.6],
  [-331.8,-258.3],[-460.1,-232.4],[-457.8,-231],[-456.9,-232.2],[-355.8,-246.3],[-353.9,-246.2],[-355,-243.2],[-304.6,-252.3],[-303,-253.4],[-305.8,-252.1],
  [-270.5,-254.9],[-271.8,-255.9],[-273.2,-255],[-312.5,-244.7],[-381.2,-222.9],[-381.1,-224.9],[-382.6,-224.8],[-170.2,-268],[-172.2,-269.3],[-172.5,-267.4],
  [-295,-238.4],[-294.5,-238.4],[-294.6,-237.5],[-291.2,-237.2],[-291.1,-235.6],[-290.9,-238.3],[-404.2,-204.8],[-406.8,-204.5],[-406.2,-203.8],[-315.3,-220.1],
  [-317.4,-221.3],[-318.3,-220.6],[-433,-188.8],[-433.3,-189.6],[-435.4,-188.5],[-436.4,-181.7],[-436.6,-181.8],[-435.7,-180.4],[-472.4,-165.7],[-473.2,-165.8],
  [-472.8,-168.1],[-208.4,-243],[-210.2,-242.7],[-208.3,-245.5],[-324,-202.2],[-323.4,-200.2],[-323.9,-202.3],[-468.6,-143.9],[-469.1,-143.5],[-468.2,-145.1],
  [-297.2,-200.6],[-299.1,-202.3],[-300.1,-199.9],[-434.7,-145.9],[-432.4,-142.9],[-432.2,-144.9],[-146.1,-253.3],[-146.8,-255],[-146.5,-255.8],[-153.5,-249.2],
  [-151.5,-251.8],[-67.9,-281.5],[-65.9,-283],[-69.1,-282],[-295.3,-190.9],[-295.3,-188.3],[-295.1,-189.2],[-395.8,-143.5],[-396.7,-143.4],[-398.2,-144.6],
  [-186,-198.2],[-187.4,-197.1],[-80.1,-259.5],[-82.9,-258.3],[-79.7,-258.8],[-312.3,-103],[-253.9,-141.4],[-252,-141.9],[-291.6,-107],[-289.1,-106.4],
  [-290.7,-108.3],[-233.1,-145.8],[-233.5,-145.7],[-231.9,-145.5],[-332.4,-61.7],[-331.5,-61.6],[-330.7,-62.8],[-169.5,-176.1],[-94.6,-220.2],[-96.5,-217.7],
  [-93.8,-220.2],[-316.2,4.8],[-87.5,-217.9],[-90.6,-217.4],[-89.1,-220.8],[-258.8,-39.1],[-258.9,-40.1],[-259.8,-41.7],[-188.4,-100.8],[-186.5,-101.9],
  [-189,-103.3],[-294.8,12.8],[-291.9,14.6],[-294.3,14.6],[-173,-106.2],[-172.6,-105.2],[-170.7,-104],[-64.6,-227.5],[-63.8,-228.2],[-64.6,-228.4],
  [-252.2,23.2],[-251.3,20.2],[-249.1,23.2],[-218.1,-11.3],[-218.4,-9.4],[-218.4,-10.9],[-255.1,42.5],[-252.7,39.3],[-256.4,40.3],[-233.4,22.5],
  [-235,20.9],[-234.6,21],[-278.4,97.9],[-278.7,98.8],[-277.1,96.3],[-207.2,-5.1],[-205.3,-3.8],[-206.7,-4],[-135,-104.5],[-46.8,-235.5],
  [-46.4,-235.6],[-48,-234.9],[-229.1,63.6],[-231.5,66],[-229.8,65.3],[-247.7,106.9],[-248.6,105.1],[-24.7,-260.4],[-22.3,-261.6],[-22.9,-263],
  [-201.6,132.7],[-122,-16.9],[-122.5,-16.8],[-123.4,-17.4],[-124.9,19.5],[-126.5,21.1],[-124.6,19.1],[-87.3,-63.3],[-87.9,-61.9],[-86.7,-62],
  [-89,-42.3],[-36.5,-185.6],[-34,-186],[-22.3,-230.3],[-19.4,-229.3],[-18.8,-230.7],[-94.4,99.8],[-94.5,100.3],[-53.6,16],[-55.1,14.2],
  [-54,16.1],[-43.7,41.5],[-43.3,43.8],[-44.2,43.4],[-37.8,108.9],[-36.8,110.5],[-16.9,37.7],[-15.4,36.5],[-15.2,39.2],[-7.6,-38.6],
  [-9.6,-35.8],[-8.2,-38.3],[-4.3,-128.2],[-4.4,-126.2],[6.2,53.4],[7.7,54.8],[12.8,101.3],[14.8,101.5],[12.6,101.1],[17.8,183.4],
  [19.6,183.4],[19.3,181.5],[46.2,142.9],[43.6,141.9],[46.6,143.4],[57.5,190.1],[57.4,189.9],[59.3,192],[28.8,-95.5],[27.4,-96.8],
  [27.7,-96.5],[60.1,107.4],[61.3,110.6],[60.7,108.4],[69.5,140.5],[72.2,138.7],[72.4,139.4],[29,-131.1],[27.5,-132.2],[27.2,-131.2],
  [62.7,42.1],[63,42.2],[63.6,43.4],[78.2,122.2],[81.3,121.7],[80.6,123],[14.3,-245.2],[11.6,-242.8],[11.1,-244.3],[73.3,36.8],
  [73.2,38.8],[72.9,40],[75.7,56.2],[75.2,56.7],[75.6,54.2],[60.1,-27.7],[63.2,-27.4],[60.7,-26.2],[38.5,-141.4],[37.6,-141.1],
  [73.9,21.8],[41,-140.3],[42.6,-137.3],[57.6,-92.7],[59,-93.3],[59.3,-93],[93.3,18.1],[94.9,17.5],[93.2,20.5],[107.4,-18],
  [106.7,-19.4],[105.5,-19.9],[67,-144.2],[167.5,92.9],[165.7,94],[164.7,93.7],[171.8,78.2],[173.2,88.8],[174.6,91.1],[172.1,87.9],
  [85.7,-121.8],[84.7,-122.4],[83.5,-122],[55.4,-192.8],[55.2,-192.4],[57,-191.5],[73.4,-152.2],[147.2,-12],[147.2,-10.3],[145,-9.1],
  [20.4,-269.3],[20.9,-270.1],[20.8,-270.9],[78.8,-168.8],[139.8,-65.3],[139.3,-65.4],[141,-65.5],[224.9,64.5],[227.2,63.8],[227,66.9],
  [169.2,-32.2],[170.4,-32.3],[228.1,61.8],[173.9,-34],[175.1,-32.5],[173.8,-33.9],[67.1,-209.5],[67.3,-211.1],[65,-210.4],[68.5,-206.2],
  [69.9,-207.2],[70.6,-205.8],[203.9,-8.7],[203.1,-7.4],[206.4,-7.1],[141.2,-103.9],[138,-104.8],[141.4,-103.9],[273.3,37.7],[272.7,37.1],
  [250.4,6.3],[253,5.1],[253.2,3.9],[189.4,-99],[192,-101.7],[190.4,-98.7],[286.4,-9.3],[285.8,-7.8],[287.3,-8.5],[191.4,-114.8],
  [190.6,-112.8],[191.3,-113.4],[64.2,-243.4],[64.1,-245.2],[63.6,-242],[243.8,-62.9],[243.8,-60.6],[241.9,-60],[257,-53.3],[30.3,-281.8],
  [31.7,-282.6],[29.4,-282.5],[356,20],[354.4,19.1],[353.3,18.3],[263.7,-80.1],[264.1,-81],[264.2,-77.8],[158.2,-172.5],[158.5,-171.5],
  [208.1,-145.1],[210.6,-145],[210.5,-144.3],[224.8,-168.1],[219.9,-175.5],[307.6,-130.7],[229.5,-181.3],[213.8,-200.4],[88.8,-264.1],[88.5,-263.4],
  [88.5,-264.8],[392.1,-110.5],[432.1,-106.6],[430.7,-104.2],[433.4,-104.3],[388.9,-141.7],[389.2,-141.2],[283.5,-190.5],[286.7,-189.9],[283.7,-190],
  [360.2,-164.8],[359.8,-164.9],[359.6,-165.1],[258.3,-208.9],[258.5,-210.3],[259.3,-210.6],[264.9,-212.1],[261.7,-210.5],[261.7,-212],[83,-279.6],
  [81.5,-280],[83.5,-278.7],[194.8,-242],[196.5,-240],[196,-238.6],[90.1,-279.2],[89.3,-276.9],[87.6,-277.2],[142.9,-262.3],[143.6,-260.8],
  [146,-260.7],[301.3,-211.3],[300.7,-211.7],[299.2,-210.3],[449.6,-167.1],[448.1,-169.7],[448.1,-169.5],[131.8,-269.8],[130,-271.8],[129.7,-269.6],
  [380.6,-199.3],[382.4,-199.3],[381.4,-199.2],[438.6,-191.7],[436.7,-189.1],[436.9,-191.4],[472.7,-184.7],[470.9,-186.2],[472.5,-188.1],[271.1,-241],
  [270,-239.9],[270.9,-240.7],[112.3,-280.9],[112.2,-281.4],[113.5,-283.2],[131.9,-277.9],[129.2,-277.8],[130.8,-280.4],[397.7,-221.5],[399.8,-219.9],
  [396.4,-221.8],[366.7,-232.5],[366.9,-235.8],[367.6,-235.3],[326.2,-247.3],[324.9,-245.2],[326.4,-247],[482.8,-220.7],[480.8,-221.7],[481,-220.3],
  [480.8,-226.4],[481.5,-228.5],[480.6,-227],[50.5,-302.2],[53.4,-299.8],[51.9,-302.7],[142.9,-287.2],[142.4,-288.1],[141,-288.2],[374.3,-257.1],
  [374.9,-255.2],[373.2,-256.3],[325,-269.8],[325.3,-267.6],[322.5,-268.4],[229.4,-280.7],[230.7,-282.5],[230.3,-281.6],[502.2,-248.1],[501.3,-249.8],
  [501.4,-248.7],[334.2,-275.9],[336.9,-275.7],[335.9,-275.7],[288.3,-281.5],[287.8,-281.2],[292.7,-283.9],[375.7,-281.8],[375.5,-281.2],[375.5,-282.1],
  [226.3,-293.6],[224.9,-293.1],[225,-294.2],[465.2,-280.5],[517.1,-278.5],[516.6,-278.6],[121.5,-307.8],[122.3,-310.1],[120.8,-309.8],[115.5,-314.6],
  [144.6,-332.1],[72.2,-326.3],[71,-328.2],[79.4,-371.5],[79.6,-373.7],[79.8,-372.4],[33.4,-343.7],[36.1,-341.5],[34.4,-343.1],[80.3,-412.9],
  [82.6,-411.7],[79.2,-412.8],[50.5,-383.9],[49.3,-386.3],[51,-386.7],[40.9,-443.7],[41,-444.2],[39.8,-442.8],[-1.9,-444.7],[-4.1,-445],
  [-1.2,-444.5],[-29.7,-381],[-29.5,-382.2],[-29.2,-380.5],[-55.5,-409.3],[-54.6,-410.8],[-56.6,-411.1],[-50.4,-387.6],[-50.7,-387.7],[-49.9,-388.7],
  [-85.3,-413.7],[-87.3,-413.6],[-86.1,-415.6],[-102.9,-416.5],[-117.5,-400.2],[-117.2,-398.3],[-120.9,-397.8],[-124.2,-386.4],[-124.6,-384.2],[-115.6,-337.8],
  [-116.8,-337.4],[-117.4,-338.8],[-83.7,-319.7],[-82.6,-319],[-83.6,-320.3]
 ];
 // Riverside planting, clear of the promenade and piers.
 shrubsXZ.push(
  [-447.1,-98.4],[-446.2,-96],[-443.8,-95],[-359.6,17.8],[-351.6,28.5],[-349.4,29.8],[-347.2,30.4],[-341.8,38.6],[-339.1,38.6],[-338.1,41.2],
  [-329,50.9],[-325.7,50.9],[-325.1,53.2],[-317.7,59.1],[-315.8,60],[-315.2,63.2],[-304.4,70.6],[-302.2,71.8],[-301.6,74.4],[-292.1,80.9],
  [-290,82.2],[-278.8,88.4],[-277.8,91.5],[-275.8,92.1],[-267.5,96.7],[-266.5,98.9],[-263.3,98.4],[-253.1,105.1],[-251.4,107.3],[-248.7,106.4],
  [-241.1,112.5],[-238.8,112.4],[-236.3,112.9],[-226.4,119],[-223.6,118.5],[-221.6,118.9],[-213.1,123.5],[-210.6,122.5],[-208.9,125.1],[-198.9,128.3],
  [-196,127.1],[-194.5,129.3],[-184.9,130.4],[-183.1,131.1],[-181,133.2],[-171.7,133.6],[-169.3,134.7],[-167.6,136.1],[-157.8,135.9],[-153.6,137.5],
  [-145.8,138],[-50.9,159.9],[-37.7,164.5],[-36.3,166.8],[-33.4,165.8],[-26.4,168.1],[-24.5,170.6],[-22.1,169.5],[-13.4,173.5],[-11.4,173.9],
  [-8.6,173.1],[-0.7,177],[1.8,177],[4,176.3],[12.9,180.3],[15.2,178.9],[17.4,180.5],[26.9,183],[29.6,181.1],[31.5,182.5],
  [41,183],[43,182.5],[45.3,184.8],[56,183.9],[58.4,183.4],[60.5,184.9],[85.4,180.6],[88.3,182.1],[90.1,181.2],[99.3,178.7],
  [101.6,179.6],[103.6,177],[115.2,174.5],[118,174.9],[119.2,172.4],[128.9,171.2],[130.4,169.6],[132.5,168.1],[144.8,164.9],[146.4,162.5],
  [148.1,161.3],[157.3,158.6],[158.3,156.1],[161.4,156.7],[172.8,150.7],[174,147.8],[176.6,148.4],[184.2,142.5],[186.1,141.7],[189,141.8],
  [199.2,133.7],[201.7,132.8],[210.9,125.9],[304.8,59.5],[313.6,52],[315.8,51.5],[327.1,40.2],[329.9,39.5],[331.6,38.4],[337.3,30.6],
  [340,30.6],[340.5,27.5],[349.7,17.8],[352.8,17.2],[352.7,14.5],[359.9,8.2],[361.1,6.5],[361.5,3.6],[370.8,-5.5],[371.8,-7.8],
  [372,-10.1],[379.3,-16.7],[378.8,-19.4],[381.2,-20.8],[388.6,-30.6],[388,-33.8],[390.1,-34.9],[394.6,-43.3],[395,-45.3],[398.1,-46.4],
  [402.3,-56.9],[403.1,-59.3],[405.5,-60.3],[407.9,-69.8],[410.2,-70.8],[411.2,-73.1],[414.3,-82.8],[417.2,-84.2],[417.7,-86.2],[421.2,-95],
  [423.3,-96.2],[422.5,-99.4],[427,-107.3],[429.2,-109],[428.4,-111.6],[434.3,-119.3],[434.3,-121.5],[434.7,-124.1]
 );
 const [crown,leaves]=meshes[122][1],patches=new Map();
 for(const [x,z] of shrubsXZ){
  const size=.04+.012*Math.sin(x*17+z*13);
  tmp.position.set(x,-12*size,z);tmp.rotation.set(0,x+z,0);
  tmp.scale.set(1.8*size,size,1.55*size);tmp.updateMatrix();
  const key=Math.floor(x/160)+'|'+Math.floor(z/160);
  if(!patches.has(key))patches.set(key,[]);
  patches.get(key).push(tmp.matrix.clone());
 }
 for(const group of patches.values()){
  const o=new T.InstancedMesh(crown,leaves,group.length);
  group.forEach((mat,i)=>o.setMatrixAt(i,mat));o.computeBoundingSphere();root.add(o);
 }
 const details=addDetails(T,root,meshes,shrubsXZ,terrain);
 let disposed=false;return {root,stats:{...details.stats,shrubs:shrubsXZ.length,nodes:d.nodes.length,instances,batches:batches.size,meshes:meshes.length,geometries:meshes.reduce((n,k)=>n+k.length,0),drawObjects:root.children.length},dispose(){if(disposed)return;disposed=true;root.removeFromParent();details.dispose();for(const o of root.children)if(o.isInstancedMesh)o.dispose();for(const p of meshes)for(const [g] of p)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();imgs.forEach(b=>b.close());root.clear();}};
}
function create(T,world){
 const ctl=new AbortController();let map=null,data=null,error=null,closed=false,readyFlag=false;
 const panel=document.createElement('div');panel.id='sl217Loading';panel.style.cssText='position:fixed;inset:0;z-index:2147483640;background:#111b24;display:grid;place-items:center;color:#fff;text-align:center;font:600 16px system-ui;padding:20px';panel.innerHTML='<div><h2>Волжская слобода</h2><p>Загружаем город и коллизии…</p><p style="font-size:13px;font-weight:400;color:#b1c2ce">Первая загрузка может занять чуть больше времени.</p></div>';document.body.append(panel);
 const ready=Promise.all([binary(files.map,ctl.signal,expected.map),binary(files.grid,ctl.signal,expected.grid)]).then(async([g,b])=>{if(closed)return;data=grid(b);map=await deserialize(T,g,ctl.signal,data);if(closed){map.dispose();return;}world.add(map.root);world.updateMatrixWorld(true);panel.querySelector("p").textContent="Подготавливаем графику города…";await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(closed)return;readyFlag=true;panel.remove();window.isReady=true;return map.stats;}).catch(e=>{if(closed)return;error=String(e);panel.innerHTML='<div><h2>Не удалось загрузить город</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button style="padding:10px 24px;border-radius:8px">Повторить</button></div>';panel.querySelector('button').onclick=()=>location.reload();console.error('FIX217 map',e);});
 const blocked=(x,s,r)=>!data||data.blocked(x,s,r),roadDistance=(x,s)=>data?data.road(x,s):0,height=(x,s)=>data?data.height(x,s):0;
 const road=()=>{};road.ensure=road.rebase=road.wind=()=>{};road.surface=(s,off)=>({height:height(off-6,s),worldHeight:height(off-6,s),rut:0,edge:Math.abs(off)-roadDistance(off-6,s)});road.visible=()=>0;
 const forest=()=>{};forest.ensure=()=>{};forest.renderRear=forest.renderFront=(r,c)=>r.render(world,c);
 const snapshot=()=>({name:'Волжская слобода',ready:readyFlag,error,spawn:{x:-6,s:SPAWN},bounds:{left:-741,right:719,bottom:0,top:930},houses:[],villages:[],...map?.stats});
 function hullBlocked(x,s,c,p){const si=Math.sin(c.body),co=Math.cos(c.body),w=p.halfW||.85,tail=p.tail||2,nose=p.nose||2;if(!blocked(x,s,Math.hypot(w,Math.max(tail,nose))+.35))return false;for(const dx of [-w,0,w])for(let j=0;j<=Math.ceil((tail+nose)/.7);j++){const dz=-tail+(tail+nose)*j/Math.ceil((tail+nose)/.7);if(blocked(x+co*dx+si*dz,s-si*dx+co*dz,.3))return true;}return false;}
 return {ready,get loaded(){return readyFlag},road,forest,blocked,roadDistance,height,hullBlocked,snapshot,village:{update(){},snapshot,blocked,revision:0,batches:[],dispose(){}},dispose(){if(closed)return;closed=true;readyFlag=false;ctl.abort();panel.remove();map?.dispose();map=data=null;}};
}
window.sl217City={create,spawn:SPAWN,x0:SHIFT_X,z0:SHIFT_Z};
})();
