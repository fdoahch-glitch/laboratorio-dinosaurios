// Clonador híbrido de dinosaurios: conserva la fuente y crea una copia de trabajo editable.
// Núcleo determinista local + adaptadores IA opcionales. No sube modelos ni descarga pesos.
import * as THREE from "../vendor/three/three.js";
import { GLTFLoader } from "../vendor/three/loaders/GLTFLoader.js";
import { GLTFExporter } from "../vendor/three/exporters/GLTFExporter.js";
import { clone as cloneSkinned } from "../vendor/three/utils/SkeletonUtils.js";
import { DinoTechnologyCore } from "./technology-core.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const boundsOf=o=>{o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o);return {box:b,size:b.getSize(vec(0,0,0)),center:b.getCenter(vec(0,0,0))}};
const bufferToBase64=buffer=>{const bytes=new Uint8Array(buffer);let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+0x8000,bytes.length)));return btoa(binary);};
const base64ToBuffer=value=>{const binary=atob(value),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes.buffer;};
const hashBuffer=async buffer=>{if(!crypto?.subtle)return "SHA-256 no disponible";const h=await crypto.subtle.digest("SHA-256",buffer);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("");};
const materialMaps=m=>({baseColor:!!m.map,normal:!!m.normalMap,roughness:!!m.roughnessMap,metallic:!!m.metalnessMap,ao:!!m.aoMap,emissive:!!m.emissiveMap,alpha:!!m.alphaMap});
const boneName=b=>(b.name||"").toLowerCase();
function collect(root){
 const meshes=[],bones=[],materials=new Map(),textures=new Set(),clips=[];
 root.traverse(o=>{
  if(o.isMesh&&!o.userData.landmarkId){meshes.push(o);const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m){materials.set(m.uuid,m);for(const k of ["map","normalMap","roughnessMap","metalnessMap","aoMap","emissiveMap","alphaMap","bumpMap","displacementMap"])if(m[k])textures.add(m[k]);}}
  if(o.isBone)bones.push(o);
 });
 return {meshes,bones,materials:[...materials.values()],textures:[...textures],clips};
}
function morphology(root,info){
 const {size,center}=boundsOf(root),x=size.x||1,y=size.y||1,z=size.z||1;
 const ratio=y/Math.max(x,z),long=Math.max(x,z),wide=Math.min(x,z);
 const names=info.bones.map(boneName).join(" ");
 const skinned=info.meshes.some(m=>m.isSkinnedMesh);
 const limbHints=(names.match(/leg|thigh|knee|ankle|foot|arm|fore|hind|hip/g)||[]).length;
 const biped= /gonko|ornith|hadro|biped/.test(names) || (limbHints>=4&&ratio>0.42&&wide/long>.35);
 let family=ratio<.25?"sauropod/cuadrúpedo":biped?"bípedo/ornitópodo":wide/long>.58?"cuadrúpedo/tireóforo":"cuadrúpedo";
 if(/stego|ankyl|plate|armor/.test(names))family="tireóforo";
 if(/sauropod|titan|long.?neck/.test(names)||y/long<.32&&z/x>1.2)family="saurópodo";
 if(/hadro|duck|ornith/.test(names))family="ornitópodo";
 const axis= x>z?"X":"Z";
 root.updateMatrixWorld(true);
 const headBone=info.bones.find(b=>/head|skull|cranium/i.test(b.name)),tailBone=info.bones.find(b=>/tail|caudal/i.test(b.name));
 let frontSign=-1,orientationConfidence=.38;
 if(headBone){const hp=headBone.getWorldPosition(new THREE.Vector3()),delta=axis==="X"?hp.x-center.x:hp.z-center.z;if(Math.abs(delta)>long*.025){frontSign=Math.sign(delta);orientationConfidence=.78;}}
 else if(tailBone){const tp=tailBone.getWorldPosition(new THREE.Vector3()),delta=axis==="X"?tp.x-center.x:tp.z-center.z;if(Math.abs(delta)>long*.025){frontSign=-Math.sign(delta);orientationConfidence=.62;}}
 return {family,axis,frontSign,dimensions:{width:+x.toFixed(4),height:+y.toFixed(4),depth:+z.toFixed(4)},center:center.toArray().map(n=>+n.toFixed(4)),heightToLength:+(y/long).toFixed(4),widthToLength:+(wide/long).toFixed(4),skinned,boneCount:info.bones.length,confidence:{family:skinned?.58:.42,orientation:orientationConfidence,regions:.35},method:"inferencia geométrica local + nombres/jerarquía del rig"};
}
function makeLandmarks(root,profile){
 const {box,size,center}=boundsOf(root),axis=profile.axis,half=size.clone().multiplyScalar(.5),front=profile.frontSign||-1,back=-front;
 const p=(x,y,z)=>new THREE.Vector3(x,y,z);
 const at=(lateral,b,heightForward)=>axis==="Z"?p(center.x+lateral*half.x,box.min.y+b*size.y,center.z+heightForward*half.z):p(center.x+heightForward*half.x,box.min.y+b*size.y,center.z+lateral*half.z);
 return [
  {id:"pelvis",label:"Pelvis",region:"pelvis",position:at(0,.48,back*.18),parent:"root"},
  {id:"root",label:"Raíz / centro",region:"torso",position:center.clone(),parent:null},
  {id:"chest",label:"Tórax",region:"torso",position:at(0,.58,front*.05),parent:"root"},
  {id:"neck",label:"Base cuello",region:"neck",position:at(0,.64,front*.3),parent:"chest"},
  {id:"head",label:"Cráneo",region:"head",position:at(0,.72,front*.43),parent:"neck"},
  {id:"jaw",label:"Mandíbula (asistida)",region:"jaw",position:at(0,.65,front*.48),parent:"head",virtual:true},
  {id:"tail",label:"Base cola",region:"tail",position:at(0,.48,back*.34),parent:"pelvis"},
  {id:"tailTip",label:"Punta cola",region:"tail",position:at(0,.42,back*.5),parent:"tail"},
  {id:"frontL",label:"Hombro izq.",region:"frontLimb",position:at(-.28,.55,front*.16),parent:"chest"},
  {id:"frontR",label:"Hombro der.",region:"frontLimb",position:at(.28,.55,front*.16),parent:"chest"},
  {id:"hindL",label:"Cadera izq.",region:"hindLimb",position:at(-.27,.48,back*.2),parent:"pelvis"},
  {id:"hindR",label:"Cadera der.",region:"hindLimb",position:at(.27,.48,back*.2),parent:"pelvis"}
 ].map(m=>({...m,position:m.position.toArray()}));
}
function materialProfile(info){
 return info.materials.map((m,i)=>({index:i,name:m.name||"Material "+(i+1),type:m.type,color:m.color?.getHexString?.()||null,roughness:m.roughness??null,metalness:m.metalness??null,transparent:!!m.transparent,maps:materialMaps(m),mapSizes:["map","normalMap","roughnessMap","metalnessMap","aoMap"].filter(k=>m[k]?.image).map(k=>({map:k,width:m[k].image.width||0,height:m[k].image.height||0}))}));
}

