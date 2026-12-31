// Independent WebRTC room authority. No relay session or account keys.
(()=>{
"use strict";
const uid=()=>crypto.randomUUID().replaceAll("-","");
const modes="free rally race drift drag sprint timeattack convoy tandem teamdrift tournament pursuit tag delivery routeconvoy power".split(" ");
const distance=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s);
const clean=(s,n)=>typeof s==="string"?s.replace(/[<>\x00-\x1f]/g,"").slice(0,n):"";
function room(c,hostId){
 const cars=new Map(),chat=[],epoch=Date.now(),mode=c.gameMode;
 const g={hostId,phase:"waiting",round:0,stage:1,stages:mode==="tournament"?3:1,
   participants:[],minReady:mode==="teamdrift"?4:2,powerCapHp:300};
 let last=0,tagAt=0,links=[],requests=[];
 const car=p=>cars.get(p.id);
 const legal=p=>{
   const s=car(p).powerSpec;
   return mode!=="power"||s&&s.hp<=300&&s.turbo===0&&!s.ecu&&!s.intake&&!s.exhaust;
 };
 const add=p=>g.participants.push({id:p.id,name:p.name,ready:false,active:false,points:0});
 function command(id,a,t){
   if(a==="reset"&&id===hostId){
     g.phase="waiting";g.stage=1;g.participants=[];cars.forEach(add);return true;
   }
   if(!["waiting","results"].includes(g.phase))return false;
   const self=g.participants.find(x=>x.id===id);
   if(a==="ready"||a==="unready"){
     if(a==="ready"&&!legal(self))return false;
     self.ready=a==="ready";return true;
   }
   if(a!=="start"||id!==hostId)return false;
   const group=g.participants.filter(p=>p.ready&&legal(p)&&!car(p).walk&&!car(p).riding);
   if(group.length<g.minReady||mode==="teamdrift"&&group.length!==4||mode==="tandem"&&group.length%2)return false;
   if(g.phase==="results"&&mode==="tournament")g.stage=g.stage%3+1;
   const type=mode==="tournament"?["sprint","drift","race"][g.stage-1]:mode;
   const target=({race:3000,rally:3000,drag:402,sprint:1000,power:3000})[type]||2000;
   const startS=Math.round(cars.get(hostId).s),startAt=t+5000;
   Object.assign(g,{phase:"countdown",round:g.round+1,stageType:type,startAt,startS,target,
     endAt:startAt+(/^(drift|tandem|teamdrift|tag|pursuit)$/.test(type)?120000:600000),
     targetId:group[Math.floor(Math.random()*group.length)].id,winnerId:"",winnerTeam:null,
     sharedCheckpoint:0,teamScores:[],routeStops:[.25,.5,.75,1].map(f=>startS+target*f)});
   for(const p of g.participants){
     const i=group.indexOf(p);
     Object.assign(p,{active:i>=0,gridIndex:i,finished:false,finishMs:null,score:0,progress:0,
       points:g.stage===1?0:p.points,checkpoints:0,role:type==="pursuit"?(i%2?"runner":"police"):"",
       team:type==="teamdrift"?1+Math.floor(i/2):null,pairId:String(Math.floor(i/2)),disqualified:false});
   }
   tagAt=last=startAt;return true;
 }
 function update(t){
   if(g.phase==="countdown"&&t>=g.startAt)g.phase="running";
   if(g.phase!=="running")return;
   const dt=Math.max(0,Math.min(.5,(t-last)/1000));last=t;
   const list=g.participants.filter(p=>p.active),type=g.stageType,elapsed=t-g.startAt;
   const finish=p=>{p.finished=true;p.finishMs=elapsed};
   const drift=p=>Math.abs(car(p).angle)>.12&&car(p).speed>5?Math.min(100,Math.abs(car(p).angle)*car(p).speed*5):0;
   const timed=["drift","tandem","teamdrift","tag","pursuit"].includes(type);
   const shared=["delivery","routeconvoy","convoy"].includes(type);
   for(const p of list){
     if(p.finished||p.disqualified)continue;
     const v=car(p);
     if(v.walk||v.riding||!legal(p)){p.disqualified=true;p.reason="Нарушение условий заезда";continue}
     p.progress=Math.max(0,v.s-g.startS);
     if(type==="drift")p.score+=drift(p)*dt;
     if(type==="tandem"||type==="teamdrift"){
       const mate=list.find(x=>x!==p&&x.pairId===p.pairId);
       p.role=(p.gridIndex%2===0)===(elapsed<60000)?"lead":"follow";
       if(mate&&distance(v,car(mate))<25)p.score+=dt*Math.min(drift(p),drift(mate));
     }
     if(type==="tag"&&p.id===g.targetId){
       p.score+=dt;
       const next=list.find(x=>x!==p&&distance(v,car(x))<4);
       if(next&&t-tagAt>3000){g.targetId=next.id;tagAt=t}
     }
     if(type==="pursuit"&&p.role==="runner"){
       const police=list.find(x=>x.role==="police"&&distance(v,car(x))<4);
       if(police&&elapsed>4000){finish(p);police.score+=120}else p.score+=dt;
     }
     if(type==="rally")p.checkpoints=Math.max(p.checkpoints,Math.floor(p.progress/500));
     if(!timed&&!shared&&p.progress>=g.target)finish(p);
   }
   if(type==="tag")for(const p of list)p.role=p.id===g.targetId?"target":"chaser";
   if(type==="teamdrift")g.teamScores=[1,2].map(team=>({team,score:list.reduce((s,p)=>s+(p.team===team?p.score:0),0)}));
   if(shared&&list.length){
     const stop=g.routeStops[g.sharedCheckpoint];
     if(list.every(p=>type==="delivery"?Math.abs(car(p).s-stop)<20&&car(p).speed<1:car(p).s>=stop)&&
       (type==="delivery"||Math.max(...list.map(p=>p.progress))-Math.min(...list.map(p=>p.progress))<120)){
       g.sharedCheckpoint++;
       for(const p of list){p.checkpoints=g.sharedCheckpoint;if(g.sharedCheckpoint===4)finish(p)}
     }
   }
   if(t>=g.endAt||list.every(p=>p.finished||p.disqualified)||type==="pursuit"&&list.every(p=>p.role!=="runner"||p.finished)){
     g.phase="results";
     const rank=list.filter(p=>!p.disqualified).sort((a,b)=>timed?b.score-a.score:(a.finishMs??Infinity)-(b.finishMs??Infinity)||b.progress-a.progress);
     if(mode==="tournament"){
       rank.forEach((p,i)=>p.points+=rank.length-i);rank.sort((a,b)=>b.points-a.points);
     }
     g.winnerId=rank[0]?.id;
     if(type==="teamdrift")g.winnerTeam=g.teamScores.sort((a,b)=>b.score-a.score)[0].team;
     for(const p of g.participants)p.ready=false;
   }
 }
 function leave(p){
   if(p.riding){const q=cars.get(p.riding);if(q)q.passenger=null;p.riding=null}
   if(p.passenger){const q=cars.get(p.passenger);if(q)q.riding=null;p.passenger=null}
 }
 function detach(id){
   const keep=l=>l.a!==id&&l.b!==id;
   links=links.filter(keep);requests=requests.filter(keep);
 }
 function drop(id){
   const p=cars.get(id);if(!p)return;
   leave(p);detach(id);cars.delete(id);
   g.participants=g.participants.filter(x=>x.id!==id);
   if(g.targetId===id)g.targetId=g.participants.find(x=>x.active)?.id;
 }
 function tow(p,{target,action},t){
   const q=cars.get(target),id=p.id;
   if(action==="detach"){detach(id);return true}
   if(!q||q===p||c.map!=="mud")return false;
   const req=requests.find(r=>r.a===target&&r.b===id);
   if(action==="decline"&&req){detach(id);return true}
   const d=distance(p,q);
   if(d<3.8||d>10.5||[p,q].some(v=>v.walk||v.speed>=1.55||links.some(l=>[l.a,l.b].includes(v.id))))return false;
   if(action==="request"){
     if(requests.some(r=>[r.a,r.b].some(k=>k===id||k===target)))return false;
     requests.push({a:id,b:target,expires:t+30000});return true;
   }
   if(action!=="accept"||!req)return false;
   detach(id);
   const end=(a,b)=>(b.s-a.s)*Math.cos(a.heading)+(b.x-a.x)*Math.sin(a.heading)>0?1:-1;
   links.push({a:target,b:id,ae:end(q,p),be:end(p,q),rest:Math.max(5.5,d)});return true;
 }
 function sync(id,msg){
   const t=Date.now(),s=msg.state;
   if(!s||![s.x,s.s,s.heading,s.px,s.ps,s.ph,s.speed].every(Number.isFinite)||typeof s.vehicle!=="string")return;
   let p=cars.get(id);
   if(!p){if(cars.size>=c.max)return;p={id,name:clean(msg.name,24)||"Игрок"};add(p)}
   const {name,riding,passenger}=p;
   cars.set(id,p={...s,id,name,t,riding,passenger,voice:false});
   if(!p.walk&&p.riding)leave(p);
   requests=requests.filter(r=>r.expires>t);
   links=links.filter(l=>distance(cars.get(l.a),cars.get(l.b))<l.rest+6);
   const ack={};
   if(msg.chat){
     const text=clean(msg.chat.text,200);
     if(text){chat.push({id:uid(),text,name,t,playerId:id});if(chat.length>40)chat.shift()}
     ack.chatAck={id:msg.chat.id,status:text?"ok":"invalid"};
   }
   if(msg.seatAction){
     const a=msg.seatAction,q=cars.get(a.target);
     let ok=false;
     if(a.action==="board"&&p.walk&&!p.riding&&q&&!q.walk&&!q.passenger&&q.speed<2&&Math.hypot(q.x-p.px,q.s-p.ps)<7){
       p.riding=q.id;q.passenger=id;ok=true;
     }else if(a.action==="leave"&&p.riding||a.action==="eject"&&p.passenger){leave(p);ok=true}
     ack.seatAck={id:a.id,ok,message:ok?"Поездка обновлена":"Место недоступно"};
   }
   if(msg.towAction){
     const ok=tow(p,msg.towAction,t);
     ack.towAck={id:msg.towAction.id,ok,message:ok?"Трос · принято":"Остановитесь на расстоянии 4–10 м"};
   }
   if(msg.gameAction){
     const ok=command(id,msg.gameAction.action,t);
     ack.gameAck={id:msg.gameAction.id,ok,message:ok?"Принято":"Проверьте готовность, состав и машины"};
   }
   update(t);
   return {id,serverTime:t,trafficEpoch:epoch,players:[...cars.values()],gameMode:mode,game:g,
     weather:c.weather,mudTime:c.mudTime,traffic:c.traffic,seatProtocol:1,towProtocol:1,
     towRequests:requests.filter(r=>[r.a,r.b].includes(id)).map(r=>({...r,name:cars.get(r.a===id?r.b:r.a).name})),
     towLinks:links,chat:chat.slice(chat.findIndex(x=>x.id===msg.chatSince)+1),chatLatest:chat.at(-1)?.id,...ack};
 }
 return {sync,drop};
}
const pack=o=>"SO1."+btoa(JSON.stringify(o));
function unpack(value,type){
  try{
    if(value.length>32000||!value.trim().startsWith("SO1."))throw Error();
    const o=JSON.parse(atob(value.trim().slice(4)));
    if(o.type!==type||typeof o.sdp!=="string"||!/^\w{32}$/.test(o.key)||!o.sdp.includes("m=application")||/m=(audio|video)/.test(o.sdp))throw Error();
    return o;
  }catch{throw Error("Проверьте код целиком · "+(type==="offer"?"приглашение":"ответ"))}
}
function lobby(q,enter,capacity,mode){
  const button=q("create"),area=document.createElement("div");
  area.style.cssText="grid-column:1/-1;display:grid;gap:6px;padding:8px;border:1px solid #78dacb66;border-radius:10px";
  area.innerHTML='<b>P2P · без игрового сервера</b><small>Укажите имя. Ведущий выбирает настройки выше. Коды содержат сетевые адреса — делитесь только с друзьями.</small><button type="button" id="peerHost">Создать P2P</button><textarea id="peerOffer" rows="2" placeholder="Вставьте приглашение ведущего" style="user-select:text;touch-action:auto;width:100%;box-sizing:border-box"></textarea><button type="button" id="peerJoin">Войти в P2P</button><small role="alert"></small>';
  button.after(area);
  const error=area.lastChild;
  function launch(offer){
    try{
      if(!window.RTCPeerConnection)throw Error("Нужен браузер с WebRTC");
      if(!q("name").value.trim())throw Error("Введите имя вверху");
      if(offer){
        const o=unpack(area.querySelector("textarea").value,"offer"),c=o.cfg;
        if(!c||!/^[A-Z0-9]{6,16}$/.test(c.code)||!modes.includes(c.gameMode)||![...q("map").options].some(x=>x.value===c.map))throw Error("Настройки комнаты не поддерживаются");
        q("mudTime").value=c.mudTime;
        enter(c.code,c.map,c.max,c.weather,c.traffic,false,c.gameMode,"",false,true,o);
      }else{
        q("generate").click();
        enter(q("code").value,q("map").value,capacity(),q("weather").value,Number(q("traffic").value),false,mode.value,"",false,true,true);
      }
    }catch(e){error.textContent=e.message}
  }
  area.querySelector("#peerHost").onclick=()=>launch(false);
  area.querySelector("#peerJoin").onclick=()=>launch(true);
}
function connect(c,sample,receive,gone){
  const host=c.p2p===true,id=uid(),local=host?room(c,id):null;
  const {code,map,max,weather,traffic,gameMode,mudTime}=c;
  let closed=false,pending,guest,timer,waiting=0;
  const peers=new Set(),root=document.createElement("div");
  root.style.cssText="position:fixed;right:10px;top:10px;z-index:2147483646;max-width:94vw;pointer-events:auto;font:14px system-ui;color:#eefaff";
  root.innerHTML=`<style>body.peerRoom #sl89Voice,body.peerRoom #sl89VoiceQuick{display:none!important}
  #peerBox button,#peerBox textarea{font:inherit;color:inherit;background:#20384b;border:1px solid #65918e;border-radius:8px;padding:9px;touch-action:manipulation;cursor:pointer}
  #peerBox textarea{width:100%;box-sizing:border-box;user-select:text;touch-action:auto}
  #peerBox section{width:min(350px,82vw);background:#0d1d2bfa;padding:14px;border:1px solid #679f96;border-radius:14px;max-height:70vh;overflow:auto;touch-action:pan-y}
  #peerBox p{font:14px/1.4 system-ui;margin:9px 0;color:#a6e8df}</style>
  <button id="peerToggle">P2P ▾</button><section><strong>${host?"Ведущий":"Гость"} · ${code}</strong>
  <p role="status"></p><textarea readonly rows="3"></textarea><button id="peerCopy">Скопировать</button>
  <div ${host?"":"hidden"}><p>Вставьте ответ друга сюда</p><textarea rows="2"></textarea><button id="peerAccept">Принять ответ</button> <button id="peerNew">Новое приглашение</button></div>
  <p>Свернуть — кнопкой P2P. Ведущий должен оставаться в игре.</p><button id="peerLeave">Выйти из P2P</button></section>`;
  root.id="peerBox";document.body.append(root);document.body.classList.add("peerRoom");
  const el=k=>root.querySelector(k),[out,input]=root.querySelectorAll("textarea"),status=el("p"),section=el("section");
  const say=s=>status.textContent=s;
  for(const event of ["keydown","keyup","pointerdown","touchstart","click"])root.addEventListener(event,e=>e.stopPropagation());
  el("#peerToggle").onclick=()=>section.hidden=!section.hidden;
  el("#peerLeave").onclick=()=>gone("Вы вышли из P2P");
  el("#peerCopy").onclick=async()=>{if(!out.value)return;out.select();try{await navigator.clipboard.writeText(out.value);say(host?"Отправьте приглашение другу и дождитесь ответа":"Отправьте ответ ведущему")}catch{say("Код выделен. Скопируйте вручную")}};
  function remove(p){
    if(!peers.delete(p))return;
    clearTimeout(p.timeout);p.pc.close();local?.drop(p.id);
    if(p===pending)pending=null;
    if(!closed){if(!host)gone("Связь с ведущим потеряна");else say("Игрок отключён. Можно создать новое приглашение")}
  }
  function bind(p,ch){
    p.ch=ch;
    ch.onopen=()=>{
      if(!peers.has(p))return;
      clearTimeout(p.timeout);
      if(p===pending)pending=null;
      out.value=input.value="";say("Соединение установлено");section.hidden=true;
    };
    ch.onclose=()=>remove(p);
    ch.onmessage=e=>{
      try{
        if(!peers.has(p)||typeof e.data!=="string"||e.data.length>250000)throw Error();
        const msg=JSON.parse(e.data);
        if(host){
          const reply=local.sync(p.id,msg);if(!reply)throw Error();
          ch.send(JSON.stringify(reply));
        }else{
          if(!Array.isArray(msg.players)||msg.players.length>max||msg.gameMode!==gameMode)throw Error();
          waiting=0;receive(msg);
        }
      }catch{remove(p)}
    };
  }
  async function prepare(){
    if(pending)remove(pending);
    if(peers.size>=max-1)return say("Комната заполнена");
    input.value=out.value="";say("Собираем адреса WebRTC…");
    const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    const p={pc,id:uid(),key:host?uid():c.p2p.key};peers.add(p);pending=p;
    pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState))remove(p)};
    try{
      if(host)bind(p,pc.createDataChannel("drive"));
      else{
        guest=p;pc.ondatachannel=e=>bind(p,e.channel);
        await pc.setRemoteDescription({type:"offer",sdp:c.p2p.sdp});
      }
      await pc.setLocalDescription();
      if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
        const finish=()=>{clearTimeout(t);pc.onicegatheringstatechange=null;resolve()};
        const t=setTimeout(finish,4500);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete")finish()};
      });
      if(pending!==p)return;
      const {type,sdp}=pc.localDescription;
      out.value=pack({type,sdp,key:p.key,cfg:host?{code,map,max,weather,traffic,gameMode,mudTime}:undefined});
      say(host?"Отправьте этот код одному другу. Для следующего создайте новый.":"Отправьте этот ответ ведущему и дождитесь подключения.");
    }catch{if(pending===p){remove(p);say("Ошибка WebRTC. Создайте новое приглашение")}}
  }
  el("#peerNew").onclick=prepare;
  el("#peerAccept").onclick=async()=>{
    try{
      const answer=unpack(input.value,"answer"),p=pending;
      if(!p||p.key!==answer.key)throw Error("Ответ от другого приглашения");
      await p.pc.setRemoteDescription({type:"answer",sdp:answer.sdp});
      say("Соединяемся…");p.timeout=setTimeout(()=>{if(pending===p)remove(p)},30000);
    }catch(e){say(e.message)}
  };
  timer=setInterval(()=>{
    if(closed)return;
    const ch=guest?.ch;
    if(!host&&ch?.readyState!=="open")return;
    if(waiting){if(Date.now()-waiting>20000)remove(guest);return}
    const msg=sample();if(!msg)return;
    if(host){const reply=local.sync(id,msg);if(reply)receive(reply)}
    else if(ch.bufferedAmount<16384){ch.send(JSON.stringify(msg));waiting=Date.now()}
  },100);
  prepare();
  return ()=>{closed=true;clearInterval(timer);for(const p of peers)remove(p);root.remove();document.body.classList.remove("peerRoom")};
}
window.SOpeer={connect,lobby};
})();
