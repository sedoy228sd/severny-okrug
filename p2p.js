// Independent WebRTC room authority. No relay session or account keys.
(()=>{
"use strict";
const uid=()=>crypto.randomUUID().replaceAll("-","");
const modes="free rally race drift drag sprint timeattack convoy tandem teamdrift tournament pursuit tag delivery routeconvoy power".split(" ");
const distance=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s);
const clean=(s,n)=>typeof s==="string"?s.replace(/[<>\x00-\x1f]/g,"").slice(0,n):"";
// FIX222: titles are optional metadata, not identities or join codes.
const roomTitle=value=>typeof value==="string"?Array.from(value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/gu,"").trim()).slice(0,48).join(""):"";
let activeRoomTitle="";
let sequence=0,chatSequence=0;
const MAX_CHAT_HISTORY=40,CHAT_MIN_INTERVAL=750,CHAT_WINDOW_MS=10000,CHAT_MAX_WINDOW=8,CHAT_ACK_CACHE=64;
function randomInt(n){if(n<1)throw Error('empty group');const a=new Uint32Array(1),limit=2**32-(2**32%n);do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n;}
const cars=new Set(['bmw','audi','lada','e60','vaz7','subaru','markii','sclass','honda','jzx81','taycan','g63','jzx100','vaz2114','cls63','skyline','f90','f10','chaser','octavia','octavia_dps','priora','granta','granta_painted','x5','x6','gelik']);
const partKeys=['front','rear','hood','left','right','headLeft','headRight','tailLeft','tailRight','rearLeft','rearRight','bullbar'];
const fail=(status,message)=>Object.assign(new Error(message),{status});
// FIX135: only catalog IDs and bounded transform values travel over the relay.
const vinylZones=new Set(["leftBody","rightBody","frontBody","rearBody","hood","roof","trunk","frontGlass","rearGlass","leftGlass","rightGlass"]);
function vinyls(list){
  if(!Array.isArray(list))return [];
  const bound=(v,min,max,d)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
  return list.slice(0,12).filter(v=>v&&typeof v==="object"&&!Array.isArray(v)&&typeof v.id==="string"&&/^V[0-9]{3}$/.test(v.id)&&Number(v.id.slice(1))>=1&&Number(v.id.slice(1))<=220&&vinylZones.has(v.zone)).map(v=>({id:v.id,zone:v.zone,x:Math.round(bound(v.x,0,100,50)),y:Math.round(bound(v.y,0,100,50)),size:Math.round(bound(v.size,.12,2.4,.65)*100)/100,angle:Math.round(bound(v.angle,-180,180,0))}));
}
function tuning(t,vehicle){
  if(!t||typeof t!=='object'||Array.isArray(t))return undefined;
  const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v.toLowerCase():null;
  const clamp=(n,max)=>Number.isFinite(n)?Math.round(Math.max(0,Math.min(max,n))*10)/10:0;
  const camber=n=>Number.isFinite(n)?Math.round(Math.max(-10,Math.min(3,n))*10)/10:0;
  const limit=vehicle==='audi'||vehicle==='markii'?4.5:6,legacy=clamp(t.lower,limit);
  const liftLimit=["g63","gelik","x5","x6"].includes(vehicle)?27:24;
  const height=n=>Number.isFinite(n)?Math.round(Math.max(-limit,Math.min(liftLimit,n))*10)/10:-legacy;
  const frontHeight=height(t.frontHeight),rearHeight=height(t.rearHeight),lower=Math.round(Math.max(0,-(frontHeight+rearHeight)/2)*10)/10;
  const plateCountry=['stock','ru','by','kz','ua','de','eu','custom'].includes(t.plateCountry)?t.plateCountry:'stock';
  const plateText=typeof t.plateText==='string'?t.plateText.toUpperCase().replace(/[^0-9A-ZА-ЯЁІЇЄЎ -]/g,'').replace(/\s+/g,' ').trim().slice(0,12):'';
  const plateRegion=typeof t.plateRegion==='string'?t.plateRegion.toUpperCase().replace(/[^0-9A-ZА-ЯЁІЇЄЎ]/g,'').slice(0,4):'';
  return {body:color(t.body),wheels:color(t.wheels),tint:clamp(t.tint,95),lower,frontHeight,rearHeight,plateCountry,plateText,plateRegion,frontCamber:camber(t.frontCamber),rearCamber:camber(t.rearCamber),frontOffset:Number.isFinite(t.frontOffset)?Math.round(Math.max(-4,Math.min(10,t.frontOffset))*10)/10:0,rearOffset:Number.isFinite(t.rearOffset)?Math.round(Math.max(-4,Math.min(10,t.rearOffset))*10)/10:0,paintFinish:["stock","gloss","satin","matte","metallic"].includes(t.paintFinish)?t.paintFinish:"stock",livery:Number.isInteger(t.livery)&&t.livery>=0&&t.livery<=3?t.livery:0,liveryColor:color(t.liveryColor)||"#eeeeee",tireBand:["stock","white","cream","red"].includes(t.tireBand)?t.tireBand:"stock",offroadTyre:(["stock","sport","winter","at","mt","extreme","bog","tractor"].includes(t.offroadTyre)?t.offroadTyre:t.mudTyres===true?"mt":"stock"),tirePressure:typeof t.tirePressure==="number"&&Number.isFinite(t.tirePressure)?Math.round(Math.max(.9,Math.min(3,t.tirePressure))*10)/10:2.2,mudTyres:["mt","extreme","bog","tractor"].includes((["stock","sport","winter","at","mt","extreme","bog","tractor"].includes(t.offroadTyre)?t.offroadTyre:t.mudTyres===true?"mt":"stock")),expeditionRack:["gelik","g63","x5","x6"].includes(vehicle)&&["empty","loaded"].includes(t.expeditionRack)?t.expeditionRack:"off",skidPlate:["gelik","g63","x5","x6"].includes(vehicle)&&t.skidPlate===true,mudFlaps:["gelik","g63","x5","x6"].includes(vehicle)&&t.mudFlaps===true,auxLightBar:["gelik","g63","x5","x6"].includes(vehicle)&&t.auxLightBar===true,auxLightOn:["gelik","g63","x5","x6"].includes(vehicle)&&t.auxLightBar===true&&t.auxLightOn===true,subwoofer:['off','trunk','rearSeat'].includes(t.subwoofer)?t.subwoofer:'off',subwooferModel:Number.isInteger(t.subwooferModel)&&t.subwooferModel>=1&&t.subwooferModel<=10?t.subwooferModel:1,audioBass:typeof t.audioBass==='number'&&Number.isFinite(t.audioBass)?Math.round(Math.max(-12,Math.min(12,t.audioBass))):0,audioTreble:typeof t.audioTreble==='number'&&Number.isFinite(t.audioTreble)?Math.round(Math.max(-12,Math.min(12,t.audioTreble))):0,windows:Array.isArray(t.windows)&&t.windows.length===4?t.windows.map(n=>Number.isFinite(n)?Math.round(Math.max(0,Math.min(1,n))*1000)/1000:0):[0,0,0,0],rimStyle:Number.isInteger(t.rimStyle)&&t.rimStyle>=0&&t.rimStyle<=10?t.rimStyle:0,festiveCabin:t.festiveCabin===true,festiveExterior:t.festiveExterior===true,vinyls:vinyls(t.vinyls),parts:Object.fromEntries(partKeys.map(k=>[k,(k!=='bullbar'||vehicle==='gelik')&&t.parts?.[k]===true]))};
}
function state(s,map){
  if(!s||!cars.has(s.vehicle)||typeof s.walk!=='boolean')throw fail(400,'Некорректная машина');
  const out={vehicle:s.vehicle,walk:s.walk,seatClient:s.seatClient===1?1:0};
  out.characterId=["haruck","anime-casual"].includes(s.characterId)?s.characterId:"haruck";
  if(s.towClient===1){out.towClient=1;if(s.towOptionsClient===1){out.towOptionsClient=1;if(s.towMultiClient===1)out.towMultiClient=1;}}
  if(s.mudHistoryClient===1)out.mudHistoryClient=1;
  const powerSpec=cleanPower(s.powerSpec);if(powerSpec)out.powerSpec=powerSpec;
  for(const k of ['x','s','heading','px','ps','ph']){if(!Number.isFinite(s[k])||Math.abs(s[k])>1e7)throw fail(400,'Некорректная позиция');out[k]=Math.round(s[k]*1000)/1000;}
  for(const [k,min,max] of [['speed',0,120],['angle',-10,10],['brake',0,1],['gear',-1,8],['lift',0,15],['delta',-1,1],['pitch',map==='mud'?-3.2:-1.5,map==='mud'?3.2:1.5],['roll',map==='mud'?-3.2:-1.5,map==='mud'?3.2:1.5],['ht',-.5,map==='mud'?2.8:2],['rpm',0,20000],['gas',0,1]]){if(s[k]!==undefined&&Number.isFinite(s[k]))out[k]=Math.max(min,Math.min(max,s[k]));}
  if(map==='mud'&&s.needHelp===true&&(out.speed||0)<=4.5)out.needHelp=true;
  if(map==="mud"&&Number.isFinite(s.mudY)&&Math.abs(s.mudY)<=100000)out.mudY=Math.round(s.mudY*1000)/1000;
  const w207=s.winch207;
  if(map==='mud'&&w207&&typeof w207==='object'&&[1,-1].includes(w207.end)&&Number.isFinite(w207.length)&&w207.length>=1.7&&w207.length<=18&&Number.isFinite(w207.force)&&w207.force>=0&&w207.force<=19000){
    const tree=v=>Array.isArray(v)&&v.length===4&&v.every(Number.isFinite)&&Math.hypot(v[0]-out.x,v[1]-out.s)<=24&&Math.abs(v[2])<1000&&v[3]>=.09&&v[3]<=1.05?v.map(n=>Math.round(n*1000)/1000):null;
    const a=tree(w207.anchor),b=tree(w207.via);
    if(a&&(!w207.via||b&&Math.hypot(a[0]-b[0],a[1]-b[1])>=1.4&&Math.hypot(a[0]-b[0],a[1]-b[1])<=18))
      out.winch207={end:w207.end,length:Math.round(w207.length*1000)/1000,force:Math.round(w207.force),anchor:a,...(b?{via:b}:{})};
  }
  // Sender-local monotonic sample time (performance.now milliseconds), not wall-clock.
  if(Number.isFinite(s.sampleAt)&&s.sampleAt>=0&&s.sampleAt<=1e12)out.sampleAt=Math.round(s.sampleAt*10)/10;
  out.signal=Number.isInteger(s.signal)&&s.signal>=0&&s.signal<=3?s.signal:0;out.signalOn=out.signal!==0&&s.signalOn===true;out.siren=s.vehicle==='octavia_dps'&&s.siren===true;
  const clothes=s.wardrobe;
  if(clothes&&typeof clothes==='object'&&!Array.isArray(clothes)){
    const safe={};for(const k of ['jacket','shirt','belt','pants','boots'])if(typeof clothes[k]==='string'&&/^#[a-f0-9]{6}$/i.test(clothes[k]))safe[k]=clothes[k].toLowerCase();
    if(Object.keys(safe).length)out.wardrobe=safe;
  }
  if(Number.isFinite(s.walkSpeed))out.walkSpeed=Math.max(0,Math.min(3.8,s.walkSpeed));
  if(Number.isFinite(s.walkHeading))out.walkHeading=Math.atan2(Math.sin(s.walkHeading),Math.cos(s.walkHeading));
  // Optional visual-only head pose is compatible with older room protocol 7.
  if(Number.isFinite(s.headYaw))out.headYaw=Math.round(Math.max(-1.45,Math.min(1.45,s.headYaw))*1000)/1000;
  if(Number.isFinite(s.headPitch))out.headPitch=Math.round(Math.max(-.65,Math.min(.55,s.headPitch))*1000)/1000;
  if(typeof s.bareHands==="boolean")out.bareHands=s.bareHands;
  out.gripProfile=["high","mid","low"].includes(s.gripProfile)?s.gripProfile:"mid";
  out.returnSlip=!s.walk&&Number.isFinite(s.returnSlip)?Math.round(Math.max(0,Math.min(1,s.returnSlip))*1000)/1000:0;
  const g=s.gesture226;if(!s.walk&&Array.isArray(g)&&g.length===3&&g.every(Number.isFinite)&&g[0]>=0&&g[0]<=6&&g[1]>=0&&g[1]<=1&&g[2]>=0&&g[2]<=1)out.gesture226=g.map(n=>Math.round(n*1000)/1000);
  const fx=s.fx;
  if(fx&&typeof fx==='object'&&!Array.isArray(fx)&&Array.isArray(fx.wheel)&&fx.wheel.length===4&&Array.isArray(fx.spray)&&fx.spray.length===2){
    const bounded=(n,lo,hi)=>Number.isFinite(n)?Math.round(Math.max(lo,Math.min(hi,n))*1000)/1000:0;
    out.fx={wheel:fx.wheel.map(n=>bounded(n,0,1)),spray:fx.spray.map(n=>bounded(n,0,1)),u:bounded(fx.u,-120,120),v:bounded(fx.v,-120,120),yaw:bounded(fx.yaw,-3,3)};
    if(Number.isFinite(fx.mudDirt))out.fx.mudDirt=bounded(fx.mudDirt,0,1);
    if(map==='mud'&&typeof fx.mudCoat==='string'&&fx.mudCoat.length===18&&/^[0-9a-f]{18}$/.test(fx.mudCoat))out.fx.mudCoat=fx.mudCoat;
    const e=fx.impact;if(e&&Number.isInteger(e.seq)&&e.seq>=0&&e.seq<=4294967295&&Number.isFinite(e.speed)&&e.speed>=2.4)out.fx.impact={seq:e.seq,side:Math.sign(bounded(e.side,-1,1)),speed:bounded(e.speed,0,90),under:e.under===true};
  }
  const tune=tuning(s.tuning,s.vehicle);if(tune!==undefined)out.tuning=tune;
  return out;
}
function memberNotice(room,p,kind,now=Date.now()){
  // Only actual changes in membership create a notification. A reconnect
  // with the same token does not announce a second join or a false departure.
  const text=p.name+(kind==='join'?' присоединился к комнате':' вышел из комнаты');
  room.chat.push({id:'sys-'+p.id+'-'+(++chatSequence),name:'Система',text,t:now,system:true,event:kind,playerId:p.id});
  if(room.chat.length>MAX_CHAT_HISTORY)room.chat.splice(0,room.chat.length-MAX_CHAT_HISTORY);
}
function byId(room,id){for(const p of room.players.values())if(p.id===id)return p;}
function seatExit(room,p,reason,now=Date.now()){
  const host=byId(room,p.riding);
  if(!p.riding)return;
  p.seatExit={id:++sequence,reason,x:host?.state.x??p.state.px,s:host?.state.s??p.state.ps,heading:host?.state.heading??p.state.ph,t:now};
  p.riding=null;p.ridingVehicle=null;
}
function clearSeats(room,now=Date.now()){
  for(const p of room.players.values())if(p.riding){
    const host=byId(room,p.riding);
    if(!host||host.state.walk||host.riding||host.state.seatClient!==1||host.state.vehicle!==p.ridingVehicle||now-host.seen>8000||now-p.seen>8000||!p.state.walk)
      seatExit(room,p,'Поездка завершена',now);
  }
}
function seatCommand(room,p,command,now){
  if(!command||typeof command.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(command.id))return undefined;
  if(p.seatAck?.id===command.id)return p.seatAck;
  const ack=(ok,message)=>p.seatAck={id:command.id,ok,message};
  if(command.action==='leave'){
    const host=byId(room,p.riding);
    if(host&&Math.abs(host.state.speed||0)>.65)return ack(false,'Попроси водителя остановиться');
    seatExit(room,p,'Ты вышел из машины',now);return ack(true,'Ты вышел из машины');
  }
  if(command.action==='eject'){
    if(Math.abs(p.state.speed||0)>.65)return ack(false,'Сначала останови машину');
    const rider=[...room.players.values()].find(q=>q.riding===p.id);
    if(rider)seatExit(room,rider,'Водитель завершил поездку',now);
    return ack(true,'Пассажир вышел');
  }
  if(command.action!=='board'||p.state.seatClient!==1||!p.state.walk||p.riding)return ack(false,'Сначала выйди из своей машины');
  const host=byId(room,command.target);
  if(!host||host===p||host.state.seatClient!==1||host.state.walk||host.riding||now-host.seen>3000)return ack(false,'Водитель недоступен');
  if(Math.abs(host.state.speed||0)>.65||Math.abs(host.state.lift||0)>.13)return ack(false,'Машина должна стоять');
  if(room.map==='mud'&&Math.abs(host.state.roll||0)>.78)return ack(false,'Машина перевёрнута');
  if(Math.hypot(p.state.px-host.state.x,p.state.ps-host.state.s)>4.1)return ack(false,'Подойди ближе к машине');
  if([...room.players.values()].some(q=>q.riding===host.id))return ack(false,'Пассажирское место занято');
  p.riding=host.id;p.ridingVehicle=host.state.vehicle;p.seatExit=null;return ack(true,'Ты сел пассажиром');
}
// FIX138: session competitions; the relay owns the phase, readiness, finish
// timing, checkpoints and score. Only bounded sampled movement is counted.
const gameModes=new Set(['free','rally','race','drift','drag','sprint','timeattack','convoy','tandem','teamdrift','tournament','pursuit','tag','delivery','routeconvoy','power']);
const driftModes=new Set(['drift','tandem','teamdrift']);
const chaseModes=new Set(['pursuit','tag']);
const teamModes=new Set(['tandem','teamdrift','delivery','routeconvoy']);
const stockPower=Object.freeze({bmw:169,audi:397,e60:489,lada:83,vaz7:65,subaru:216,markii:220,sclass:289,honda:154,f90:581,chaser:265,f10:527,skyline:285,cls63:443,vaz2114:60,jzx100:273,jzx81:238,taycan:735,g63:486,octavia:180,octavia_dps:180,priora:141,granta:82,granta_painted:82,x5:326,x6:326,gelik:520});
const POWER_CAP_HP=300, allowedMotors=Object.keys(stockPower).filter(k=>stockPower[k]<=POWER_CAP_HP);
const tourStages=Object.freeze([{mode:'sprint',target:402,duration:120000},{mode:'drift',target:90,duration:90000},{mode:'race',target:1500,duration:300000}]);
function cleanPower(o){
  if(!o||typeof o!=='object'||Array.isArray(o)||!cars.has(o.motor)||!Number.isInteger(o.turbo)||o.turbo<0||o.turbo>2||['ecu','intake','exhaust'].some(k=>typeof o[k]!=='boolean'))return undefined;
  return {motor:o.motor,turbo:o.turbo,ecu:o.ecu,intake:o.intake,exhaust:o.exhaust};
}
function allowedPower(st){const p=st?.powerSpec;return !!(p&&allowedMotors.includes(p.motor)&&p.turbo===0&&!p.ecu&&!p.intake&&!p.exhaust);}
function effectiveMode(g){return g.mode==='tournament'?tourStages[g.stage-1]?.mode||'sprint':g.mode;}
function effectiveRules(g){return g.mode==='tournament'?tourStages[g.stage-1]||tourStages[0]:gameRules[g.mode];}
function timedMode(g){const m=effectiveMode(g);return driftModes.has(m)||chaseModes.has(m);}
function gameActive(room){return [...room.game.entries.values()].filter(e=>e.active&&!e.left&&!e.disqualified);}
function activeDriver(room,e,now){const p=byId(room,e.id);return p&&now-p.seen<1500&&gameCanReady(p)&&e.anchored?p:null;}
function gameNear(room,e,p,now,predicate,radius){
  return gameActive(room).some(o=>o!==e&&predicate(o)&&o.last&&now-o.last.t<1250&&activeDriver(room,o,now)&&Math.hypot(p.state.x-o.last.x,p.state.s-o.last.s)<=radius);
}
function setTarget(g,id,now){
  g.targetId=id;g.targetSince=now;g.targetSwitchAt=now;
  for(const e of g.entries.values()){e.catchHold=0;e.role=g.mode==='pursuit'?(e.id===id?'runner':'police'):(e.id===id?'target':'chaser');}
}
function setPairTeams(g){
  for(const e of g.entries.values()){
    const ordered=[...g.entries.values()];
    if(g.mode==='tandem'){e.team=Math.floor(e.gridIndex/2)+1;e.pairId=ordered[e.gridIndex^1]?.id??null;e.role=e.gridIndex%2?'follow':'lead';}
    else if(g.mode==='teamdrift'){e.team=Math.floor(e.gridIndex/2)+1;e.pairId=ordered[e.gridIndex^1]?.id??null;}
  }
}
function gameTeamScores(g){
  const totals=new Map();
  for(const e of g.entries.values())if(e.team!=null)totals.set(e.team,(totals.get(e.team)||0)+Math.floor(e.score));
  return [...totals].map(([team,score])=>({team,score})).sort((a,b)=>b.score-a.score||a.team-b.team);
}
function gameOrder(g,a,b){
  const m=effectiveMode(g);
  if(g.mode==='tournament'&&g.phase==='results')return (b.points||0)-(a.points||0)||(a.gridIndex??100)-(b.gridIndex??100);
  if(g.mode==='pursuit'&&g.phase==='results'&&g.winnerId){if(a.id===g.winnerId)return -1;if(b.id===g.winnerId)return 1;}
  if(a.disqualified!==b.disqualified)return a.disqualified?1:-1;
  if(driftModes.has(m)||chaseModes.has(m))return b.score-a.score||a.id.localeCompare(b.id);
  return a.finished===b.finished?(a.finished?(a.finishMs-b.finishMs||a.id.localeCompare(b.id)):(b.progress-a.progress||a.id.localeCompare(b.id))):(a.finished?-1:1);
}
const gameRules=Object.freeze({
  rally:{target:3000,duration:480000,min:2,checkpoint:500},
  race:{target:3000,duration:480000,min:2},
  drift:{target:120,duration:120000,min:1},
  drag:{target:402,duration:120000,min:2},
  sprint:{target:1000,duration:240000,min:2},
  timeattack:{target:2000,duration:420000,min:1},
  convoy:{target:2000,duration:540000,min:2},
  tandem:{target:120,duration:120000,min:2,paired:true},
  teamdrift:{target:120,duration:120000,min:4,exact:4},
  tournament:{target:402,duration:120000,min:2},
  pursuit:{target:120,duration:120000,min:2},
  tag:{target:120,duration:120000,min:2},
  delivery:{target:1500,duration:600000,min:2,checkpoint:500},
  routeconvoy:{target:2000,duration:540000,min:2,checkpoint:500},
  power:{target:2000,duration:360000,min:2}
});
const GAME_START_S=100,GAME_GRID_SPACING=6.5,GAME_COUNTDOWN=3000,GAME_ROULETTE=3000,GAME_ACK_CACHE=64,GAME_MIN_ACTION_MS=100;
// FIX143: choose once, on the relay, uniformly among actual ready competitors.
// The first half of the 6s countdown is a shared reveal; the second half
// is the normal 3s launch countdown. Ignore any client target/role fields.
function beginChaseRoulette(g,eligible,now){
  g.startAt=now+GAME_ROULETTE+GAME_COUNTDOWN;
  g.endAt=g.startAt+gameRules[g.mode].duration;
  setTarget(g,eligible[randomInt(eligible.length)].id,g.startAt);
  // A new draw delays the start. Reset staging samples if the initial target
  // departed, rather than crediting movement against the old start time.
  for(const e of g.entries.values()){e.anchored=false;e.last=null;}
}
function createGame(mode){
  if(mode==='free')return null;
  const r=gameRules[mode];
  return {mode,phase:'waiting',round:0,hostId:null,startAt:null,endAt:null,startS:GAME_START_S,target:r.target,entries:new Map(),ready:new Set(),stage:1,sharedCheckpoint:0,targetId:null,targetSince:null,targetSwitchAt:null,winnerId:null,winnerTeam:null,tandemSwapped:false};
}
function gameNotice(room,text,event,now){
  // Same bounded system chat used for membership announcements, emitted once
  // on each phase transition rather than once per packet.
  room.chat.push({id:'sys-game-'+(++chatSequence),name:'Система',text,t:now,system:true,event});
  if(room.chat.length>MAX_CHAT_HISTORY)room.chat.splice(0,room.chat.length-MAX_CHAT_HISTORY);
}
function gameRoster(room){return [...room.players.values()];}
function gameHost(room){
  const g=room.game;if(!g)return;
  if(!gameRoster(room).some(p=>p.id===g.hostId))g.hostId=gameRoster(room)[0]?.id??null;
}
function gameCanReady(p,g){return !p.state.walk&&!p.riding&&(!g||g.mode!=='power'||allowedPower(p.state));}
function gameMemberGone(room,p,now){

  const g=room.game;if(!g)return;
  g.ready.delete(p.id);
  if(g.phase==='waiting'||g.phase==='results'){
    if(g.phase==='waiting')g.entries.delete(p.id);
  }else{
    const e=g.entries.get(p.id);
    if(e){e.left=true;e.active=false;e.ready=false;e.last=null;}
  }
  gameHost(room);gameTick(room,now);
}
function gameReset(room){
  const g=room.game;
  g.phase='waiting';g.startAt=null;g.endAt=null;g.entries.clear();g.ready.clear();g.stage=1;g.target=gameRules[g.mode].target;g.sharedCheckpoint=0;g.targetId=null;g.targetSince=null;g.targetSwitchAt=null;g.winnerId=null;g.winnerTeam=null;g.tandemSwapped=false;gameHost(room);
}
function gameEnd(room,now){
  const g=room.game;
  if(!g||g.phase==='results')return;
  if(timedMode(g)){
    for(const e of gameActive(room)){
      e.progress=Math.min(g.target,Math.max(0,(Math.min(now,g.endAt)-g.startAt)/1000));
      e.finished=true;e.finishMs=Math.round(e.progress*1000);
    }
  }
  if(g.mode==='tournament'){
    const sorted=gameActive(room).sort((a,b)=>gameOrder(g,a,b));
    for(const [i,e] of sorted.entries()){
      // Finishers (or valid timed scores) collect placement points. A
      // non-finisher cannot outrank someone completing the timed sprint.
      const eligible=e.finished&&(effectiveMode(g)!=='drift'||e.score>0);
      const award=eligible?Math.max(1,10-i*2):0;
      e.points=(e.points||0)+award;e.stageScores??=[];
      e.stageScores[g.stage-1]={stage:g.stage,mode:effectiveMode(g),rank:i+1,points:award,score:Math.floor(e.score),finishMs:e.finishMs};
    }
    if(g.stage<tourStages.length&&sorted.length>=gameRules[g.mode].min){
      g.stage++;g.round++;g.phase='countdown';g.startAt=now+GAME_COUNTDOWN;const r=effectiveRules(g);g.target=r.target;g.endAt=g.startAt+r.duration;
      for(const [i,e] of sorted.entries()){
        Object.assign(e,{gridIndex:i,progress:0,score:0,finishMs:null,finished:false,checkpoints:0,penaltyMs:0,credit:0,last:null,anchored:false,combo:0,lastImpact:null});
      }
      gameNotice(room,'Турнир: этап '+g.stage+' из '+tourStages.length+', старт через 3 секунды.','game_countdown',now);return;
    }
  }
  if(g.mode==='pursuit'&&!g.winnerId&&gameActive(room).some(e=>e.id===g.targetId))g.winnerId=g.targetId;
  if(g.mode==='teamdrift'||g.mode==='tandem'){
    const totals=gameTeamScores(g);
    if(totals.length&&totals[0].score>0&&(totals.length===1||totals[0].score>totals[1].score))g.winnerTeam=totals[0].team;
  }
  g.phase='results';
  // P2P has no trusted global leaderboard; retain room results only.
  gameNotice(room,'Раунд завершён. Открой таблицу результатов.','game_results',now);
}
function gameTick(room,now){
  const g=room.game;if(!g)return;
  gameHost(room);
  if(g.phase==='waiting')for(const p of gameRoster(room))if(!gameCanReady(p,g))g.ready.delete(p.id);
  if(g.phase==='countdown'){
    const live=gameActive(room),rules=gameRules[g.mode],chase=chaseModes.has(g.mode);
    // If a target leaves during the reveal, redraw from the remaining active
    // competitors and repeat the same six seconds for every client. If the
    // minimum is no longer met, cancel immediately. Don't redraw on launch.
    if(chase&&live.length<rules.min){
      gameReset(room);gameNotice(room,'Старт отменён: не хватает участников.','game_cancelled',now);return;
    }
    if(chase&&!live.some(e=>e.id===g.targetId)){
      beginChaseRoulette(g,live,now);
      gameNotice(room,'Цель вышла из комнаты. Повторный выбор цели!','game_countdown',now);
    }
    if(now>=g.startAt){
      if(live.length<rules.min||(rules.exact&&live.length!==rules.exact)||(rules.paired&&live.length%2)){
        gameReset(room);gameNotice(room,'Старт отменён: не хватает участников или пары.','game_cancelled',now);return;
      }
      g.phase='running';gameNotice(room,'Старт!','game_start',now);
    }
  }
  if(g.phase==='running'){
    const active=gameActive(room),m=effectiveMode(g);
    if(m==='tandem'&&!g.tandemSwapped&&now-g.startAt>=60000){
      g.tandemSwapped=true;for(const e of active){e.role=e.role==='lead'?'follow':'lead';e.combo=0;}
      gameNotice(room,'Парный дрифт: ведущий и ведомый меняются ролями!','game_tandem_swap',now);
    }
    if(chaseModes.has(m)&&!active.some(e=>e.id===g.targetId)){
      if(m==='pursuit'){gameEnd(room,now);return;}
      if(active.length>=2)setTarget(g,active[0].id,now);
    }
    if(timedMode(g)){
      for(const e of active)e.progress=Math.min(g.target,Math.max(0,(now-g.startAt)/1000));
      if(!active.length||now>=g.endAt||(m!=='drift'&&active.length<2))gameEnd(room,now);
    }else if(!active.length||active.every(e=>e.finished)||now>=g.endAt||(['convoy','delivery','routeconvoy','tournament'].includes(g.mode)&&active.length<2)){
      gameEnd(room,now);
    }
  }
}
function gameCommand(room,p,cmd,now){
  if(cmd===undefined||cmd===null)return undefined;
  if(typeof cmd!=='object'||Array.isArray(cmd)||typeof cmd.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(cmd.id))return {id:'',ok:false,message:'Некорректная команда'};
  p.gameAcks??=new Map();
  const prior=p.gameAcks.get(cmd.id);if(prior)return prior;
  const ack=(ok,message)=>{
    const a={id:cmd.id,ok,message};p.gameAcks.set(cmd.id,a);
    while(p.gameAcks.size>GAME_ACK_CACHE)p.gameAcks.delete(p.gameAcks.keys().next().value);
    return a;
  };
  if(now-(p.lastGameAction??-Infinity)<GAME_MIN_ACTION_MS)return ack(false,'Подожди немного');
  p.lastGameAction=now;
  const g=room.game;
  if(!g)return ack(false,'Это свободная поездка');
  gameTick(room,now);
  if(cmd.action==='ready'||cmd.action==='unready'){
    if(g.phase!=='waiting')return ack(false,'Раунд уже начался');
    if(cmd.action==='unready'){g.ready.delete(p.id);return ack(true,'Готовность отменена');}
    if(!gameCanReady(p,g))return ack(false,g.mode==='power'&&!allowedPower(p.state)?'Нужен двигатель до 300 л.с. без улучшений мощности':'Сначала сядь за руль своей машины');
    g.ready.add(p.id);return ack(true,'Ты готов');
  }
  if(p.id!==g.hostId)return ack(false,'Только хозяин комнаты может управлять раундом');
  if(cmd.action==='reset'){
    if(g.phase!=='results'&&g.phase!=='countdown')return ack(false,'Сброс доступен после завершения или до старта');
    gameReset(room);return ack(true,'Новый раунд готов к настройке');
  }
  if(cmd.action!=='start')return ack(false,'Неизвестная команда');
  if(g.phase!=='waiting')return ack(false,'Раунд уже начался');
  const ready=gameRoster(room).filter(q=>g.ready.has(q.id)&&gameCanReady(q,g));
  const min=gameRules[g.mode].min;
  if(ready.length<min)return ack(false,min===1?'Нужен хотя бы один готовый участник':min===4?'Нужно четыре готовых участника':'Нужно хотя бы два готовых участника');
  if(gameRules[g.mode].exact&&ready.length!==gameRules[g.mode].exact)return ack(false,'В этом режиме готовых участников должно быть ровно четыре');
  if(gameRules[g.mode].paired&&ready.length%2)return ack(false,'Каждому участнику нужна пара: число готовых игроков должно быть чётным');
  // Positions are sent to participants in the countdown snapshot; wait for
  // a valid near-line sample before crediting movement.
  g.round++;g.stage=1;g.phase='countdown';g.startAt=now+GAME_COUNTDOWN;g.endAt=g.startAt+gameRules[g.mode].duration;g.target=gameRules[g.mode].target;g.sharedCheckpoint=0;g.winnerId=null;g.winnerTeam=null;g.tandemSwapped=false;g.entries.clear();
  for(const [gridIndex,q] of ready.entries())g.entries.set(q.id,{id:q.id,name:q.name,gridIndex,ready:true,active:true,left:false,progress:0,score:0,finishMs:null,finished:false,checkpoints:0,penaltyMs:0,credit:0,last:null,anchored:false,combo:0,lastImpact:null,points:0,stageScores:[],team:null,pairId:null,role:'',catchHold:0,stopHold:0,disqualified:false,reason:'',powerVehicle:g.mode==='power'?q.state.vehicle:null,powerMotor:g.mode==='power'?q.state.powerSpec.motor:null});
  if(g.mode==='tandem'||g.mode==='teamdrift')setPairTeams(g);
  if(chaseModes.has(g.mode)){
    beginChaseRoulette(g,ready,now);
    gameNotice(room,'Раунд '+g.round+': выбираем цель, затем старт через 3 секунды!','game_countdown',now);
    return ack(true,'Приготовься! Выбираем цель');
  }
  gameNotice(room,'Раунд '+g.round+': приготовьтесь, старт через 3 секунды!','game_countdown',now);
  return ack(true,'Приготовься! Старт через 3 секунды');
}
function gameSample(room,p,now){
  const g=room.game;if(!g)return;
  const e=g.entries.get(p.id);if(!e||!e.active||e.left||e.finished||e.disqualified)return;
  const st=p.state,m=effectiveMode(g);
  if(g.mode==='power'&&(!allowedPower(st)||st.vehicle!==e.powerVehicle||st.powerSpec.motor!==e.powerMotor)){
    if(g.phase==='running'||g.phase==='countdown'){
      e.disqualified=true;e.reason='Смена машины или двигателя, либо превышение лимита мощности';e.active=false;e.last=null;
      gameNotice(room,p.name+': нарушены условия гонки по мощности.','game_disqualified',now);
    }
    return;
  }
  if(!Number.isFinite(st.speed)||!gameCanReady(p)){
    // Being on foot or a passenger cannot earn points or bridge a movement gap.
    e.last=null;e.combo=0;return;
  }
  e.name=p.name;
  const here={x:st.x,s:st.s,t:now,speed:Math.max(0,Math.min(120,st.speed)),heading:st.heading};
  const gridS=g.startS-Math.floor(e.gridIndex/2)*GAME_GRID_SPACING;
  const nearStart=Math.abs(here.s-gridS)<=10; // map-dependent road center X may be far from zero
  if(g.phase==='countdown'){
    if(nearStart&&here.speed<=1.0){e.anchored=true;e.last={...here,t:g.startAt};}
    else{e.anchored=false;e.last=null;}
    return;
  }
  if(g.phase!=='running'||now>g.endAt)return;
  if(!e.anchored){
    if(nearStart){e.anchored=true;e.last=here;}
    return;
  }
  const last=e.last;e.last=here;if(!last)return;
  // A movement update may straddle the countdown deadline; never award
  // the pre-start portion of this sample. First update can be slightly late.
  const fullDt=(now-last.t)/1000;
  const dt=Math.max(0,Math.min(fullDt,(now-g.startAt)/1000));
  const dx=here.x-last.x,ds=here.s-last.s,d=Math.hypot(dx,ds);
  const maxSpeed=Math.min(120,Math.max(here.speed,last.speed)+12);
  if(!Number.isFinite(dt)||dt<=0||fullDt>1.5||d>maxSpeed*fullDt+.20){
    // No score for warp or gaps; backwards relocation also cannot preserve a
    // virtual lead beyond the car's actual route position.
    e.combo=0;
    if(!timedMode(g)){e.credit=Math.min(e.credit,Math.max(0,here.s-g.startS));e.progress=e.score=e.credit;}
    e.catchHold=0;e.stopHold=0;
    return;
  }
  const share=dt/fullDt;
  if(driftModes.has(m)){
    const along=(ds*Math.cos(here.heading)+dx*Math.sin(here.heading))/fullDt;
    const lateral=(dx*Math.cos(here.heading)-ds*Math.sin(here.heading))/fullDt;
    const angle=Math.atan2(Math.abs(lateral),Math.max(.01,Math.abs(along)));
    const realSpeed=d/fullDt;
    const drift=along>2.0&&realSpeed>=5&&realSpeed<=80&&Math.abs(lateral)>=1.0&&angle>=.15&&angle<=1.30;
    e.driftAt=drift?now:-Infinity;
    const pairRequired=m==='tandem'||m==='teamdrift';
    const inPair=!pairRequired||gameNear(room,e,p,now,o=>o.id===e.pairId&&now-(o.driftAt??-Infinity)<600,20);
    if(drift&&inPair){
      e.combo=Math.min(5,e.combo+dt);
      // Observed road-frame displacement and heading drive the score; no
      // client-provided "points" or drift angle counters are trusted.
      const mate=g.entries.get(e.pairId),gap=m==='tandem'&&mate?.last?Math.hypot(here.x-mate.last.x,here.s-mate.last.s):Infinity;
      const bonus=m==='tandem'&&e.role==='follow'&&gap>=3&&gap<=12?1.18:1;
      e.score=Math.min(500000,e.score+Math.min(250,realSpeed*angle*3.4)*dt*(1+e.combo*.30)*bonus);
    }else e.combo=0;
    return;
  }
  if(chaseModes.has(m)){
    const target=g.entries.get(g.targetId),targetDriver=target&&activeDriver(room,target,now);
    if(e.id===g.targetId){
      if(d/fullDt>=3)e.score=Math.min(500000,e.score+dt*(m==='pursuit'?2:1));
      return;
    }
    const grace=m==='pursuit'?8000:3000;
    const fresh=targetDriver&&target.last&&now-target.last.t<1100;
    const gap=fresh?Math.hypot(here.x-target.last.x,here.s-target.last.s):Infinity;
    if(gap<=7&&now-g.targetSwitchAt>=grace){
      e.catchHold+=dt;
      if(e.catchHold>=1.15){
        if(m==='pursuit'){e.score+=300;g.winnerId=e.id;gameEnd(room,now);}
        else{e.score+=8;setTarget(g,e.id,now);gameNotice(room,e.name+' — новая цель!','game_tag',now);}
      }
    }else e.catchHold=0;
    return;
  }
  let advance=ds*share;
  if(m==='convoy'&&advance>0){
    // Earn distance only while travelling in close formation with another
    // active driver; a disconnected spectator cannot substitute for a teammate.
    const close=gameRoster(room).some(q=>{
      const other=g.entries.get(q.id);
      return q!==p&&other?.active&&!other.left&&gameCanReady(q)&&now-q.seen<1500&&Math.hypot(st.x-q.state.x,st.s-q.state.s)<=55;
    });
    if(!close)advance=0;
  }
  if(m==='routeconvoy'&&advance>0){
    const peers=gameActive(room).filter(o=>o!==e);
    const linked=peers.length>0&&peers.every(o=>activeDriver(room,o,now)&&o.last&&now-o.last.t<1250&&Math.hypot(here.x-o.last.x,here.s-o.last.s)<=80);
    if(!linked)advance=0;
  }
  const old=e.credit;
  e.credit=Math.max(0,Math.min(g.target,old+advance,Math.max(0,here.s-g.startS)));
  e.progress=e.credit;e.score=e.progress;
  const r=effectiveRules(g);
  if(m==='delivery'){
    const index=g.sharedCheckpoint,stopS=g.startS+(index+1)*r.checkpoint;
    const eligible=index<Math.floor(g.target/r.checkpoint)&&e.checkpoints===index&&Math.abs(here.s-stopS)<=12&&e.credit>=stopS-g.startS-12&&here.speed<=1&&d/fullDt<=1.5;
    e.stopHold=eligible?Math.min(1.2,e.stopHold+dt):0;
    if(eligible&&e.stopHold>=1){e.checkpoints=index+1;e.stopHold=0;}
    const active=gameActive(room);
    if(active.length>=2&&active.every(o=>o.checkpoints>index)){
      g.sharedCheckpoint=index+1;gameNotice(room,'Доставка: общая остановка '+g.sharedCheckpoint+' из 3 выполнена.','game_checkpoint',now);
      if(g.sharedCheckpoint===3){for(const o of active){o.finished=true;o.progress=g.target;o.score=g.target;o.finishMs=Math.round(now-g.startAt);}gameEnd(room,now);}
    }
    return;
  }
  if(r.checkpoint)e.checkpoints=Math.min(Math.floor(g.target/r.checkpoint),Math.max(e.checkpoints,Math.floor(e.progress/r.checkpoint)));
  if(g.mode==='rally'&&st.fx?.impact&&st.fx.impact.seq!==e.lastImpact){
    e.lastImpact=st.fx.impact.seq;
    if(st.fx.impact.speed>=4)e.penaltyMs=Math.min(30000,e.penaltyMs+1000);
  }
  if(m==='routeconvoy'){
    const active=gameActive(room);g.sharedCheckpoint=Math.min(...active.map(o=>o.checkpoints));
    if(active.length>=2&&g.sharedCheckpoint===Math.floor(g.target/r.checkpoint)){
      for(const o of active){o.finished=true;o.progress=g.target;o.score=g.target;o.finishMs=Math.round(now-g.startAt);}gameEnd(room,now);
    }
    return;
  }
  if(e.credit>=g.target&&here.s>=g.startS+g.target){
    const portion=advance>0?Math.max(0,Math.min(1,(g.target-old)/advance)):1;
    e.finished=true;e.progress=g.target;e.score=g.target;
    e.finishMs=Math.max(0,Math.round(now-g.startAt-dt*1000*(1-portion)+e.penaltyMs));
  }
}
function gameSnapshot(room,now){
  const g=room.game;if(!g)return null;
  gameTick(room,now);
  const live=gameRoster(room);
  const ids=new Set(live.map(p=>p.id));
  const rows=live.map(p=>{
    const e=g.entries.get(p.id);
    return e?{id:p.id,name:p.name,ready:e.ready,active:e.active,left:e.left,gridIndex:e.gridIndex,progress:Math.round(e.progress*10)/10,score:Math.floor(e.score),finished:e.finished,finishMs:e.finishMs,checkpoints:e.checkpoints,penaltyMs:e.penaltyMs}:{id:p.id,name:p.name,ready:g.phase==='waiting'&&g.ready.has(p.id),active:false,left:false,progress:0,score:0,finished:false,finishMs:null,checkpoints:0,penaltyMs:0};
  });
  // Keep the result of a participant who left, but keep the packet bounded.
  for(const e of g.entries.values())if(!ids.has(e.id))rows.push({id:e.id,name:e.name,ready:false,active:false,left:true,gridIndex:e.gridIndex,progress:Math.round(e.progress*10)/10,score:Math.floor(e.score),finished:e.finished,finishMs:e.finishMs,checkpoints:e.checkpoints,penaltyMs:e.penaltyMs});
  const participants=rows.slice(0,40).map(row=>{
    const e=g.entries.get(row.id);if(!e)return {...row,team:null,role:'',pairId:null,points:0,disqualified:false,reason:''};
    return {...row,team:e.team??null,role:e.role||'',pairId:e.pairId??null,points:e.points||0,stageScores:e.stageScores||[],disqualified:!!e.disqualified,reason:e.reason||''};
  });
  if(g.phase==='running'||g.phase==='results')participants.sort((a,b)=>gameOrder(g,a,b));
  return {mode:g.mode,phase:g.phase,round:g.round,hostId:g.hostId,startAt:g.startAt,endAt:g.endAt,startS:g.startS,target:g.target,participants,minReady:gameRules[g.mode].min,stage:g.stage,stages:g.mode==='tournament'?tourStages.length:1,stageType:effectiveMode(g),targetId:g.targetId,rouletteStartedAt:g.phase==='countdown'&&chaseModes.has(g.mode)?g.startAt-GAME_COUNTDOWN-GAME_ROULETTE:null,rouletteUntil:g.phase==='countdown'&&chaseModes.has(g.mode)?g.startAt-GAME_COUNTDOWN:null,winnerId:g.winnerId,winnerTeam:g.winnerTeam,teamScores:gameTeamScores(g),sharedCheckpoint:g.sharedCheckpoint,routeStops:['delivery','routeconvoy'].includes(g.mode)?Array.from({length:Math.floor(g.target/500)},(_,i)=>g.startS+(i+1)*500):[], ...(g.mode==='power'?{powerCapHp:POWER_CAP_HP,allowedMotors}:{})};
}
function processChat(room,p,chat,now){
  if(chat===undefined||chat===null)return undefined;
  if(typeof chat!=='object'||typeof chat.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(chat.id))return {id:'',status:'invalid'};
  const id=chat.id,prior=p.chatAcks.get(id);if(prior)return prior;
  const ack=(status)=>{const a={id,status};p.chatAcks.set(id,a);if(p.chatAcks.size>CHAT_ACK_CACHE)p.chatAcks.delete(p.chatAcks.keys().next().value);return a;};
  if(typeof chat.text!=='string')return ack('invalid');
  const text=chat.text.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim();
  if(!text||[...text].length>200)return ack('invalid');
  p.chatTimes=p.chatTimes.filter(t=>now-t<CHAT_WINDOW_MS);
  if((p.chatTimes.length&&now-p.chatTimes.at(-1)<CHAT_MIN_INTERVAL)||p.chatTimes.length>=CHAT_MAX_WINDOW)return ack('rate_limited');
  p.chatTimes.push(now);
  room.chat.push({id:`${p.id}-${++chatSequence}`,name:p.name,text,t:now,playerId:p.id});
  if(room.chat.length>MAX_CHAT_HISTORY)room.chat.splice(0,room.chat.length-MAX_CHAT_HISTORY);
  return ack('ok');
}
// An optional 256-bit join capability lets a client retry its initial sync
// after a lost response. It is room-scoped, never listed or returned to peers.
// Legacy clients can keep using only the server-generated token.

const TOW_REQ_TTL=16000,TOW_MAX_START=10,TOW_MAX_DIST=18,TOW_MAX_SPEED=8.5;
const TOW_RATED=Object.freeze({light:{capacity:.60,stretch:2.1},medium:{capacity:.80,stretch:3.1},heavy:{capacity:1,stretch:4.5}});
function towOptions(o){
  if(!o||typeof o!=='object'||Array.isArray(o))return null;
  if(![0,1,-1].includes(o.end)||![0,6,8,10].includes(o.length)||!Object.hasOwn(TOW_RATED,o.strength))return null;
  return {end:o.end,length:o.length,strength:o.strength};
}
function towFacing(u,v){return Math.sin(u.state.heading)*(v.state.x-u.state.x)+Math.cos(u.state.heading)*(v.state.s-u.state.s);}
function towEnd(u,v,pick){const d=towDistance(u,v),face=towFacing(u,v);return pick&&face*pick<-.22*d?0:pick||(face>=0?1:-1);}
function towReady(p,now,timeout=2500){return !!p&&p.state.towClient===1&&!p.state.walk&&!p.riding&&now-p.seen<timeout&&now-p.t<timeout&&Math.abs(p.state.lift||0)<.24;}
function towDistance(a,b){return Math.hypot(a.state.x-b.state.x,a.state.s-b.state.s)}
function towStopped(a){return Math.abs(a.state.speed||0)<1.55}
function towBusy(room,id){return (room.towLinks||[]).some(l=>l.a===id||l.b===id)}
function towMulti(p){return p?.state?.towClient===1&&p.state.towOptionsClient===1&&p.state.towMultiClient===1;}
function towDegree(room,id){return (room.towLinks||[]).reduce((n,l)=>n+(l.a===id||l.b===id?1:0),0);}
function towCanLink(room,a,b){
  if(!a||!b||a===b)return false;
  const ad=towDegree(room,a.id),bd=towDegree(room,b.id);if(!ad&&!bd)return true;
  if(!towMulti(a)||!towMulti(b)||ad>=2||bd>=2)return false;
  // Bounded graph (room capacity <=20). Only new capable components can
  // grow; no duplicate link, cycles, or link into a legacy participant.
  const walk=(start,target)=>{const stack=[start],seen=new Set();while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);if(id===target||!towMulti(byId(room,id)))return false;for(const l of room.towLinks){if(l.a===id)stack.push(l.b);else if(l.b===id)stack.push(l.a);}}return true;};
  return walk(a.id,b.id)&&walk(b.id,a.id);
}
function towClear(room,now){
  if(!room.towLinks)room.towLinks=[];
  if(!room.towRequests)room.towRequests=[];
  const valid=room.map==='mud'&&room.gameMode==='free';
  if(!room.towLinks.length&&!room.towRequests.length)return;
  // Drop invalid connections first, then test pending requests against the
  // current membership. Empty/non-mud rooms allocate no per-sample arrays.
  if(!valid){room.towLinks.length=room.towRequests.length=0;return;}
  if(room.towLinks.length)room.towLinks=room.towLinks.filter(l=>{
    const a=byId(room,l.a),b=byId(room,l.b);
    if(!towReady(a,now,8000)||!towReady(b,now,8000)||a.state.vehicle!==l.av||b.state.vehicle!==l.bv||(l.multi&&(!towMulti(a)||!towMulti(b))))return false;
    const d=towDistance(a,b),limit=Math.min(TOW_MAX_DIST,l.rest+(Number.isFinite(l.breakStretch)?l.breakStretch:7.5));
    if(Number.isFinite(l.breakStretch)&&d>limit){const event={id:++sequence,at:now};a.towBreak=event;b.towBreak=event;return false;}
    return d<=limit&&Math.abs(a.state.speed||0)<TOW_MAX_SPEED&&Math.abs(b.state.speed||0)<TOW_MAX_SPEED;
  });
  if(room.towRequests.length)room.towRequests=room.towRequests.filter(r=>{
    const a=byId(room,r.a),b=byId(room,r.b);
    return r.expires>now&&towReady(a,now)&&towReady(b,now)&&towDistance(a,b)<=TOW_MAX_START+1&&towCanLink(room,a,b);
  });
}
function towCommand(room,p,command,now){
  if(!command||typeof command.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(command.id))return undefined;
  if(!p.towAcks)p.towAcks=new Map();
  if(p.towAcks.has(command.id))return p.towAcks.get(command.id);
  const ack=(ok,message)=>{const a={id:command.id,ok,message};p.towAcks.set(command.id,a);if(p.towAcks.size>24)p.towAcks.delete(p.towAcks.keys().next().value);return a;};
  if(command.action==='detach'){
    const target=towMulti(p)&&typeof command.target==='string'?command.target:null;
    const mine=l=>(l.a===p.id||l.b===p.id)&&(!target||l.a===target||l.b===target);
    if(target&&!room.towLinks.some(mine)&&!room.towRequests.some(mine))return ack(false,'Трос не найден');
    room.towLinks=room.towLinks.filter(l=>!mine(l));room.towRequests=room.towRequests.filter(r=>!mine(r));
    return ack(true,'Трос отсоединён');
  }
  if(command.action==='decline'){
    room.towRequests=room.towRequests.filter(r=>!(r.b===p.id&&r.a===command.target));
    return ack(true,'Запрос отклонён');
  }
  if(room.map!=='mud'||room.gameMode!=='free'||!towReady(p,now))return ack(false,'Трос доступен в свободной поездке на бездорожье');
  if(now-(p.towAt||0)<500)return ack(false,'Подожди немного');
  p.towAt=now;
  const target=byId(room,command.target);
  if(!target||target===p||!towReady(target,now)||!towCanLink(room,p,target))return ack(false,'Водитель недоступен или достигнут предел тросов');
  const d=towDistance(p,target);
  if(d<3.8||d>TOW_MAX_START||!towStopped(p)||!towStopped(target))return ack(false,'Остановите обе машины на расстоянии 4–10 м');
  if(command.action==='request'){
    if(room.towRequests.some(r=>r.a===p.id||r.b===target.id||r.b===p.id||r.a===target.id))return ack(false,'Запрос уже ожидает ответа');
    const opted=p.state.towOptionsClient===1&&target.state.towOptionsClient===1;
    const options=opted?towOptions(command.options):null;
    if(opted&&command.options&&!options)return ack(false,'Неверные параметры троса');
    if(options&&((options.length>0&&options.length<d+.15)||!towEnd(p,target,options.end)))return ack(false,'Выберите ближайшую точку крепления и достаточную длину');
    room.towRequests.push({a:p.id,b:target.id,expires:now+TOW_REQ_TTL,...(options?{options}:{})});
    return ack(true,'Запрос на трос отправлен');
  }
  if(command.action!=='accept')return ack(false,'Неизвестная команда');
  const req=room.towRequests.find(r=>r.b===p.id&&r.a===target.id&&r.expires>now);
  if(!req)return ack(false,'Запрос уже истёк');
  // Choose facing attachment ends at the instant both players consent.
  // Rest length is measured centre-to-centre; endpoint geometry is client-side.
  const opts=req.options&&p.state.towOptionsClient===1&&target.state.towOptionsClient===1?req.options:null;
  const accepted=opts?towOptions(command.options):null;
  if(opts&&command.options&&!accepted)return ack(false,'Неверные параметры крепления');
  const ae=towEnd(target,p,opts?.end||0),be=towEnd(p,target,accepted?.end||0);
  if(!ae||!be)return ack(false,'Выберите ближнюю точку крепления');
  if(opts?.length&&opts.length<d+.15)return ack(false,'Расстояние изменилось: сблизьте машины');
  const rest=Math.min(10.5,Math.max(5.5,d+.4,opts?.length||0));
  const spec=opts?TOW_RATED[opts.strength]:null;
  room.towLinks.push({a:target.id,b:p.id,av:target.state.vehicle,bv:p.state.vehicle,ae,be,rest,...(towMulti(p)&&towMulti(target)?{multi:true}:{}),...(spec?{strength:opts.strength,capacity:spec.capacity,breakStretch:spec.stretch}:{})});
  room.towRequests=room.towRequests.filter(r=>![p.id,target.id].includes(r.a)&&![p.id,target.id].includes(r.b));
  return ack(true,'Трос подключён · тяни плавно');
}
function towView(room,p,ack){
  if(room.map!=='mud'||room.gameMode!=='free'||p.state.towClient!==1)return {};
  return {towProtocol:1,...(p.state.towOptionsClient===1?{towOptionsProtocol:1,...(towMulti(p)?{towMultiProtocol:1}:{}),...(p.towBreak&&Date.now()-p.towBreak.at<5000?{towBreak:{id:p.towBreak.id}}:{})}:{}),towLinks:[...room.towLinks.filter(l=>l.a===p.id||l.b===p.id),...room.towLinks.filter(l=>l.a!==p.id&&l.b!==p.id)],towRequests:room.towRequests.filter(r=>r.a===p.id||r.b===p.id).map(r=>({...r,name:byId(room,r.a===p.id?r.b:r.a)?.name||'Игрок'})),...(ack?{towAck:ack}:{})};
}
const MUD_HISTORY_LIMIT=32768,MUD_HISTORY_BATCH=48,MUD_HISTORY_SAMPLE_MS=160;
function mudHist(room){
  if(room.map!=='mud')return null;
  if(!room.mudHistory)room.mudHistory={next:1,first:1,ring:[]};
  return room.mudHistory;
}
function mudMount(room,data){
  if(room.map!=='mud'||data.state?.mudHistoryClient!==1)return null;
  return typeof data.mudHistorySession==='string'&&/^[a-zA-Z0-9_-]{12,64}$/.test(data.mudHistorySession)?data.mudHistorySession:'legacy';
}
function mudHistStart(room,p,data){
  const session=mudMount(room,data);if(!session)return;
  const h=mudHist(room);
  // A delayed HTTP request from a superseded page may reach us after a
  // WebSocket or remount. Do not let it rewind the active history cutoff.
  if(session!=='legacy'&&p.mudRetiredMounts?.has(session))throw fail(401,'Устаревший сеанс комнаты');
  // A page reload may retain the relay token. A fresh mount can replay the
  // room again; retransmitting cursor zero with the same mount cannot move its
  // cutoff forward into the active interpolation window.
  if(p.mudHistorySession!==session||p.mudHistoryCutoff===undefined){
    const old=p.mudHistorySession;
    if(old&&old!=='legacy'&&old!==session){
      const retired=p.mudRetiredMounts||(p.mudRetiredMounts=new Set());
      retired.add(old);
      while(retired.size>8)retired.delete(retired.values().next().value);
    }
    p.mudHistorySession=session;
    p.mudHistoryCutoff=h.next-1;
  }
}
function mudHistRecord(room,p,now){
  if(room.map!=='mud')return;
  const st=p.state,h=mudHist(room);
  if(st.walk||p.riding||Math.abs(st.lift||0)>.12||Math.abs(st.roll||0)>.88||st.s< -120||st.s>200000||Math.abs(st.x)>100000){
    p.mudHistoryLast=null;return;
  }
  const last=p.mudHistoryLast;
  if(last&&now-last.t<MUD_HISTORY_SAMPLE_MS)return;
  // Sanitized existing online tuning, bounded even if an old state omitted it.
  const offset=v=>Number.isFinite(v)?Math.round(Math.max(-4,Math.min(10,v))*10)/10:0;
  const frontOffset=offset(st.tuning?.frontOffset),rearOffset=offset(st.tuning?.rearOffset);
  const speed=Math.max(0,Math.min(120,Number(st.speed)||0)),gas=Number(st.gas)||0;
  const heading=Math.atan2(Math.sin(st.heading),Math.cos(st.heading)),spin=(st.fx?.wheel||[0,0,0,0]);
  const dt=last?now-last.t:0,d=last?Math.hypot(st.x-last.x,st.s-last.s):Infinity;
  const turn=last?Math.abs(Math.atan2(Math.sin(heading-last.heading),Math.cos(heading-last.heading))):Infinity;
  // The only self-origin tag is a public sequence at mount start, not a
  // token or session secret. Different pages on the same player ID cannot
  // accidentally skip one another's tracks.
  const ownerStart=p.mudAcceptedMount&&p.mudAcceptedMount!=='legacy'&&p.mudAcceptedMount===p.mudHistorySession&&Number.isSafeInteger(p.mudHistoryCutoff)?p.mudHistoryCutoff+1:0;
  const reset=!last||last.vehicle!==st.vehicle||(last.frontOffset??0)!==frontOffset||(last.rearOffset??0)!==rearOffset||(last.ownerStart??0)!==ownerStart||d>Math.max(3,speed*Math.min(1,dt*.001)*1.8+2);
  const digging=gas>.22&&speed<12&&Math.max(...spin)>.035;
  if(!reset&&d<.085&&turn<.035&&!digging)return;
  const seq=h.next++,r=n=>Math.round(n*1000)/1000;
  const event=[seq,p.id,st.vehicle,st.x,st.s,r(heading),now,r(gas),r(speed),...spin.map(r),reset||dt>1200,frontOffset,rearOffset,ownerStart];
  if(seq-h.first>=MUD_HISTORY_LIMIT){h.ring[(h.first-1)%MUD_HISTORY_LIMIT]=undefined;h.first++;}
  h.ring[(seq-1)%MUD_HISTORY_LIMIT]=event;
  p.mudHistoryLast={t:now,vehicle:st.vehicle,x:st.x,s:st.s,heading,frontOffset,rearOffset,ownerStart};
}
function mudHistView(room,p,data){
  if(room.map!=='mud'||data.state?.mudHistoryClient!==1||p.mudHistoryCutoff===undefined)return {};
  // Old protocol: finite pre-join snapshot and exactly the old 14/16
  // fields. New opt-in: bounded continuous sequence stream.
  const stream=data.mudHistoryStream===1&&mudMount(room,data)!=='legacy';
  const h=mudHist(room),latest=h.next-1,cut=stream?latest:Math.min(p.mudHistoryCutoff,latest),first=room.mudHistoryKeep===false?Math.max(h.first,p.mudHistoryCutoff+1):h.first;
  const requested=Number.isSafeInteger(data.mudHistoryCursor)?Math.max(0,Math.min(cut,data.mudHistoryCursor)):0;
  let cursor=Math.max(requested,Math.min(cut,first-1)),events=[];
  const truncated=requested<first-1&&requested<cut;
  for(let seq=cursor+1;seq<=cut&&events.length<(stream?96:MUD_HISTORY_BATCH);seq++){
    const event=h.ring[(seq-1)%MUD_HISTORY_LIMIT];
    if(event?.[0]===seq)events.push(stream?event:event.slice(0,data.mudHistoryOffsets===1?16:14));
    cursor=seq;
  }
  return {mudHistory:{epoch:room.trafficEpoch,cursor,events,done:cursor>=cut,truncated,...(stream?{stream:1,first,latest,localStart:p.mudHistoryCutoff+1,...(room.mudHistoryKeep===false?{policy:'live'}:{})}:{})}};
}
// Reliable room-local tool history. Host assigns sequence, refuses out-of-range edits.
function toolSync(world,p,msg,now){
 if(world.map!=='mud' || !Number.isSafeInteger(msg.toolCursor))return {};
 const h=world.toolHistory??={events:[],ids:new Map(),trees:new Set(),next:1};
 let ack;
 const a=msg.toolAction;
 if(a&&typeof a.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(a.id)){
   p.toolAcks??=new Map();
   ack=p.toolAcks.get(a.id);
   if(!ack){
     let event=null,reason='Недопустимое действие';
     if(p.state.walk&&!p.riding&&Number.isFinite(a.x)&&Number.isFinite(a.s)&&Math.abs(a.x)<=100000&&a.s>=-120&&a.s<=200000&&Math.hypot(p.state.px-a.x,p.state.ps-a.s)<=5.5&&now-(p.toolAt??0)>=280){
       if(a.kind==='dig'&&Number.isFinite(a.dir)&&Math.abs(a.dir)<=Math.PI*2){
         event={kind:'dig',x:a.x,s:a.s,dir:a.dir};
       }else if(a.kind==='tree'&&typeof a.key==='string'&&/^T[0-8]:-?\d+:-?\d+$/.test(a.key)&&Number.isInteger(a.type)&&a.type>=0&&a.type<=8&&a.key===('T'+a.type+':'+Math.round(a.x*100)+':'+Math.round(a.s*100))&&[a.y,a.r,a.h,a.heading,a.tip].every(Number.isFinite)&&Math.abs(a.y)<=1000&&a.r>=.03&&a.r<=.8&&a.h>=2&&a.h<=35&&Math.abs(a.heading)<=Math.PI*2&&Math.abs(a.tip)<=Math.PI*2&&!h.trees.has(a.key)&&h.trees.size<128){
         event={kind:'tree',key:a.key,type:a.type,x:a.x,s:a.s,y:a.y,r:a.r,h:a.h,heading:a.heading,tip:a.tip};
       }
     }
     if(event&&h.events.length<16384){
       const k=p.id+':'+a.id;
       if(h.ids.has(k))ack={id:a.id,ok:true,seq:h.ids.get(k)};
       else {
         event={seq:h.next++,id:p.id+":"+a.id,...event};
         h.events.push(event);h.ids.set(k,event.seq);if(event.kind==='tree')h.trees.add(event.key);
         p.toolAt=now;ack={id:a.id,ok:true,seq:event.seq};
       }
     }else ack={id:a.id,ok:false,message:reason};
     p.toolAcks.set(a.id,ack);if(p.toolAcks.size>64)p.toolAcks.delete(p.toolAcks.keys().next().value);
   }
 }
 const latest=h.next-1,cursor=Math.max(0,Math.min(latest,msg.toolCursor));
 const events=h.events.slice(cursor,cursor+48);
 return {...(ack?{toolAck:ack}:{}),toolHistory:{epoch:world.trafficEpoch,first:1,latest,cursor:cursor+events.length,events}};
}