function segmentByLandmarks(root,landmarks){
 const points=landmarks.filter(x=>x.region!=="custom").map(x=>({region:x.region,p:new THREE.Vector3(...x.position)}));
 const counts={};let sampled=0;
 root.updateMatrixWorld(true);
 for(const mesh of collect(root).meshes){const a=mesh.geometry?.attributes?.position;if(!a)continue;const p=new THREE.Vector3();const stride=Math.max(1,Math.floor(a.count/50000));
  for(let i=0;i<a.count;i+=stride){p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);let best=null,dist=Infinity;for(const q of points){const d=p.distanceToSquared(q.p);if(d<dist){dist=d;best=q.region;}}if(best){counts[best]=(counts[best]||0)+1;sampled++;}}
 }
 return {method:"asignación espacial asistida por landmarks (editable)",sampledVertices:sampled,regionSamples:counts,confidence:"baja-media; revisar visualmente"};
}
function silhouetteDescriptor(root){
 const b=boundsOf(root).box,axes=[["frontal","x","y"],["lateral","z","y"],["superior","x","z"]],out={};
 root.updateMatrixWorld(true);
 for(const [name,ka,kb] of axes){const N=64,mask=new Uint8Array(N*N);let count=0;
  for(const m of collect(root).meshes){const a=m.geometry?.attributes?.position;if(!a)continue;const v=new THREE.Vector3(),step=Math.max(1,Math.floor(a.count/50000));
   for(let i=0;i<a.count;i+=step){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);const u=clamp(Math.floor((v[ka]-b.min[ka])/Math.max(b.max[ka]-b.min[ka],1e-6)*(N-1)),0,N-1),w=clamp(Math.floor((v[kb]-b.min[kb])/Math.max(b.max[kb]-b.min[kb],1e-6)*(N-1)),0,N-1),idx=w*N+u;if(!mask[idx]){mask[idx]=1;count++;}}
  }out[name]={resolution:N,occupiedPixels:count,coverage:+(count/(N*N)).toFixed(4)};
 }
 return out;
}
function fidelityReport(source,clone){
 const src=collect(source),dst=collect(clone),sb=boundsOf(source).size,db=boundsOf(clone).size;
 const dimensionError={x:Math.abs(sb.x-db.x)/Math.max(sb.x,1e-8),y:Math.abs(sb.y-db.y)/Math.max(sb.y,1e-8),z:Math.abs(sb.z-db.z)/Math.max(sb.z,1e-8)};
 const normalized=n=>(n||"").replace(/_Rigged$/,"");
 let maxDelta=0,compared=0,unmatched=[];
 for(let i=0;i<src.meshes.length;i++){
  const sm=src.meshes[i],dm=dst.meshes.find(m=>normalized(m.name)===normalized(sm.name))||dst.meshes[i];
  const a=sm.geometry?.attributes?.position,b=dm?.geometry?.attributes?.position;
  if(!a||!b||a.count!==b.count){unmatched.push(sm.name||String(i));continue;}
  for(let j=0;j<a.array.length;j++){maxDelta=Math.max(maxDelta,Math.abs(a.array[j]-b.array[j]));compared++;}
 }
 const ss=silhouetteDescriptor(source),ds=silhouetteDescriptor(clone),silhouetteCoverageDelta={};
 for(const key of ["frontal","lateral","superior"])silhouetteCoverageDelta[key]=+Math.abs(ss[key].coverage-ds[key].coverage).toFixed(6);
 return {sourceMeshes:src.meshes.length,cloneMeshes:dst.meshes.length,sourceVertices:src.meshes.reduce((n,m)=>n+(m.geometry?.attributes.position?.count||0),0),cloneVertices:dst.meshes.reduce((n,m)=>n+(m.geometry?.attributes.position?.count||0),0),sourceMaterials:src.materials.length,cloneMaterials:dst.materials.length,dimensions:{source:sb.toArray(),clone:db.toArray(),relativeError:dimensionError},geometryPositionMaxDelta:+maxDelta.toFixed(8),comparedPositionComponents:compared,unmatchedMeshes:unmatched,silhouetteCoverageDelta,positionGeometryPreserved:unmatched.length===0&&maxDelta<1e-7};
}
function proceduralClips(root,profile){
 const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
 if(!bones.length)return [];
 const skeleton={bones},clips=[],family=profile?.family||"",sauropod=/saurópodo|sauropod/i.test(family),biped=/bípedo|ornitópodo/i.test(family),armored=/tireóforo/i.test(family);
 const make=(name,targets,amp,duration)=>{const times=[0,duration*.25,duration*.5,duration*.75,duration],tracks=[];
  for(const [id,axis,factor,offset=0] of targets){const found=findBonesForLandmark(skeleton,{id});for(const bone of found){const q=new THREE.Quaternion(),values=[];for(let i=0;i<times.length;i++){const phase=i/4*Math.PI*2,angle=Math.sin(phase+offset)*amp*factor;q.setFromAxisAngle(axis,angle);values.push(q.x,q.y,q.z,q.w);}tracks.push(new THREE.QuaternionKeyframeTrack(bone.name+".quaternion",times,values));}}
  if(tracks.length)clips.push(new THREE.AnimationClip(name,duration,tracks));
 };
 const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
 const walkAmp=sauropod ? 0.16 : biped ? 0.32 : armored ? 0.21 : 0.26,walkTime=sauropod ? 1.9 : biped ? 0.95 : armored ? 1.35 : 1.2;
 const runAmp=sauropod ? 0.25 : biped ? 0.5 : armored ? 0.32 : 0.4,runTime=sauropod ? 1.35 : biped ? 0.72 : armored ? 1.05 : 0.9;
 const gait=sauropod?[[ "hindL",X,.65,0],["hindR",X,.65,Math.PI],["frontL",X,.55,Math.PI],["frontR",X,.55,0]]:biped?[["hindL",X,1,0],["hindR",X,1,Math.PI],["frontL",X,.55,Math.PI],["frontR",X,.55,0]]:[["hindL",X,.8,0],["hindR",X,.8,Math.PI],["frontL",X,.65,Math.PI],["frontR",X,.65,0]];
 make("Idle_Procedural",[["chest",X,.15],["tail",Y,.2]],.025,2.4);
 make("Walk_Procedural",[["pelvis",X,.5],["tail",Y,.5],["neck",X,.35],["head",X,.2],...gait],walkAmp,walkTime);
 make("Run_Procedural",[["pelvis",X,.8],["tail",Y,.8],["neck",X,.55],["head",X,.35],...gait],runAmp,runTime);
 make("Turn_Procedural",[["pelvis",Y,1],["tail",Y,.8],["head",Y,.5]],.3,1.4);
 make("Look_Procedural",[["neck",X,.8],["head",Y,.65]],.2,1.8);
 make("Jaw_Open_Close",[["jaw",X,1]],.42,1.2);
 return clips;
}


