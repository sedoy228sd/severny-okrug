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
// MQTT 3.1.1 over WSS, clean sessions, QoS 0, no retained messages.
// Only public listings, anonymous discovery and encrypted handshakes.
const prefix="severny-okrug/rooms-v2/";
const encode=s=>Array.from(new TextEncoder().encode(s));
const str=s=>{const b=encode(s);return [b.length>>8,b.length&255,...b]};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function identity(){
 const keys=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},false,["deriveKey"]);
 const pub=b64(await crypto.subtle.exportKey("raw",keys.publicKey));
 async function key(other){
   const publicKey=await crypto.subtle.importKey("raw",un64(other),{name:"ECDH",namedCurve:"P-256"},false,[]);
   return crypto.subtle.deriveKey({name:"ECDH",public:publicKey},keys.privateKey,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
 }
 return {pub,async wrap(other,s){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   return {pub,iv:b64(iv),data:b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(other),new TextEncoder().encode(s)))};
 },async read(m){
   if(m.data.length>46000)throw Error();
   return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(m.iv)},await key(m.pub),un64(m.data)));
 }};
}
function broker(topics,ready,handle,offline){
 let ws,closed=false,retry,heartbeat,deadline,connected=false;
 function send(type,bytes){
   if(ws?.readyState!==1)return;
   let n=bytes.length,h=[type];
   do{const b=n%128;n=Math.floor(n/128);h.push(b+(n?128:0))}while(n);
   ws.send(Uint8Array.from([...h,...bytes]));
 }
 const publish=(topic,obj)=>{if(connected)send(48,[...str(prefix+topic),...encode(JSON.stringify(obj))])};
 function start(){
   if(closed)return;
   const socket=ws=new WebSocket("wss://broker.emqx.io:8084/mqtt","mqtt");
   ws.binaryType="arraybuffer";
   deadline=setTimeout(()=>socket.close(),10000);
   ws.onopen=()=>send(16,[...str("MQTT"),4,2,0,40,...str("so"+uid().slice(0,20))]);
   ws.onmessage=e=>{
     const bytes=new Uint8Array(e.data);
     for(let i=0;i<bytes.length;){
       const kind=bytes[i++]>>4;let n=0,f=1,d;
       do{if(i>=bytes.length||f>2097152)return;d=bytes[i++];n+=(d&127)*f;f*=128}while(d&128);
       const end=i+n;if(end>bytes.length)return;
       if(kind===2&&bytes[i+1]===0)send(130,[0,1,...topics.flatMap(t=>[...str(prefix+t),0])]);
       if(kind===9&&!connected){
         clearTimeout(deadline);connected=true;
         heartbeat=setInterval(()=>send(192,[]),15000);ready(publish);
       }
       if(kind===3&&n<50000){
         const len=bytes[i]*256+bytes[i+1],decoder=new TextDecoder();
         const topic=decoder.decode(bytes.slice(i+2,i+2+len)).slice(prefix.length);
         try{const msg=JSON.parse(decoder.decode(bytes.slice(i+2+len,end)));
           if(msg&&typeof msg==="object")Promise.resolve(handle(topic,msg,publish)).catch(()=>{});
         }catch{}
       }
       i=end;
     }
   };
   ws.onclose=()=>{clearInterval(heartbeat);clearTimeout(deadline);connected=false;
     if(!closed){offline();retry=setTimeout(start,5000)}};
 }
 start();
 return {publish,stop(){closed=true;clearTimeout(retry);clearTimeout(deadline);clearInterval(heartbeat);ws?.close()}};
}
function lobby(q,enter,capacity,mode,box,lifetime,refresh,cancelRefresh,cfg){
 const create=q("create"),grid=box.querySelector(".sl59Grid"),card=create.closest("section"),list=grid.firstElementChild;
 const style=document.createElement("style");
 style.textContent=`.slOnlineBox[data-peer] .sl59Grid>section:first-child,.slOnlineBox[data-peer] .sl59Advanced,.slOnlineBox[data-peer] #sl141CreatePassword,.slOnlineBox[data-peer] label[for=sl141CreatePassword],.slOnlineBox[data-peer] #sl141CreatePassword+small,.slOnlineBox[data-peer] .sl59Grid>section:last-child>small:first-of-type,.slOnlineBox[data-peer] [data-sl-net=mudHistoryWrap],.slOnlineBox:not([data-peer]) .peerOnly{display:none!important}
 .slOnlineBox .peerOnly{min-width:0}.peerOnly textarea{background:#102131;color:white;border:1px solid #63948f;border-radius:8px;box-sizing:border-box;width:100%;user-select:text;touch-action:auto;padding:8px}
 .peerOnly button{width:100%;margin:4px 0}.peerOnly small{display:block;margin:6px 0}.peerOnly input[type=checkbox]{width:auto;appearance:auto}`;
 box.append(style);
 const directory=document.createElement("section");directory.className="sl59Card peerOnly";
 directory.innerHTML='<h3>Открытые комнаты</h3><div id="peerRooms"></div><small></small><h3>Вход по приглашению</h3><textarea rows="3" id="peerOffer" placeholder="Код от ведущего"></textarea><button type="button" id="peerJoin">Войти по приглашению</button><small role="alert"></small>';
 list.after(directory);
 const options=document.createElement("div");options.className="peerOnly";
 options.innerHTML='<label><input id="peerPublic" type="checkbox" checked> Показывать всем в списке</label><small>Без отметки — только по приглашению. Коды содержат сетевые адреса. Передавайте их лично.</small>';
 create.before(options);
 const toggle=document.createElement("button");toggle.type="button";grid.after(toggle);
 const rooms=directory.querySelector("#peerRooms"),info=directory.querySelector("small"),error=directory.lastChild;
 const entries=new Map();let bus,expire;
 function status(text){q("connection").dataset.state="ok";q("connectionText").textContent=text}
 function stop(){bus?.stop();bus=null;clearInterval(expire)}
 function show(){
   for(const [key,r] of entries)if(Date.now()-r.at>26000){r.btn.remove();entries.delete(key)}
   info.textContent=entries.size?"Нажмите на комнату для входа":"Пока нет открытых комнат";
 }
 function scan(){
   if(!box.open||!box.hasAttribute("data-peer")||cfg?.p2p)return stop();
   if(bus)return;
   status("Можно создать комнату или войти по приглашению");
   expire=setInterval(show,4000);
   bus=broker(["list"],send=>{status("Общий список · прямое подключение");send("find",{});show()},(_,m)=>{
     if(!/^[a-f0-9]{32}$/.test(m.id)||typeof m.pub!=="string"||m.pub.length!==88)return;
     const old=entries.get(m.id);
     if(m.closed){old?.btn.remove();entries.delete(m.id);show();return}
     if(!valid(m.cfg)||!Number.isInteger(m.count)||m.count<1||m.count>m.cfg.max||!old&&entries.size>=60)return;
     const btn=old?.btn||document.createElement("button"),c=m.cfg;
     btn.type="button";btn.className="sl59Room";btn.disabled=m.count>=c.max;
     const label=(select,value)=>[...select.options].find(x=>x.value===value)?.textContent;
     btn.textContent=label(q("map"),c.map)+" · "+label(mode,c.gameMode)+" · "+c.code+" · "+m.count+"/"+c.max;
     btn.onclick=()=>launch({join:m.id,pub:m.pub,cfg:c});
     if(!old)rooms.append(btn);entries.set(m.id,{at:Date.now(),btn});show();
   },()=>status("Список недоступен · можно войти по приглашению"));
 }
 function choose(peer){
   box.toggleAttribute("data-peer",peer);toggle.textContent=peer?"Старые серверные комнаты":"Вернуться к прямым комнатам";
   if(peer){cancelRefresh();scan()}else{stop();if(box.open)refresh(true)}
 }
 toggle.onclick=()=>choose(!box.hasAttribute("data-peer"));
 choose(!cfg||!!cfg.p2p);
 box.addEventListener("toggle",scan,{signal:lifetime.signal});
 lifetime.signal.addEventListener("abort",stop,{once:true});
 function valid(c){return c&&typeof c.code==="string"&&/^[A-Z0-9]{6,16}$/.test(c.code)&&modes.includes(c.gameMode)&&
   Number.isInteger(c.max)&&c.max>=2&&c.max<=20&&[...q("map").options].some(x=>x.value===c.map)&&typeof c.weather==="string"&&Number.isInteger(c.traffic)}
 function launch(offer){
   try{
     if(!window.RTCPeerConnection)throw Error("Нужен браузер с WebRTC");
     if(!q("name").value.trim()){q("name").focus();throw Error("Введите имя вверху")}
     if(offer){
       const o=offer===true?unpack(directory.querySelector("textarea").value,"offer"):offer,c=o.cfg;
       if(!valid(c))throw Error("Настройки комнаты не поддерживаются");
       q("mudTime").value=c.mudTime;
       enter(c.code,c.map,c.max,c.weather,c.traffic,false,c.gameMode,"",false,true,o);
     }else{
       q("generate").click();
       enter(q("code").value,q("map").value,capacity(),q("weather").value,Number(q("traffic").value),false,mode.value,"",false,true,options.querySelector("input").checked?{publicHost:true}:true);
     }
   }catch(e){error.textContent=e.message;status(e.message)}
 }
 create.addEventListener("click",e=>{if(box.hasAttribute("data-peer")){e.preventDefault();e.stopImmediatePropagation();launch(false)}},true);
 directory.querySelector("#peerJoin").onclick=()=>launch(true);
}
function connect(c,sample,receive,gone){
  const isPublic=!!(c.p2p.publicHost||c.p2p.join),host=c.p2p===true||!!c.p2p.publicHost,id=uid(),local=host?room(c,id):null;
  const {code,map,max,weather,traffic,gameMode,mudTime}=c;
  let announce=()=>{},publicKey="",joinedPeer=false,closed=false,pending,guest,timer,waiting=0;
  const peers=new Set(),root=document.createElement("div");
  root.style.cssText="position:fixed;right:10px;top:10px;z-index:2147483646;max-width:94vw;pointer-events:auto;font:14px system-ui;color:#eefaff";
  root.innerHTML=`<style>body:not(:has(#pause:not([hidden]))) #peerBox:has(section[hidden]){display:none!important} #peerBox section[hidden]{display:none!important} body.peerRoom #sl89Voice,body.peerRoom #sl89VoiceQuick{display:none!important}
  #peerBox button,#peerBox textarea{font:inherit;color:inherit;background:#20384b;border:1px solid #65918e;border-radius:8px;padding:9px;touch-action:manipulation;cursor:pointer}
  #peerBox textarea{width:100%;box-sizing:border-box;user-select:text;touch-action:auto}
  #peerBox section{width:min(350px,82vw);background:#0d1d2bfa;padding:14px;border:1px solid #679f96;border-radius:14px;max-height:70vh;overflow:auto;touch-action:pan-y}
  #peerBox p{font:14px/1.4 system-ui;margin:9px 0;color:#a6e8df}</style>
  <button id="peerToggle">Комната · приглашения</button><section><strong>${host?"Ведущий":"Гость"} · ${code}</strong>
  <p role="status"></p><textarea readonly rows="3"></textarea><button id="peerCopy">Скопировать</button>
  <div ${host?"":"hidden"}><p>Вставьте ответ друга сюда</p><textarea rows="2"></textarea><button id="peerAccept">Принять ответ</button> <button id="peerNew">Новое приглашение</button></div>
  <p>Приглашения доступны в паузе. Ведущий должен оставаться в игре.</p><button id="peerLeave">Выйти из комнаты</button></section>`;
  root.id="peerBox";document.body.append(root);document.body.classList.add("peerRoom");
  const el=k=>root.querySelector(k),[out,input]=root.querySelectorAll("textarea"),status=el("p"),section=el("section");
  const say=s=>status.textContent=s;
  for(const event of ["keydown","keyup","pointerdown","touchstart","click"])root.addEventListener(event,e=>e.stopPropagation());
  section.hidden=host&&isPublic;el("#peerToggle").onclick=()=>section.hidden=!section.hidden;
  el("#peerLeave").onclick=()=>gone("Вы вышли из P2P");
  el("#peerCopy").onclick=async()=>{if(!out.value)return;out.select();try{await navigator.clipboard.writeText(out.value);say(host?"Отправьте приглашение другу и дождитесь ответа":"Отправьте ответ ведущему")}catch{say("Код выделен. Скопируйте вручную")}};
  function remove(p){
    if(!peers.delete(p))return;
    clearTimeout(p.timeout);p.pc.close();local?.drop(p.id);
    if(p===pending)pending=null;
    if(!closed){announce();if(!host)gone("Не удалось сохранить прямую связь с ведущим. Проверьте сеть");else say("Игрок отключён. Можно создать новое приглашение")}
  }
  function bind(p,ch){
    p.ch=ch;
    ch.onopen=()=>{
      if(!peers.has(p))return;
      clearTimeout(p.timeout);
      if(p===pending)pending=null;
      joinedPeer=true;if(!host||!p.remote){out.value=input.value="";section.hidden=true}say("Соединение установлено");announce();if(!host)directory?.stop();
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
  async function prepare(remote=null,pub=null){
    if(!remote&&pending)remove(pending);
    if(peers.size>=max-1)return say("Комната заполнена");
    if(!remote){input.value=out.value="";say("Собираем адреса WebRTC…")}
    const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    const p={pc,id:uid(),key:host?uid():c.p2p.key};peers.add(p);if(!remote)pending=p;else{p.remote=remote;p.pub=pub;p.timeout=setTimeout(()=>remove(p),35000)}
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
      if(remote){p.offer=pack({type:"offer",sdp:pc.localDescription.sdp,key:p.key,cfg:{code,map,max,weather,traffic,gameMode,mudTime}});return p}if(pending!==p)return;
      const {type,sdp}=pc.localDescription;
      out.value=pack({type,sdp,key:p.key,cfg:host?{code,map,max,weather,traffic,gameMode,mudTime}:undefined});
      say(host?"Отправьте этот код одному другу. Для следующего создайте новый.":"Отправьте этот ответ ведущему и дождитесь подключения.");
    }catch{if(remote)remove(p);else if(pending===p){remove(p);say("Ошибка WebRTC. Создайте новое приглашение")}}
  }
  el("#peerNew").onclick=()=>prepare();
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
  let directory,advertTimer,joinTimeout;
  async function discover(){
    const auth=await identity();publicKey=auth.pub;if(closed)return;
    const cfg={code,map,max,weather,traffic,gameMode,mudTime};
    if(host){
      let lastAd=0;
      const count=()=>1+[...peers].filter(p=>p.ch?.readyState==="open").length;
      const advertise=()=>{lastAd=Date.now();directory.publish("list",{id,pub:auth.pub,cfg,count:count()})};
      directory=broker(["find",id],()=>{
        say("Комната в общем списке. Друзья могут войти через «Онлайн».");
        advertise();clearInterval(advertTimer);advertTimer=setInterval(advertise,8500);
      },async(topic,m,send)=>{
        if(topic==="find"){if(Date.now()-lastAd>650)advertise();return}
        if(!/^[a-f0-9]{32}$/.test(m.from)||typeof m.pub!=="string"||m.pub.length!==88)return;
        if(m.ask){
          if(peers.size>=max-1||[...peers].some(p=>p.remote===m.from))return;
          const p=await prepare(m.from,m.pub);
          if(p?.offer)send(m.from,await auth.wrap(m.pub,p.offer));
        }else{
          const p=[...peers].find(p=>p.remote===m.from&&p.pub===m.pub);
          if(!p||p.pc.remoteDescription)return;
          const o=unpack(await auth.read(m),"answer");
          if(p.key===o.key)await p.pc.setRemoteDescription({type:"answer",sdp:o.sdp});
        }
      },()=>{say("Список недоступен. Используйте «Новое приглашение».");section.hidden=false});
      announce=advertise;
    }else{
      const target=c.p2p;
      say("Запрашиваем подключение…");
      directory=broker([id],send=>send(target.join,{from:id,pub:auth.pub,ask:true}),async(_,m,send)=>{
        if(m.pub!==target.pub||guest)return;
        const offer=unpack(await auth.read(m),"offer");
        if(offer.cfg.code!==code||offer.cfg.map!==map||offer.cfg.gameMode!==gameMode)return;
        c.p2p=offer;
        await prepare();
        if(out.value){send(target.join,{...await auth.wrap(target.pub,out.value),from:id});out.value="";say("Устанавливаем прямое соединение…")}
      },()=>say("Список временно недоступен. Попробуйте приглашение ведущего."));
      joinTimeout=setTimeout(()=>{if(!joinedPeer){say("Соединение не установлено. Проверьте сеть или попросите приглашение.");section.hidden=false}},30000);
    }
  }
  if(isPublic)discover().catch(()=>{section.hidden=false;say("Список недоступен. Войдите по приглашению.")});
  else prepare();
  return ()=>{
    closed=true;clearInterval(timer);clearInterval(advertTimer);clearTimeout(joinTimeout);
    if(isPublic&&host&&directory)directory.publish("list",{id,pub:publicKey,closed:true});
    directory?.stop();for(const p of peers)remove(p);root.remove();document.body.classList.remove("peerRoom")
  };

}
window.SOpeer={connect,lobby};
})();