// Canonical log segments: deterministic split from a host-approved settled tree.
function sl207Clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function sl207PointDistance(x,s,ax,as,bx,bs){const dx=bx-ax,ds=bs-as,d2=dx*dx+ds*ds,t=d2>1e-8?sl207Clamp(((x-ax)*dx+(s-as)*ds)/d2,0,1):0;return Math.hypot(x-ax-dx*t,s-as-ds*t);}
function sl207Split(e){
  const dx=e.bx-e.ax,ds=e.bs-e.as,dy=e.by-e.ay,length=Math.hypot(dx,ds,dy),count=Math.max(1,Math.min(8,Math.ceil(length/3.5))),dir=Math.atan2(dx,ds),pitch=Math.atan2(dy,Math.hypot(dx,ds));
  const pieces=[];
  for(let n=0;n<count;n++){const f=(n+.5)/count,radius=Math.max(.065,e.r*(1-.72*f));pieces.push({key:e.key,piece:n,length:length/count,radius,x:e.ax+f*dx,s:e.as+f*ds,y:e.ay+f*dy,dir,pitch,owner:null,placed:false});}
  return pieces;
}
function sl207PieceId(key,piece){return key+'/'+piece;}
function sl207PieceDistance(p,x,s){const half=p.length*.5*Math.cos(p.pitch),dx=Math.sin(p.dir)*half,ds=Math.cos(p.dir)*half;return sl207PointDistance(x,s,p.x-dx,p.s-ds,p.x+dx,p.s+ds);}