function cloneGeometries(root){
 root.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry=o.geometry.clone();});
}
function disposeTree(root){
 if(!root)return;root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){for(const k of Object.keys(m))if(m[k]?.isTexture)m[k].dispose();m.dispose();}}});
}
function cloneMaterials(root){
 root.traverse(o=>{if(!o.isMesh||!o.material)return;const copy=m=>{const n=m.clone();for(const k of Object.keys(n)){if(n[k]?.isTexture)n[k]=n[k].clone();}return n;};o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);});
}
function addGeneratedRig(mesh,landmarks,rigIndex=0,technologyCore=null){
 const g=mesh.geometry?.clone();if(!g?.attributes?.position||mesh.isSkinnedMesh)return {added:false,reason:"La malla ya está skinned o no tiene posiciones"};
 const pos=g.attributes.position,pts=landmarks.filter(p=>p.id!=="root").map(p=>({...p,p:mesh.worldToLocal(new THREE.Vector3(...p.position))}));
 if(pts.length<2)return {added:false,reason:"No hay suficientes landmarks"};
 const rootBone=new THREE.Bone();rootBone.name="CloneRoot_"+rigIndex;rootBone.position.set(0,0,0);rootBone.userData.landmarkId="root";
 const bones=[rootBone],byId={root:rootBone};rootBone.userData.meshLocalPosition=new THREE.Vector3();
 const order=["pelvis","chest","neck","head","jaw","tail","tailTip","frontL","frontR","hindL","hindR"];
 for(const id of order){const lm=pts.find(p=>p.id===id);if(!lm)continue;const b=new THREE.Bone();b.name="Clone_"+id+"_"+rigIndex;b.userData.landmarkId=id;const parent=byId[lm.parent]||rootBone;parent.add(b);b.position.copy(lm.p).sub(parent.userData.meshLocalPosition||new THREE.Vector3());b.userData.meshLocalPosition=lm.p.clone();byId[id]=b;bones.push(b);}
 const joints=bones.map(b=>b.userData.meshLocalPosition||new THREE.Vector3());
 let skinResult=null,weightMethod="proximidad geométrica";
 if(technologyCore){try{skinResult=technologyCore.voxelHeatDiffusion(g,bones.map((b,k)=>({id:b.userData.landmarkId||String(k),position:joints[k].toArray()})),{iterations:32,maxInfluences:4});weightMethod=skinResult.method;}catch(error){console.warn("Heat diffusion no disponible; se usa ponderación por distancia:",error);}}
 if(skinResult){g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(skinResult.skinIndex,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(skinResult.skinWeight,4));}
 else{const weights=new Float32Array(pos.count*4),indices=new Uint16Array(pos.count*4),v=new THREE.Vector3();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);const ds=joints.map((j,k)=>({k,d:v.distanceToSquared(j)})).sort((a,b)=>a.d-b.d).slice(0,4),inv=ds.map(q=>1/Math.max(q.d,1e-5)),sum=inv.reduce((a,b)=>a+b,0);ds.forEach((q,j)=>{indices[i*4+j]=q.k;weights[i*4+j]=inv[j]/sum;});}g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(indices,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));}
 const skinned=new THREE.SkinnedMesh(g,mesh.material);skinned.name=(mesh.name||"Clone_SkinnedMesh")+"_Rigged";skinned.position.copy(mesh.position);skinned.quaternion.copy(mesh.quaternion);skinned.scale.copy(mesh.scale);skinned.matrix.copy(mesh.matrix);skinned.matrixAutoUpdate=mesh.matrixAutoUpdate;skinned.visible=mesh.visible;skinned.layers.mask=mesh.layers.mask;skinned.renderOrder=mesh.renderOrder;skinned.userData={...mesh.userData};if(mesh.morphTargetInfluences)skinned.morphTargetInfluences=mesh.morphTargetInfluences.slice();if(mesh.morphTargetDictionary)skinned.morphTargetDictionary={...mesh.morphTargetDictionary};skinned.castShadow=mesh.castShadow;skinned.receiveShadow=mesh.receiveShadow;skinned.frustumCulled=mesh.frustumCulled;
 mesh.parent.add(skinned);mesh.parent.remove(mesh);mesh.geometry.dispose();const skeleton=new THREE.Skeleton(bones);skinned.add(rootBone);skinned.bind(skeleton);skinned.normalizeSkinWeights();
 return {added:true,bones:bones.length,rigIndex,method:weightMethod+" (requiere revisión anatómica)"};
}
function augmentJawRig(work,landmarks){
 const jaw=landmarks.find(x=>x.id==="jaw");if(!jaw)return {added:false,reason:"No existe landmark de mandíbula"};
 const meshes=collect(work).meshes.filter(m=>m.isSkinnedMesh);if(!meshes.length)return {added:false,reason:"No hay malla skinned para asignar pesos"};
 work.updateMatrixWorld(true);
 const jawBySkeleton=new Map();let bonesAdded=0,existing=0,weighted=0,meshesWeighted=0;
 const worldPoint=new THREE.Vector3(...jaw.position),box=boundsOf(work).size,radius=Math.max(Math.min(box.x,box.z)*.1,box.y*.025,.02);
 for(const mesh of meshes){
  const skeleton=mesh.skeleton;if(!skeleton)continue;
  let jawIndex=jawBySkeleton.get(skeleton);
  if(jawIndex===undefined){
   jawIndex=skeleton.bones.findIndex(b=>/jaw|mandib|lower.?jaw/i.test(b.name));
   if(jawIndex>=0)existing++;
   else{
    const parent=skeleton.bones.find(b=>/facial|head|skull|cranium/i.test(b.name))||skeleton.bones[0];if(!parent)continue;
    const local=parent.worldToLocal(worldPoint.clone()),bone=new THREE.Bone();bone.name="Clone_jaw";bone.userData.landmarkId="jaw";parent.add(bone);bone.position.copy(local);
    work.updateMatrixWorld(true);bone.updateMatrixWorld(true);
    jawIndex=skeleton.bones.length;skeleton.bones.push(bone);skeleton.boneInverses.push(bone.matrixWorld.clone().invert());skeleton.init();bonesAdded++;
   }
   jawBySkeleton.set(skeleton,jawIndex);
  }
  const previousGeometry=mesh.geometry,g=previousGeometry.clone(),si=g.attributes.skinIndex,sw=g.attributes.skinWeight,pos=g.attributes.position;
  if(!si||!sw||!pos)continue;
  mesh.geometry=g;previousGeometry.dispose();const idx=si.array.slice(),weights=sw.array.slice(),v=new THREE.Vector3();let meshChanged=0;
  mesh.updateMatrixWorld(true);
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);const d=v.distanceTo(worldPoint);if(d>radius*1.5)continue;
   const influence=clamp((1-d/(radius*1.5))*.62,0,.62);if(influence<.03)continue;
   const off=i*4;let slot=0;for(let j=1;j<4;j++)if(weights[off+j]<weights[off+slot])slot=j;
   idx[off+slot]=jawIndex;weights[off+slot]=Math.max(weights[off+slot],influence);
   const sum=weights[off]+weights[off+1]+weights[off+2]+weights[off+3]||1;
   for(let j=0;j<4;j++)weights[off+j]/=sum;meshChanged++;weighted++;
  }
  g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(idx,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));mesh.normalizeSkinWeights();
  if(meshChanged)meshesWeighted++;
 }
 return {added:bonesAdded>0||existing>0,bonesAdded,existingJawRigs:existing,verticesWeighted:weighted,meshesWeighted,method:"mandíbula auxiliar por proximidad aplicada a todas las mallas del esqueleto; requiere revisión/pintura"};
}
function createRig(work,landmarks,technologyCore=null){
 const info=collect(work),existing=info.meshes.filter(m=>m.isSkinnedMesh),staticMeshes=info.meshes.filter(m=>m.isMesh&&!m.isSkinnedMesh&&m.geometry?.attributes?.position);
 const generated=[];
 staticMeshes.forEach((mesh,index)=>{const result=addGeneratedRig(mesh,landmarks,index,technologyCore);if(result.added)generated.push(result);});
 return {added:generated.length>0,preserved:existing.length>0,existingSkinnedMeshes:existing.length,generatedRigs:generated.length,generatedBones:generated.reduce((n,x)=>n+x.bones,0),rigs:generated,reason:!existing.length&&!generated.length?"No se encontró una malla compatible":null};
}
function findBonesForLandmark(skeleton,lm){
 const tagged=skeleton.bones.filter(b=>b.userData?.landmarkId===lm.id);
 if(tagged.length)return tagged;
 const exact=skeleton.bones.filter(b=>b.name==="Clone_"+lm.id||b.name.startsWith("Clone_"+lm.id+"_"));
 if(exact.length)return exact;
 const patterns={pelvis:/pelvis|hip|sacrum/i,chest:/chest|thorax|spine.?0?3|upper.?spine/i,neck:/neck|cervical/i,head:/head|skull|cranium/i,jaw:/jaw|mandib/i,tailTip:/(tail|caudal).*(tip|end)|(tip|end).*(tail|caudal)/i,tail:/tail|caudal/i};
 if(["frontL","frontR","hindL","hindR"].includes(lm.id)){const left=lm.id.endsWith("L"),hind=lm.id.startsWith("hind"),side=left?/(left|_l\\b|\\.l\\b|\\bl\\b)/i:/(right|_r\\b|\\.r\\b|\\br\\b)/i,limb=hind?/(hind|rear|back|leg|thigh|hip)/i:/(front|fore|shoulder|arm)/i;const found=skeleton.bones.find(b=>side.test(b.name)&&limb.test(b.name));return found?[found]:[];}
 const re=patterns[lm.id],found=re?skeleton.bones.find(b=>re.test(b.name)):null;return found?[found]:[];
}
function findBoneForLandmark(skeleton,lm){return findBonesForLandmark(skeleton,lm)[0]||null;}
function syncRigLandmark(work,lm){
 if(!work||!lm)return false;let changed=false;const seen=new Set();work.updateMatrixWorld(true);
 work.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.skeleton||seen.has(mesh.skeleton))return;seen.add(mesh.skeleton);
  const bones=findBonesForLandmark(mesh.skeleton,lm);for(const bone of bones){const worldPoint=new THREE.Vector3(...lm.position);
   if(bone.userData?.meshLocalPosition){const owner=mesh;const p=owner.worldToLocal(worldPoint.clone()),parent=bone.parent;if(parent?.userData?.meshLocalPosition)bone.position.copy(p).sub(parent.userData.meshLocalPosition);else if(parent)bone.position.copy(parent.worldToLocal(worldPoint.clone()));bone.userData.meshLocalPosition=p.clone();}
   else if(bone.parent)bone.position.copy(bone.parent.worldToLocal(worldPoint.clone()));
   changed=true;
  }mesh.skeleton.update();
 });return changed;
}
function reparentRigLandmark(work,lm,parentId){
 if(!work||!lm)return false;let changed=false;const seen=new Set();work.updateMatrixWorld(true);
 work.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.skeleton||seen.has(mesh.skeleton))return;seen.add(mesh.skeleton);
  const bones=findBonesForLandmark(mesh.skeleton,lm);for(const bone of bones){
   const parent=findBoneForLandmark(mesh.skeleton,{id:parentId})||mesh.skeleton.bones.find(b=>b.name.startsWith("CloneRoot"));if(!parent||parent===bone)continue;
   let cursor=parent,cycle=false;while(cursor){if(cursor===bone){cycle=true;break;}cursor=cursor.parent;}if(cycle)continue;
   if(bone.userData?.meshLocalPosition){const worldPoint=new THREE.Vector3(...lm.position),abs=bone.userData.meshLocalPosition;parent.add(bone);
    if(parent.userData?.meshLocalPosition)bone.position.copy(abs).sub(parent.userData.meshLocalPosition);else bone.position.copy(parent.worldToLocal(worldPoint.clone()));
   }else parent.attach(bone);
   changed=true;
  }mesh.skeleton.update();
 });work.updateMatrixWorld(true);return changed;
}
function addCustomRigBone(work,lm){
 if(!work||!lm)return {added:false,reason:"No hay clon editable"};
 work.updateMatrixWorld(true);const seen=new Set();let added=0,weighted=0;
 const bounds=boundsOf(work).size,radius=Math.max(Math.min(bounds.x,bounds.z)*.09,bounds.y*.025,.02),worldPoint=new THREE.Vector3(...lm.position);
 work.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!mesh.skeleton||seen.has(mesh.skeleton))return;seen.add(mesh.skeleton);
  const skeleton=mesh.skeleton,parent=findBoneForLandmark(skeleton,{id:lm.parent})||skeleton.bones.find(b=>b.name.startsWith("CloneRoot"))||skeleton.bones[0];if(!parent)return;
  const bone=new THREE.Bone();bone.name="Clone_custom_"+lm.id+"_"+added;bone.userData.landmarkId=lm.id;parent.add(bone);bone.position.copy(parent.worldToLocal(worldPoint.clone()));
  work.updateMatrixWorld(true);bone.updateMatrixWorld(true);
  const index=skeleton.bones.length;skeleton.bones.push(bone);skeleton.boneInverses.push(bone.matrixWorld.clone().invert());skeleton.init();added++;
  work.traverse(target=>{
   if(!target.isSkinnedMesh||target.skeleton!==skeleton)return;
   const previousGeometry=target.geometry,g=previousGeometry.clone(),si=g.attributes.skinIndex,sw=g.attributes.skinWeight,pos=g.attributes.position;if(!si||!sw||!pos)return;
   target.geometry=g;previousGeometry.dispose();const idx=si.array.slice(),weights=sw.array.slice(),v=new THREE.Vector3();let assigned=0,bestIndex=-1,bestDistance=Infinity;
   target.updateMatrixWorld(true);
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(target.matrixWorld);const d=v.distanceTo(worldPoint);if(d<bestDistance){bestDistance=d;bestIndex=i;}if(d>radius*1.5)continue;
    const influence=clamp((1-d/(radius*1.5))*.65,0,.65);if(influence<.03)continue;
    const off=i*4;let slot=0;for(let j=1;j<4;j++)if(weights[off+j]<weights[off+slot])slot=j;
    idx[off+slot]=index;weights[off+slot]=Math.max(weights[off+slot],influence);const sum=weights[off]+weights[off+1]+weights[off+2]+weights[off+3]||1;
    for(let j=0;j<4;j++)weights[off+j]/=sum;weighted++;assigned++;
   }
   if(!assigned&&bestIndex>=0){const off=bestIndex*4;let slot=0;for(let j=1;j<4;j++)if(weights[off+j]<weights[off+slot])slot=j;idx[off+slot]=index;weights[off+slot]=.35;const sum=weights[off]+weights[off+1]+weights[off+2]+weights[off+3]||1;for(let j=0;j<4;j++)weights[off+j]/=sum;weighted++;}
   g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(idx,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));target.normalizeSkinWeights();
  });
 });
 return {added:added>0,bonesAdded:added,verticesWeighted:weighted,reason:added?null:"No se encontró un esqueleto al que añadir el punto"};
}
function removeCustomRigBone(work,lm){
 if(!work||!lm)return false;const seen=new Set();let removed=false;
 work.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!mesh.skeleton||seen.has(mesh.skeleton))return;seen.add(mesh.skeleton);
  const skeleton=mesh.skeleton,bone=findBonesForLandmark(skeleton,lm).find(b=>b.userData?.landmarkId===lm.id);if(!bone)return;
  const index=skeleton.bones.indexOf(bone),parent=bone.parent,parentIndex=parent?skeleton.bones.indexOf(parent):0;if(index<0)return;
  work.traverse(target=>{
   if(!target.isSkinnedMesh||target.skeleton!==skeleton)return;
   const previousGeometry=target.geometry,g=previousGeometry.clone(),si=g.attributes.skinIndex,sw=g.attributes.skinWeight;if(!si||!sw)return;
   const idx=si.array.slice(),weights=sw.array.slice();
   for(let i=0;i<idx.length;i++){if(idx[i]===index)idx[i]=Math.max(0,parentIndex);else if(idx[i]>index)idx[i]--;}
   g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(idx,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));target.geometry=g;previousGeometry.dispose();target.normalizeSkinWeights();
  });
  if(parent)parent.remove(bone);skeleton.bones.splice(index,1);skeleton.boneInverses.splice(index,1);skeleton.init();removed=true;
 });return removed;
}
function removeHelperMarker(group,id){if(!group)return;group.children.filter(x=>x.userData.landmarkId===id).forEach(x=>{group.remove(x);x.geometry?.dispose();if(Array.isArray(x.material))x.material.forEach(m=>m.dispose());else x.material?.dispose();});}
function addLandmarkHelpers(scene,work,landmarks){
 work.updateMatrixWorld(true);const group=new THREE.Group();group.name="CloneRigLandmarks";const geo=new THREE.SphereGeometry(1,10,8);
 for(const lm of landmarks){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:lm.id==="jaw"?0xffb52e:0x29b6f6,depthTest:false}));m.name="Landmark_"+lm.id;m.position.fromArray(lm.position);m.scale.setScalar(.025);m.userData.landmarkId=lm.id;group.add(m);}
 scene.add(group);return group;
}

