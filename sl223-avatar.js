/* Character selection for Severny Okrug. Original licensed source models retained.
 * External assets are optional, verified by SHA-256 and imported with their own skin weights. */
(()=>{"use strict";
const stock=Object.freeze({id:"haruck",name:"Стандартный",author:"Haruck",source:"https://sketchfab.com/3d-models/b977c6a98f9a45da8cbb712c90413989",license:"CC BY 4.0"});
const entries=[{"id":"anime-casual","name":"Аниме-девушка","author":"agra_aoe","source":"https://sketchfab.com/3d-models/anime-girl-casual-outfit-stylized-3d-character-c9e4a8b3ebdc4677b8ef25a7d59cf038","license":"CC BY 4.0","yaw":0,"bones":{"pelvis":"sl223_pelvis","spine":"sl223_spine","chest":"sl223_chest","head":"sl223_head","armR":"sl223_armR","elbowR":"sl223_elbowR","handR":"sl223_handR","armL":"sl223_armL","elbowL":"sl223_elbowL","handL":"sl223_handL","thighR":"sl223_thighR","shinR":"sl223_shinR","footR":"sl223_footR","thighL":"sl223_thighL","shinL":"sl223_shinL","footL":"sl223_footL","elbowVolumeR":"sl223_elbowVolumeR","elbowVolumeL":"sl223_elbowVolumeL","kneeVolumeR":"sl223_kneeVolumeR","kneeVolumeL":"sl223_kneeVolumeL","fingersR":"sl223_fingersR","fingerTipsR":"sl223_fingerTipsR","fingersL":"sl223_fingersL","fingerTipsL":"sl223_fingerTipsL"},"bytes":19555912,"sha256":"5bc39cd218a337771e77776979c61333a2c8adebdcc481e34d741701af8a1a52","parts":[{"file":"anime-casual.gz.part1","bytes":550000},{"file":"anime-casual.gz.part2","bytes":550000},{"file":"anime-casual.gz.part3","bytes":550000},{"file":"anime-casual.gz.part4","bytes":550000},{"file":"anime-casual.gz.part5","bytes":550000},{"file":"anime-casual.gz.part6","bytes":550000},{"file":"anime-casual.gz.part7","bytes":550000},{"file":"anime-casual.gz.part8","bytes":550000},{"file":"anime-casual.gz.part9","bytes":550000},{"file":"anime-casual.gz.part10","bytes":550000},{"file":"anime-casual.gz.part11","bytes":550000},{"file":"anime-casual.gz.part12","bytes":550000},{"file":"anime-casual.gz.part13","bytes":550000},{"file":"anime-casual.gz.part14","bytes":550000},{"file":"anime-casual.gz.part15","bytes":550000},{"file":"anime-casual.gz.part16","bytes":550000},{"file":"anime-casual.gz.part17","bytes":550000},{"file":"anime-casual.gz.part18","bytes":550000},{"file":"anime-casual.gz.part19","bytes":550000},{"file":"anime-casual.gz.part20","bytes":550000},{"file":"anime-casual.gz.part21","bytes":550000},{"file":"anime-casual.gz.part22","bytes":550000},{"file":"anime-casual.gz.part23","bytes":550000},{"file":"anime-casual.gz.part24","bytes":550000},{"file":"anime-casual.gz.part25","bytes":550000},{"file":"anime-casual.gz.part26","bytes":550000},{"file":"anime-casual.gz.part27","bytes":491519}],"compressedBytes":14791519,"sourceSha256":"5c9efb7162ee5e49b2839a717b5cdd6840116157a9839bb49025636b257b7004","triangles":126768}];
const byId=new Map([[stock.id,stock],...entries.map(e=>[e.id,Object.freeze(e)])]);
const prefKey="severnyLes.character223.v1", clean=value=>typeof value==="string"&&byId.has(value)?value:stock.id;
function active(){try{return clean(localStorage.getItem(prefKey));}catch{return stock.id;}}
function select(id){id=clean(id);try{localStorage.setItem(prefKey,id);}catch{};return id;}
const names=["pelvis","spine","chest","head","armR","elbowR","handR","armL","elbowL","handL","thighR","shinR","footR","thighL","shinL","footL"];
const child=[1,2,3,-1,5,6,-1,8,9,-1,11,12,-1,14,15,-1];
const parent=[-1,0,1,2,2,4,5,2,7,8,0,10,11,0,13,14];
let loaderPromise=null;
function loader(T){
 if(window.sl223GLTF)return Promise.resolve(window.sl223GLTF(T));
 if(!loaderPromise)loaderPromise=import(new URL("./sl223-gltf.js?v=223",document.baseURI).href).then(()=>window.sl223GLTF(T)).catch(e=>{loaderPromise=null;throw e});
 return loaderPromise;
}
function resources(scene){const geometry=new Set(),mat=new Set(),textures=new Set(),skeletons=new Set();
 scene.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){mat.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton);}});
 return {geometry,mat,textures,skeletons};
}
function disposeShared(scene){const r=resources(scene);for(const s of r.skeletons)s.dispose?.();for(const g of r.geometry)g?.dispose();for(const m of r.mat)m.dispose();for(const t of r.textures){const im=t.source?.data;t.dispose();im?.close?.();}}
function finiteVector(v){return Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);}
function scope(T){
 const assets=new Map(),ab=new AbortController();let closed=false;
 function get(id){id=clean(id);if(id===stock.id)return Promise.resolve(null);
   const existing=assets.get(id);
   if(existing&&(!existing.failed||Date.now()<existing.retryAt)){existing.at=Date.now();return existing.promise;}
   const item={id,promise:null,at:Date.now(),refs:0,value:null,failed:false};assets.set(id,item);const e=byId.get(id);
   item.promise=(async()=>{
     const {GLTFLoader,clone}=await loader(T);
     if(closed)throw Error("Карта закрыта");
     // Parts are bounded binary chunks in the game repository, only fetched for a selected
     // character; stream gzip decode to avoid a second concatenated compressed copy.
     let cursor=0;
     const stream=new ReadableStream({async pull(controller){
       try{
         if(cursor===e.parts.length){controller.close();return;}
         const part=e.parts[cursor++];
         if(!/^[-a-z0-9]+\.gz\.part[1-9][0-9]*$/.test(part.file)||part.bytes>600000||part.bytes<1)throw Error("Пакет персонажа некорректен");
         const response=await fetch("./avatars/"+part.file,{cache:"force-cache",signal:ab.signal});
         if(!response.ok)throw Error("HTTP "+response.status);
         const raw=await response.arrayBuffer();
         if(raw.byteLength!==part.bytes)throw Error("Пакет повреждён");
         controller.enqueue(new Uint8Array(raw));
       }catch(e){controller.error(e);}
     }});
     const data=await new Response(stream.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
     if(data.byteLength!==e.bytes||data.byteLength>40*1024*1024)throw Error("Размер модели не совпадает");
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),v=>v.toString(16).padStart(2,"0")).join("");
     if(digest!==e.sha256)throw Error("Контрольная сумма модели не совпадает");
     const manager=new T.LoadingManager();manager.setURLModifier(url=>{if(!/^(blob:|data:)/.test(url))throw Error("Внешние ресурсы модели не разрешены");return url;});
     const gltf=await new GLTFLoader(manager).parseAsync(data,"");
     const scene=gltf.scene;
     try{
       if(closed)throw Error("Карта закрыта");
       let skinned=0,triangles=0,meshes=0;
       scene.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3;if(o.isSkinnedMesh)skinned++;}else if(o.isLight||o.isCamera)o.visible=false;});
       if(!skinned||!meshes||triangles>150000||meshes>120)throw Error("Требуется скелет и оптимизированная геометрия");
       // Standard glTF scene is Y-up; set measured model's front +Z then center on feet.
       const norm=new T.Group();norm.rotation.y=e.yaw||0;norm.add(scene);norm.updateWorldMatrix(true,true);
       const bounds=new T.Box3().setFromObject(norm,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
       if(!finiteVector(size)||size.y<=1e-5)throw Error("Некорректные размеры");
       const height=1.8,scale=height/size.y;
       norm.scale.setScalar(scale);norm.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);norm.updateWorldMatrix(true,true);
       const check=names.map(n=>norm.getObjectByName(e.bones[n]));
       if(check.some(b=>!b?.isBone)||new Set(check).size!==names.length)throw Error("Неполный скелет персонажа");
       const pos=check.map(b=>b.getWorldPosition(new T.Vector3()));
       for(let n=1;n<names.length;n++){if(!finiteVector(pos[n])||pos[n].distanceTo(pos[parent[n]])<.007)throw Error("Некорректная длина костей");}
       item.value={scene:norm,clone,triangles,meshes};return item;
     }catch(err){disposeShared(scene);throw err;}
   })().catch(err=>{item.failed=true;item.retryAt=Date.now()+5000;throw err;});
   return item.promise;
 }
 function prune(){if(closed)return;const free=[...assets.values()].filter(v=>!v.refs&&v.value).sort((a,b)=>b.at-a.at);
  // Keep at most two inactive models, while active local/peer rigs use shared assets.
  for(const item of free.slice(2)){disposeShared(item.value.scene);assets.delete(item.id);}
 }
 function instantiate(item,canonical,model,canonicalRest){
  const e=byId.get(item.id),instance=item.value.clone(item.value.scene);instance.name="Персонаж · "+e.name;
  // Collect rest model-space transforms with normalized node hierarchy. Child bone positions
  // are intentionally not copied: preserve every artist-authored native joint length/skin.
  instance.updateWorldMatrix(true,true);
  const nodes=names.map(n=>instance.getObjectByName(e.bones[n]));
  const helpers=[["elbowVolumeR",4,5],["elbowVolumeL",7,8],["kneeVolumeR",10,11],["kneeVolumeL",13,14]].map(([name,a,b])=>({node:instance.getObjectByName(e.bones[name]),a,b})).filter(h=>h.node?.isBone);
  const positions=nodes.map(b=>b.getWorldPosition(new T.Vector3())),rest=nodes.map(b=>b.getWorldQuaternion(new T.Quaternion()));
  const align=nodes.map((b,i)=>{let q=new T.Quaternion();if(child[i]>=0){const src=canonicalRest[child[i]].clone().normalize(),dst=positions[child[i]].clone().sub(positions[i]).normalize();q.setFromUnitVectors(dst,src);}return q;});
  // Terminal hands in the native T pose must inherit the native-to-canonical
  // rest-axis alignment; otherwise their fingers remain sideways while walking.
  align[6].copy(align[5]);align[9].copy(align[8]);
  const fingers=[["fingersR","fingerTipsR",1],["fingersL","fingerTipsL",-1]].map(([a,b,side])=>({a:instance.getObjectByName(e.bones[a]),b:instance.getObjectByName(e.bones[b]),side})).filter(f=>f.a&&f.b);
  const restOffsets=nodes.map(b=>b.position.clone()),helperOffsets=helpers.map(h=>h.node.position.clone());
  const rootRest=positions[0].clone(),srcRest=canonicalRest[0].clone(),refRotation=new T.Quaternion(),inv=new T.Quaternion(),q=new T.Quaternion(),parentQ=new T.Quaternion(),relative=new T.Quaternion(),desired=new T.Vector3();
  const srcGlobal=names.map(()=>new T.Quaternion()),targets=names.map(()=>new T.Quaternion());
  // Material instances are cloned per actor because the existing game's peer fog
  // wraps material shaders per scope. Geometry, texture and skin data stay shared.
  const ownedM=new Set(),ownedS=new Set(),clones=new Map();
  instance.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;
    const material=m=>{if(!clones.has(m)){const c=m.clone();clones.set(m,c);ownedM.add(c);}return clones.get(m);};
    o.material=Array.isArray(o.material)?o.material.map(material):material(o.material);if(o.isSkinnedMesh)ownedS.add(o.skeleton);
  });
  model.add(instance);item.refs++;item.at=Date.now();
  const p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3(),target=new T.Vector3(),bend=new T.Vector3(),tmp=new T.Vector3(),restDir=new T.Vector3(),goalDir=new T.Vector3(),worldRot=new T.Quaternion(),delta=new T.Quaternion();
  let wristGap=0,walkBlend=0,previousWalkNow=null;
  const gripPalm=new T.Vector3(),gripInward=new T.Vector3(),gripX=new T.Vector3(),gripY=new T.Vector3(),gripZ=new T.Vector3(),gripMatrix=new T.Matrix4(),gripWorld=new T.Quaternion();
  const walkAngles=[0,0],walkFront=new T.Vector3(),walkUpper=new T.Vector3(),walkLower=new T.Vector3(),walkPole=new T.Vector3(),walkForwardPole=new T.Vector3(),walkDesired=new T.Vector3();
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function setDirection(b,current,goal){
    delta.setFromUnitVectors(current.normalize(),goal.normalize());b.getWorldQuaternion(worldRot);worldRot.premultiply(delta);
    b.parent.getWorldQuaternion(parentQ);b.quaternion.copy(inv.copy(parentQ).invert().multiply(worldRot));b.updateWorldMatrix(false,true);
  }
  function reach(i,opts){
    const arm=nodes[i],elbow=nodes[i+1],hand=nodes[i+2],w=opts.wrists?.find(w=>w.side===(i===4?1:-1));
    if(w&&[w.x,w.y,w.z].every(Number.isFinite))model.localToWorld(target.set(w.x,w.y,w.z));else canonical[i+2].getWorldPosition(target);
    arm.getWorldPosition(p0);elbow.getWorldPosition(p1);hand.getWorldPosition(p2);
    let l1=p0.distanceTo(p1),l2=p1.distanceTo(p2);
    axis.copy(target).sub(p0);const dist=axis.length();if(dist<.001)return;axis.multiplyScalar(1/dist);
    // Native anime arms are shorter than the classic avatar's. Use a bounded
    // reach stretch for the two bones only; torso, hands and fingers never scale.
    const stretch=Math.max(1,Math.min(1.48,dist/Math.max(.002,l1+l2-.004)));
    elbow.position.copy(restOffsets[i+1]).multiplyScalar(stretch);hand.position.copy(restOffsets[i+2]).multiplyScalar(stretch);
    for(let k=0;k<helpers.length;k++)if(helpers[k].a===i)helpers[k].node.position.copy(helperOffsets[k]).multiplyScalar(stretch);
    arm.updateWorldMatrix(false,true);elbow.getWorldPosition(p1);hand.getWorldPosition(p2);l1=p0.distanceTo(p1);l2=p1.distanceTo(p2);
    const d=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,dist));
    // Match the bend plane of the already-retargeted elbow, with a downward pole fallback.
    pole.copy(p1).sub(p0).addScaledVector(axis,-tmp.copy(p1).sub(p0).dot(axis));
    if(pole.lengthSq()<1e-7){pole.set(0,-1,0).addScaledVector(axis,axis.y);}
    if(pole.lengthSq()<1e-7)pole.set(1,0,0).addScaledVector(axis,-axis.x);
    pole.normalize();const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
    bend.copy(p0).addScaledVector(axis,along).addScaledVector(pole,height);
    setDirection(arm,restDir.copy(p1).sub(p0),goalDir.copy(bend).sub(p0));
    elbow.getWorldPosition(p1);hand.getWorldPosition(p2);
    setDirection(elbow,restDir.copy(p2).sub(p1),goalDir.copy(p0).addScaledVector(axis,d).sub(p1));
    hand.parent.getWorldQuaternion(parentQ);hand.quaternion.copy(inv.copy(parentQ).invert().multiply(targets[i+2]));hand.updateWorldMatrix(false,true);
    // Align the actual anime hand's authored local X finger row toward the
    // rim contact. Its -Y curl axis faces inward across the rim cross-section,
    // so fingers close around the wheel rather than hanging at a broken angle.
    // The procedural wrist target remains exact; changing orientation cannot
    // move the wrist, and off-wheel gear/brake reaches retain the old pose.
    if(w?.contact&&[w.px,w.py,w.pz,w.nx,w.ny,w.nz].every(Number.isFinite)){
      model.localToWorld(gripPalm.set(w.px,w.py,w.pz));
      model.localToWorld(gripInward.set(w.px+w.nx,w.py+w.ny,w.pz+w.nz)).sub(gripPalm);
      hand.getWorldPosition(p2);
      gripX.copy(gripPalm).sub(p2).multiplyScalar(i===4?1:-1);
      if(gripX.lengthSq()>1e-8&&gripInward.lengthSq()>1e-8){
        gripX.normalize();gripY.copy(gripInward).negate().addScaledVector(gripX,gripInward.dot(gripX));
        if(gripY.lengthSq()>1e-6){
          gripY.normalize();gripZ.crossVectors(gripX,gripY).normalize();gripY.crossVectors(gripZ,gripX).normalize();
          gripWorld.setFromRotationMatrix(gripMatrix.makeBasis(gripX,gripY,gripZ));
          hand.parent.getWorldQuaternion(parentQ);hand.quaternion.copy(inv.copy(parentQ).invert().multiply(gripWorld));hand.updateWorldMatrix(false,true);
        }
      }
    }
    arm.getWorldQuaternion(targets[i]);elbow.getWorldQuaternion(targets[i+1]);hand.getWorldPosition(p2);wristGap=Math.max(wristGap,p2.distanceTo(target));
  }
  // The native T-pose arm has nearly collinear forearm and upper arm
  // joints. Even a moving shoulder could look mechanically straight in this
  // skin, especially on remote players. Preserve the canonical shoulder swing
  // and gently enforce an anatomically relaxed *forward* elbow bend using the
  // actual model segments. This is not a second gait or a second swing phase.
  // A walking wrist follows its newly flexed forearm and retains the canonical
  // local wrist pose; the seated reach/hand contacts are untouched.
  function walkingArm(i,gait,run){
    const arm=nodes[i],elbow=nodes[i+1],hand=nodes[i+2];
    arm.getWorldPosition(p0);elbow.getWorldPosition(p1);hand.getWorldPosition(p2);
    walkUpper.copy(p1).sub(p0).normalize();walkLower.copy(p2).sub(p1).normalize();
    walkFront.set(0,0,1).applyQuaternion(refRotation);
    const originalAngle=Math.acos(clamp(walkUpper.dot(walkLower),-1,1));
    const forwardSwing=clamp(walkUpper.dot(walkFront),0,1);
    const minimum=.17+(.17+.14*forwardSwing)*gait+.27*run;
    // Keep the canonical controller's independent forearm follow-through when
    // it already bends naturally. No additional shoulder movement is added.
    walkForwardPole.copy(walkFront).addScaledVector(walkUpper,-walkFront.dot(walkUpper));
    if(walkForwardPole.lengthSq()<1e-6)walkForwardPole.set(0,-1,0).addScaledVector(walkUpper,walkUpper.y);
    if(walkForwardPole.lengthSq()<1e-6)return;
    walkForwardPole.normalize();
    walkPole.copy(walkLower).addScaledVector(walkUpper,-walkLower.dot(walkUpper));
    if(walkPole.lengthSq()<1e-6)walkPole.copy(walkForwardPole);
    else walkPole.normalize();
    const polarity=walkPole.dot(walkForwardPole);
    const angle=clamp(Math.max(originalAngle,minimum),minimum,1.35);
    if(originalAngle+1e-5<minimum||polarity<.15||originalAngle>1.35){
      if(polarity<.15){walkPole.addScaledVector(walkForwardPole,Math.max(0,.75-polarity));if(walkPole.lengthSq()<1e-6)walkPole.copy(walkForwardPole);walkPole.normalize();}
      walkDesired.copy(walkUpper).multiplyScalar(Math.cos(angle)).addScaledVector(walkPole,Math.sin(angle));
      setDirection(elbow,walkLower,walkDesired);
      elbow.getWorldQuaternion(targets[i+1]);hand.getWorldQuaternion(targets[i+2]);
    }
    walkAngles[i===4?0:1]=angle;
  }
  function pose(opts={}){
    if(!instance.parent)return;
    // Reset possible seat reach translations from last frame before calculating rest-relative pose.
    for(let i=1;i<nodes.length;i++)nodes[i].position.copy(restOffsets[i]);
    for(let i=0;i<helpers.length;i++)helpers[i].node.position.copy(helperOffsets[i]);
    // Use canonical pose hierarchy in model coordinates; do not use world/camera rotations
    // to retarget. Rest correction keeps both T- and A-pose assets moving naturally.
    for(let i=0;i<names.length;i++)srcGlobal[i].copy(parent[i]<0?canonical[i].quaternion:srcGlobal[parent[i]]).multiply(parent[i]<0?relative.identity():canonical[i].quaternion);
    instance.updateWorldMatrix(true,true);model.getWorldQuaternion(refRotation);
    // Move the native pelvis by source pelvis displacement in normalized model space.
    desired.copy(rootRest).add(canonical[0].position).sub(srcRest);model.localToWorld(desired);
    nodes[0].parent.worldToLocal(desired);nodes[0].position.copy(desired);
    for(let i=0;i<names.length;i++){
      const b=nodes[i];b.parent.getWorldQuaternion(parentQ);
      q.copy(refRotation).multiply(srcGlobal[i]).multiply(align[i]).multiply(rest[i]);targets[i].copy(q);
      b.quaternion.copy(inv.copy(parentQ).invert().multiply(q));b.updateWorldMatrix(false,true);
    }
    wristGap=0;model.updateWorldMatrix(true,true);
    if(opts.driver){reach(4,opts);reach(7,opts);}
    let gait=0,run=0;
    if(opts.walk===true){
      const now=Number(opts.now)||0,dt=previousWalkNow===null?1/60:clamp((now-previousWalkNow)/1000,0,.12);previousWalkNow=now;
      walkBlend+=(clamp(Number(opts.speed)||0,0,3.8)-walkBlend)*(1-Math.exp(-dt*10));
      gait=clamp((walkBlend-.05)/.65,0,1);gait=gait*gait*(3-2*gait);
      run=clamp((walkBlend-2.1)/1.4,0,1);run=run*run*(3-2*run);
      walkingArm(4,gait,run);walkingArm(7,gait,run);
    }else{walkBlend=0;previousWalkNow=null;walkAngles[0]=walkAngles[1]=0;}
    // Finger rows are measured in the original model's own T pose. Relax the
    // wrist and fingers when walking; curl mildly more during a faster stride.
    // Thumb remains palm-bound and the driver grip is exactly unchanged.
    const fingerBend=opts.driver?.58:(.14+.10*gait+.13*run),tipBend=opts.driver?.42:(.12+.065*gait+.10*run);
    for(const f of fingers){const w=opts.wrists?.find(w=>w.side===f.side),rel=opts.driver?Math.max(0,Math.min(1,w?(w.contact?Math.max(Number(w.release)||0,.40*(Number(w.slip)||0)):.75):.40*(Number(opts.returnSlip)||0))):0;
      f.a.rotation.z=-f.side*(fingerBend*(1-rel)+.15*rel);f.b.rotation.z=-f.side*(tipBend*(1-rel)+.10*rel);}
    // Half-angle helper bones preserve volume through soft elbows and knees.
    for(const h of helpers){
      h.node.parent.getWorldQuaternion(parentQ);q.copy(targets[h.a]).slerp(targets[h.b],.5);
      h.node.quaternion.copy(inv.copy(parentQ).invert().multiply(q));h.node.updateWorldMatrix(false,true);
    }
  }
  function dispose(){instance.removeFromParent();for(const s of ownedS)s?.dispose?.();for(const m of ownedM)m.dispose();item.refs=Math.max(0,item.refs-1);item.at=Date.now();prune();}
  return {instance,pose,dispose,get wristGap(){return wristGap},get walkAngles(){return walkAngles.slice()},triangles:item.value.triangles,parts:item.value.meshes};
 }
 function wrap(root,id){
   id=clean(id);root.userData.sl223Id=id;if(id===stock.id)return root;
   const original=root.userData.sl75,asset=byId.get(id),canonicalRest=original.bones.map(b=>b.position.clone());let dead=false,pending=false,failed=false,alternate=null,retry=0;
   let readyCallback=null;
   const ctrl={
    root:original.root,model:original.model,bones:original.bones,id,
    get loaded(){return !!alternate||failed&&original.loaded;},get error(){return failed;},get lod(){return original.lod;},
    load(onReady){
      if(dead||alternate)return;if(typeof onReady==="function")readyCallback=onReady;
      if(pending)return;
      if(failed&&Date.now()<retry){original.load();return;}
      pending=true;get(id).then(item=>{if(dead||closed)return;alternate=instantiate(item,original.bones,original.model,canonicalRest);root.name="Персонаж игрока — "+asset.name;failed=false;
        // If a previous request used the stock fallback, remove only its rendered skin meshes.
        for(const child of original.model.children)if(child.isSkinnedMesh&&child.name.startsWith("sl75_"))child.visible=false;
        alternate.pose();const callback=readyCallback;readyCallback=null;callback?.();prune();
      }).catch(e=>{if(dead)return;failed=true;retry=Date.now()+5000;original.load(()=>{if(dead)return;const callback=readyCallback;readyCallback=null;callback?.()});console.warn("Персонаж "+id,e.message);}).finally(()=>pending=false);
    },
    setLOD(near){original.setLOD(near);},color(v){original.color(v);},
    animate(now,speed,opts){original.animate(now,speed,opts);alternate?.pose({walk:true,now,speed});},
    seat(now,opts){const gap=original.seat(now,opts);alternate?.pose(opts);return alternate?Infinity:gap;},
    dispose(){if(dead)return;dead=true;readyCallback=null;alternate?.dispose();alternate=null;original.dispose();},
    snapshot:()=>({...original.snapshot(),id,ready:ctrl.loaded,parts:alternate?.parts||original.snapshot().parts,triangles:alternate?.triangles||null,fallback:failed&&original.loaded,nativeWristGap:alternate?.wristGap??null,nativeWalkAngles:alternate?.walkAngles??null})
   };
   root.userData.sl75=ctrl;return root;
 }
 return {wrap,preload:id=>get(id).then(()=>true),dispose(){closed=true;ab.abort();for(const it of assets.values())if(it.value)disposeShared(it.value.scene);assets.clear();}};
}
window.sl223Avatars=Object.freeze({stock,catalog:Object.freeze([stock,...entries]),clean,active,select,detail:id=>byId.get(clean(id)),scope});
})();
