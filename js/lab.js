// Laboratorio de dinosaurios chilenos: escena, interfaz, ajuste contra GLB de referencia y exportación a GLB.
import {THREE,DEF0,SP,ANIM as A,build,disposeDino,clipsFor,applyLook,paint,getTex,disposeTex,texBytes,MOB} from "./engine.js";
import {OrbitControls} from "../vendor/three/controls/OrbitControls.js";
import {GLTFLoader} from "../vendor/three/loaders/GLTFLoader.js";
import {GLTFExporter} from "../vendor/three/exporters/GLTFExporter.js";
import {mountCloneWorkbench} from "./clone-ui.js";
const $=id=>document.getElementById(id),PI=Math.PI;
const REF={"Gonkoken":"assets/gonkoken.glb","Atacama Titán":"assets/atacama_titan.glb","Stegourus":"assets/stegourus.glb","Chilesaurio":"assets/chilesaurio.glb","Arackar":"assets/arackar.glb"};
const P={...DEF0,...SP["Arackar"],sp:"Arackar"};
// ---------- escena ----------
const cv=$("c"),R=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});
R.setPixelRatio(Math.min(devicePixelRatio||1,MOB?1.5:2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const sc=new THREE.Scene();sc.background=new THREE.Color(0xa9d4e8);sc.fog=new THREE.Fog(0xa9d4e8,30,120);const cam=new THREE.PerspectiveCamera(48,1,.1,300);
{const pm=new THREE.PMREMGenerator(R),es=new THREE.Scene,g=new THREE.SphereGeometry(10,16,12),n=g.attributes.position.count,c=new Float32Array(n*3),top=new THREE.Color(.55,.75,1),hor=new THREE.Color(1,.95,.8),bot=new THREE.Color(.35,.3,.2),tc=new THREE.Color;for(let i=0;i<n;i++){const y=g.attributes.position.getY(i)/10;tc.copy(hor).lerp(y>0?top:bot,Math.abs(y));c.set([tc.r,tc.g,tc.b],i*3)}g.setAttribute("color",new THREE.BufferAttribute(c,3));es.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));sc.environment=pm.fromScene(es,.04).texture;sc.environmentIntensity=.55;pm.dispose()}
sc.add(new THREE.HemisphereLight(0xdff0ff,0x7a6a4a,.7));
const sun=new THREE.DirectionalLight(0xfff1d0,2.4);sun.position.set(-7,12,-6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:40});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sc.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(300,300).rotateX(-PI/2),new THREE.MeshStandardMaterial({color:0xc9b583,roughness:1}));ground.receiveShadow=true;ground.position.y=-.01;sc.add(ground);
const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.target.set(0,1.4,0);ctl.minDistance=2;ctl.maxDistance=40;ctl.maxPolarAngle=PI*.495;cam.position.set(-7,3,5);
function size(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:48;cam.updateProjectionMatrix()}addEventListener("resize",size);size();
// Clonador híbrido integrado: el laboratorio procedural original permanece disponible.
const cloneWorkbench=mountCloneWorkbench(sc,ctl,cv);
// ---------- estado ----------
let dn=null,mixer=null,acts={},cw={run:0,walk:1,idle:0,breath:0,tail:0,jaw:0},mode="walk",paused=false,ghost=null,ghostInfo=null,overlay=false,flip=false;
const dims=o=>{const b=new THREE.Box3().setFromObject(o),s=b.getSize(new THREE.Vector3());return{b,s}};
function setupAnim(){if(mixer){mixer.stopAllAction();mixer.uncacheRoot(dn.group)}mixer=new THREE.AnimationMixer(dn.group);const c=clipsFor(dn,A);acts={};for(const k in c){const a=mixer.clipAction(c[k]);a.play();a.setEffectiveWeight(cw[k]);acts[k]=a}}
function rebuild(){if(dn)disposeDino(dn,sc);applyLook(P);dn=build(P);sc.add(dn.group);setupAnim();placeGhost();stats()}
let tmr=0;const req=()=>{clearTimeout(tmr);tmr=setTimeout(()=>{try{rebuild()}catch(e){console.error(e);$("lt").textContent="Error al generar: "+e.message}},140)};
const live=()=>{applyLook(P);if(dn){paint(dn.body.geometry,P);dn.own[0].color.set(P.c4)}};
function stats(){if(!dn)return;const g=dn.body.geometry,tris=(g.index.count/3)|0,{s}=dims(dn.group);$("st").textContent=`${tris} △ · ${g.attributes.position.count} vért · huesos ${dn.bones.length+1}\nlargo ${s.z.toFixed(2)} · alto ${s.y.toFixed(2)} · ancho ${s.x.toFixed(2)}`}
// ---------- GLB de referencia ----------
const loader=new GLTFLoader();
async function loadGhost(url){clearGhost();const gl=await loader.loadAsync(url),o=gl.scene;o.updateMatrixWorld(true);
const {s}=dims(o);ghostInfo={url,raw:s.clone(),long:Math.max(s.x,s.z),height:s.y,alongX:s.x>s.z};
o.traverse(m=>{if(m.isMesh){m.castShadow=false;m.material=new THREE.MeshBasicMaterial({color:0xff3b6b,wireframe:true,transparent:true,opacity:.35,depthWrite:false})}});
const pivot=new THREE.Group();pivot.add(o);ghost=pivot;sc.add(pivot);placeGhost();return ghostInfo}
function clearGhost(){if(ghost){sc.remove(ghost);ghost=null;ghostInfo=null}}
function placeGhost(){if(!ghost||!dn)return;const o=ghost.children[0];ghost.rotation.set(0,0,0);ghost.scale.setScalar(1);ghost.position.set(0,0,0);o.rotation.set(0,0,0);o.position.set(0,0,0);
o.rotation.y=(ghostInfo.alongX?PI/2:0)+(flip?PI:0);ghost.updateMatrixWorld(true);
const d=dims(dn.group).s,g=dims(ghost).s,k=d.z/g.z;ghost.scale.setScalar(k);ghost.updateMatrixWorld(true);
const b=new THREE.Box3().setFromObject(ghost),c=b.getCenter(new THREE.Vector3()),bd=new THREE.Box3().setFromObject(dn.group).getCenter(new THREE.Vector3());
ghost.position.set(overlay?bd.x-c.x:bd.x-c.x+Math.max(d.x,g.x*k)*1.5+1,-b.min.y,bd.z-c.z)}
// Ajusta la altura de patas (y cuello si hace falta) para que la proporción alto/largo calce con el GLB
function fit(){if(!ghostInfo)return"Carga primero un GLB de referencia";const target=ghostInfo.height/ghostInfo.long,ratio=()=>{const d=dims(dn.group).s;return d.y/d.z};
let lo=.4,hi=2.6;for(let i=0;i<12;i++){const m=(lo+hi)/2;P.leg=m;dn=swap();if(ratio()<target)lo=m;else hi=m}P.leg=+((lo+hi)/2).toFixed(2);dn=swap();const r=ratio();
syncAll();stats();placeGhost();return`Alto/largo del GLB: ${target.toFixed(2)} · del modelo: ${r.toFixed(2)} (patas ${P.leg})`}
function swap(){if(dn)disposeDino(dn,sc);applyLook(P);const d=build(P);sc.add(d.group);dn=d;return d}
// ---------- exportar a GLB ----------
function exportGLB(){if(!dn)return;const names={run:"Run",walk:"Walk",idle:"Idle",breath:"Breath",tail:"Tail",jaw:"Jaw"},cl=clipsFor(dn,A),anims=[];for(const k in cl){cl[k].name=names[k];anims.push(cl[k])}
dn.skel.pose();const saved=[];dn.group.traverse(m=>{if(!m.isMesh)return;const o=m.material;saved.push([m,o]);const vc=!!m.geometry.attributes.color;m.material=new THREE.MeshStandardMaterial({color:vc?0xffffff:(o.color?o.color.clone():0xcccccc),vertexColors:vc,roughness:.8,metalness:0,side:o.side,name:o.name||"piel"})});
const back=()=>saved.forEach(([m,o])=>{m.material=o});new GLTFExporter().parse(dn.group,res=>{back();const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([res],{type:"model/gltf-binary"}));a.download=(P.sp||"dino").replace(/\s+/g,"_")+".glb";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);$("lt").textContent="GLB guardado con "+anims.length+" animaciones"},e=>{back();$("lt").textContent="Error al exportar: "+e.message},{binary:true,animations:anims,onlyVisible:true})}
// ---------- interfaz ----------
const pn=$("pn"),SL={};
const sec=(t,o)=>{const d=document.createElement("details");d.open=!!o;d.innerHTML="<summary>"+t+"</summary>";pn.appendChild(d);return d};
function sld(d,o,k,lab,mn,mx,st,fn){const l=document.createElement("label");l.innerHTML=`<span>${lab}</span><input type="range" min="${mn}" max="${mx}" step="${st}"><b></b>`;const i=l.children[1],b=l.children[2];i.value=o[k];b.textContent=o[k];i.oninput=()=>{o[k]=+i.value;b.textContent=i.value;fn?fn():req()};d.appendChild(l);SL[k+(o===A?"_a":"")]=[i,b,o,k]}
const sync1=k=>{const[i,b,O,key]=SL[k];i.value=O[key];if(b)b.textContent=O[key]};
function col(d,k,lab){const l=document.createElement("label");l.className="c";l.innerHTML=`<span>${lab}</span><input type="color" value="${P[k]}">`;l.children[1].oninput=e=>{P[k]=e.target.value;live()};d.appendChild(l);SL[k]=[l.children[1],null,P,k]}
function chk(d,lab,id,fn,v){const l=document.createElement("label");l.className="c";l.innerHTML=`<span>${lab}</span><input type="checkbox" id="${id}" ${v?"checked":""}>`;l.children[1].onchange=e=>fn(e.target.checked);d.appendChild(l)}
function btns(d,list){const r=document.createElement("div");r.className="row";list.forEach(([t,fn])=>{const b=document.createElement("button");b.textContent=t;b.onclick=fn;r.appendChild(b)});d.appendChild(r)}
let d=sec("Especie",1);const ss=document.createElement("select");ss.id="sp";Object.keys(SP).forEach(n=>ss.add(new Option(n,n)));ss.value="Arackar";
function syncAll(){for(const k in SL){const[i,b,O,key]=SL[k];i.value=O[key];if(b)b.textContent=O[key]}}
function pickSpecies(n){Object.assign(P,DEF0,SP[n]);P.sp=n;syncAll();bpc.checked=!!P.biped;req();if(REF[n])loadGhost(REF[n]).then(i=>{$("lt").textContent=`GLB de referencia: ${n} (${i.long.toFixed(2)} × ${i.height.toFixed(2)})`}).catch(e=>$("lt").textContent="No se pudo leer el GLB: "+e.message);else clearGhost()}
ss.onchange=()=>pickSpecies(ss.value);d.appendChild(ss);
const bpc0=document.createElement("label");bpc0.className="c";bpc0.innerHTML='<span>Bípedo</span><input type="checkbox">';const bpc=bpc0.children[1];bpc.onchange=e=>{P.biped=e.target.checked?1:0;req()};d.appendChild(bpc0);
d=sec("Referencia (tus GLB de Huellas)",1);
btns(d,[["Ajustar proporciones al GLB",()=>{$("lt").textContent=fit()}],["Superponer / lado a lado",()=>{overlay=!overlay;placeGhost()}],["Voltear GLB",()=>{flip=!flip;placeGhost()}],["Ocultar GLB",()=>{clearGhost()}]]);
d=sec("Proporciones y anatomía");[["L","Largo torso",1,4,.05],["neck","Largo cuello",.3,3,.05],["neckT","Grosor cuello",.1,1,.02],["rise","Elevación cuello",-.2,1.2,.05],["tail","Largo cola",.8,4,.05],["tailDrop","Caída cola",-.3,.8,.05],["H","Alto torso",.15,1.2,.02],["W","Ancho torso",.15,1.2,.02],["leg","Altura patas",.5,2.6,.05],["thick","Grosor patas",.4,1.8,.05],["arm","Brazos",.1,1.2,.05],["head","Cabeza",.3,1.5,.05],["hdrop","Inclinación cabeza",0,.9,.05],["snout","Hocico",.3,1.3,.05],["musc","Musculatura",0,1.5,.05],["teeth","Dientes",0,1.5,.05],["claws","Garras",.2,1.5,.05],["sickle","Garra de hoz",0,1,1],["horns","Cuernos",0,5,1],["spikes","Espinas",0,150,1],["plates","Placas",0,20,1]].forEach(a=>sld(d,P,...a));
d=sec("Colores y superficie");[["c1","Base"],["c2","Vientre"],["c3","Acento / placas"],["c4","Ojos"],["c5","Garras"]].forEach(a=>col(d,...a));sld(d,P,"stripes","Rayas",0,60,1);
const sy=document.createElement("select");[["Escama redonda",0],["Rombo",1],["Quillada",2]].forEach(a=>sy.add(new Option(a[0],a[1])));sy.onchange=()=>{P.style=+sy.value;applyLook(P)};d.appendChild(sy);
const rs=document.createElement("select");[256,512,1024,2048].forEach(v=>rs.add(new Option("Textura "+v+" px",v)));rs.value=P.res;rs.onchange=()=>{P.res=+rs.value;disposeTex();applyLook(P)};d.appendChild(rs);
sld(d,P,"scale","Tamaño escama",.3,3,.05,()=>applyLook(P));sld(d,P,"nrm","Relieve",0,3,.05,()=>applyLook(P));sld(d,P,"rough","Rugosidad",.3,1,.02,()=>applyLook(P));sld(d,P,"seed","Semilla",1,999,1);sld(d,P,"detail","Detalle de malla (alta resolución)",.4,3,.1);
btns(d,[["Alta calidad",()=>{P.detail=2.6;P.res=2048;rs.value=2048;disposeTex();sync1("detail");req()}]]);
d=sec("Animación");sld(d,A,"spd","Velocidad global",.2,2,.05,()=>{});[["runA","Amplitud correr",.1,1,.02],["walkA","Amplitud caminar",.1,.8,.02],["breath","Respiración",0,.08,.002],["tail","Mover cola",0,.4,.01],["jaw","Apertura mandíbula",0,1,.02]].forEach(a=>sld(d,A,...a,()=>{clearTimeout(window._ct);window._ct=setTimeout(setupAnim,150)}));
chk(d,"Respirar","bo",v=>A.bOn=v?1:0,1);chk(d,"Mover cola","to",v=>A.tOn=v?1:0,1);chk(d,"Mandíbula (rugido)","jo",v=>A.jOn=v?1:0,0);
d=sec("Guardar",1);d.insertAdjacentHTML("beforeend",'<pre id="st"></pre><pre id="lt"></pre>');
btns(d,[["💾 Exportar GLB (rig + animaciones)",exportGLB],["Guardar ajustes",()=>{try{localStorage.setItem("dinoP",JSON.stringify(P));$("lt").textContent="Guardado en este navegador"}catch(e){$("lt").textContent="Sin almacenamiento"}}],["Cargar ajustes",()=>{try{Object.assign(P,JSON.parse(localStorage.getItem("dinoP")));syncAll();req()}catch(e){$("lt").textContent="Nada guardado"}}]]);
// barra inferior
const setMode=m=>{mode=m;document.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===m))};document.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{setMode(b.dataset.m);paused=false;$("ps").textContent="⏸"});setMode("walk");
$("ps").onclick=()=>{paused=!paused;$("ps").textContent=paused?"▶":"⏸"};$("ed").onclick=()=>{pn.classList.toggle("o");$("ed").classList.toggle("on")};
// ---------- bucle ----------
let last=performance.now(),fa=0,fn=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1e3);last=now;fa+=dt;fn++;if(fa>=.5){$("fps").textContent=Math.round(fn/fa)+" FPS";fa=fn=0}
if(dn&&!paused){const tw={run:mode=="run",walk:mode=="walk",idle:mode=="idle",breath:A.bOn,tail:A.tOn,jaw:A.jOn};for(const k in cw){cw[k]+=((tw[k]?1:0)-cw[k])*Math.min(1,dt*5);acts[k].setEffectiveWeight(cw[k])}
acts.run.timeScale=A.runF*A.spd;acts.walk.timeScale=A.walkF*A.spd;acts.idle.timeScale=.3*A.spd;acts.breath.timeScale=A.breathF*A.spd;acts.tail.timeScale=A.tailF*A.spd;acts.jaw.timeScale=A.jawF*A.spd;mixer.update(dt)}
if(window.DINO_CLONER)window.DINO_CLONER.update(dt);ctl.update();R.render(sc,cam)}
window.LAB={syncAll,P,A,rebuild,fit,pickSpecies,get dn(){return dn},get ghost(){return ghost},get cloneWorkbench(){return cloneWorkbench},exportGLB,loadGhost,dims,THREE,sc,cam,ctl};
window.__ok=1;try{pickSpecies("Arackar");$("ld").style.display="none"}catch(e){console.error(e);$("ld").textContent="Error: "+e.message}
requestAnimationFrame(frame);