// FIX207 P2P log authority; independent cursor and acknowledgements.
function sl207LogRoom(world){return world.logHistory??={next:1,events:[],pieces:new Map(),cut:new Set()};}
function sl207LogEmit(h,e){const a={seq:h.next++,...e};h.events.push(a);return a;}
function logDrop(world,id){
  const h=world.logHistory;if(!h)return;
  for(const p of h.pieces.values())if(p.owner===id){p.owner=null;sl207LogEmit(h,{op:'return',key:p.key,piece:p.piece,playerId:id});}
}
function logSync(world,p,msg,now){
  if(world.map!=='mud'||!Number.isSafeInteger(msg.logCursor))return {};
  const h=sl207LogRoom(world),a=msg.logAction;let ack;
  // Keep the accepted event history bounded; always retain disconnect releases.
  if(a&&typeof a.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(a.id)){
    const cache=p.logAcks??=new Map();ack=cache.get(a.id);
    if(!ack){
      let e=null,reason='Действие с брёвнами не принято';
      const validActor=p.state.walk&&!p.riding&&Number.isFinite(p.state.px+p.state.ps)&&now-(p.logAt??0)>=300;
      if(validActor&&h.events.length<8192&&typeof a.key==='string'&&/^T[0-8]:-?\d+:-?\d+$/.test(a.key)){
        const source=world.toolHistory?.events.find(q=>q.kind==='tree'&&q.key===a.key);
        if(a.op==='cut'&&source&&!h.cut.has(a.key)&&[a.ax,a.as,a.ay,a.bx,a.bs,a.by].every(Number.isFinite)){
          const len=Math.hypot(a.bx-a.ax,a.bs-a.as,a.by-a.ay),baseTravel=Math.hypot(source.x-a.ax,source.s-a.as),maxSlope=Math.abs(a.by-a.ay)/Math.max(.1,len);
          if(len>=1.55&&Math.abs(len-(source.h-.34))<.35&&baseTravel<=source.h+4&&Math.abs(a.ay)<=1000&&Math.abs(a.by)<=1000&&maxSlope<.8&&sl207PointDistance(p.state.px,p.state.ps,a.ax,a.as,a.bx,a.bs)<=2.9){
            e={op:'cut',key:a.key,r:source.r,ax:a.ax,as:a.as,ay:a.ay,bx:a.bx,bs:a.bs,by:a.by};
            const pieces=sl207Split(e);for(const q of pieces)h.pieces.set(sl207PieceId(q.key,q.piece),q);h.cut.add(e.key);
          }
        }else if(Number.isInteger(a.piece)&&a.piece>=0&&a.piece<8){
          const q=h.pieces.get(sl207PieceId(a.key,a.piece));
          if(q&&a.op==='take'&&!q.owner&&![...h.pieces.values()].some(t=>t.owner===p.id)&&sl207PieceDistance(q,p.state.px,p.state.ps)<=2.5){q.owner=p.id;e={op:'take',key:q.key,piece:q.piece};}
          else if(q&&q.owner===p.id&&a.op==='return'){q.owner=null;e={op:'return',key:q.key,piece:q.piece};}
          else if(q&&q.owner===p.id&&a.op==='place'&&[a.x,a.s,a.y,a.dir,a.pitch].every(Number.isFinite)&&Math.hypot(a.x-p.state.px,a.s-p.state.ps)<3.5&&Math.abs(a.x)<=100000&&a.s>=-120&&a.s<=200000&&Math.abs(a.y)<=1000&&Math.abs(a.pitch)<=.52&&Math.abs(a.dir)<=Math.PI*2){
            Object.assign(q,{x:a.x,s:a.s,y:a.y,dir:a.dir,pitch:a.pitch,owner:null,placed:true});e={op:'place',key:q.key,piece:q.piece,x:q.x,s:q.s,y:q.y,dir:q.dir,pitch:q.pitch};
          }
        }
      }
      if(e){const event=sl207LogEmit(h,{...e,playerId:p.id,id:p.id+':'+a.id});ack={id:a.id,ok:true,seq:event.seq};p.logAt=now;}
      else ack={id:a.id,ok:false,message:reason};
      cache.set(a.id,ack);if(cache.size>64)cache.delete(cache.keys().next().value);
    }
  }
  // A nonwalking owner cannot hold a section; revert to the last canonical ground location.
  if(!p.state.walk||p.riding)logDrop(world,p.id);
  const latest=h.next-1,cursor=Math.max(0,Math.min(latest,msg.logCursor)),events=h.events.slice(cursor,cursor+48);
  return {...(ack?{logAck:ack}:{}),logHistory:{epoch:world.trafficEpoch,first:1,latest,cursor:cursor+events.length,events}};
}

