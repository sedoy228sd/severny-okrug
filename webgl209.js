(()=>{
"use strict";
const safe=new URL(location.href).searchParams.get("slSafeGPU")==="1";
if(safe){window.__sl158PotatoPreference=true;try{const u=new URL(location.href);u.searchParams.delete("slSafeGPU");history.replaceState(null,"",u.href)}catch{}}
let notice=null,blocked=false;
function url(mode){
 const u=new URL(location.href);
 if(mode==="safe")u.searchParams.set("slSafeGPU","1");else u.searchParams.delete("slSafeGPU");
 // Start a fresh title screen, not an expired multiplayer session.
 for(const k of ["slRoom","slName","slServer","slJoinOnly","slLocked","slGameMode"])u.searchParams.delete(k);
 u.hash="";return u.href;
}
function show(message,failed=false,detail=""){
 if(!notice){
  const root=document.createElement("section");root.id="sl209GPURecovery";root.setAttribute("role","alert");root.setAttribute("aria-live","polite");
  root.style.cssText="position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#101722;color:#eaf1f5;padding:20px;box-sizing:border-box;font:16px/1.5 system-ui;overflow:auto";
  const card=document.createElement("div");card.style.cssText="max-width:560px;width:100%;text-align:center";
  const title=document.createElement("h2");title.textContent="Графика недоступна";title.style.cssText="margin:0 0 10px;font:700 23px system-ui";
  const text=document.createElement("p");text.id="sl209GPUMessage";
  const hint=document.createElement("p");hint.id="sl209GPUHint";hint.style.cssText="font-size:14px;color:#b9c9d2";
  const actions=document.createElement("div");actions.id="sl209GPUActions";actions.style.cssText="display:flex;flex-wrap:wrap;justify-content:center;gap:8px";
  for(const [label,mode] of [["Открыть в новой вкладке","normal"],["Запустить «Картошку»","safe"]]){
   const a=document.createElement("a");a.textContent=label;a.href=url(mode);a.target="_blank";a.rel="noopener noreferrer";a.style.cssText="color:#eaf1f5;background:#233b4a;text-decoration:none;border:1px solid #76929c;border-radius:8px;padding:12px";actions.append(a);
  }
  const info=document.createElement("small");info.id="sl209GPUReason";info.style.cssText="display:block;margin-top:12px;color:#91a5b1;overflow-wrap:anywhere";
  card.append(title,text,hint,actions,info);root.append(card);(document.body||document.documentElement).append(root);
  notice={root,text,hint,actions,info};
 }
 notice.text.textContent=message;
 notice.hint.textContent=failed?"Если браузер заблокировал WebGL, закрыть старую вкладку. Если новая тоже не запускается, полностью закрыть браузер и открыть его снова.":"Игра ждёт, пока браузер восстановит видеоконтекст. Управление временно остановлено.";
 notice.actions.style.display=failed?"flex":"none";
 notice.info.textContent=detail?String(detail).slice(0,200):"";
 return notice;
}
function hide(){notice?.root.remove();notice=null;}
function make(T,options){
 const canvas=document.createElement("canvas");canvas.style.display="block";let why="";
 canvas.addEventListener("webglcontextcreationerror",e=>{why=e.statusMessage||""},{once:true});
 try{return new T.WebGLRenderer({...options,canvas,powerPreference:safe?"low-power":options.powerPreference});}
 catch(e){blocked=true;show("Браузер не смог запустить WebGL. Игра не будет повторять запуск автоматически.",true,why||e.message);throw e;}
}
window.sl209GPU={safe,show,hide,make,isBlocked:()=>blocked};
})();