export class HybridDinoCloner extends EventTarget{
 constructor(scene){super();this.scene=scene;this.technologyCore=new DinoTechnologyCore(THREE);this.source=null;this.work=null;this.sourceBuffer=null;this.sourceHash=null;this.sourceFileName=null;this.sourceUrl=null;this.dependencyUrls=[];this.sourceDependencies=[];this.profile=null;this.landmarks=[];this.report=null;this.helpers=null;this.aiAdapters=[];this.undoStack=[];this.redoStack=[];this.busy=false;this.sourceAnimations=[];this.cloneAnimations=[];}
 registerAIAdapter(adapter){if(!adapter||typeof adapter.analyze!=="function")throw new Error("Adaptador IA inválido");this.aiAdapters.push(adapter);}
 async loadAIModel(name,fileOrURL,options={}){return this.technologyCore.loadONNXModel(name,fileOrURL,options);}
 async loadMobileSAM(options={}){return this.technologyCore.loadMobileSAM(options);}
 async loadDinoV2(options={}){return this.technologyCore.loadDinoV2(options);}
 registerMobileSAM(options={}){this.technologyCore.registerMobileSAM(options);return this.technologyCore.status.mobileSAM;}
 registerDinoV2(options={}){this.technologyCore.registerDinoV2(options);return this.technologyCore.status.dinoV2;}
 runTechnology(name,args){return this.technologyCore.run(name,args);}
 checkLocalEngines(){return this.technologyCore.checkLocalEngines();}
 segmentReferenceImage(image,options={}){return this.technologyCore.run("mobileSAM",{image,...options});}
 runTechnologyPlan(steps,options={}){return this.technologyCore.runPlan(steps,options);}
 exportWorkingCopyBuffer(){if(!this.work)throw new Error("No hay clon de trabajo");return new Promise((resolve,reject)=>new GLTFExporter().parse(this.work,resolve,reject,{binary:true,animations:[...this.sourceAnimations,...this.cloneAnimations],onlyVisible:true}));}
 async runLocalEngineOnClone(engine,options={}){
  if(!this.work)throw new Error("Genera primero una copia editable");
  const buffer=await this.exportWorkingCopyBuffer(),glbBase64=bufferToBase64(buffer);
  const result=await this.technologyCore.run(engine,{glbBase64,profile:this.profile,landmarks:this.landmarks,options});
  if(result?.glbBase64){
   const parsed=await new GLTFLoader().parseAsync(base64ToBuffer(result.glbBase64),"");
   const replacement=parsed.scene;replacement.name="PROCEDURAL_CLONE_"+this.sourceFileName;replacement.userData={...this.work.userData,lastEngine:engine};
   this.scene.remove(this.work);disposeTree(this.work);this.work=replacement;this.cloneAnimations=parsed.animations||[];this.scene.add(this.work);
   if(this.cloneReport){this.cloneReport.lastGeometryEngine=engine;this.cloneReport.lastGeometryResult={...result,glbBase64:undefined};this.cloneReport.fidelity=fidelityReport(this.source,this.work);}
   return {...result,glbBase64:undefined,applied:true};
  }
  if(this.cloneReport)this.cloneReport.lastAnalysis={engine,...result};
  return result;
 }
 async runCloneTechnologyPlan(steps,{stopOnError=true,onStep=()=>{}}={}){
  const results=[],localEngines=new Set(["trimesh","quadriFlow","instantMeshes","rigify","xatlas"]);
  for(let index=0;index<steps.length;index++){
   const step=steps[index],technology=step.technology||step.name;
   try{const value=localEngines.has(technology)?await this.runLocalEngineOnClone(technology,step.options||{}):await this.technologyCore.run(technology,step.args||{});const result={index,technology,state:"completed",value};results.push(result);onStep(result);}
   catch(error){const result={index,technology,state:"failed",error:error.message,optional:!!step.optional};results.push(result);onStep(result);if(stopOnError&&!step.optional)break;}
  }
  return {completed:results.filter(x=>x.state==="completed").length,failed:results.filter(x=>x.state==="failed").length,results,complete:results.length===steps.length&&results.every(x=>x.state==="completed"||x.optional)};
 }
 solveIK(points,target,options={}){return this.technologyCore.solveFABRIK(points,target,options);}
 transferWeightsByHeat(geometry,seeds,options={}){return this.technologyCore.voxelHeatDiffusion(geometry,seeds,options);}
 async buildSurfaceAcceleration(mesh,options={}){return this.technologyCore.buildMeshBVH(mesh,options);}
 async optimizeCloneGLB(buffer,options={}){return this.technologyCore.optimizeGLB(buffer,options);}
 get technologyReport(){return this.technologyCore.report();}
 async importFile(file, companionFiles=[]){
  if(!file||!(/\.glb$/i.test(file.name)||/\.gltf$/i.test(file.name)||file.type.includes("gltf")))throw new Error("Selecciona un archivo GLB o GLTF válido");
  this.#clear();this.sourceFileName=file.name;const buffer=await file.arrayBuffer();this.sourceBuffer=buffer.slice(0);this.sourceHash=await hashBuffer(buffer);this.sourceUrl=URL.createObjectURL(new Blob([buffer],{type:file.name.toLowerCase().endsWith(".glb")?"model/gltf-binary":"model/gltf+json"}));
  const manager=new THREE.LoadingManager(),resourceMap=new Map();
  for(const companion of companionFiles){if(companion===file)continue;const url=URL.createObjectURL(companion);this.dependencyUrls.push(url);this.sourceDependencies.push({name:companion.name,size:companion.size,sha256:await hashBuffer(await companion.arrayBuffer())});resourceMap.set(companion.name,url);if(companion.webkitRelativePath)resourceMap.set(companion.webkitRelativePath,url);}
  manager.setURLModifier(url=>{if(/^(data:|blob:)/i.test(url))return url;let decoded=url;try{decoded=decodeURIComponent(url);}catch{}const pathOnly=decoded.replace(/^[a-z]+:\/\/[^/]+/i,""),clean=pathOnly.replace(/^\/+|^\.\//g,""),base=clean.split("/").pop(),resolved=resourceMap.get(clean)||resourceMap.get(base);if(resolved)return resolved;if(/^(https?:|\/\/)/i.test(url))return url;throw new Error("Falta un recurso externo del GLTF: "+clean+". Selecciona también ese BIN o textura.");});
  const activeLoader=new GLTFLoader(manager),parseData=file.name.toLowerCase().endsWith(".gltf")?await file.text():buffer;const gl=await activeLoader.parseAsync(parseData,"");this.source=gl.scene;this.source.name="SOURCE_IMMUTABLE_"+file.name;this.sourceAnimations=gl.animations||[];this.source.userData.sourceFile=file.name;this.source.userData.sourceHash=this.sourceHash;this.scene.add(this.source);
  const info=collect(this.source);this.profile=morphology(this.source,info);this.landmarks=makeLandmarks(this.source,this.profile);
  this.report={file:file.name,bytes:file.size,sha256:this.sourceHash,meshes:info.meshes.length,meshDetails:info.meshes.map((m,i)=>({index:i,name:m.name||"mesh_"+i,vertices:m.geometry?.attributes.position?.count||0,triangles:m.geometry?.index?.count?m.geometry.index.count/3:(m.geometry?.attributes.position?.count||0)/3,attributes:Object.keys(m.geometry?.attributes||{}),uvChannels:["uv","uv1","uv2","uv3"].filter(k=>!!m.geometry?.attributes?.[k]),skinned:m.isSkinnedMesh,morphTargets:m.geometry?.morphAttributes?.position?.length||0,materials:(Array.isArray(m.material)?m.material:[m.material]).filter(Boolean).map(x=>x.name||x.type)})),boneHierarchy:info.bones.map(b=>({name:b.name,parent:b.parent?.name||null,position:b.position.toArray().map(v=>+v.toFixed(4))})),vertices:info.meshes.reduce((n,m)=>n+(m.geometry?.attributes.position?.count||0),0),triangles:info.meshes.reduce((n,m)=>n+(m.geometry?.index?.count?m.geometry.index.count/3:(m.geometry?.attributes.position?.count||0)/3),0),bones:info.bones.length,skinnedMeshes:info.meshes.filter(m=>m.isSkinnedMesh).length,clips:this.sourceAnimations.map(c=>({name:c.name,duration:+c.duration.toFixed(3),tracks:c.tracks.length})),materials:materialProfile(info),textureCount:info.textures.length,dependencies:this.sourceDependencies.slice(),morphTargets:info.meshes.reduce((n,m)=>n+(m.geometry?.morphAttributes?.position?.length||0),0),profile:this.profile};
  this.dispatchEvent(new CustomEvent("imported",{detail:this.report}));return this.report;
 }
 async generate({useAI=false,autoRig=true}={}){
  if(!this.source)throw new Error("Primero importa un GLB/GLTF");if(this.busy)throw new Error("Ya hay un proceso en ejecución");this.busy=true;
  try{
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"clon",value:8,label:"Creando copia de trabajo"}}));
   if(this.work){this.scene.remove(this.work);disposeTree(this.work);this.work=null;}
   if(this.helpers?.parent){this.helpers.parent.remove(this.helpers);disposeTree(this.helpers);this.helpers=null;}
   this.work=cloneSkinned(this.source);cloneGeometries(this.work);cloneMaterials(this.work);this.work.name="PROCEDURAL_CLONE_"+this.source.name;
   this.work.userData={...this.source.userData,cloneOf:this.sourceHash,cloneMode:"hybrid-editable"};
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"anatomia",value:28,label:"Analizando anatomía y regiones"}}));
   const info=collect(this.work);this.profile=morphology(this.work,info);this.landmarks=makeLandmarks(this.work,this.profile);
   let ai=[];
   if(useAI&&this.aiAdapters.length){for(const adapter of this.aiAdapters){try{ai.push(await adapter.analyze({root:this.work,profile:this.profile,landmarks:this.landmarks,report:this.report}));}catch(e){ai.push({adapter:adapter.name,error:e.message});}}}
   if(useAI&&this.technologyCore.aiPipelines.has("dinoV2")){
    const visualTextures=[...new Set(info.materials.map(m=>m.map).filter(t=>t?.image))].slice(0,12);
    for(const texture of visualTextures){try{const features=await this.technologyCore.extractDinoV2Features(texture.image);ai.push({adapter:"DINOv2",texture: texture.name||texture.uuid,dims:features.dims,features:Array.from(features.data)});}catch(error){ai.push({adapter:"DINOv2",texture:texture.name||texture.uuid,error:error.message});}}
   }
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"rig",value:52,label:"Preservando o construyendo rig"}}));
   const rig=autoRig?createRig(this.work,this.landmarks,this.technologyCore):{added:false,reason:"Rig automático desactivado"};
   const jawRig=autoRig&&rig.preserved?augmentJawRig(this.work,this.landmarks):{added:false,reason:"Mandíbula incluida en el rig generado o rig automático desactivado"};
   const segmentation=segmentByLandmarks(this.work,this.landmarks),silhouettes=silhouetteDescriptor(this.work);
   this.cloneAnimations=proceduralClips(this.work,this.profile);
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"materiales",value:72,label:"Clonando materiales PBR y texturas"}}));
   this.helpers=addLandmarkHelpers(this.scene,this.work,this.landmarks);
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"validacion",value:90,label:"Validando clon y animaciones"}}));
   const out=collect(this.work),boneLandmarkMap=Object.fromEntries(this.landmarks.map(l=>[l.id,findBoneForLandmark({bones:out.bones},l)?.name||null])),fidelity=fidelityReport(this.source,this.work);this.cloneReport={sourceHash:this.sourceHash,profile:this.profile,technologies:this.technologyCore.report(),rig,jawRig,boneLandmarkMap,segmentation,silhouettes,fidelity,ai,meshes:out.meshes.length,bones:out.bones.length,materials:materialProfile(out),preservedClips:this.sourceAnimations.map(c=>c.name),generatedClips:this.cloneAnimations.map(c=>c.name),warnings:rig.reason?[rig.reason]:[]};
   this.undoStack=[];this.redoStack=[];this.scene.add(this.work);this.dispatchEvent(new CustomEvent("generated",{detail:this.cloneReport}));
   this.dispatchEvent(new CustomEvent("progress",{detail:{stage:"done",value:100,label:"Clon de trabajo creado"}}));return this.cloneReport;
  }finally{this.busy=false;}
 }
 setLandmark(id,position){const lm=this.landmarks.find(x=>x.id===id);if(!lm)throw new Error("Landmark inexistente");this.undoStack.push({type:"landmark",id,position:[...lm.position]});this.redoStack=[];lm.position=[...position];if(this.helpers){const h=this.helpers.children.find(x=>x.userData.landmarkId===id);if(h)h.position.fromArray(position);}syncRigLandmark(this.work,lm);this.dispatchEvent(new CustomEvent("landmark",{detail:lm}));}
 setLandmarkParent(id,parent){const lm=this.landmarks.find(x=>x.id===id);if(!lm)throw new Error("Landmark inexistente");if(id===parent)throw new Error("Un hueso no puede ser su propio padre");this.undoStack.push({type:"parent",id,parent:lm.parent});this.redoStack=[];lm.parent=parent;reparentRigLandmark(this.work,lm,parent||"root");this.dispatchEvent(new CustomEvent("landmark",{detail:lm}));}
 removeLandmark(id){const lm=this.landmarks.find(x=>x.id===id);if(!lm||!lm.custom)throw new Error("Solo se pueden eliminar puntos personalizados");this.undoStack.push({type:"remove",landmark:{...lm}});this.redoStack=[];removeCustomRigBone(this.work,lm);this.landmarks=this.landmarks.filter(x=>x.id!==id);removeHelperMarker(this.helpers,id);}
 addLandmark(label,position,parent="root"){const id="custom_"+Date.now().toString(36);const lm={id,label,region:"custom",position:[...position],parent,custom:true};this.undoStack.push({type:"add",id});this.landmarks.push(lm);addCustomRigBone(this.work,lm);if(this.helpers){const m=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({color:0xff8c42,depthTest:false}));m.position.fromArray(position);m.scale.setScalar(.025);m.userData.landmarkId=id;this.helpers.add(m);}return lm;}
 undo(){const a=this.undoStack.pop();if(!a)return false;const lm=this.landmarks.find(x=>x.id===a.id);if(a.type==="landmark"&&lm){this.redoStack.push({type:"landmark",id:a.id,position:[...lm.position]});lm.position=a.position;this.helpers?.children.find(x=>x.userData.landmarkId===a.id)?.position.fromArray(a.position);syncRigLandmark(this.work,lm);}else if(a.type==="parent"&&lm){this.redoStack.push({type:"parent",id:a.id,parent:lm.parent});lm.parent=a.parent;reparentRigLandmark(this.work,lm,a.parent||"root");}else if(a.type==="add"){this.redoStack.push({type:"restore",landmark:lm});removeCustomRigBone(this.work,lm);this.landmarks=this.landmarks.filter(x=>x.id!==a.id);this.helpers?.children.filter(x=>x.userData.landmarkId===a.id).forEach(x=>this.helpers.remove(x));}else if(a.type==="remove"){this.redoStack.push({type:"remove",landmark:a.landmark});this.landmarks.push(a.landmark);addCustomRigBone(this.work,a.landmark);if(this.helpers){const m=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({color:0xff8c42,depthTest:false}));m.position.fromArray(a.landmark.position);m.scale.setScalar(.025);m.userData.landmarkId=a.landmark.id;this.helpers.add(m);}}return true;}
 redo(){const a=this.redoStack.pop();if(!a)return false;if(a.type==="landmark"){const lm=this.landmarks.find(x=>x.id===a.id);if(lm){this.undoStack.push({type:"landmark",id:a.id,position:[...lm.position]});lm.position=a.position;this.helpers?.children.find(x=>x.userData.landmarkId===a.id)?.position.fromArray(a.position);syncRigLandmark(this.work,lm);}}else if(a.type==="parent"){const lm=this.landmarks.find(x=>x.id===a.id);if(lm){this.undoStack.push({type:"parent",id:a.id,parent:lm.parent});lm.parent=a.parent;reparentRigLandmark(this.work,lm,a.parent||"root");}}else if(a.type==="restore"&&a.landmark){this.landmarks.push(a.landmark);addCustomRigBone(this.work,a.landmark);if(this.helpers){const m=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({color:0xff8c42,depthTest:false}));m.position.fromArray(a.landmark.position);m.scale.setScalar(.025);m.userData.landmarkId=a.landmark.id;this.helpers.add(m);}}else if(a.type==="remove"){this.undoStack.push({type:"remove",landmark:a.landmark});removeCustomRigBone(this.work,a.landmark);this.landmarks=this.landmarks.filter(x=>x.id!==a.landmark.id);}return true;}
 resetToSource(){if(this.work){this.scene.remove(this.work);disposeTree(this.work);this.work=null;}if(this.helpers?.parent){this.helpers.parent.remove(this.helpers);disposeTree(this.helpers);}this.helpers=null;this.cloneReport=null;}
 exportSource(){if(!this.sourceBuffer)throw new Error("No hay archivo fuente importado");const blob=new Blob([this.sourceBuffer],{type:this.sourceFileName?.toLowerCase().endsWith(".glb")?"model/gltf-binary":"model/gltf+json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=this.sourceFileName||"original.glb";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return this.sourceHash;}
 exportClone({optimize=true}={}){if(!this.work)throw new Error("No hay clon generado");return new Promise((resolve,reject)=>{const exporter=new GLTFExporter();exporter.parse(this.work,async result=>{let output=result,optimizationError=null;if(optimize){try{output=await this.technologyCore.optimizeGLB(result,{meshopt:true});}catch(error){optimizationError=error.message;this.technologyCore.status.meshoptimizer={state:"failed",error:optimizationError};}}const blob=new Blob([output],{type:"model/gltf-binary"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="dinosaurio_clon_procedural.glb";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);if(this.cloneReport)this.cloneReport.export={optimized:!!optimize&&!optimizationError,optimizationError,bytes:blob.size,meshopt:this.technologyCore.status.meshoptimizer?.state||"disabled"};resolve(this.cloneReport);},reject,{binary:true,animations:[...this.sourceAnimations,...this.cloneAnimations],onlyVisible:true});});}
 #clear(){if(this.work){this.scene.remove(this.work);disposeTree(this.work);}if(this.helpers?.parent){this.helpers.parent.remove(this.helpers);disposeTree(this.helpers);}if(this.source){if(this.source.parent)this.source.parent.remove(this.source);disposeTree(this.source);}if(this.sourceUrl)URL.revokeObjectURL(this.sourceUrl);for(const u of this.dependencyUrls||[])URL.revokeObjectURL(u);this.dependencyUrls=[];this.sourceDependencies=[];this.sourceBuffer=null;this.sourceHash=null;this.sourceFileName=null;this.sourceAnimations=[];this.cloneAnimations=[];this.profile=null;this.landmarks=[];this.source=null;this.work=null;this.helpers=null;this.report=null;this.cloneReport=null;this.undoStack=[];this.redoStack=[];}
 get sourceMetadata(){return this.report;}
 get cloneMetadata(){return this.cloneReport;}
}