// FIX207 recovery equipment: persistent active traction-board snapshot.
// A revision is sent only on change. Each player owns two boards; departed
// player's equipment stays in the room and can be retrieved by another driver.
function gearSync(world,p,msg,now){
 if(typeof world.map!=='string'||!world.map.startsWith('mud')||!Number.isSafeInteger(msg.gearCursor))return {};
 const room=world.recoveryGear??={rev:0,boards:new Map()};
 const st=p.state,a=msg.gearAction;let ack;
 const validPos=(x,s)=>Number.isFinite(x)&&Number.isFinite(s)&&Math.abs(x)<=100000&&s>=-120&&s<=200000;
 const norm=n=>Math.round(n*1000)/1000;
 const inReach=(x,s)=>validPos(x,s)&&Math.hypot(st.px-x,st.ps-s)<=2.35;
 // Every command is idempotent on this authenticated room membership.
 if(a&&typeof a.id==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(a.id)){
   p.gearAcks??=new Map();ack=p.gearAcks.get(a.id);
   if(!ack){
     let ok=false,message='Инструмент · действие недоступно';
     if(st.walk&&!p.riding&&now-(p.gearAt??0)>=250){
       if(a.kind==='add'&&inReach(a.x,a.s)&&Math.hypot(st.x-a.x,st.s-a.s)<=4.5&&
          [a.y,a.heading,a.grade,a.maxGap].every(Number.isFinite)&&Math.abs(a.y)<=5000&&Math.abs(a.heading)<=Math.PI*2&&Math.abs(a.grade)<=.371&&a.maxGap>=0&&a.maxGap<=.231){
         const all=[...room.boards.values()];
         if(all.filter(b=>b.owner===p.id).length>=2)message='Оба твоих сэнд-трака уже установлены';
         else if(all.length>=64)message='В комнате слишком много сэнд-траков';
         else if(all.some(b=>Math.hypot(a.x-b.x,a.s-b.s)<.68))message='Сэнд-траки перекрываются';
         else{
           const id=p.id+':'+a.id;
           // Do not quantize authored pose: late participants use precisely the
           // same mesh support height/grade as the client which placed it.
           const b={id,owner:p.id,x:a.x,s:a.s,y:a.y,heading:a.heading,grade:a.grade,maxGap:a.maxGap};
           room.boards.set(id,b);ok=true;message='Сэнд-трак установлен';room.rev++;
         }
       }else if(a.kind==='remove'&&typeof a.boardId==='string'&&a.boardId.length<=128){
         const b=room.boards.get(a.boardId);
         if(b&&inReach(b.x,b.s)&&(b.owner===p.id||!world.players.has(b.owner))){
           // Protect any other player's parked or moving vehicle from suddenly
           // losing its support. The local client checks its own exact wheel
           // footprints before sending this request.
           const occupied=[...world.players.values()].some(q=>{
             if(q===p)return false;const u=q.state,dx=b.x-u.x,ds=b.s-u.s,co=Math.cos(u.heading),si=Math.sin(u.heading);
             return Math.abs(dx*co-ds*si)<1.50&&Math.abs(dx*si+ds*co)<2.80;
           });
           if(occupied)message='Под машиной другого игрока · сначала освободите сэнд-трак';
           else {room.boards.delete(b.id);ok=true;message='Сэнд-трак убран';room.rev++;}
         }
       }
     }
     if(ok)p.gearAt=now;
     ack={id:a.id,ok,message};p.gearAcks.set(a.id,ack);if(p.gearAcks.size>96)p.gearAcks.delete(p.gearAcks.keys().next().value);
   }
 }
 // Jack is a live owner-specific support, not an unattended room object.
 // Geometry moves slowly, while actual vehicle attitude is in the normal
 // vehicle pose channel. Never accept a jack far away from its own vehicle.
 const jack=msg.gearJack;
 p.recoveryJack=null;
 if(st.walk&&!p.riding&&jack&&Array.isArray(jack.foot)&&Array.isArray(jack.head)&&jack.foot.length===3&&jack.head.length===3&&
    [...jack.foot,...jack.head,jack.height].every(Number.isFinite)){
   const [x,y,s]=jack.foot,[hx,hy,hs]=jack.head,d=hy-y;
   if(validPos(x,s)&&validPos(hx,hs)&&Math.abs(y)<=5000&&Math.hypot(x-st.x,s-st.s)<=3.5&&Math.hypot(hx-x,hs-s)<=.38&&d>=.035&&d<=.78&&jack.height>=0&&jack.height<=.161){
     p.recoveryJack={owner:p.id,foot:jack.foot.map(norm),head:jack.head.map(norm),height:norm(jack.height)};
   }
 }
 return {...(ack?{gearAck:ack}:{}),
   ...(msg.gearCursor!==room.rev?{gearHistory:{epoch:world.trafficEpoch,rev:room.rev,boards:[...room.boards.values()]}}:{gearHistory:{epoch:world.trafficEpoch,rev:room.rev}}),
   gearJacks:[...world.players.values()].filter(q=>q.recoveryJack&&q.state.walk&&!q.riding&&now-q.seen<2500).map(q=>q.recoveryJack)};
}

