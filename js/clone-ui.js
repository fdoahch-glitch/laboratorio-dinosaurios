// Interfaz integrada del identificador/clonador. Conserva el editor procedural previo.
import * as THREE from "../vendor/three/three.js";
import { HybridDinoCloner } from "./clone-pipeline.js";

export function mountCloneWorkbench(scene,controls,canvas){
 const clone=new HybridDinoCloner(scene),box=document.createElement("section");
 box.id="clone-workbench";
 box.innerHTML=`
 <style>
 #clone-workbench{position:fixed;top:8px;left:8px;z-index:8;width:min(390px,calc(100vw - 16px));max-height:calc(100vh - 64px);overflow:auto;background:#101d25f2;color:#edf7fa;border:1px solid #4d8191;border-radius:14px;box-shadow:0 12px 40px #0007;padding:12px;font:12px system-ui;display:none}
 #clone-workbench.open{display:block}#clone-workbench h2{font-size:16px;margin:0 0 8px}#clone-workbench button,#clone-workbench select,#clone-workbench input{font:inherit}#clone-workbench button{border:1px solid #5d8290;background:#244653;color:white;border-radius:8px;padding:7px 9px;cursor:pointer}#clone-workbench button.primary{background:#087d69;border-color:#2ac6a4;font-weight:700}#clone-workbench button:disabled{opacity:.4}#clone-workbench .cw-row{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0}#clone-workbench .cw-row>*{min-width:0}#clone-workbench input[type=file]{width:100%;margin:6px 0}#clone-workbench select{background:#1d3039;color:white;border:1px solid #56717c;padding:6px;border-radius:7px;max-width:100%}#clone-workbench progress{width:100%;height:10px}#clone-workbench pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0a141a;padding:8px;border-radius:8px;max-height:170px;overflow:auto;font-size:10px}#clone-workbench .muted{color:#a9c0c8}#clone-workbench label{display:flex;align-items:center;gap:6px;margin:5px 0}#clone-workbench label span{flex:1}#clone-workbench input[type=number]{width:76px;background:#182c35;color:white;border:1px solid #52717e;border-radius:6px;padding:5px}#clone-workbench .cw-title{font-weight:700;color:#8fe4d2;margin-top:10px}#clone-workbench .cw-status{min-height:20px;color:#a9e9d9}
 </style>
 <h2>Identificador y clonador híbrido</h2>
 <div class="muted">Original inmutable · clon editable · análisis local + adaptadores IA opcionales</div>
 <input id="cw-file" type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json"><label>Recursos externos del GLTF (BIN/texturas)<input id="cw-deps" type="file" multiple></label>
 <div class="cw-row"><button id="cw-import">IMPORTAR GLB / GLTF</button><button id="cw-generate" class="primary" disabled>GENERAR PROCEDURAL</button></div>
 <label><input id="cw-ai" type="checkbox"> Usar adaptadores IA registrados (solo con consentimiento)</label>
 <label><input id="cw-rig" type="checkbox" checked> Crear/reparar rig cuando falte</label>
 <progress id="cw-progress" max="100" value="0"></progress><div id="cw-status" class="cw-status">Esperando un modelo.</div>
 <div class="cw-row"><button id="cw-source" disabled>Ver original</button><button id="cw-source-download" disabled>Descargar archivo fuente</button><button id="cw-clone" disabled>Ver clon</button><button id="cw-export" disabled>EXPORTAR CLON GLB</button></div>
 <div class="cw-title">Diagnóstico anatómico y PBR</div><pre id="cw-report">Importa un dinosaurio para obtener el análisis.</pre>
 <div class="cw-title">Editor PBR y pintura de textura UV</div>
 <select id="cw-material" disabled></select>
 <label><span>Color base</span><input id="cw-basecolor" type="color" value="#ffffff" disabled></label>
 <label><span>Rugosidad</span><input id="cw-roughness" type="range" min="0" max="1" step="0.01" value="0.8" disabled></label>
 <label><span>Metallic</span><input id="cw-metalness" type="range" min="0" max="1" step="0.01" value="0" disabled></label>
 <label><span>Pincel</span><input id="cw-brushcolor" type="color" value="#ffffff"><input id="cw-brushsize" type="range" min="2" max="90" value="18"></label>
 <canvas id="cw-paint" width="512" height="512" style="display:block;width:100%;max-width:220px;height:220px;margin:auto;object-fit:contain;background:#fff;border:1px solid #54717c;border-radius:8px;touch-action:none"></canvas>
 <div class="cw-row"><button id="cw-paint-undo" disabled>Deshacer pintura</button><button id="cw-paint-redo" disabled>Rehacer pintura</button></div><div class="muted">Pintura 2D sobre el mapa UV base color seleccionado. Se conserva el mapa original del archivo fuente.</div>
 <div class="cw-title">Animaciones preservadas y generadas</div><div class="cw-row"><select id="cw-anim" disabled></select><button id="cw-play" disabled>Reproducir</button></div>
 <div class="cw-title">Editor de puntos del rig</div>
 <select id="cw-landmark" disabled></select>
 <div id="cw-coords"></div>
 <div class="cw-row"><button id="cw-mirror" disabled>Espejar X</button><button id="cw-delete" disabled>Eliminar punto propio</button></div>
 <div class="cw-row"><button id="cw-add" disabled>Añadir punto en centro</button><button id="cw-undo" disabled>Deshacer</button><button id="cw-redo" disabled>Rehacer</button></div>
 <div class="muted">Selecciona una articulación y ajusta X/Y/Z. También puedes tocar los marcadores visibles sobre el dinosaurio. La mandíbula es un landmark asistido; su separación de malla/pesos requiere confirmación anatómica.</div>
 `;
 document.body.appendChild(box);
 const $=id=>box.querySelector("#"+id),status=t=>{$("cw-status").textContent=t;};
 let sourceVisible=true,cloneMixer=null,cloneMixerRoot=null,cloneActions=[],selected=null,materialEntries=[],activeMaterial=null,paintTexture=null,painting=false,paintHistory=[],paintRedo=[];
 function selectLandmark(id){selected=clone.landmarks.find(x=>x.id===id);if(!selected)return;$("cw-landmark").value=id;renderCoords();}
 function renderCoords(){
  const host=$("cw-coords");host.innerHTML="";if(!selected)return;
  ["X","Y","Z"].forEach((axis,i)=>{const l=document.createElement("label"),s=document.createElement("span"),n=document.createElement("input");s.textContent=axis;n.type="number";n.step="0.01";n.value=Number(selected.position[i]).toFixed(3);n.onchange=()=>{const p=[...selected.position];p[i]=Number(n.value)||0;clone.setLandmark(selected.id,p);selected=clone.landmarks.find(x=>x.id===selected.id);};l.append(s,n);host.append(l);});
  const l=document.createElement("label"),s=document.createElement("span"),p=document.createElement("select");s.textContent="Hueso padre";clone.landmarks.filter(x=>x.id!==selected.id).forEach(x=>p.add(new Option(x.label,x.id)));p.value=selected.parent||"root";p.disabled=selected.id==="root";p.onchange=()=>clone.setLandmarkParent(selected.id,p.value);l.append(s,p);host.append(l);$("cw-mirror").disabled=false;$("cw-delete").disabled=!selected.custom;
 }
 function refreshMaterials(){
  const sel=$("cw-material");sel.innerHTML="";materialEntries=[];if(!clone.work){sel.disabled=true;return;}
  clone.work.traverse(mesh=>{if(!mesh.isMesh||!mesh.material)return;(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach((m,i)=>materialEntries.push({mesh,material:m,label:(mesh.name||"Malla")+" · "+(m.name||"Material "+(i+1))}));});
  materialEntries.forEach((e,i)=>sel.add(new Option(e.label,String(i))));sel.disabled=!materialEntries.length;
  if(materialEntries.length)selectMaterial(0);
 }
 function selectMaterial(index){
  activeMaterial=materialEntries[Number(index)];if(!activeMaterial)return;const m=activeMaterial.material,canvas=$("cw-paint"),ctx=canvas.getContext("2d");
  let tex=m.map;paintTexture=null;paintHistory=[];paintRedo=[];syncPaintHistory();
  if(tex?.image){const img=tex.image;canvas.width=img.width||img.videoWidth||512;canvas.height=img.height||img.videoHeight||512;ctx.clearRect(0,0,canvas.width,canvas.height);try{ctx.drawImage(img,0,0,canvas.width,canvas.height);const isolated=tex.clone();isolated.image=canvas;isolated.needsUpdate=true;m.map=isolated;paintTexture=isolated;}catch(e){ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);status("Este mapa no admite pintura directa; se conserva sin modificar.");}}
  else{canvas.width=canvas.height=512;ctx.fillStyle="#ffffff";ctx.fillRect(0,0,512,512);paintTexture=new THREE.CanvasTexture(canvas);m.map=paintTexture;m.needsUpdate=true;}
  $("cw-basecolor").disabled=false;$("cw-basecolor").value="#"+(m.color?.getHexString?.()||"ffffff");$("cw-roughness").disabled=false;$("cw-roughness").value=m.roughness??0.8;$("cw-metalness").disabled=false;$("cw-metalness").value=m.metalness??0;
 }
 function renderLandmarks(){const s=$("cw-landmark");s.innerHTML="";clone.landmarks.forEach(l=>s.add(new Option(l.label+" · "+l.id,l.id)));s.disabled=!clone.landmarks.length;if(clone.landmarks.length)selectLandmark(clone.landmarks[0].id);$("cw-add").disabled=!clone.work;syncHistory();}
 function syncHistory(){$("cw-undo").disabled=!clone.undoStack.length;$("cw-redo").disabled=!clone.redoStack.length;}
 function reportText(r){return JSON.stringify({archivo:r.file,tamaño:r.bytes,sha256:r.sha256,dependencias:r.dependencies,mallas:r.meshes,detalleMallas:r.meshDetails,vertices:r.vertices,triangulos:Math.round(r.triangles),esqueleto:r.bones,jerarquiaHuesos:r.boneHierarchy,mallasSkinned:r.skinnedMeshes,animaciones:r.clips,materiales:r.materials,texturas:r.textureCount,morphTargets:r.morphTargets,perfil:r.profile},null,2);}
 $("cw-import").onclick=async()=>{
  const file=$("cw-file").files?.[0];if(!file){status("Selecciona un archivo primero.");return;}
  try{$("cw-import").disabled=true;$("cw-generate").disabled=true;status("Leyendo y verificando el archivo…");$("cw-progress").value=3;
   const r=await clone.importFile(file,[...$("cw-deps").files]);if(window.LAB?.dn?.group)window.LAB.dn.group.visible=false;if(clone.source){clone.source.visible=true;sourceVisible=true;}
   $("cw-report").textContent=reportText(r);$("cw-generate").disabled=false;$("cw-source").disabled=false;$("cw-source-download").disabled=false;status("Fuente preservada · SHA-256 calculado. Si es GLTF externo, selecciona también sus recursos asociados.");$("cw-progress").value=12;
   const b=new THREE.Box3().setFromObject(clone.source),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());controls.target.copy(center);const span=Math.max(size.x,size.y,size.z)||3;controls.object.position.copy(center).add(new THREE.Vector3(span*1.7,span*.8,span*1.8));controls.update();
  }catch(e){status("Error de importación: "+e.message);}finally{$("cw-import").disabled=false;}
 };
 clone.addEventListener("progress",e=>{$("cw-progress").value=e.detail.value;status(e.detail.label);});
 clone.addEventListener("generated",e=>{
  $("cw-export").disabled=false;$("cw-clone").disabled=false;clone.source.visible=false;sourceVisible=false;
  $("cw-report").textContent=JSON.stringify({informeFuente:clone.report,resultado:e.detail},null,2);
  renderLandmarks();refreshMaterials();status("Clon derivado creado. Original intacto y oculto para comparar.");
  if(cloneMixer){cloneMixer.stopAllAction();if(cloneMixerRoot)cloneMixer.uncacheRoot(cloneMixerRoot);cloneMixer=null;cloneMixerRoot=null;}
  cloneActions=[];
  const animationSelect=$("cw-anim");animationSelect.innerHTML="";
  const animationEntries=[...clone.sourceAnimations.map(c=>({clip:c,kind:"Original"})),...clone.cloneAnimations.map(c=>({clip:c,kind:"Procedural"}))];
  animationEntries.forEach((entry,i)=>animationSelect.add(new Option(entry.clip.name+" · "+entry.kind,String(i))));
  animationSelect.disabled=!animationEntries.length;$("cw-play").disabled=!animationEntries.length;
  if(animationEntries.length&&clone.work){
   cloneMixerRoot=clone.work;cloneMixer=new THREE.AnimationMixer(cloneMixerRoot);
   cloneActions=animationEntries.map(entry=>cloneMixer.clipAction(entry.clip));
   const preferred=animationEntries.findIndex(x=>/idle/i.test(x.clip.name));
   animationSelect.value=String(preferred>=0?preferred:0);
   cloneActions[Number(animationSelect.value)].reset().play();
  }
 });
 $("cw-generate").onclick=async()=>{try{$("cw-generate").disabled=true;if(cloneMixer){cloneMixer.stopAllAction();if(cloneMixerRoot)cloneMixer.uncacheRoot(cloneMixerRoot);cloneMixer=null;cloneMixerRoot=null;cloneActions=[];}const r=await clone.generate({useAI:$("cw-ai").checked,autoRig:$("cw-rig").checked});status("Clon derivado · "+r.bones+" huesos detectados.");}catch(e){status("No se pudo generar: "+e.message);}finally{$("cw-generate").disabled=false;}};
 $("cw-source-download").onclick=()=>{try{clone.exportSource();status(clone.sourceDependencies.length?"Archivo GLTF principal descargado; conserva también los recursos externos por separado.":"Descarga exacta del GLB original iniciada.");}catch(e){status(e.message);}};
 $("cw-source").onclick=()=>{if(clone.source){clone.source.visible=true;if(clone.work)clone.work.visible=false;if(clone.helpers)clone.helpers.visible=false;sourceVisible=true;status("Vista del GLB original.");}};
 $("cw-clone").onclick=()=>{if(clone.work){clone.source.visible=false;clone.work.visible=true;if(clone.helpers)clone.helpers.visible=true;sourceVisible=false;status("Vista del clon editable.");}};
 $("cw-export").onclick=async()=>{try{if(clone.helpers)clone.helpers.visible=false;await clone.exportClone();if(clone.helpers)clone.helpers.visible=true;status("Exportación GLB iniciada.");}catch(e){if(clone.helpers)clone.helpers.visible=true;status("Error al exportar: "+e.message);}};
 $("cw-landmark").onchange=e=>selectLandmark(e.target.value);
 $("cw-material").onchange=e=>selectMaterial(e.target.value);
 $("cw-basecolor").oninput=e=>{if(activeMaterial?.material.color)activeMaterial.material.color.set(e.target.value);};
 $("cw-roughness").oninput=e=>{if(activeMaterial)activeMaterial.material.roughness=Number(e.target.value);};
 $("cw-metalness").oninput=e=>{if(activeMaterial)activeMaterial.material.metalness=Number(e.target.value);};
 const paintCanvas=$("cw-paint"),paintCtx=paintCanvas.getContext("2d");
 function syncPaintHistory(){$("cw-paint-undo").disabled=!paintHistory.length;$("cw-paint-redo").disabled=!paintRedo.length;}
 function restorePaint(data){if(!data)return;paintCtx.putImageData(data,0,0);if(paintTexture)paintTexture.needsUpdate=true;syncPaintHistory();}
 $("cw-paint-undo").onclick=()=>{if(!paintHistory.length)return;paintRedo.push(paintCtx.getImageData(0,0,paintCanvas.width,paintCanvas.height));restorePaint(paintHistory.pop());};
 $("cw-paint-redo").onclick=()=>{if(!paintRedo.length)return;paintHistory.push(paintCtx.getImageData(0,0,paintCanvas.width,paintCanvas.height));restorePaint(paintRedo.pop());};
 const paintPoint=e=>{const r=paintCanvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*paintCanvas.width,y:(e.clientY-r.top)/r.height*paintCanvas.height};};
 paintCanvas.addEventListener("pointerdown",e=>{if(!activeMaterial||!paintTexture)return;paintHistory.push(paintCtx.getImageData(0,0,paintCanvas.width,paintCanvas.height));const historyLimit=Math.max(1,Math.min(8,Math.floor((32*1024*1024)/(paintCanvas.width*paintCanvas.height*4))));if(paintHistory.length>historyLimit)paintHistory.shift();paintRedo=[];syncPaintHistory();painting=true;paintCanvas.setPointerCapture(e.pointerId);const p=paintPoint(e);paintCtx.beginPath();paintCtx.moveTo(p.x,p.y);paintCtx.strokeStyle=$("cw-brushcolor").value;paintCtx.lineWidth=Number($("cw-brushsize").value)*paintCanvas.width/Math.max(1,paintCanvas.clientWidth);paintCtx.lineCap="round";paintCtx.lineJoin="round";paintCtx.lineTo(p.x+.01,p.y+.01);paintCtx.stroke();if(paintTexture)paintTexture.needsUpdate=true;});
 paintCanvas.addEventListener("pointermove",e=>{if(!painting)return;const p=paintPoint(e);paintCtx.lineTo(p.x,p.y);paintCtx.stroke();if(paintTexture)paintTexture.needsUpdate=true;});
 const endPaint=()=>{if(!painting)return;painting=false;if(paintTexture)paintTexture.needsUpdate=true;syncPaintHistory();};paintCanvas.addEventListener("pointerup",endPaint);paintCanvas.addEventListener("pointercancel",endPaint);
 $("cw-play").onclick=()=>{if(!cloneActions.length)return;cloneActions.forEach(a=>a.stop());cloneActions[Number($("cw-anim").value)]?.reset().play();};
 $("cw-anim").onchange=()=>{if(!cloneActions.length)return;cloneActions.forEach(a=>a.stop());cloneActions[Number($("cw-anim").value)]?.reset().play();};
 $("cw-mirror").onclick=()=>{if(!selected)return;const p=[...selected.position];p[0]=-p[0];clone.setLandmark(selected.id,p);selectLandmark(selected.id);};
 $("cw-delete").onclick=()=>{if(!selected?.custom)return;const id=selected.id;clone.removeLandmark(id);renderLandmarks();};
 $("cw-add").onclick=()=>{if(!clone.work)return;const b=new THREE.Box3().setFromObject(clone.work),p=b.getCenter(new THREE.Vector3());p.y=b.min.y+b.getSize(new THREE.Vector3()).y*.5;const lm=clone.addLandmark("Punto anatómico nuevo",p.toArray());renderLandmarks();selectLandmark(lm.id);syncHistory();};
 $("cw-undo").onclick=()=>{clone.undo();renderLandmarks();syncHistory();};
 $("cw-redo").onclick=()=>{clone.redo();renderLandmarks();syncHistory();};
 // Selección 3D de marcadores mediante raycast; el drag de cámara sigue funcionando fuera de los marcadores.
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let bvhReady=false,bvhPromise=null;
 canvas.addEventListener("pointerdown",async e=>{
  if(!clone.helpers?.visible||!clone.work)return;
  const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,controls.object);
  const markerHit=ray.intersectObjects(clone.helpers.children,false)[0];if(markerHit?.object?.userData?.landmarkId){selectLandmark(markerHit.object.userData.landmarkId);return;}
  try{
   if(!bvhReady){if(!bvhPromise)bvhPromise=(async()=>{const meshes=[];clone.work.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.position)meshes.push(o);});for(const mesh of meshes)await clone.buildSurfaceAcceleration(mesh);bvhReady=true;})();await bvhPromise;}
   const hit=ray.intersectObjects(clone.work.children,true)[0];if(hit){let nearest=null,distance=Infinity;clone.landmarks.forEach(lm=>{const d=new THREE.Vector3(...lm.position).distanceToSquared(hit.point);if(d<distance){distance=d;nearest=lm;}});if(nearest)selectLandmark(nearest.id);}
  }catch(error){console.warn("BVH opcional no disponible; se mantiene raycast estándar:",error);}
 });
 // El reloj del laboratorio invoca este método para mantener los clips del GLB importado.
 window.DINO_CLONER={clone,selectLandmark,registerAIAdapter(adapter){clone.registerAIAdapter(adapter);$("cw-ai").disabled=false;},update(dt){if(cloneMixer&&clone.work?.visible)cloneMixer.update(dt);},toggle(){box.classList.toggle("open");},get visible(){return box.classList.contains("open");}};
 $("cw-ai").disabled=clone.aiAdapters.length===0;$("cw-ai").title="Activa esta opción después de registrar un adaptador IA compatible. El análisis geométrico local siempre funciona sin IA externa.";
 const toggle=document.createElement("button");toggle.textContent="🧬 Clonador GLB";toggle.style.cssText="position:fixed;left:8px;top:8px;z-index:9;background:#087d69;color:white;border:1px solid #65d7bf;border-radius:9px;padding:8px 11px;font-weight:700";toggle.onclick=()=>box.classList.toggle("open");document.body.appendChild(toggle);
 return clone;
}
