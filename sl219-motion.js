/* Северный округ — original articulated humanoid animation controller.
 * Distanced gait, ground-contact IK, transition recovery, view-driven look.
 * Bone convention: humanoid facing +Z, Y up, neutral model-space rest pose.
 * Joint dimensions derive from the installed rig, not a vehicle or a camera.
 */
(()=>{"use strict";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const ramp=(a,b,x)=>smooth((x-a)/(b-a)),angle=x=>Math.atan2(Math.sin(x),Math.cos(x)),tau=Math.PI*2;
function create(T,bones,root,restY,shadow){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(), E=new T.Euler(0,0,0,"YXZ");
  const rest=bones.map(b=>b.position.clone()), lengths={};
  const pelvis=bones[0], torso=bones[1],chest=bones[2],head=bones[3];
  const p0=V(),p1=V(),p2=V(),axis=V(),pole=V(),tmp=V(),dir=V(),inv=Q(),q1=Q(),q2=Q(),qp=Q(),qChest=Q(),qFoot=Q();
  const sourceDown=V(0,-1,0),sourceForward=V(0,0,1);
  const legs=[{side:1,h:10,a:4,offset:0},{side:-1,h:13,a:7,offset:.5}].map(o=>({...o,anchor:null,swingOffsetX:0,swingOffsetZ:0,wasStance:false,footX:0,footY:0,footZ:0,ground:0,pitch:0,roll:0}));
  for(const l of legs){
    lengths[l.h]=[rest[l.h+1].length(),rest[l.h+2].length()];
    lengths[l.a]=[rest[l.a+1].length(),rest[l.a+2].length()];
    l.footX=l.side*Math.abs(rest[l.h].x+rest[l.h+1].x+rest[l.h+2].x)*.84;
  }
  let last=null,prevYaw=null,prevX=null,prevZ=null,phase=0,speed=0,turn=0,headYaw=0,headPitch=0,seatYaw=0,seatPitch=0,seated=false,lastOptions={},lastSpeed=0,contact=0;
  function resetContact(){for(const l of legs){l.anchor=null;l.wasStance=false;l.swingOffsetX=0;l.swingOffsetZ=0;}prevX=prevZ=prevYaw=null;}
  function updateClock(now){
    const dt=last===null?1/60:clamp((now-last)/1000,0,.12);last=now;return dt;
  }
  function basis(x,z,theta){const c=Math.cos(theta),s=Math.sin(theta);return [root.position.x+x*c+z*s,root.position.z-x*s+z*c];}
  function local(x,z,theta){const c=Math.cos(theta),s=Math.sin(theta),dx=x-root.position.x,dz=z-root.position.z;return [dx*c-dz*s,dx*s+dz*c];}
  // Two-link analytic IK in model coordinates. The pole identifies the
  // bend direction, so knees always fold forward and elbows bend outward.
  function solve(index,parentPos,parentQ,target,bend,terminal,maxStretch=1){
    let [l1,l2]=lengths[index];
    p0.copy(rest[index]).applyQuaternion(parentQ).add(parentPos);
    axis.copy(target).sub(p0);let dist=axis.length();if(dist<1e-6){axis.copy(sourceDown);dist=1e-6;}else axis.multiplyScalar(1/dist);
    // The driver and the separately detailed hand model have slightly
    // different anthropometry. Distribute a small reach adjustment over both
    // bones instead of tearing the shoulder or the cuff away from the wrist.
    const stretch=clamp(dist/Math.max(.001,l1+l2-.008),1,maxStretch);
    bones[index+1].position.copy(rest[index+1]).multiplyScalar(stretch);
    bones[index+2].position.copy(rest[index+2]).multiplyScalar(stretch);
    l1*=stretch;l2*=stretch;
    const d=clamp(dist,Math.abs(l1-l2)+.002,l1+l2-.002);
    pole.copy(bend).addScaledVector(axis,-bend.dot(axis));
    if(pole.lengthSq()<1e-7)pole.set(1,0,0).addScaledVector(axis,-axis.x);
    pole.normalize();
    const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
    p1.copy(p0).addScaledVector(axis,along).addScaledVector(pole,height);
    p2.copy(p0).addScaledVector(axis,d);
    dir.copy(p1).sub(p0).normalize().applyQuaternion(inv.copy(parentQ).invert());
    q1.setFromUnitVectors(tmp.copy(rest[index+1]).normalize(),dir);
    bones[index].quaternion.copy(q1);
    qp.copy(parentQ).multiply(q1);
    dir.copy(p2).sub(p1).normalize().applyQuaternion(inv.copy(qp).invert());
    q2.setFromUnitVectors(tmp.copy(rest[index+2]).normalize(),dir);
    bones[index+1].quaternion.copy(q2);
    if(terminal){
      qp.multiply(q2);
      bones[index+2].quaternion.copy(inv.copy(qp).invert().multiply(terminal));
    }
    return Math.abs(dist-d);
  }
  const target=V(),bend=V(),chestPos=V();
  function groundAt(x,z,theta,fn){if(typeof fn!=="function")return 0;const [wx,wz]=basis(x,z,theta),y=fn(wx,-wz);return Number.isFinite(y)?clamp(y-root.position.y,-.28,.28):0;}
  // FIX224: consistent stride distance, a narrower track and upright stance.
  // Half-stride and phase cadence share one definition; no running-in-place.
  function gaitShape(speed){
    const gait=ramp(.025,.55,speed),run=ramp(2.1,3.5,speed);
    return {gait,run,stance:.62-.15*run,half:(.355+.110*run)*gait};
  }
  // Art-directed contact poses: heel strike, heel-to-toe loading,
  // toe-off, knee lift and extension. The distance phase is independent of FPS.
  function feet(dt,gait,run,stance,theta,opts){
    const cycle=phase/tau,half=gaitShape(speed).half,move=opts.position!==false,ground=opts.ground;
    contact=0;
    for(const l of legs){
      const q=(cycle+l.offset)%1,isStance=q<stance,k=isStance?q/stance:(q-stance)/(1-stance);
      const sw=smooth(k),swing=isStance?0:Math.sin(Math.PI*k);
      const x=l.side*mix(.125,.108,run*gait)+turn*(isStance?-.008:.019*swing);
      const z=(isStance?1-2*k:-1+2*sw)*half;
      const lift=isStance?0:(.068+.122*run)*Math.pow(Math.max(0,swing),1.35)*gait;
      let lx=x,lz=z;
      const locking=gait>.25&&move&&Math.abs(turn)<2.6;
      if(isStance&&locking){
        if(!l.wasStance||!l.anchor)l.anchor=basis(x,z,theta);
        const [ax,az]=local(l.anchor[0],l.anchor[1],theta);
        // Limit stance lock to an anatomically attainable correction.
        const error=Math.hypot(ax-x,az-z),gain=error>.17?.17/error:1;
        lx=mix(x,ax,gain*gait);lz=mix(z,az,gain*gait);l.swingOffsetX=lx-x;l.swingOffsetZ=lz-z;
        contact++;
      }else{
        if(l.wasStance&&l.anchor)l.anchor=null;
        const fade=isStance?0:(1-sw);
        lx+=l.swingOffsetX*fade*gait;lz+=l.swingOffsetZ*fade*gait;
        if(!locking){l.anchor=null;l.swingOffsetX*=Math.exp(-dt*14);l.swingOffsetZ*=Math.exp(-dt*14);}
      }
      l.wasStance=isStance&&locking;
      const gy=groundAt(lx,lz,theta,ground);
      l.ground=mix(l.ground,gy,1-Math.exp(-dt*22));
      const heel=isStance?(-.12*Math.exp(-k*10)+.23*ramp(.64,1,k)):(.21*(1-sw)-.12*sw);
      // The terrain normal is sampled only for a foreground actor.
      let terrainPitch=0,terrainRoll=0;
      if(opts.detailed&&ground){
        terrainPitch=-Math.atan2(groundAt(lx,lz+.09,theta,ground)-groundAt(lx,lz-.09,theta,ground),.18);
        terrainRoll=Math.atan2(groundAt(lx+.07,lz,theta,ground)-groundAt(lx-.07,lz,theta,ground),.14);
      }
      l.pitch=mix(l.pitch,clamp(terrainPitch+heel*gait,-.55,.55),1-Math.exp(-dt*27));
      l.roll=mix(l.roll,clamp(terrainRoll,-.32,.32),1-Math.exp(-dt*20));
      l.footX=lx;l.footZ=lz;l.footY=Math.max(.055,rest[l.h].y+rest[l.h+1].y+rest[l.h+2].y+restY)+l.ground+lift+(isStance?Math.abs(heel)*.095*gait:0);
    }
  }
  function poseWalk(now,dt,opts){
    const {gait,run,stance}=gaitShape(speed);
    const p=phase,breath=Math.sin(now*.00215),shift=Math.sin(now*.00072),idle=1-gait,lean=clamp(turn*.045,-.16,.16);
    feet(dt,gait,run,stance,root.rotation.y+Math.PI,opts);
    // Weight moves over the supporting leg; the pelvis and shoulder girdle
    // counter-rotate, while the head maintains a stable look direction.
    const support=Math.cos(p),step=Math.sin(p);
    const floor=(legs[0].ground+legs[1].ground)*.5;
    // Do not permanently crouch: stand near anatomical rest height and lower
    // only as far as the currently planted ankle requires. Dynamic reach
    // below determines rise and fall through the stride.
    pelvis.position.set(.008*shift*idle+.023*support*gait,
      restY-.003*idle+.008*gait+.003*breath*idle-.035*run*gait+floor,
      .003*breath*idle+.010*run*gait);
    pelvis.rotation.set(.010+.050*run*gait,.061*step*gait+.012*shift*idle,.020*support*gait+lean*.28+.009*shift*idle,"YXZ");
    torso.rotation.set(.005+.065*run*gait+.009*breath*idle,-.049*step*gait+headYaw*.09,-.012*support*gait+lean*.35,"YXZ");
    chest.rotation.set(.004+.028*run*gait+.006*breath,-.062*step*gait+headYaw*.18,-.016*support*gait+lean*.20,"YXZ");
    head.rotation.set(-headPitch-.045*run*gait-.008*breath,headYaw*.73+.016*step*gait,-.010*support*gait-lean*.35,"YXZ");
    // Lower the hips just enough to keep the support leg in reach, so
    // heel contact survives abrupt slope and step-length changes.
    let extension=0;
    for(const l of legs){
      p0.copy(rest[l.h]).applyQuaternion(pelvis.quaternion).add(pelvis.position);
      const dy=p0.y-l.footY,dx=p0.x-l.footX,dz=p0.z-l.footZ,L=lengths[l.h][0]+lengths[l.h][1]-.006;
      const allowed=Math.sqrt(Math.max(.08,L*L-dx*dx-dz*dz));
      extension=Math.max(extension,dy-allowed);
    }
    pelvis.position.y-=Math.min(.24+.025*run,Math.max(0,extension));
    // Solve the legs from actual foot targets; a planted foot stays in
    // world space as the body advances instead of skating across the road.
    for(const l of legs){
      target.set(l.footX,l.footY,l.footZ);
      bend.set(.025*l.side,0,1);
      qFoot.setFromEuler(E.set(l.pitch, l.side*.045*(1-run*.7), l.roll,"YXZ"));
      solve(l.h,pelvis.position,pelvis.quaternion,target,bend,qFoot);
      bones[l.a+1].position.copy(rest[l.a+1]);bones[l.a+2].position.copy(rest[l.a+2]);
      const q=(p/tau+l.offset)%1;
      const swing=Math.cos(q*tau+.09)+.09*Math.sin(2*q*tau+.3);
      // Relaxed hands hang beside the thighs; opposite arm/leg timing,
      // independent shoulder elevation, elbow follow-through and wrist twist.
      bones[l.a].rotation.set(swing*(.34+.31*run)*gait-.025*idle+.040*lean, l.side*(.028+.045*run*gait)+.025*step*gait,-l.side*(.435-.040*run*gait+.012*support*gait+.012*breath*idle),"YXZ");
      bones[l.a+1].rotation.set(-(.19+.62*run*gait+.27*Math.max(0,-swing)*gait+.043*shift*idle*l.side),.02*l.side,.018*l.side,"YXZ");
      bones[l.a+2].rotation.set(.027+.072*swing*gait-.015*breath*idle,.025*l.side+.045*swing*gait,.024*l.side*idle,"YXZ");
    }
    shadow.visible=true;shadow.scale.y=.74+.18*gait;
  }
  function walk(now,targetSpeed=0,opts={}){
    const dt=updateClock(now);if(seated){resetContact();speed=0;seated=false;phase=0;}
    targetSpeed=clamp(Number(targetSpeed)||0,0,3.8);lastSpeed=targetSpeed;
    let travelled=0,dyaw=0;const hasPosition=prevYaw!==null;
    if(hasPosition){dyaw=angle(root.rotation.y-prevYaw);travelled=Math.hypot(root.position.x-prevX,root.position.z-prevZ);}
    if(travelled>1.4){resetContact();travelled=0;}
    prevX=root.position.x;prevZ=root.position.z;prevYaw=root.rotation.y;
    turn=mix(turn,dt>0?clamp(dyaw/dt,-4,4):0,1-Math.exp(-dt*11));
    // A tiny stepping gait during a standing pivot; movement itself is unchanged.
    const pivot=targetSpeed<.08?Math.min(.48,Math.abs(turn)*.15):0;
    speed=mix(speed,Math.max(targetSpeed,pivot),1-Math.exp(-dt*(targetSpeed<speed?13:8)));
    if(targetSpeed===0&&pivot===0&&speed<.025){speed=0;for(const l of legs){l.anchor=null;l.wasStance=false;l.swingOffsetX=l.swingOffsetZ=0;}}
    const {stance,half}=gaitShape(speed),stride=Math.max(.16,2*half);
    const strideTravel=opts.position===false||!hasPosition?speed*dt:Math.min(.75,travelled)+pivot*dt;
    phase=(phase+tau*strideTravel*stance/stride)%tau;
    headYaw=mix(headYaw,clamp(Number(opts.yaw)||0,-1.05,1.05),1-Math.exp(-dt*10));
    headPitch=mix(headPitch,clamp(Number(opts.pitch)||0,-.55,.50),1-Math.exp(-dt*10));
    lastOptions=opts;poseWalk(now,dt,opts);
  }
  function sit(now,opts={}){
    if(!opts||typeof opts!=="object")opts={};
    const dt=updateClock(now);if(!seated){resetContact();seatYaw=seatPitch=0;seated=true;}
    lastOptions=opts;shadow.visible=false;speed=0;phase=0;
    const driver=!!opts.driver, breath=Math.sin(now*.0021),yaw=clamp(Number(opts.yaw)||0,-1.37,1.37),pitch=clamp(Number(opts.pitch)||0,-.60,.55);
    seatYaw=mix(seatYaw,yaw,1-Math.exp(-dt*13));seatPitch=mix(seatPitch,pitch,1-Math.exp(-dt*13));
    const fitted=driver&&opts.wheel&&[opts.wheel.x,opts.wheel.y,opts.wheel.z,opts.wheel.radius].every(Number.isFinite)?opts.wheel:null;
    const wheel=fitted?{x:clamp(fitted.x,-.20,.20),y:clamp(fitted.y,1.0,1.50),z:clamp(fitted.z,.28,.72),r:clamp(fitted.radius,.16,.32),rx:clamp(Number(fitted.rx)||0,-.70,.70)}:{x:0,y:1.23,z:.43,r:.225,rx:-.38};
    const wristTargets=driver&&Array.isArray(opts.wrists)&&opts.wrists.length===2?opts.wrists:null;
    const deep=wristTargets?Math.max(...wristTargets.map(w=>Number(w.z)||0)):wheel.z;
    const reachLean=driver?ramp(.40,.80,deep)*.30:0;
    pelvis.position.set(0,restY-.012,reachLean*.16);pelvis.rotation.set(-.09+reachLean*.35,0,.006*breath,"YXZ");
    torso.rotation.set(-.085+reachLean,seatYaw*.08,.005*breath,"YXZ");
    chest.rotation.set(.045+.009*breath+reachLean*.35,seatYaw*.11,0,"YXZ");
    head.rotation.set(-seatPitch+.035+.010*breath,seatYaw*.81,seatYaw*-.035,"YXZ");
    // Original avatar rest height and eye-anchor placement are preserved.
    // Ankles remain below forward knees, with feet supported at floor height.
    for(const l of legs){
      target.set(l.side*.17,.37,driver?.43:.37);bend.set(l.side*.12,0,1);
      qFoot.setFromEuler(E.set(driver?-.13:-.035,l.side*.055,0,"YXZ"));
      solve(l.h,pelvis.position,pelvis.quaternion,target,bend,qFoot);
    }
    chestPos.copy(rest[1]).applyQuaternion(pelvis.quaternion).add(pelvis.position);
    qChest.copy(pelvis.quaternion).multiply(torso.quaternion);
    chestPos.add(tmp.copy(rest[2]).applyQuaternion(qChest));qChest.multiply(chest.quaternion);
    let worstGap=0;
    for(const l of legs){
      const steer=clamp(Number(opts.steer)||0,-1,1), a=steer*.65;
      const wrist=wristTargets?.find(w=>w.side===l.side);
      const fittedWrist=!!wrist&&[wrist.x,wrist.y,wrist.z].every(Number.isFinite);
      if(fittedWrist)target.set(wrist.x,wrist.y,wrist.z);
      else if(driver){
        // Measured rim centre, radius and tilt for this specific car. The
        // anatomically limited IK prevents dislocated shoulders on extreme fits.
        const contact=Number.isFinite(opts.rimAngle)&&window.sl225GripPose?window.sl225GripPose(opts.rimAngle,-l.side,1,true,opts.gripProfile,opts.returnSlip):null;
        const pitch=contact?.pitch??(l.side*a),radius=wheel.r+(contact?.release||0)*.022;
        const wx=l.side*radius*Math.cos(pitch),wy=radius*Math.sin(pitch);
        target.set(wheel.x+wx,wheel.y+wy*Math.cos(wheel.rx),wheel.z-wy*Math.sin(wheel.rx)-(contact?.release||0)*.044);
      }else target.set(l.side*.16,1.015,.28);
      const gesture=driver&&l.side<0&&!fittedWrist?window.sl226Gesture?.pose(opts.gesture226):null;
      if(gesture&&opts.gesture226){const contact=Number.isFinite(opts.rimAngle)&&window.sl225GripPose?window.sl225GripPose(opts.rimAngle,1,1,true,opts.gripProfile,opts.returnSlip):null;
        if(gesture.cig&&gesture.weight<1){const a=Math.max(.30,Math.min(1.10,(contact?.pitch??0)+.48));target.lerp(tmp.set(wheel.x-wheel.r*Math.cos(a)+.045,wheel.y+wheel.r*Math.sin(a)*Math.cos(wheel.rx)-.045,wheel.z-wheel.r*Math.sin(a)*Math.sin(wheel.rx)-.055),1-gesture.weight);}
        if(gesture.weight>.001){const off=tmp.set(.001,-.060,.095).applyQuaternion(qp.setFromEuler(E.set(...gesture.rot,"XYZ")));target.lerp(tmp.set(-(gesture.offset[0]+off.x)/.81,1.68+(gesture.offset[1]+off.y)/.81,.127-(gesture.offset[2]+off.z)/.81),gesture.weight);}
      }
      bend.set(l.side*.8,-.55,.1);
      qFoot.setFromEuler(E.set(driver?-.80:-.15,driver?l.side*-.26:l.side*.12,driver?l.side*.14:0,"YXZ"));
      if(gesture&&gesture.weight>.001)qFoot.slerp(qp.setFromEuler(E.set(-.35,.8,-.5,"YXZ")),gesture.weight);
      const gap=solve(l.a,chestPos,qChest,target,bend,qFoot,fittedWrist?1.42:1.12);
      worstGap=Math.max(worstGap,gap);
    }
    return worstGap;
  }
  function reapply(now){if(seated)sit(now,lastOptions);else poseWalk(now,1/60,lastOptions);}
  return {walk,sit,reapply,resetContact,snapshot:()=>({mode:seated?"seated":"walk",speed,phase,turn,headYaw:seated?seatYaw:headYaw,headPitch:seated?seatPitch:headPitch,contact,feet:legs.map(l=>[l.footX,l.footY,l.footZ])})};
}
window.sl219Motion={create,version:224};
})();