function room(c,hostId){
 const world={map:c.map,gameMode:c.gameMode,trafficEpoch:Date.now(),players:new Map(),chat:[],towLinks:[],towRequests:[],mudHistoryKeep:true,game:createGame(c.gameMode)};
 function drop(id){
   const p=world.players.get(id);if(!p)return;
   for(const q of world.players.values())if(q.riding===id)seatExit(world,q,'Водитель вышел из комнаты');
   logDrop(world,id);world.players.delete(id);
   gameMemberGone(world,p,Date.now());memberNotice(world,p,'leave');
   towClear(world,Date.now());
 }
 function sync(id,msg){
   if(!msg||typeof msg!=='object')return;
   const now=Date.now(),st=state(msg.state,world.map);
   let p=world.players.get(id);
   if(!p){
     if(world.players.size>=c.max)return;
     // Host joins first before accepting other members.
     if(id!==hostId&&!world.players.has(hostId))return;
     p={id,name:clean(msg.name,24)||"Игрок",state:st,t:0,seen:now,seq:0,last:0,riding:null,chatAcks:new Map(),chatTimes:[]};
     world.players.set(id,p);memberNotice(world,p,'join',now);gameHost(world);
   }
   const mount=mudMount(world,msg);mudHistStart(world,p,msg);
   const stale=mount&&mount!=='legacy'&&p.mudAcceptedMount===mount&&Number.isFinite(st.sampleAt)&&Number.isFinite(p.state.sampleAt)&&p.seq>0&&st.sampleAt<=p.state.sampleAt;
   p.seen=now;gameTick(world,now);
   if(!stale&&now-p.last>=45){
      p.last=p.t=now;p.seq++;p.state=st;p.mudAcceptedMount=mount;
      gameSample(world,p,now);mudHistRecord(world,p,now);
   }
   clearSeats(world,now);const seatAck=seatCommand(world,p,msg.seatAction,now);
   const chatAck=processChat(world,p,msg.chat,now),gameAck=gameCommand(world,p,msg.gameAction,now);
   towClear(world,now);const towAck=towCommand(world,p,msg.towAction,now);
   const passengers=new Map();for(const q of world.players.values())if(q.riding&&!passengers.has(q.riding))passengers.set(q.riding,q.id);
   const cursor=typeof msg.chatSince==='string'?world.chat.findIndex(x=>x.id===msg.chatSince):-1;
   return {id,serverTime:now,trafficEpoch:world.trafficEpoch,players:[...world.players.values()].map(q=>({id:q.id,name:q.name,t:q.t,seq:q.seq,...q.state,riding:q.riding??null,passenger:passengers.get(q.id)??null,voice:false})),
     gameProtocol:1,gameMode:world.gameMode,game:gameSnapshot(world,now),weather:c.weather,mudTime:c.mudTime,traffic:c.traffic,max:c.max,
     seatProtocol:1,seatAck,seatExit:p.seatExit??null,...towView(world,p,towAck),...mudHistView(world,p,msg),...toolSync(world,p,msg,now),...gearSync(world,p,msg,now),...logSync(world,p,msg,now),
     ...(world.map==='mud'?{mudHistoryPolicy:1,mudHistoryKeep:true}:{}),
     chat:world.chat.slice(cursor+1),chatLatest:world.chat.at(-1)?.id||'',...(chatAck?{chatAck}:{}),...(gameAck?{gameAck}:{})};
 }
 return {sync,drop};
}
// ASCII JSON escaping keeps SO1 invitations readable by older clients, even with Cyrillic and emoji.
const pack=o=>"SO1."+btoa(JSON.stringify(o).replace(/[^\x00-\x7f]/g,ch=>"\\u"+ch.charCodeAt(0).toString(16).padStart(4,"0")));
function unpack(value,type){
  try{
    if(value.length>32000||!value.trim().startsWith("SO1."))throw Error();
    const o=JSON.parse(atob(value.trim().slice(4)));
    if(type==="offer"&&o.cfg?.protocol!==7)throw Error();
    if(o.type!==type||typeof o.sdp!=="string"||!/^\w{32}$/.test(o.key)||!o.sdp.includes("m=application")||/m=(audio|video)/.test(o.sdp))throw Error();
    return o;
  }catch{throw Error("Проверьте код целиком · "+(type==="offer"?"приглашение":"ответ"))}
}
// MQTT 3.1.1 over WSS, clean sessions, QoS 0, no retained messages.
// Only public listings, anonymous discovery and encrypted handshakes.
const prefix="severny-okrug/rooms-v7/";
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
 // FIX227: an isolated MQTT session. A transient directory problem cannot
 // tear down the game room; each open phase has its own generous watchdog.
 let ws=null,closed=false,retry=0,heartbeat=0,deadline=0,connected=false,failures=0,everReady=false;
 let lastInbound=0,lastTick=0,awaitPing=0,readyAt=0,phase="idle",pending=new Uint8Array(0);
 const MAX_RX=131072,CONNECT_MS=16000,PHASE_MS=20000,HEART_MS=12000,PING_MS=18000;
 function clearTimers(){clearTimeout(retry);clearInterval(heartbeat);clearTimeout(deadline);retry=heartbeat=deadline=0;}
 function schedule(reason){
   if(closed)return;
   const attempt=++failures,delay=Math.min(12000,750*2**Math.min(attempt-1,4))+Math.floor(Math.random()*250);
   clearTimeout(retry);retry=setTimeout(start,delay);
   try{offline?.({reason,everReady,attempt,delay})}catch{}
 }
 function lost(socket,reason="socket-closed"){
   if(closed||socket!==ws)return;
   if(connected&&Date.now()-readyAt>25000)failures=0;
   clearTimers();ws=null;connected=false;phase="idle";pending=new Uint8Array(0);awaitPing=0;
   schedule(reason);
 }
 function drop(socket,reason){
   if(closed||socket!==ws)return;lost(socket,reason);try{socket.close()}catch{}
 }
 function send(type,bytes,socket=ws){
   if(closed||socket!==ws||!socket)return false;
   if(socket.readyState!==1){if(socket.readyState>=2)drop(socket,"socket-not-open");return false;}
   let n=bytes.length,h=[type];
   do{const b=n%128;n=Math.floor(n/128);h.push(b+(n?128:0))}while(n);
   try{socket.send(Uint8Array.from([...h,...bytes]));return true;}catch{drop(socket,"send-failed");return false;}
 }
 const publish=(topic,obj)=>{
   if(!connected)return false;
   try{return send(48,[...str(prefix+topic),...encode(JSON.stringify(obj))])}catch{return false;}
 };
 function arm(socket,ms,label){
   clearTimeout(deadline);deadline=setTimeout(()=>drop(socket,label),ms);
 }
 function ping(socket,now=Date.now()){
   if(!connected||closed||socket!==ws)return;
   if(socket.readyState!==1){drop(socket,"heartbeat-socket-closed");return;}
   if(send(192,[],socket))awaitPing=now;
 }
 function heart(socket){
   if(closed||socket!==ws||!connected)return;
   const now=Date.now(),gap=now-lastTick;lastTick=now;
   // Timers are heavily throttled on hidden tabs and after a slow frame.
   // First give the live socket a fresh ping instead of treating a late timer
   // as packet loss. Only an unanswered ping during normal scheduling fails.
   if(gap>HEART_MS*1.8){awaitPing=0;ping(socket,now);return;}
   if(awaitPing&&now-awaitPing>PING_MS){drop(socket,"ping-timeout");return;}
   if(!awaitPing)ping(socket,now);
 }
 function parse(socket,chunk){
   if(closed||socket!==ws)return;
   if(chunk.length+pending.length>MAX_RX){drop(socket,"oversize-receive");return;}
   if(pending.length){const joined=new Uint8Array(pending.length+chunk.length);joined.set(pending);joined.set(chunk,pending.length);pending=joined;}
   else pending=chunk;
   lastInbound=Date.now();awaitPing=0;
   let i=0;
   while(i<pending.length){
     const start=i,kind=pending[i++]>>4;let n=0,f=1,d,complete=false;
     for(let k=0;k<4;k++){
       if(i>=pending.length){i=start;break;}
       d=pending[i++];n+=(d&127)*f;
       if(!(d&128)){complete=true;break;}
       f*=128;
       if(k===3){drop(socket,"invalid-mqtt-length");return;}
     }
     if(!complete)break;
     const end=i+n;
     if(n>MAX_RX){drop(socket,"mqtt-packet-too-large");return;}
     if(end>pending.length){i=start;break;}
     const bytes=pending;
     if(kind===2&&phase==="conn"){
       if(n!==2||bytes[i+1]!==0){drop(socket,"connack-"+(n>=2?bytes[i+1]:"invalid"));return;}
       phase="sub";
       if(!send(130,[0,1,...topics.flatMap(t=>[...str(prefix+t),0])],socket)){drop(socket,"subscribe-failed");return;}
       arm(socket,PHASE_MS,"subscribe-timeout");
     }else if(kind===9&&phase==="sub"){
       if(n!==topics.length+2||bytes[i]!==0||bytes[i+1]!==1||bytes.slice(i+2,end).some(v=>v>2)){drop(socket,"subscribe-denied");return;}
       clearTimeout(deadline);deadline=0;connected=everReady=true;phase="ready";readyAt=lastTick=Date.now();awaitPing=0;
       heartbeat=setInterval(()=>heart(socket),HEART_MS);
       try{ready(publish)}catch(e){console.warn("P2P directory ready callback",e)}
     }else if(connected&&kind===3&&n<50000&&n>=2){
       const len=bytes[i]*256+bytes[i+1],decoder=new TextDecoder();
       if(len<=n-2){
         const full=decoder.decode(bytes.slice(i+2,i+2+len));
         if(full.startsWith(prefix)){const topic=full.slice(prefix.length);
           if(topics.includes(topic))try{
             const msg=JSON.parse(decoder.decode(bytes.slice(i+2+len,end)));
             if(msg&&typeof msg==="object")Promise.resolve(handle(topic,msg,publish)).catch(()=>{});
           }catch{}
         }
       }
     }
     // PINGRESP and other valid traffic already updated liveness above.
     i=end;
     if(closed||socket!==ws)return;
   }
   pending=i===pending.length?new Uint8Array(0):pending.slice(i);
 }
 function start(){
   if(closed||ws)return;clearTimeout(retry);retry=0;let socket;
   try{socket=ws=new WebSocket("wss://broker.emqx.io:8084/mqtt","mqtt");}
   catch{schedule("websocket-constructor");return;}
   phase="socket";socket.binaryType="arraybuffer";lastInbound=Date.now();pending=new Uint8Array(0);awaitPing=0;
   arm(socket,CONNECT_MS,"websocket-timeout");
   socket.onopen=()=>{
     if(closed||socket!==ws)return;
     phase="conn";arm(socket,PHASE_MS,"connack-timeout");
     // Clean session, unique client ID, sixty-second keepalive. PING every
     // twelve seconds remains valid and avoids unnecessary disconnects.
     if(!send(16,[...str("MQTT"),4,2,0,60,...str("so"+uid().slice(0,20))],socket))drop(socket,"connect-send-failed");
   };
   socket.onmessage=e=>{if(socket===ws&&!closed)try{parse(socket,new Uint8Array(e.data))}catch{drop(socket,"invalid-mqtt-frame")}};
   socket.onerror=()=>drop(socket,"websocket-error");
   socket.onclose=e=>lost(socket,"websocket-close-"+(e?.code||0));
 }
 start();
 return {publish,reconnect(){
   if(closed)return;
   if(ws&&ws.readyState>=2)drop(ws,"wake-closed-socket");
   if(!ws){clearTimeout(retry);retry=0;start();}
   else if(connected&&Date.now()-lastInbound>8000){awaitPing=0;lastTick=Date.now();ping(ws);}
 },status(){return {phase,connected,everReady,failures,lastInbound};},stop(){
   closed=true;clearTimers();connected=false;phase="closed";pending=new Uint8Array(0);const socket=ws;ws=null;
   // Close a confirmed session cleanly; do not generate reconnect callbacks.
   if(socket?.readyState===1)try{socket.send(new Uint8Array([224,0]));}catch{}
   try{socket?.close()}catch{}
 }};
}
function lobby(q,enter,capacity,mode,box,lifetime,refresh,cancelRefresh,cfg){
 const create=q("create"),grid=box.querySelector(".sl59Grid"),list=grid.firstElementChild,footer=box.querySelector(".sl59Foot");
 const style=document.createElement("style");
 style.textContent=`
 .slOnlineBox[data-peer] [data-sl-net="rooms"],.slOnlineBox[data-peer] [data-sl-net="roomInfo"],
 .slOnlineBox[data-peer] .sl59Advanced,.slOnlineBox[data-peer] #sl141CreatePassword,.slOnlineBox[data-peer] label[for=sl141CreatePassword],
 .slOnlineBox[data-peer] #sl141CreatePassword+small,.slOnlineBox[data-peer] #sl141JoinPassword,.slOnlineBox[data-peer] label[for=sl141JoinPassword],
 .slOnlineBox[data-peer] [data-sl-net=mudHistoryWrap],.slOnlineBox[data-peer] [data-sl-net=mudHistoryInfo],
 .slOnlineBox:not([data-peer]) .peerOnly{display:none!important}
 .slOnlineBox .peerOnly{min-width:0}
 .slOnlineBox[open]{background:radial-gradient(ellipse at 0 0,#153748,transparent 52%),#09131f;border:1px solid #426174;border-radius:18px;box-shadow:0 24px 80px #0009;color-scheme:dark}
 .slOnlineBox[open] .sl59Header h2{font-size:24px;letter-spacing:-.04em}
 .slOnlineBox[open] .sl59Connect{background:#050e1980;border:1px solid #ffffff12;border-radius:10px}
 .slOnlineBox[open] .sl59Connect[data-state=ok]{color:#8cf1d6}
 .slOnlineBox[open] .sl59Card{border-radius:14px;background:#112334;border-color:#294154;grid-template-columns:minmax(0,1fr)}
 .slOnlineBox[open] .sl59Card h3{font-size:16px;line-height:1.25}
 .slOnlineBox[open] .sl59Card h3:before{content:"";display:inline-block;width:4px;height:14px;margin-right:8px;vertical-align:-1px;border-radius:4px;background:#79baff}
 .slOnlineBox[open] .sl59Card:last-child h3:before{background:#6ae5c4}
 .slOnlineBox[open] :is(input:not([type=range],[type=checkbox]),select,textarea){background:#091724;border-color:#385166;border-radius:9px;color:#f0f7ff;width:100%;max-width:100%}
 .slOnlineBox[open] :is(input,select,textarea,button,summary):focus-visible{outline:2px solid #83e9d4;outline-offset:2px}
 .slOnlineBox[open] input{accent-color:#72e4c6}
 .slOnlineBox[open] .sl59Rooms:not(:has(button)){align-content:center;text-align:center;background:#07152288;border:1px dashed #456074;border-radius:10px;padding:14px;color:#c1d6e5}
 .slOnlineBox[open] .sl59Room{background:#0a1928;border-color:#345069;border-radius:10px}
 .slOnlineBox[open] .sl59Count{background:#1b4050;color:#a5f8e4;padding:4px 7px;border-radius:12px}
 .slOnlineBox[open] [data-sl-net=join],.slOnlineBox[open] .sl59Primary{font-weight:700;color:#062332;background:#79e4c8;border:0;border-radius:9px;min-height:42px}
 .slOnlineBox[open] [data-sl-net=join]{background:#93caff}
 .slOnlineBox[open] :is(.sl59Primary,[data-sl-net=join]):hover:not(:disabled){background:#c1fff1;color:#062332}
 .slOnlineBox[open] .peerJoinDetails summary{font-size:13px;color:#a8d7ff;font-weight:600;padding:6px 0}
 .slOnlineBox[open] .sl59Code{grid-template-columns:minmax(0,1fr) auto}
 .slOnlineBox[data-peer] .sl59Card>h3+small{display:none}
 .slOnlineBox[open] .sl59Foot [role=status]:not(:empty){padding:10px;border-radius:8px;background:#342918;color:#ffdb9f}
 @media(max-width:600px){.slOnlineBox[open] .sl59Grid{grid-template-columns:minmax(0,1fr)}.slOnlineBox[open] :is(input,textarea,select){font-size:16px}}
 .slOnlineBox .peerJoinDetails{border-top:1px solid #ffffff17;padding-top:8px;display:grid;gap:6px}
 .slOnlineBox .peerJoinDetails summary{color:#c1d5e4;font-size:12px;cursor:pointer;touch-action:manipulation}
 .slOnlineBox .peerJoinDetails textarea{font:inherit;background:#1a2530;color:#e4ebf3;border:1px solid #46525e;border-radius:7px;box-sizing:border-box;width:100%;margin:7px 0;user-select:text;touch-action:auto;padding:8px;resize:vertical;min-height:44px}
 .slOnlineBox .peerJoinDetails button{width:100%;margin-bottom:5px}
 .slOnlineBox .peerVisibility{display:flex;align-items:center;gap:7px}
 .slOnlineBox .peerVisibility input[type=checkbox]{width:auto;margin:0;padding:0;appearance:auto}
 .slOnlineBox .peerLegacy{font-size:12px;padding:7px;justify-self:start;background:transparent;color:#aab8c5}
 .slOnlineBox .peerRoomsLive:focus-within{scrollbar-color:#66717d transparent}
 .slOnlineBox [hidden]{display:none!important}
 `;
 box.append(style);
 box.querySelector(".sl59Header small").textContent="Укажи ник и выбери комнату или создай свою";
 q("code").placeholder="Код комнаты";
 q("code").closest(".sl59Code").previousElementSibling.textContent="Войти по коду друга";
 q("code").addEventListener("keydown",e=>{
   if(e.key==="Enter"&&!e.isComposing){e.preventDefault();e.stopPropagation();q("join").click()}
 },{signal:lifetime.signal});
 // Preserve both original cards and their responsive layout, using a distinct
 // list container so legacy directory rendering cannot overwrite P2P results.
 const rooms=document.createElement("div");rooms.className="sl59Rooms peerOnly peerRoomsLive";rooms.id="peerRooms";rooms.setAttribute("aria-live","polite");rooms.setAttribute("aria-label","Открытые комнаты P2P");
 q("rooms").after(rooms);
 const info=document.createElement("small");info.className="peerOnly";q("roomInfo").after(info);
 const invite=document.createElement("details");invite.className="peerOnly peerJoinDetails";
 invite.innerHTML='<summary>Войти по приглашению</summary><small>Вставь длинное приглашение из меню паузы ведущего. Короткий код вводится выше.</small><textarea rows="3" id="peerOffer" aria-label="Приглашение P2P" placeholder="Код приглашения от ведущего" spellcheck="false"></textarea><button type="button" class="sl59Primary" id="peerJoin">Войти по приглашению</button>';
 list.append(invite);
 const options=document.createElement("div");options.className="peerOnly";
 options.innerHTML='<label class="peerVisibility"><input id="peerPublic" type="checkbox" checked> Открытая комната</label><small>Сними галочку, чтобы войти можно было только по приглашению.</small>';
 create.before(options);
 const titleBlock=document.createElement("div");titleBlock.className="peerOnly peerRoomNaming";titleBlock.style.cssText="display:grid;gap:5px;min-width:0";
 titleBlock.innerHTML='<label for="peerRoomTitle">Название комнаты (необязательно)</label><input id="peerRoomTitle" type="text" maxlength="96" autocomplete="off" placeholder="Например, Покатушки с друзьями"><small>До 48 символов · можно кириллицу и эмодзи.</small>';
 create.closest(".sl59Card").querySelector("h3").after(titleBlock);
 const titleInput=titleBlock.querySelector("#peerRoomTitle");
 titleInput.addEventListener("blur",()=>{titleInput.value=roomTitle(titleInput.value);},{signal:lifetime.signal});
 // Keep the input separate from both nickname and immutable room code.
 titleInput.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();e.stopPropagation();create.click();}},{signal:lifetime.signal});
 const toggle=document.createElement("button");toggle.type="button";toggle.className="peerLegacy";footer.append(toggle);
 const entries=new Map();let bus,expire,sendFind,joinDelay,refreshDelay,joinGeneration=0,displayKey="",state="idle";
 const active=()=>box.hasAttribute("data-peer");
 function status(text,kind="ok"){q("connection").dataset.state=kind;q("connectionText").textContent=text}
 function stop(){
   bus?.stop();bus=null;sendFind=null;clearInterval(expire);clearTimeout(joinDelay);clearTimeout(refreshDelay);joinGeneration++;
   state="idle";entries.clear();displayKey="";
   rooms.replaceChildren();q("join").disabled=false;q("refresh").disabled=false;
 }
 const label=(select,value)=>[...select.options].find(x=>x.value===value)?.textContent||String(value);
 function weatherLabel(c){
   const cold=["forest","mountain","countryWinter","mkadWinter","wintervillage"].includes(c.map),fall=["autumn","district"].includes(c.map),wet=c.map==="rain"||c.map.startsWith("mud");
   return ({default:"По умолчанию",clear:c.map==="rain"?"Без дождя":fall?"Ясная осень":c.map.startsWith("mud")?"Сухо, ясно":"Ясно",fog:"Туман",severe:wet?"Ливень":cold?"Метель":fall?"Ветреный листопад":"Пасмурно",mistRain:"Морось",steadyRain:"Дождь",thunder:"Гроза",afterRain:"После дождя",frost:"Осенний заморозок"})[c.weather]||label(q("weather"),c.weather);
 }
 function makeRow(m){
   const c=m.cfg,button=document.createElement("button"),body=document.createElement("span"),title=document.createElement("strong"),sub=document.createElement("small"),badge=document.createElement("span"),count=document.createElement("span");
   button.type="button";button.className="sl59Room";button.disabled=state==="offline"||m.count>=c.max;
   title.textContent=roomTitle(c.title)||label(q("map"),c.map);badge.className="sl138ModeBadge";badge.dataset.mode=c.gameMode;badge.textContent=label(mode,c.gameMode);
   sub.textContent=(roomTitle(c.title)?label(q("map"),c.map)+" · ":"")+"Код: "+c.code+" · "+weatherLabel(c)+" · трафик: "+label(q("traffic"),String(c.traffic));
   count.className="sl59Count";count.textContent=m.count+"/"+c.max+(m.count>=c.max?" · Полная":state==="offline"?" · Ожидаем связь":" · Войти →");
   body.append(title,badge,sub);button.append(body,count);
   button.onclick=()=>{q("code").value=c.code;const latest=entries.get(m.id);if(!latest||Date.now()-latest.at>26000){show();q("status").textContent="Комната больше не в списке.";return;}if(latest.count>=latest.cfg.max){show();q("status").textContent="Комната заполнена.";return;}launch({join:latest.id,pub:latest.pub,cfg:latest.cfg})};
   return button;
 }
 function show(){
   for(const [key,r] of entries)if(Date.now()-r.at>26000)entries.delete(key);
   const filter=q("modeFilter").value,shown=[...entries.values()].filter(r=>filter==="all"||r.cfg.gameMode===filter).sort((a,b)=>b.count-a.count||a.cfg.code.localeCompare(b.cfg.code));
   const signature=JSON.stringify([state,filter,shown.map(r=>[r.id,r.count,r.cfg])]);
   if(signature!==displayKey){
     displayKey=signature;
     const focused=rooms.contains(document.activeElement)?document.activeElement?.dataset.peerRoomId:null;
     if(!shown.length){
       rooms.textContent=state==="connecting"?"Загружаем комнаты…":state==="active"?"Ты уже в комнате.":state==="offline"?"Восстанавливаем список комнат…":"Пока нет открытых комнат. Создай свою!";
       if(entries.size&&filter!=="all")rooms.textContent="Нет комнат в этом режиме. Выбери другой режим.";
     }else{
       rooms.replaceChildren(...shown.map(m=>{const btn=makeRow(m);btn.dataset.peerRoomId=m.id;return btn}));
       if(focused)Array.from(rooms.children).find(b=>b.dataset.peerRoomId===focused)?.focus({preventScroll:true});
     }
   }
   info.textContent=entries.size?"Показано: "+shown.length+" из "+entries.size+" · Обновляется автоматически":state==="offline"?"Можно войти по приглашению.":"Список обновляется автоматически.";
 }
 function scan(){
   if(!box.open||!active()){stop();return}
   if(document.body.classList.contains("peerRoom")){if(bus)stop();state="active";show();status("Прямая связь · комната");return}
   if(bus){show();return}
   state="connecting";status("Подключаемся к общему списку…","wait");show();
   expire=setInterval(()=>{show();if(state==="ready")sendFind?.()},6500);
   bus=broker(["list"],send=>{
     sendFind=()=>send("find",{});state="ready";status("Онлайн · прямые комнаты P2P");sendFind();show()
   },(_,m)=>{
     if(!/^[a-f0-9]{32}$/.test(m.id)||typeof m.pub!=="string"||m.pub.length!==88)return;
     if(m.closed){entries.delete(m.id);show();return}
     if(!valid(m.cfg)||!Number.isInteger(m.count)||m.count<1||m.count>m.cfg.max||!entries.has(m.id)&&entries.size>=60)return;
     entries.set(m.id,{id:m.id,pub:m.pub,cfg:{...m.cfg,title:roomTitle(m.cfg.title)},count:m.count,at:Date.now()});show();
   },()=>{sendFind=null;state="offline";status("Связь со списком восстанавливается…","wait");show()});
 }
 function choose(peer){
   box.toggleAttribute("data-peer",peer);for(const opt of q("map").options){if(["enna","uralsk"].includes(opt.value))opt.disabled=!peer;}if(!peer&&["enna","uralsk"].includes(q("map").value)){q("map").value="forest";q("map").dispatchEvent(new Event("change"));}toggle.textContent=peer?"Перейти к серверным комнатам":"Вернуться к прямым комнатам";
   if(peer){cancelRefresh();q("refresh").disabled=false;scan()}else{stop();if(box.open)refresh(true)}
 }
 toggle.onclick=()=>choose(!active());
 const capture=(key,fn)=>q(key).addEventListener("click",e=>{if(!active())return;e.preventDefault();e.stopImmediatePropagation();fn()},{capture:true,signal:lifetime.signal});
 capture("refresh",()=>{scan();bus?.reconnect();sendFind?.();show();q("status").textContent="Обновляем список комнат…";clearTimeout(refreshDelay);refreshDelay=setTimeout(()=>{if(q("status").textContent==="Обновляем список комнат…")q("status").textContent=state==="offline"?"Восстанавливаем список комнат…":""},1500)});
 capture("join",()=>{
   const code=q("code").value.trim().toUpperCase();
   if(!/^[A-Z0-9]{6,16}$/.test(code)){q("status").textContent="Введи код комнаты (6–16 букв или цифр).";q("code").focus();return}
   if(!q("name").value.trim()){q("status").textContent="Сначала введи свой ник.";q("name").focus();return}
   const lookup=()=>{
     if(state!=="ready")return false;
     const found=[...entries.values()].filter(m=>Date.now()-m.at<=26000&&m.cfg.code===code);
     if(!found.length)return false;
     if(found.length>1){q("status").textContent="Найдено несколько комнат с этим кодом. Выбери нужную из списка.";return true}
     const m=found[0];if(m.count>=m.cfg.max){q("status").textContent="Комната заполнена.";return true}
     launch({join:m.id,pub:m.pub,cfg:m.cfg});return true;
   };
   if(lookup())return;
   clearTimeout(joinDelay);const gen=++joinGeneration,until=Date.now()+12000;q("status").textContent="Ищем комнату…";scan();bus?.reconnect();sendFind?.();
   const poll=()=>{if(gen!==joinGeneration||!box.open||!active())return;if(lookup())return;if(Date.now()>=until){q("status").textContent=state!=="ready"?"Не удалось связаться со списком. Войдите по приглашению.":"Комната не найдена. Проверь код или попроси приглашение у друга.";return;}sendFind?.();joinDelay=setTimeout(poll,1200)};
   joinDelay=setTimeout(poll,700);
 });
 q("modeFilter").addEventListener("change",()=>{if(active())show()},{signal:lifetime.signal});
 choose(!cfg||!!cfg.p2p);
 box.addEventListener("toggle",scan,{signal:lifetime.signal});
 // The mount-time cfg does not change when a player leaves. Live peer-room
 // lifecycle notifications restart discovery even when the dialog is already open.
 window.addEventListener("so-peer-state",scan,{signal:lifetime.signal});
 const wake=()=>{if(document.visibilityState!=="hidden"&&box.open&&active()&&!document.body.classList.contains("peerRoom")){scan();bus?.reconnect();sendFind?.();}};
 window.addEventListener("online",wake,{signal:lifetime.signal});
 window.addEventListener("focus",wake,{signal:lifetime.signal});
 document.addEventListener("visibilitychange",wake,{signal:lifetime.signal});
 lifetime.signal.addEventListener("abort",stop,{once:true});
 function valid(c){return c&&(!["volzhskaya","enna"].includes(c.map)||c.gameMode==="free"&&c.traffic===0)&&(!["citystreet","uralsk"].includes(c.map)||c.gameMode==="free")&&c.protocol===7&&typeof c.code==="string"&&/^[A-Z0-9]{6,16}$/.test(c.code)&&modes.includes(c.gameMode)&&
   Number.isInteger(c.max)&&c.max>=2&&c.max<=20&&[...q("map").options].some(x=>x.value===c.map)&&typeof c.weather==="string"&&Number.isInteger(c.traffic)}
 function launch(offer){
   clearTimeout(joinDelay);joinGeneration++;
   try{
     if(!window.RTCPeerConnection)throw Error("Нужен браузер с WebRTC");
     if(!q("name").value.trim()){q("name").focus();throw Error("Введите имя вверху")}
     if(offer){
       const o=offer===true?unpack(invite.querySelector("textarea").value,"offer"):offer,c=o.cfg;
       if(!valid(c))throw Error("Настройки комнаты не поддерживаются");
       q("mudTime").value=c.mudTime;q("code").value=c.code;
       enter(c.code,c.map,c.max,c.weather,c.traffic,false,c.gameMode,"",false,true,o);
     }else{
       q("generate").click();
       enter(q("code").value,q("map").value,capacity(),q("weather").value,["volzhskaya","enna"].includes(q("map").value)?0:Number(q("traffic").value),false,["volzhskaya","citystreet","enna","uralsk"].includes(q("map").value)?"free":mode.value,"",false,true,{...(options.querySelector("#peerPublic").checked?{publicHost:true}:{privateHost:true}),title:roomTitle(titleInput.value)});
     }
   }catch(e){q("status").textContent=e.message;status(e.message,"error")}
 }
 const cityMode=()=>{const city=["volzhskaya","citystreet","enna","uralsk"].includes(q("map").value);if(city){mode.value="free";if(["volzhskaya","enna"].includes(q("map").value))q("traffic").value="0";}for(const o of mode.options)if(o.value!=="free"){if(city){if(o.dataset.sl217Disabled===undefined)o.dataset.sl217Disabled=String(o.disabled);o.disabled=true;}else if(o.dataset.sl217Disabled!==undefined){o.disabled=o.dataset.sl217Disabled==="true";delete o.dataset.sl217Disabled;}}};q("map").addEventListener("change",cityMode,{signal:lifetime.signal});cityMode();
 capture("create",()=>launch(false));
 invite.querySelector("#peerJoin").onclick=()=>launch(true);
}

// FIX207: chunk potentially large combined room snapshots, preserving reliable order.
// A single data-channel send stays below 64KiB even for escaped Unicode. The
// receiver validates sequence and limits both fragments and the aggregate size.
function sl207WireSend(ch,obj){
 const payload=typeof obj==='string'?obj:JSON.stringify(obj),partSize=6000;
 if(payload.length<=partSize){ch.send(payload);return;}
 if(payload.length>250000)throw Error('P2P snapshot exceeds limit');
 const total=Math.ceil(payload.length/partSize);
 for(let part=0;part<total;part++)ch.send(JSON.stringify({so207Part:part,total,payload:payload.slice(part*partSize,(part+1)*partSize)}));
}
function sl207WireReceive(peer,msg){
 if(!msg||!Object.hasOwn(msg,'so207Part')){if(peer.wire207)throw Error('Incomplete P2P snapshot');return msg;}
 const part=msg.so207Part,total=msg.total,data=msg.payload;
 if(!Number.isInteger(part)||!Number.isInteger(total)||total<2||total>42||part<0||part>=total||typeof data!=='string'||data.length>6000||!data.length)throw Error('Invalid P2P fragment');
 if(part===0){if(peer.wire207)throw Error('Overlapping P2P snapshots');peer.wire207={next:0,total,chunks:[],size:0};}
 const q=peer.wire207;if(!q||q.total!==total||q.next!==part)throw Error('Out of order P2P fragment');
 q.next++;q.size+=data.length;if(q.size>250000)throw Error('P2P snapshot exceeds limit');q.chunks.push(data);
 if(q.next<total)return null;
 peer.wire207=null;return JSON.parse(q.chunks.join(''));
}
// FIX233: optional roster deltas on the existing ordered reliable channel.
// The room remains authoritative: guests only reconstruct previously validated
// rows. Every missed/mismatched ACK and periodic keyframe restores full state;
// old protocol-7 clients neither advertise the extension nor see delta packets.
const SO233_STATIC=['tuning','wardrobe','powerSpec'];
function so233Encode(cache,peer,request,reply,now=Date.now()){
 if(request.so233Delta!==1){peer.so233Sent=null;return JSON.stringify(reply);}
 const prior=peer.so233Sent,n=(peer.so233Serial||0)+1;
 peer.so233Serial=n;
 const rows=new Map();
 for(const row of reply.players){
   let entry=cache.get(row.id);
   // All state changes are committed by room.sync with a new seq; seat
   // relationships may change independently. No unvalidated data is reused.
   if(!entry||entry.seq!==row.seq||entry.t!==row.t||entry.riding!==row.riding||entry.passenger!==row.passenger||entry.name!==row.name){
     const dyn={...row},stat=SO233_STATIC.map(k=>{const v=dyn[k];delete dyn[k];return v??null;});
     entry={seq:row.seq,t:row.t,riding:row.riding,passenger:row.passenger,name:row.name,wire:JSON.stringify(dyn),stat:JSON.stringify(stat)};
     cache.set(row.id,entry);
   }
   rows.set(row.id,entry);
 }
 for(const id of cache.keys())if(!rows.has(id))cache.delete(id);
 const full=!prior||request.so233RosterAck!==prior.n||now-prior.fullAt>=2000;
 peer.so233Sent={n,fullAt:full?now:prior.fullAt,rows};
 if(full)return JSON.stringify({...reply,so233RosterSeq:n});
 const changed=[];
 for(const [id,entry] of rows){
   const old=prior.rows.get(id);
   if(old===entry)continue;
   changed.push('['+entry.wire+(old?.stat===entry.stat?'':','+entry.stat)+']');
 }
 const {players,...rest}=reply;
 const header=JSON.stringify({...rest,so233RosterSeq:n});
 return header.slice(0,-1)+',"so233Roster":{"base":'+prior.n+',"ids":'+JSON.stringify([...rows.keys()])+',"changed":['+changed.join(',')+']}}';
}
function so233Decode(peer,msg,max){
 const n=msg.so233RosterSeq,delta=msg.so233Roster;
 if(!Number.isSafeInteger(n)||n<1){peer.so233Recv=null;return delta===undefined?msg:null;}
 try{
   let rows;
   if(delta===undefined){
     if(!Array.isArray(msg.players)||msg.players.length>max)throw Error('roster');
     rows=new Map(msg.players.map(row=>[row.id,row]));
     if(rows.size!==msg.players.length||[...rows.keys()].some(id=>typeof id!=='string'))throw Error('roster ids');
   }else{
     const prior=peer.so233Recv;
     if(!prior||delta?.base!==prior.n||n!==prior.n+1||!Array.isArray(delta.ids)||delta.ids.length>max||new Set(delta.ids).size!==delta.ids.length||delta.ids.some(id=>typeof id!=='string')||!Array.isArray(delta.changed)||delta.changed.length>max)throw Error('roster delta');
     rows=new Map(prior.rows);const ids=new Set(delta.ids),seen=new Set();
     for(const id of rows.keys())if(!ids.has(id))rows.delete(id);
     for(const item of delta.changed){
       if(!Array.isArray(item)||item.length<1||item.length>2||!item[0]||typeof item[0]!=='object'||Array.isArray(item[0]))throw Error('roster row');
       const row=item[0],id=row.id,old=rows.get(id);
       if(!ids.has(id)||seen.has(id)||(!old&&item.length===1))throw Error('roster row id');
       seen.add(id);
       const stat=item.length===2?item[1]:SO233_STATIC.map(k=>old[k]??null);
       if(!Array.isArray(stat)||stat.length!==SO233_STATIC.length)throw Error('roster state');
       for(let i=0;i<stat.length;i++)if(stat[i]!==null)row[SO233_STATIC[i]]=stat[i];else delete row[SO233_STATIC[i]];
       rows.set(id,row);
     }
     if(rows.size!==ids.size||delta.ids.some(id=>!rows.has(id)))throw Error('roster incomplete');
     msg.players=delta.ids.map(id=>rows.get(id));
   }
   peer.so233Recv={n,rows};
   // Rendering/game consumers get their own copy; they cannot corrupt the
   // delta baseline even if they mutate nested snapshot fields.
   msg.players=typeof structuredClone==='function'?structuredClone(msg.players):JSON.parse(JSON.stringify(msg.players));
   delete msg.so233Roster;delete msg.so233RosterSeq;
   return msg;
 }catch{peer.so233Recv=null;return null;}
}
// FIX224: only fetch short-lived TURN ICE credentials after the direct route
// fails. Provider API secrets stay exclusively on the private relay.
const sl224Stun=[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]},{urls:"stun:stun.cloudflare.com:3478"}];
let sl224TurnRequest,sl224TurnUntil=0;
function sl224TurnServers(){
  if(sl224TurnRequest&&Date.now()<sl224TurnUntil)return sl224TurnRequest;
  sl224TurnUntil=Date.now()+30000;
  sl224TurnRequest=(async()=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
    try{
      const response=await fetch("https://relay-severnyokrugrebric.onreza.app/api/turn",{method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal});
      if(!response.ok||Number(response.headers.get("content-length"))>16384)return [];
      const raw=await response.text();if(raw.length>16384)return [];
      const {iceServers}=JSON.parse(raw),relay=[];
      if(!Array.isArray(iceServers))return [];
      for(const item of iceServers.slice(0,8)){
        if(!item||typeof item!=="object")continue;
        const {urls,username,credential}=item;
        if(!Array.isArray(urls)||typeof username!=="string"||!username||username.length>2048||typeof credential!=="string"||!credential||credential.length>2048)continue;
        const valid=[...new Set(urls.slice(0,8).filter(url=>typeof url==="string"&&/^turns?:turn\.cloudflare\.com:(3478|5349|443|80)\?transport=(udp|tcp)$/.test(url)))];
        if(valid.length)relay.push({urls:valid,username,credential});
      }
      if(relay.length)sl224TurnUntil=Date.now()+300000;
      return relay;
    }catch{return []}finally{clearTimeout(timer)}
  })();
  return sl224TurnRequest;
}
// Manual invitations can signal one hidden restart without asking a player to
// paste another offer. The high-entropy invitation key is not sent to MQTT;
// separate domain-separated SHA256 hashes derive topic ID and AES-GCM key.
async function sl224PrivateCipher(secret){
  if(!/^[a-f0-9]{32}$/.test(secret))throw Error("Unsupported private invitation");
  const enc=new TextEncoder(),digest=async tag=>crypto.subtle.digest("SHA-256",enc.encode(tag+secret));
  const topic=[...new Uint8Array(await digest("severny-ice-topic-v1:"))].map(n=>n.toString(16).padStart(2,"0")).join("");
  const key=await crypto.subtle.importKey("raw",await digest("severny-ice-key-v1:"),{name:"AES-GCM"},false,["encrypt","decrypt"]);
  return {topic,async wrap(role,s){
    const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(role)},key,enc.encode(s));
    return {iv:b64(iv),data:b64(data)};
  },async read(role,m){
    if(typeof m?.data!=="string"||m.data.length>46000||typeof m.iv!=="string"||m.iv.length!==16)throw Error();
    return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(m.iv),additionalData:enc.encode(role)},key,un64(m.data)));
  }};
}
// Parallel, expendable visual snapshots. Gameplay commands, collisions, seats,
// world history and roster membership stay on the original reliable path.
function motion235(host,id,peers,read){
 const links=new Map(),edges=new Map(),valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
 let me=id,hub='',up=null,planAt=-Infinity,serial=0,stopped=false;
 const opts={negotiated:true,id:54,ordered:false,maxRetransmits:0};
 function drop(key){
   const l=links.get(key);if(!l)return;
   links.delete(key);clearTimeout(l.timeout);
   try{l.ch.close()}catch{}
   if(l.extra)try{l.pc.close()}catch{}
 }
 function attach(key,pc,token){
   const ch=pc.createDataChannel('so-motion-235',opts);
   const l={pc,ch,token,extra:!!token,frames:[],n:0};links.set(key,l);
   if(token)l.timeout=setTimeout(()=>{if(links.get(key)===l&&ch.readyState!=='open')drop(key)},12000);
   ch.onclose=()=>{if(links.get(key)===l)drop(key)};
   ch.onmessage=e=>{
     if(links.get(key)!==l||typeof e.data!=='string'||e.data.length>320)return;
     const at=performance.now();if(at-(l.last??-Infinity)<12)return;
     let a;try{a=JSON.parse(e.data)}catch{return}
     if(!Array.isArray(a)||a.length!==6)return;
     const [n,vehicle,x,s,heading,speed]=a;
     if(!Number.isSafeInteger(n)||n<=l.n||!cars.has(vehicle)||![x,s,heading,speed].every(Number.isFinite)||
        Math.max(Math.abs(x),Math.abs(s),Math.abs(heading))>1e7||speed<0||speed>120)return;
     const f=l.frames,b=f.at(-1);
     if(b&&(at-b.at>250||vehicle!==b.vehicle||Math.hypot(x-b.x,s-b.s)>4+.14*(at-b.at)))f.length=0;
     l.n=n;l.last=at;f.push({at,vehicle,x,s,heading,speed});if(f.length>6)f.shift();
   };
   return l;
 }
 const tick=setInterval(()=>{
   if(stopped||document.hidden||!links.size)return;
   let wire;
   for(const l of links.values()){
     if(l.ch.readyState!=='open'||l.ch.bufferedAmount>1024)continue;
     try{
       if(!wire){
         const p=read();if(!p||p.walk)return;
         wire=JSON.stringify([++serial,p.vehicle,p.x,p.s,p.heading,Math.min(120,Math.abs(p.speed||0))]);
       }
       l.ch.send(wire);
     }catch{}
   }
 },50);
 function visual(target,latest,now){
   const l=links.get(latest.id),f=l?.frames;
   if(!f||f.length<2||latest.walk||latest.riding||target.walk||target.vehicle!==latest.vehicle||
      now-l.last>180||l.last-now>100||f.at(-1).vehicle!==latest.vehicle)return target;
   const t=now-80;let i=1;while(i<f.length-1&&f[i].at<t)i++;
   const a=f[i-1],b=f[i],r=Math.max(0,Math.min(1,(t-a.at)/(b.at-a.at)));
   const x=a.x+r*(b.x-a.x),s=a.s+r*(b.s-a.s);
   if(Math.hypot(x-latest.x,s-latest.s)>3+.38*(latest.speed||0))return target;
   const d=b.heading-a.heading;
   return {...target,x,s,heading:a.heading+r*Math.atan2(Math.sin(d),Math.cos(d)),speed:a.speed+r*(b.speed-a.speed)};
 }
 // Only the coordinator decides which already admitted guests can signal.
 function update(p,reply){
   p.fast235=true;
   if(!links.has(p.id)&&!p.tried235){p.tried235=true;attach(p.id,p.pc,null)}
   const now=performance.now();
   if(now-planAt>3000){
     planAt=now;
     const online=new Set([...peers].filter(q=>q.fast235&&q.ch.readyState==='open').map(q=>q.id));
     const rows=reply.players.filter(r=>online.has(r.id)),pairs=[],count=new Map();
     for(const a of rows)for(const b of rows)if(a.id<b.id){
       const k=a.id+b.id,d=distance(a,b);
       if(d<350)pairs.push({a:a.id,b:b.id,k,d:d-(edges.has(k)?35:0)});
     }
     const next=new Map();
     for(const e of pairs.sort((a,b)=>a.d-b.d)){
       const x=count.get(e.a)||0,y=count.get(e.b)||0;if(x>=3||y>=3)continue;
       count.set(e.a,x+1);count.set(e.b,y+1);
       next.set(e.k,edges.get(e.k)||{...e,token:uid(),sent:new Set()});
     }
     edges.clear();for(const [k,e] of next)edges.set(k,e);
   }
   const list=[];
   for(const e of edges.values())if(e.a===p.id||e.b===p.id)list.push([e.a===p.id?e.b:e.a,e.token]);
   reply.so235={hub:id,list};
 }
 function relay(p,msg){
   if(!p.fast235||!valid(msg.to)||!valid(msg.token)||typeof msg.sdp!=='string'||msg.sdp.length>12000)return;
   const edge=edges.get([p.id,msg.to].sort().join(''));
   if(!edge||edge.token!==msg.token||edge.sent.has(p.id))return;
   const q=[...peers].find(q=>q.id===msg.to);if(q?.ch?.readyState!=='open')return;
   edge.sent.add(p.id);
   q.ch.send(JSON.stringify({signal235:1,from:p.id,token:edge.token,sdp:msg.sdp}));
 }
 const want=new Map(),early=new Map();
 async function describe(key,l,offer){
   if(offer)await l.pc.setRemoteDescription({type:'offer',sdp:offer});
   if(links.get(key)!==l)return;
   await l.pc.setLocalDescription();
   if(l.pc.iceGatheringState!=='complete')await new Promise(resolve=>{
     const done=()=>{clearTimeout(timer);l.pc.onicegatheringstatechange=null;resolve()};
     const timer=setTimeout(done,2400);
     l.pc.onicegatheringstatechange=()=>{if(l.pc.iceGatheringState==='complete')done()};
   });
   if(links.get(key)!==l||stopped||up?.readyState!=='open')return;
   const sdp=l.pc.localDescription.sdp;
   if(sdp.length<=12000)up.send(JSON.stringify({signal235:1,to:key,token:l.token,sdp}));
 }
 function signal(m){
   const key=m.from;
   if(!valid(key)||!valid(m.token)||typeof m.sdp!=='string'||m.sdp.length>12000)return;
   const l=links.get(key);
   if(!l||l.token!==m.token){if(early.size<4)early.set(m.token,m);return}
   if(l.received)return;l.received=true;
   const task=me<key?l.pc.setRemoteDescription({type:'answer',sdp:m.sdp}):describe(key,l,m.sdp);
   task.catch(()=>{if(links.get(key)===l)drop(key)});
 }
 function accept(p,msg){
   const cfg=msg.so235;if(!cfg||!valid(cfg.hub)||!valid(msg.id)||!Array.isArray(cfg.list)||cfg.list.length>3)return;
   me=msg.id;up=p.ch;
   if(!hub){hub=cfg.hub;attach(hub,p.pc,null)}
   const ids=new Set(msg.players.map(r=>r.id)),next=new Map();
   for(const pair of cfg.list)if(Array.isArray(pair)){
     const [key,token]=pair;
     if(valid(key)&&key!==me&&key!==hub&&ids.has(key)&&valid(token))next.set(key,token);
   }
   for(const [key,token] of want)if(next.get(key)!==token){drop(key);want.delete(key)}
   for(const [key,token] of next)if(!want.has(key)){
     want.set(key,token);
     const pc=new RTCPeerConnection({iceServers:sl224Stun});
     try{
       const l=attach(key,pc,token);
       if(me<key)describe(key,l).catch(()=>{if(links.get(key)===l)drop(key)});
       if(early.has(token))signal(early.get(token));
     }catch{pc.close()}
   }
   early.clear();
 }
 return {visual,accept,signal,relay,update,drop,stop(){stopped=true;clearInterval(tick);for(const k of [...links.keys()])drop(k);early.clear();edges.clear();want.clear()}};
}

// A fresh public join uses the original listing, never the temporary offer.
// Explicit departure, timeout before first admission and manual codes are final.
function connect(c,sample,receive,gone,readMotion){
  if(!c.p2p?.join)return session236(c,sample,receive,gone,readMotion);
  const target={...c.p2p};let stop,timer,closed=false,retries=0,epoch=0;
  function start(){
    if(closed)return;
    const current=++epoch;
    let since=0;
    stop=session236({...c,p2p:{...target}},sample,body=>{
      if(closed||epoch!==current)return;
      if(!since)since=Date.now();
      if(Date.now()-since>60000)retries=0;
      receive(body);
    },(reason,lost)=>{
      if(closed||epoch!==current)return;
      if(!lost||retries>=2){gone(reason);return}
      ++epoch;stop();stop=null;
      timer=setTimeout(start,++retries*1000);
    },readMotion);
  }
  start();
  const close=()=>{closed=true;clearTimeout(timer);stop?.()};
  close.visual235=(base,...args)=>stop?.visual235?.(base,...args)??base;
  return close;
}
function session236(c,sample,receive,gone,readMotion){
  const isPublic=!!(c.p2p.publicHost||c.p2p.join),host=c.p2p===true||!!c.p2p.publicHost||!!c.p2p.privateHost,id=uid(),local=host?room(c,id):null;
  const {code,map,max,weather,traffic,gameMode,mudTime}=c;
  const title=roomTitle(host?c.p2p.title:c.p2p.cfg?.title);
  activeRoomTitle=title;
  const offerCfg={code,map,max,weather,traffic,gameMode,mudTime,protocol:7,...(title?{title}:{})};
  let hostSampled=false,announce=()=>{},publicKey="",joinedPeer=false,closed=false,pending,guest,timer,waiting=0;
  const JOIN_MS=45000; let signalTimer,signalStage="Поиск комнаты";
  const peers=new Set(),so233Cache=new Map(),root=document.createElement("div");
  root.style.cssText="position:fixed;right:10px;top:10px;z-index:2147483646;max-width:94vw;pointer-events:auto;font:14px system-ui;color:#eefaff";
  root.innerHTML=`<style>body:not(:has(#pause:not([hidden]))) #peerBox{display:none!important} #peerBox section[hidden]{display:none!important} body.peerRoom #sl89Voice,body.peerRoom #sl89VoiceQuick{display:none!important}
  #peerBox button,#peerBox textarea{font:inherit;color:inherit;background:#20384b;border:1px solid #65918e;border-radius:8px;padding:9px;touch-action:manipulation;cursor:pointer}
  #peerBox textarea{width:100%;box-sizing:border-box;user-select:text;touch-action:auto}
  #peerBox section{width:min(350px,82vw);background:#0d1d2bfa;padding:14px;border:1px solid #679f96;border-radius:14px;max-height:70vh;overflow:auto;touch-action:pan-y}
  #peerBox p{font:14px/1.4 system-ui;margin:9px 0;color:#a6e8df}</style>
  <button id="peerToggle">Комната · приглашения</button><section><strong>${host?"Ведущий":"Гость"} · ${code}</strong>
  <p role="status"></p><textarea readonly rows="3"></textarea><button id="peerCopy">Скопировать</button>
  <div ${host?"":"hidden"}><p>Вставьте ответ друга сюда</p><textarea rows="2"></textarea><button id="peerAccept">Принять ответ</button> <button id="peerNew">Новое приглашение</button></div>
  <p>Приглашения доступны в паузе. Ведущий должен оставаться в игре.</p><button id="peerLeave">Выйти из комнаты</button></section>`;
  root.id="peerBox";document.body.append(root);document.body.classList.add("peerRoom");window.dispatchEvent(new Event("so-peer-state"));
  const el=k=>root.querySelector(k),[out,input]=root.querySelectorAll("textarea"),status=el("p"),section=el("section");
  const updateTitle=value=>{activeRoomTitle=roomTitle(value);el("strong").textContent=(activeRoomTitle?activeRoomTitle+" · ":"")+(host?"Ведущий":"Гость")+" · "+code;};
  updateTitle(title);
  el("strong").style.overflowWrap="anywhere";
  const say=s=>status.textContent=s;
  for(const event of ["keydown","keyup","pointerdown","touchstart","click"])root.addEventListener(event,e=>e.stopPropagation());
  section.hidden=!!isPublic;el("#peerToggle").onclick=()=>section.hidden=!section.hidden;
  // Absolutely no automatic overlay while driving; close invitations on resume.
  const pauseElement=document.getElementById("pause");
  const pauseObserver=pauseElement?new MutationObserver(()=>{if(pauseElement.hidden)section.hidden=true;}):null;
  pauseObserver?.observe(pauseElement,{attributes:true,attributeFilter:["hidden"]});
  el("#peerLeave").onclick=()=>gone("Вы вышли из P2P");
  el("#peerCopy").onclick=async()=>{if(!out.value)return;out.select();try{await navigator.clipboard.writeText(out.value);say(host?"Отправьте приглашение другу и дождитесь ответа":"Отправьте ответ ведущему")}catch{say("Код выделен. Скопируйте вручную")}};
  const fast=typeof readMotion==="function"?motion235(host,id,peers,readMotion):null;
  // Race an independent guest-originated data channel on the same admitted
  // room slot. Only the guest selects a path, by sending its first snapshot.
  function cancelReverse(p){
    clearTimeout(p.reverseTimer);
    const r=p.reverse;p.reverse=null;
    if(r){clearTimeout(r.deadline);r.pc.close()}
  }
  function selectReverse(p,r,ch,first){
    if(closed||!peers.has(p)||p.reverse!==r||p.chosen||ch.readyState!=="open")return;
    const old=p.pc;
    p.reverse=null;clearTimeout(r.deadline);
    p.pc=r.pc;p.chosen=true;
    old.ondatachannel=old.onconnectionstatechange=old.oniceconnectionstatechange=old.onicecandidate=null;
    if(p.ch)p.ch.onopen=p.ch.onclose=p.ch.onmessage=null;
    bind(p,ch);
    r.pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(r.pc.connectionState))remove(p)};
    ch.onopen();old.close();
    if(first)ch.onmessage(first);
  }
  function makeReverse(p){
    const pc=new RTCPeerConnection({iceServers:sl224Stun}),r=p.reverse={pc,seen:new Set()};
    r.deadline=setTimeout(()=>{
      if(p.reverse!==r)return;
      cancelReverse(p);
      if(host&&p.ch?.readyState==="closed")remove(p);
    },24000);
    pc.onicecandidate=()=>{if(p.reverse===r)signalSoon(p)};
    if(host)pc.ondatachannel=e=>{
      const ch=e.channel;
      if(ch.label!=="drive236"){ch.close();return}
      ch.onmessage=first=>selectReverse(p,r,ch,first);
    };
    return r;
  }
  function armReverse(p){
    if(host||!isPublic||p.reverseTimer||p.chosen||!peers.has(p))return;
    p.reverseTimer=setTimeout(async()=>{
      if(closed||!peers.has(p)||p.chosen||p.ch?.readyState==="open")return;
      try{
        const r=makeReverse(p),ch=r.pc.createDataChannel("drive236");
        ch.onopen=()=>{if(p.ch?.readyState!=="open")selectReverse(p,r,ch)};
        await r.pc.setLocalDescription();
        if(p.reverse===r)signalSoon(p);
      }catch{cancelReverse(p)}
    },3000);
  }
  async function reverseSignal(p,o){
    if(!isPublic||closed||!peers.has(p)||p.chosen||p.key!==o.key)return;
    if(!host&&o.auto236===1)armReverse(p);
    const sdp=o.reverse236;
    if(typeof sdp!=="string"||sdp.length>10000||!/^m=application /m.test(sdp)||/^m=(?!application )/m.test(sdp))return;
    if(host&&!p.reverse&&!p.revTried){p.revTried=true;makeReverse(p)}
    const r=p.reverse;if(!r||r.busy)return;
    r.busy=true;
    try{
      if(!r.pc.remoteDescription){
        await r.pc.setRemoteDescription({type:host?"offer":"answer",sdp});
        for(const c of sdpCandidates(sdp))r.seen.add(c.candidate);
        if(host&&p.reverse===r){await r.pc.setLocalDescription();signalSoon(p)}
      }else for(const c of sdpCandidates(sdp)){
        if(r.seen.has(c.candidate)||r.seen.size>=64)continue;
        r.seen.add(c.candidate);try{await r.pc.addIceCandidate(c)}catch{}
      }
    }finally{r.busy=false}
  }
  function remove(p){
    if(!peers.delete(p))return;cancelReverse(p);
    if(host)fast?.drop(p.id);else fast?.stop();
    clearTimeout(p.timeout);clearTimeout(p.signalSoon);clearTimeout(p.turnTimer);clearInterval(p.privateSignalTimer);p.privateBus?.stop();p.pc.close();local?.drop(p.id);
    if(p===pending)pending=null;
    if(!closed){announce();if(!host)gone(joinedPeer?"Прямая связь с ведущим прервалась. Попробуйте войти снова.":"Связь не установлена. "+signalStage+". Проверьте сеть обоих игроков и попробуйте снова.",joinedPeer);else say("Игрок отключён. Можно создать новое приглашение")}
  }
  function bind(p,ch){
    p.ch=ch;
    ch.onopen=()=>{
      if(!peers.has(p)||p.ch!==ch||p.opened===ch)return;
      p.opened=ch;
      if(!host){p.chosen=true;cancelReverse(p)}
      clearTimeout(p.timeout);clearTimeout(p.signalSoon);clearTimeout(p.turnTimer);clearInterval(p.privateSignalTimer);p.privateBus?.stop();p.privateBus=null;
      if(p===pending)pending=null;
      joinedPeer=true;if(!host){clearTimeout(joinTimeout);clearInterval(signalTimer);}if(!host||!p.remote){out.value=input.value="";section.hidden=true}say("Соединение установлено");announce();if(!host)directory?.stop();
    };
    ch.onclose=()=>{if(p.ch===ch&&(!p.reverse||p.chosen))remove(p)};
    ch.onmessage=e=>{
      try{
        if(!peers.has(p)||typeof e.data!=="string"||e.data.length>250000)throw Error();
        if(p.ch!==ch)return;
        let msg=JSON.parse(e.data);
        if(msg?.signal235===1){try{if(host)fast?.relay(p,msg);else fast?.signal(msg)}catch{}return}
        if(!host){msg=sl207WireReceive(p,msg);if(msg===null)return;}
        if(host){
          if(!p.chosen){p.chosen=true;cancelReverse(p)}
          if(!hostSampled){const own=sample();if(own){const self=local.sync(id,own);if(self){hostSampled=true;receive(self)}}}
          const reply=local.sync(p.id,msg);if(!reply)throw Error();
          if(msg.so235===1)try{fast?.update(p,reply)}catch{}
          sl207WireSend(ch,so233Encode(so233Cache,p,msg,reply));
        }else{
          msg=so233Decode(p,msg,max);if(msg===null){waiting=0;return;}
          if(!Array.isArray(msg.players)||msg.players.length>max||msg.gameMode!==gameMode||!Number.isFinite(msg.serverTime))throw Error();
          try{fast?.accept(p,msg)}catch{}
          waiting=0;receive(msg);
        }
      }catch{remove(p)}
    };
  }
  const isDirectConnected=p=>p.ch?.readyState==="open"||["connected","completed"].includes(p.pc.iceConnectionState)||p.pc.connectionState==="connected";
  function signalSoon(p){
    clearTimeout(p.signalSoon);p.signalSoon=setTimeout(()=>{
      if(!closed&&peers.has(p)&&p.ch?.readyState!=="open")Promise.resolve(p.sendSignal?.(p)).catch(()=>{});
    },100);
  }
  function armDirectFallback(p){
    if(closed||!peers.has(p)||p.iceRound||isDirectConnected(p)||p.turnAttempted)return;
    clearTimeout(p.turnTimer);
    // The host starts this after receiving the initial answer. The guest
    // never mints credentials until a genuine host restart offer arrives.
    p.turnTimer=setTimeout(()=>{if(!isDirectConnected(p)&&peers.has(p)&&!closed){if(host)beginTurn(p).catch(()=>{});else if(!isPublic)openPrivateSignal(p).catch(()=>{});}},7000);
  }
  async function openPrivateSignal(p){
    if(isPublic||p.privateBus||p.privateStarting||!peers.has(p)||closed||isDirectConnected(p))return;
    p.privateStarting=true;
    try{
      const cipher=await sl224PrivateCipher(p.key);if(closed||!peers.has(p)||isDirectConnected(p))return;
      const role=host?"host":"guest",other=host?"guest":"host",ownTopic="ice-private/"+cipher.topic+"/"+role,otherTopic="ice-private/"+cipher.topic+"/"+other;
      p.sendSignal=async()=>{
        if(closed||!peers.has(p)||isDirectConnected(p)||p.privateBusy||!p.privateBus)return;
        const data=currentSignal(p);
        // Guest announces readiness (no SDP/secrets in plaintext) while
        // waiting for the failed host to initiate the single restart.
        const message=p.iceRound===1&&data?data:(!host?"READY":null);
        if(!message)return;
        p.privateBusy=true;
        try{const packet=await cipher.wrap(role,message);if(!closed&&peers.has(p)&&!isDirectConnected(p))p.privateBus?.publish(ownTopic,packet);}finally{p.privateBusy=false;}
      };
      p.privateBus=broker([otherTopic],()=>p.sendSignal().catch(()=>{}),async(_,m)=>{
        if(closed||!peers.has(p)||isDirectConnected(p))return;
        const decoded=await cipher.read(other,m);
        if(host&&decoded==="READY"){p.privateReady=true;if(!p.turnAttempted)beginTurn(p).catch(()=>{});return;}
        const o=unpack(decoded,host?"answer":"offer");
        if(o.iceRound!==1)return;
        await applySignal(p,o);await p.sendSignal();
      },()=>{});
      p.privateSignalTimer=setInterval(()=>p.sendSignal().catch(()=>{}),1700);
    }catch{}finally{p.privateStarting=false}
  }
  async function beginTurn(p){
    if(!host||closed||!peers.has(p)||!p.pc.remoteDescription||isDirectConnected(p)||p.turnAttempted)return;
    if(!isPublic&&!p.privateReady){await openPrivateSignal(p);return;}
    p.turnAttempted=true;
    const relay=await sl224TurnServers();
    if(!relay.length||closed||!peers.has(p)||isDirectConnected(p))return;
    const pc=p.pc;
    // Direct-first: normal ICE policy is 'all', even on the restart. If the
    // browser finds a usable direct candidate now, it may still use it.
    p.restarting=true;
    try{
      pc.setConfiguration({iceServers:[...sl224Stun,...relay]});
      await pc.setLocalDescription(await pc.createOffer({iceRestart:true}));
      if(!closed&&peers.has(p)){p.iceRound=1;p.remoteICE=null;}
    }catch{return}finally{p.restarting=false}
    await p.sendSignal?.(p);
  }
  async function prepare(remote=null,pub=null,sendSignal=null){
    if(!remote&&pending)remove(pending);
    if(peers.size>=max-1)return say("Комната заполнена");
    if(!remote){input.value=out.value="";say("Собираем адреса WebRTC…")}
    const pc=new RTCPeerConnection({iceServers:sl224Stun});
    const p={pc,id:uid(),key:host?uid():c.p2p.key,iceRound:0,sendSignal};peers.add(p);if(!remote)pending=p;else{p.remote=remote;p.pub=pub;p.timeout=setTimeout(()=>remove(p),JOIN_MS+10000)}
    pc.onicecandidate=()=>signalSoon(p);
    const checkIce=()=>{
      if(!peers.has(p)||closed||pc!==p.pc)return;
      if(isDirectConnected(p)){clearTimeout(p.turnTimer);clearInterval(p.privateSignalTimer);p.privateBus?.stop();p.privateBus=null;return;}
      if(pc.iceConnectionState==="failed"||pc.connectionState==="failed"){
        if(host){if(!p.iceRound)beginTurn(p).catch(()=>{});}
        else if(!isPublic&&!p.iceRound){if(!p.timeout)p.timeout=setTimeout(()=>{if(!isDirectConnected(p))remove(p)},45000);openPrivateSignal(p).catch(()=>{});}
      }
    };
    pc.oniceconnectionstatechange=checkIce;
    pc.onconnectionstatechange=()=>{if(p.pc!==pc||p.reverse&&!p.chosen)return;if(pc.connectionState==="closed"||pc.connectionState==="failed"&&(p.ch?.readyState==="open"||joinedPeer&&!host))remove(p);else checkIce()};
    try{
      if(host)bind(p,pc.createDataChannel("drive"));
      else{
        guest=p;pc.ondatachannel=e=>{if(p.pc===pc&&!p.chosen)bind(p,e.channel)};
        if(c.p2p.iceRound===1){p.iceRound=1;const relay=await sl224TurnServers();if(closed||!peers.has(p))return;if(relay.length)try{pc.setConfiguration({iceServers:[...sl224Stun,...relay]})}catch{}}
        await pc.setRemoteDescription({type:"offer",sdp:c.p2p.sdp});
      }
      await pc.setLocalDescription();
      // Automatic join exchanges updated SDP (including late candidates) periodically.
      if(isPublic&&remote)return p;
      if(isPublic&&!host)return p;
      if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
        const finish=()=>{clearTimeout(t);pc.onicegatheringstatechange=null;resolve()};
        const t=setTimeout(finish,10000);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete")finish()};
      });
      if(remote){p.offer=pack({type:"offer",sdp:pc.localDescription.sdp,key:p.key,cfg:offerCfg});return p}if(pending!==p)return;
      const {type,sdp}=pc.localDescription;
      out.value=pack({type,sdp,key:p.key,cfg:host?offerCfg:undefined});
      say(host?"Отправьте этот код одному другу. Для следующего создайте новый.":"Отправьте этот ответ ведущему и дождитесь подключения.");
      // No TURN request yet. For private manual joins, the guest listens
      // after direct ICE has had time to connect; the host only does so
      // after the initial answer is accepted and its direct timer expires.
      if(!host&&!isPublic)armDirectFallback(p);
    }catch{if(remote)remove(p);else if(pending===p){remove(p);say("Ошибка WebRTC. Создайте новое приглашение")}}
  }
  el("#peerNew").onclick=()=>prepare();
  el("#peerAccept").onclick=async()=>{
    try{
      const answer=unpack(input.value,"answer"),p=pending;
      if(!p||p.key!==answer.key)throw Error("Ответ от другого приглашения");
      await applySignal(p,answer);
      say("Соединяемся…");p.timeout=setTimeout(()=>{if(pending===p)remove(p)},45000);
    }catch(e){say(e.message)}
  };
  timer=setInterval(()=>{
    if(closed)return;
    const ch=guest?.ch;
    if(!host&&ch?.readyState!=="open")return;
    if(waiting){if(Date.now()-waiting>(isPublic?12000:20000))remove(guest);return}
    const msg=sample();if(!msg)return;
    if(host){const reply=local.sync(id,msg);if(reply){hostSampled=true;receive(reply)}}
    else if(ch.bufferedAmount<16384){ch.send(JSON.stringify({...msg,so235:fast?1:0,so233Delta:1,so233RosterAck:guest?.so233Recv?.n||0}));waiting=Date.now()}
  },100);
  let directory,advertTimer,joinTimeout;
  // The MQTT channel is only for encrypted signalling. No driving snapshots are sent here.
  function currentSignal(p){
    const d=p.pc.localDescription;if(!d||p.restarting)return null;
    const reverse=p.reverse?.pc.localDescription?.sdp;
    const data={type:d.type,sdp:d.sdp,key:p.key,cfg:host?offerCfg:undefined,...(p.iceRound===1?{iceRound:1}:{})};
    if(isPublic&&host)data.auto236=1;
    if(reverse&&reverse.length<=10000){
      const combined=pack({...data,reverse236:reverse});
      if(combined.length<31000)return combined;
    }
    return pack(data);
  }
  function sdpCandidates(sdp){
    const mid=/^a=mid:([^\r\n]+)$/m.exec(sdp)?.[1]?.trim()||"0";
    return [...new Set(sdp.split(/\r?\n/).filter(x=>x.startsWith("a=candidate:")).map(x=>x.slice(2)))].slice(0,64).map(candidate=>({candidate,sdpMid:mid,sdpMLineIndex:0}));
  }
  async function applySignal(p,o){
    if(!peers.has(p)||p.key!==o.key||p.applying||p.restarting||p.chosen)return;
    reverseSignal(p,o).catch(()=>{});
    if(o.iceRound!==undefined&&o.iceRound!==1&&o.iceRound!==0)return;
    const round=o.iceRound===1?1:0;
    if(host&&round!==p.iceRound||!host&&round<p.iceRound)return;
    if(!host&&round>p.iceRound&&isDirectConnected(p))return;
    p.applying=true;
    try{
      const pc=p.pc;
      if(!host&&round>p.iceRound){
        if(o.type!=="offer")return;
        p.restarting=true;
        try{
          const relay=await sl224TurnServers();
          if(closed||!peers.has(p)||isDirectConnected(p))return;
          if(relay.length)try{pc.setConfiguration({iceServers:[...sl224Stun,...relay]})}catch{}
          await pc.setRemoteDescription({type:"offer",sdp:o.sdp});
          p.remoteICE=new Set(sdpCandidates(o.sdp).map(x=>x.candidate));
          await pc.setLocalDescription();p.iceRound=1;
        }finally{p.restarting=false}
      }else if(!pc.remoteDescription||(host&&round===1&&pc.signalingState==="have-local-offer")){
        await pc.setRemoteDescription({type:o.type,sdp:o.sdp});
        p.remoteICE=new Set(sdpCandidates(o.sdp).map(x=>x.candidate));
        if(host&&round===0)armDirectFallback(p);
      }else{
        // Refuse to mix candidates from a different negotiation.
        const ufrag=x=>/^a=ice-ufrag:([^\r\n]+)$/m.exec(x)?.[1];
        if(ufrag(pc.remoteDescription.sdp)!==ufrag(o.sdp))return;
        if(!p.remoteICE)p.remoteICE=new Set(sdpCandidates(pc.remoteDescription.sdp).map(x=>x.candidate));
        for(const candidate of sdpCandidates(o.sdp)){
          if(p.remoteICE.has(candidate.candidate)||p.remoteICE.size>=64)continue;
          try{await pc.addIceCandidate(candidate);p.remoteICE.add(candidate.candidate)}catch{}
        }
      }
    }finally{p.applying=false}
  }
  async function discover(){
    const auth=await identity();publicKey=auth.pub;if(closed)return;
    const cfg=offerCfg;
    if(host){
      let lastAd=0;
      const count=()=>1+[...peers].filter(p=>p.ch?.readyState==="open").length;
      const advertise=()=>{if(closed||!directory?.publish("list",{id,pub:auth.pub,cfg,count:count()}))return false;lastAd=Date.now();return true;};
      const sendOffer=async p=>{
        if(!p.remote||p.chosen||p.ch?.readyState==="open"&&!p.reverse||!peers.has(p)||p.signalBusy)return;
        const offer=currentSignal(p);if(!offer)return;
        p.signalBusy=true;
        try{const msg=await auth.wrap(p.pub,offer);if(!closed&&peers.has(p))directory.publish(p.remote,msg)}finally{p.signalBusy=false}
      };
      directory=broker(["find",id],()=>{
        say("Комната в общем списке. Друзья могут войти через «Онлайн».");
        advertise();clearInterval(advertTimer);advertTimer=setInterval(advertise,8500);
        for(const p of peers)sendOffer(p).catch(()=>{});
      },async(topic,m,send)=>{
        if(topic==="find"){if(Date.now()-lastAd>650)advertise();return}
        if(!/^[a-f0-9]{32}$/.test(m.from)||typeof m.pub!=="string"||m.pub.length!==88)return;
        let p=[...peers].find(p=>p.remote===m.from&&p.pub===m.pub);
        if(m.ask===true){
          if(!p){if(peers.size>=max-1||[...peers].some(p=>p.remote===m.from))return;p=await prepare(m.from,m.pub,sendOffer)}
          if(p)await sendOffer(p);
        }else if(p&&!p.chosen&&(p.ch?.readyState!=="open"||p.reverse)){
          const o=unpack(await auth.read(m),"answer");await applySignal(p,o);

        }
      },info=>{clearInterval(advertTimer);advertTimer=0;lastAd=0;say(info?.everReady?"Комната работает. Список временно переподключается…":"Комната создана. Подключаем её к общему списку…");});
      announce=advertise;
      signalTimer=setInterval(()=>{if(!closed)for(const p of peers)sendOffer(p).catch(()=>{})},3500);
    }else{
      const target=c.p2p;
      say("Запрашиваем подключение…");signalStage="Ведущий не ответил";
      let negotiating=false,sending=false,requestedAt=0;
      const sendGuest=async()=>{
        if(closed||joinedPeer||sending||negotiating)return;
        sending=true;
        try{
          const answer=guest&&currentSignal(guest);
          if(answer){
            const wrapped=await auth.wrap(target.pub,answer);
            if(!closed&&!joinedPeer)directory.publish(target.join,{...wrapped,from:id});
          }else if(directory.publish(target.join,{from:id,pub:auth.pub,ask:true})&&!requestedAt)requestedAt=Date.now();
        }finally{sending=false}
      };
      directory=broker([id],()=>sendGuest().catch(()=>{}),async(_,m)=>{
        if(m.pub!==target.pub||negotiating||joinedPeer)return;
        const offer=unpack(await auth.read(m),"offer");
        if(offer.cfg.code!==code||offer.cfg.map!==map||offer.cfg.gameMode!==gameMode||negotiating||joinedPeer)return;
        negotiating=true;
        try{
          if(!guest){c.p2p=offer;updateTitle(offer.cfg.title);await prepare(null,null,sendGuest);if(guest&&offer.auto236===1)armReverse(guest);}
          else await applySignal(guest,offer);
          if(guest&&peers.has(guest)){signalStage="Адреса обменялись, но WebRTC не соединяется";say("Устанавливаем прямое соединение…")}
        }finally{negotiating=false}
        await sendGuest();
      },()=>{if(!guest)requestedAt=0;signalStage="Нет связи со списком комнат";say("Список временно недоступен. Повторяем подключение…")});
      signalTimer=setInterval(()=>{
        if(!guest&&requestedAt&&Date.now()-requestedAt>26000&&!closed&&!joinedPeer&&!negotiating){gone("Ведущий не ответил на запрос. Обновите список комнат или попросите приглашение.");return}
        // A failed direct route is not terminal until the host's automatic
        // restart has had its chance. Existing overall deadline remains.
        if(guest&&!joinedPeer&&guest.pc.iceConnectionState==="failed")signalStage="WebRTC не нашёл доступный маршрут";
        sendGuest().catch(()=>{});
      },2200);
      joinTimeout=setTimeout(()=>{if(!joinedPeer&&!closed){if(guest)remove(guest);else gone("Соединение не установлено. "+signalStage+". Попробуйте приглашение ведущего.")}},JOIN_MS);
    }
  }
  const wakeDirectory=()=>{if(document.visibilityState!=="hidden"&&!closed&&(!joinedPeer||host)){directory?.reconnect();if(host)announce();}};
  window.addEventListener("online",wakeDirectory);window.addEventListener("focus",wakeDirectory);document.addEventListener("visibilitychange",wakeDirectory);
  if(isPublic)discover().catch(()=>{say("Список недоступен. Откройте приглашения в паузе.")});
  else prepare();
  const close=()=>{
    fast?.stop();closed=true;activeRoomTitle="";pauseObserver?.disconnect();window.removeEventListener("online",wakeDirectory);window.removeEventListener("focus",wakeDirectory);document.removeEventListener("visibilitychange",wakeDirectory);clearInterval(timer);clearInterval(advertTimer);clearTimeout(joinTimeout);clearInterval(signalTimer);
    if(isPublic&&host&&directory)directory.publish("list",{id,pub:publicKey,closed:true});
    directory?.stop();for(const p of peers)remove(p);root.remove();document.body.classList.remove("peerRoom");window.dispatchEvent(new Event("so-peer-state"))
  };

  close.visual235=fast?.visual;return close;
}
window.SOpeer={connect,lobby,roomTitle:()=>activeRoomTitle};
})();
