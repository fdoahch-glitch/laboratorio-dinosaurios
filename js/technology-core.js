// Núcleo de tecnologías del clonador. Sin servicios externos automáticos ni alteración de la fuente.
// Los motores/modelos pesados se cargan bajo demanda; los algoritmos locales funcionan en CPU.
import * as THREE from "../vendor/three/three.js";

export const TECHNOLOGY_MANIFEST = Object.freeze({
  onnxRuntimeWeb:{id:"onnxRuntimeWeb",kind:"runtime",license:"MIT",mode:"browser-wasm-cpu",requires:"modelo ONNX compatible"},
  mobileSAM:{id:"mobileSAM",kind:"ai-model",license:"Apache-2.0",mode:"onnx-adapter",requires:"pesos ONNX públicos, descargados y verificados por SHA-256"},
  meshBVH:{id:"meshBVH",kind:"geometry",license:"MIT",mode:"browser",requires:"three-mesh-bvh compatible con Three.js r170"},
  trimesh:{id:"trimesh",kind:"geometry",license:"MIT",mode:"local-python",requires:"servicio local + trimesh"},
  quadriFlow:{id:"quadriFlow",kind:"retopology",license:"MIT",mode:"local-engine",requires:"binario QuadriFlow"},
  instantMeshes:{id:"instantMeshes",kind:"retopology",license:"BSD-3-Clause",mode:"local-engine",requires:"binario Instant Meshes"},
  rigify:{id:"rigify",kind:"rigging",license:"GPL-2.0-or-later",mode:"blender-local",requires:"Blender + Rigify; plantillas dinosaurio"},
  voxelHeatDiffusion:{id:"voxelHeatDiffusion",kind:"skinning",license:"MIT",mode:"browser-cpu",requires:"malla y articulaciones"},
  xatlas:{id:"xatlas",kind:"uv",license:"MIT",mode:"local-engine-or-wasm",requires:"xatlas WASM o servicio local"},
  gltfTransform:{id:"gltfTransform",kind:"gltf",license:"MIT",mode:"browser",requires:"glTF Transform WebIO"},
  fabrikIK:{id:"fabrikIK",kind:"animation",license:"MIT",mode:"browser-cpu",requires:"cadena de huesos"},
  dinoV2:{id:"dinoV2",kind:"ai-model",license:"Apache-2.0",mode:"transformersjs-onnx",requires:"DINOv2 Small cuantizado q4"}
});
export const SUPPORT_TECHNOLOGIES = Object.freeze({
  meshoptimizer:{id:"meshoptimizer",kind:"optimization",license:"MIT",mode:"browser-wasm",requires:"MeshoptEncoder/Decoder WASM"}
});

const CDN = Object.freeze({
  ort:"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/ort.min.mjs",
  bvh:"https://esm.sh/three-mesh-bvh@0.7.8?bundle",
  meshopt:"https://esm.sh/meshoptimizer@1.3.0?bundle",
  gltfCore:"https://esm.sh/@gltf-transform/core@4.1.1?bundle",
  gltfFunctions:"https://esm.sh/@gltf-transform/functions@4.1.1?bundle",
  gltfExtensions:"https://esm.sh/@gltf-transform/extensions@4.1.1?bundle",
  transformersJs:"https://esm.sh/@huggingface/transformers@3.8.1?bundle"
});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const v3=p=>new THREE.Vector3(p.x,p.y,p.z);
const jsonSafe=x=>JSON.parse(JSON.stringify(x));

export class DinoTechnologyCore {
  constructor(three=THREE,{serviceURL="http://127.0.0.1:8765"}={}) {
    this.THREE=three; this.serviceURL=serviceURL.replace(/\/$/,"");
    this.modules=new Map(); this.models=new Map(); this.adapters=new Map(); this.aiPipelines=new Map();
    this.status=Object.fromEntries([...Object.entries(TECHNOLOGY_MANIFEST),...Object.entries(SUPPORT_TECHNOLOGIES)].map(([k,v])=>[k,{state:"available-on-demand",detail:v.requires}]));
    this.registerBuiltins();
  }
  registerBuiltins(){
    this.adapters.set("onnxRuntimeWeb",{run:({model,feeds})=>this.runONNX(model,feeds)});
    this.adapters.set("mobileSAM",{run:async({imageTensor,promptTensors,encoder="mobileSamEncoder",decoder="mobileSamDecoder",decodePrompts})=>{
      const enc=await this.runONNX(encoder,imageTensor),out=await this.runONNX(decoder,{...enc,...promptTensors});
      return typeof decodePrompts==="function"?decodePrompts(out):out;
    }});
    this.adapters.set("dinoV2",{run:async({feeds,model="dinoV2",outputName})=>{
      const out=await this.runONNX(model,feeds),key=outputName||Object.keys(out)[0];return out[key];
    }});
    this.adapters.set("meshBVH",{run:({mesh,options})=>this.buildMeshBVH(mesh,options)});
    this.adapters.set("trimesh",{run:({glbBase64})=>this.analyzeWithTrimesh(glbBase64)});
    this.adapters.set("quadriFlow",{run:({glbBase64,options})=>this.remeshQuadriFlow(glbBase64,options)});
    this.adapters.set("instantMeshes",{run:({glbBase64,options})=>this.remeshInstantMeshes(glbBase64,options)});
    this.adapters.set("rigify",{run:({glbBase64,profile,options})=>this.rigifyDinosaur(glbBase64,profile,options)});
    this.adapters.set("voxelHeatDiffusion",{run:({geometry,seeds,options})=>this.voxelHeatDiffusion(geometry,seeds,options)});
    this.adapters.set("xatlas",{run:({glbBase64,options})=>this.unwrapXAtlas(glbBase64,options)});
    this.adapters.set("gltfTransform",{run:({buffer,options})=>this.optimizeGLB(buffer,options)});
    this.adapters.set("meshoptimizer",{run:({buffer,options})=>this.optimizeGLB(buffer,{...options,meshopt:true})});
    this.adapters.set("fabrikIK",{run:({points,target,options})=>this.solveFABRIK(points,target,options)});
  }
  manifest(){return jsonSafe(TECHNOLOGY_MANIFEST);}
  report(){return jsonSafe(this.status);}
  async load(name){
    if(this.modules.has(name))return this.modules.get(name);
    const urls={onnxRuntimeWeb:CDN.ort,meshBVH:CDN.bvh,meshoptimizer:CDN.meshopt,gltfTransformCore:CDN.gltfCore,gltfTransformFunctions:CDN.gltfFunctions,gltfExtensions:CDN.gltfExtensions,transformersJs:CDN.transformersJs};
    const url=urls[name]; if(!url)throw new Error("No existe un módulo web cargable para "+name);
    const mod=await import(url);this.modules.set(name,mod);
    if(name==="onnxRuntimeWeb"&&mod.env?.wasm)mod.env.wasm.wasmPaths="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
    this.status[name==="onnxRuntimeWeb"?"onnxRuntimeWeb":name]={state:"loaded",url};
    return mod;
  }
  async loadDinoV2({model="onnx-community/dinov2-small",dtype="q4",device="wasm",progress_callback}={}){
    const transformers=await this.load("transformersJs");
    const pipe=await transformers.pipeline("image-feature-extraction",model,{dtype,device,progress_callback});
    this.aiPipelines.set("dinoV2",pipe);
    this.status.dinoV2={state:"model-loaded",model,dtype,device,runtime:"Transformers.js + ONNX Runtime Web",note:"Los pesos se descargan una vez y quedan en caché del navegador cuando está disponible."};
    this.adapters.set("dinoV2",{run:({image,options={}})=>this.extractDinoV2Features(image,options)});
    return this.status.dinoV2;
  }
  async extractDinoV2Features(image,options={pooling:"mean",normalize:true}){
    const pipe=this.aiPipelines.get("dinoV2");if(!pipe)throw new Error("Carga primero DINOv2 con loadDinoV2()");
    const output=await pipe(image,options),dims=output?.dims||[],data=output?.data;
    if(!data?.length)return output;
    if(dims.length===3&&dims[0]===1){
      const tokens=dims[1],channels=dims[2],start=tokens>1?1:0,count=tokens-start,pooled=new Float32Array(channels);
      for(let t=start;t<tokens;t++)for(let ch=0;ch<channels;ch++)pooled[ch]+=data[t*channels+ch]/count;
      if(options.normalize!==false){let norm=0;for(const value of pooled)norm+=value*value;norm=Math.sqrt(norm)||1;for(let i=0;i<pooled.length;i++)pooled[i]/=norm;}
      return {data:pooled,dims:[1,channels],type:"float32",pooling:"mean-patch-tokens",normalized:options.normalize!==false};
    }
    return output;
  }
  async loadONNXModel(name,fileOrURL,{executionProviders=["wasm"],graphOptimizationLevel="all"}={}){
    const ort=await this.load("onnxRuntimeWeb");
    const source=typeof fileOrURL==="string"?fileOrURL:(fileOrURL instanceof ArrayBuffer||ArrayBuffer.isView(fileOrURL))?fileOrURL:await fileOrURL.arrayBuffer();
    const session=await ort.InferenceSession.create(source,{executionProviders,graphOptimizationLevel});
    this.models.set(name,session);this.status[name]={state:"model-loaded",inputs:session.inputNames,outputs:session.outputNames,providers:executionProviders};
    return {name,inputs:session.inputNames,outputs:session.outputNames};
  }
  async runONNX(name,feeds){
    const session=this.models.get(name);if(!session)throw new Error("Carga primero el modelo ONNX: "+name);
    const ort=await this.load("onnxRuntimeWeb");const tensors={};
    for(const [key,value] of Object.entries(feeds)){
      tensors[key]=value instanceof ort.Tensor?value:new ort.Tensor(value.type||"float32",value.data,value.dims);
    }
    return session.run(tensors);
  }
  async loadMobileSAM({encoderURL="https://huggingface.co/t9749/mobilesam-onnx/resolve/main/mobile_sam_image_encoder.onnx",decoderURL="https://huggingface.co/t9749/mobilesam-onnx/resolve/main/sam_mask_decoder_single.onnx"}={}){
    const expected={mobileSamEncoder:"580f5fb648ea1062c0aabc26217aed56921985f03f0cbbd852bba81d760cc749",mobileSamDecoder:"93915fc7c993ab9d59ab8c9ccd3bce37f7509c81ab4150a74abd4d2abbd8570d"};
    for(const [name,url] of [["mobileSamEncoder",encoderURL],["mobileSamDecoder",decoderURL]]){
      if(this.models.has(name))continue;
      const response=await fetch(url);if(!response.ok)throw new Error("No se pudo descargar "+name+": HTTP "+response.status);
      const buffer=await response.arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",buffer))].map(x=>x.toString(16).padStart(2,"0")).join("");
      if(expected[name]&&hash!==expected[name])throw new Error("SHA-256 incorrecto para "+name+"; se rechazó el modelo");
      await this.loadONNXModel(name,buffer,{executionProviders:["wasm"]});
    }
    this.status.mobileSAM={state:"model-loaded",models:["mobileSamEncoder","mobileSamDecoder"],runtime:"ONNX Runtime Web WASM CPU",license:"Apache-2.0",note:"Pesos verificados por SHA-256; segmentación por puntos positivos/negativos en imágenes de referencia."};
    this.registerMobileSAM();
    return this.status.mobileSAM;
  }
  async segmentImageWithMobileSAM(image,{points=[],negativePoints=[],threshold=0}={}){
    if(!this.models.has("mobileSamEncoder")||!this.models.has("mobileSamDecoder"))throw new Error("Carga primero MobileSAM con loadMobileSAM()");
    if(!Array.isArray(points)||!points.length)throw new Error("MobileSAM necesita al menos un punto positivo sobre el objeto");
    let source=image;if(typeof source==="string"){const r=await fetch(source);if(!r.ok)throw new Error("No se pudo abrir la imagen: HTTP "+r.status);source=await r.blob();}
    const bitmap=await createImageBitmap(source),origWidth=bitmap.width,origHeight=bitmap.height,scale=1024/Math.max(origWidth,origHeight);
    const width=Math.max(1,Math.round(origWidth*scale)),height=Math.max(1,Math.round(origHeight*scale));
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(bitmap,0,0,width,height);bitmap.close?.();
    const pixels=ctx.getImageData(0,0,width,height).data,rgb=new Float32Array(width*height*3);
    for(let src=0,dst=0;dst<width*height*4;src+=4,dst+=3){rgb[dst]=pixels[src];rgb[dst+1]=pixels[src+1];rgb[dst+2]=pixels[src+2];}
    const encSession=this.models.get("mobileSamEncoder"),decSession=this.models.get("mobileSamDecoder");
    const enc=await this.runONNX("mobileSamEncoder",{[encSession.inputNames[0]]:{type:"float32",data:rgb,dims:[height,width,3]}});
    const allPoints=[...points.map(p=>({x:p.x,y:p.y,label:1})),...negativePoints.map(p=>({x:p.x,y:p.y,label:0}))];
    const coords=new Float32Array(allPoints.length*2),labels=new Float32Array(allPoints.length);
    allPoints.forEach((p,i)=>{coords[i*2]=p.x*scale;coords[i*2+1]=p.y*scale;labels[i]=p.label;});
    const decoderFeeds={
      image_embeddings:{type:"float32",data:enc[encSession.outputNames[0]].data,dims:enc[encSession.outputNames[0]].dims},
      point_coords:{type:"float32",data:coords,dims:[1,allPoints.length,2]},
      point_labels:{type:"float32",data:labels,dims:[1,allPoints.length]},
      mask_input:{type:"float32",data:new Float32Array(256*256),dims:[1,1,256,256]},
      has_mask_input:{type:"float32",data:new Float32Array([0]),dims:[1]},
      orig_im_size:{type:"float32",data:new Float32Array([origHeight,origWidth]),dims:[2]}
    };
    const decoded=await this.runONNX("mobileSamDecoder",decoderFeeds),maskTensor=decoded.masks||decoded[decSession.outputNames[0]],scoreTensor=decoded.iou_predictions;
    if(!maskTensor?.data)throw new Error("El decodificador MobileSAM no devolvió una máscara compatible");
    const dims=maskTensor.dims,maskCount=dims.length>=4?(dims[1]||1):1,pixelsPerMask=origWidth*origHeight;
    let best=0;if(scoreTensor?.data?.length>1)for(let i=1;i<Math.min(maskCount,scoreTensor.data.length);i++)if(scoreTensor.data[i]>scoreTensor.data[best])best=i;
    const start=best*pixelsPerMask,logits=maskTensor.data.slice(start,start+pixelsPerMask),mask=new Uint8Array(logits.length);
    let minX=origWidth,minY=origHeight,maxX=-1,maxY=-1;
    for(let i=0;i<logits.length;i++)if(logits[i]>threshold){mask[i]=255;const x=i%origWidth,y=Math.floor(i/origWidth);if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}
    return {mask,width:origWidth,height:origHeight,bbox:maxX<0?null:[minX,minY,maxX,maxY],score:scoreTensor?.data?.[best]??null,threshold,method:"MobileSAM ONNX prompt segmentation"};
  }
  registerMobileSAM({encoder="mobileSamEncoder",decoder="mobileSamDecoder",decodePrompts}={}){
    this.adapters.set("mobileSAM",{run:async args=>{
      if(args.image)return this.segmentImageWithMobileSAM(args.image,args);
      const enc=await this.runONNX(encoder,args.imageTensor),out=await this.runONNX(decoder,{...enc,...args.promptTensors});
      return typeof decodePrompts==="function"?decodePrompts(out):out;
    }});
    this.status.mobileSAM={...this.status.mobileSAM,state:this.models.has(encoder)&&this.models.has(decoder)?"model-loaded":"adapter-ready",models:[encoder,decoder],note:"Segmentación de imágenes por prompts; no opera directamente sobre mallas 3D."};
  }
  registerDinoV2({model="dinoV2",outputName=null}={}){
    this.adapters.set("dinoV2",{run:async feeds=>{
      const out=await this.runONNX(model,feeds);const key=outputName||Object.keys(out)[0];return out[key];
    }});
    this.status.dinoV2={state:"adapter-ready",model,note:"requiere pesos DINOv2 ONNX; devuelve descriptores visuales, no clasificación taxonómica automática"};
  }
  async buildMeshBVH(mesh,{maxLeafSize=10}={}){
    if(!mesh?.isMesh||!mesh.geometry)throw new Error("Selecciona una malla válida");
    const mod=await this.load("meshBVH");
    if(typeof mod.MeshBVH!=="function")throw new Error("La versión cargada no expone MeshBVH");
    mesh.geometry.boundsTree?.dispose?.();
    mesh.geometry.boundsTree=new mod.MeshBVH(mesh.geometry,{maxLeafSize});
    if(typeof mod.acceleratedRaycast==="function")mesh.raycast=mod.acceleratedRaycast;
    this.status.meshBVH={state:"active",mesh:mesh.name||mesh.uuid,triangles:mesh.geometry.index?mesh.geometry.index.count/3:mesh.geometry.attributes.position.count/3};
    return mesh.geometry.boundsTree;
  }
  async optimizeGLB(buffer,{preserveNamed=true,meshopt=true}={}){
    const core=await this.load("gltfTransformCore"),fn=await this.load("gltfTransformFunctions"),ext=await this.load("gltfExtensions");
    const encoderModule=meshopt?await this.load("meshoptimizer"):null;
    const io=new core.WebIO().registerExtensions([ext.MeshoptCompression]);
    if(encoderModule){await encoderModule.MeshoptEncoder.ready;await encoderModule.MeshoptDecoder.ready;io.registerDependencies({"meshopt.decoder":encoderModule.MeshoptDecoder,"meshopt.encoder":encoderModule.MeshoptEncoder});}
    const doc=await io.readBinary(new Uint8Array(buffer));
    if(meshopt){if(typeof fn.meshopt!=="function")throw new Error("glTF Transform no expone la transformación meshopt");await doc.transform(fn.meshopt({encoder:encoderModule.MeshoptEncoder,level:"medium"}));this.status.meshoptimizer={state:"applied-to-export-copy",detail:"Compresión Meshopt aplicada a la copia de exportación"};}
    if(fn.dedup)await doc.transform(fn.dedup());
    if(fn.prune)await doc.transform(fn.prune({keepAttributes:true,keepLeaves:true}));
    if(preserveNamed&&fn.keepUniqueNames)await doc.transform(fn.keepUniqueNames());
    const out=await io.writeBinary(doc);return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
  }
  async checkLocalEngines(){
    try{
      const response=await fetch(this.serviceURL+"/health");if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      for(const [name,info] of Object.entries(data.engines||{}))this.status[name]={state:info.available?"ready":"dependency-missing",...info};
      this.status.localService={state:"connected",url:this.serviceURL};
      return data;
    }catch(error){
      this.status.localService={state:"offline",url:this.serviceURL,error:error.message};
      for(const name of ["trimesh","quadriFlow","instantMeshes","rigify","xatlas"])if(this.status[name]?.state!=="ready")this.status[name]={state:"service-offline",detail:"Inicia tools/start_technology_service.bat"};
      throw error;
    }
  }
  async localEngine(engine,operation,payload,{timeout=120000}={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetch(this.serviceURL+"/api/"+engine+"/"+operation,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
      if(!response.ok)throw new Error(engine+" "+operation+": "+response.status+" "+(await response.text()).slice(0,400));
      return await response.json();
    }catch(e){if(e.name==="AbortError")throw new Error("Tiempo agotado en "+engine+"/"+operation);throw new Error("Motor local "+engine+" no disponible: "+e.message);}
    finally{clearTimeout(timer);}
  }
  async analyzeWithTrimesh(glbBase64){return this.localEngine("trimesh","analyze",{glbBase64});}
  async remeshQuadriFlow(glbBase64,options={}){return this.localEngine("quadriFlow","remesh",{glbBase64,options});}
  async remeshInstantMeshes(glbBase64,options={}){return this.localEngine("instantMeshes","remesh",{glbBase64,options});}
  async unwrapXAtlas(glbBase64,options={}){return this.localEngine("xatlas","unwrap",{glbBase64,options});}
  async rigifyDinosaur(glbBase64,profile,options={}){return this.localEngine("rigify","rig",{glbBase64,profile,options});}
  voxelHeatDiffusion(geometry,seeds,{iterations=48,heat=0.92,maxInfluences=4}={}){
    const pos=geometry?.attributes?.position,index=geometry?.index;
    if(!pos||!seeds?.length)throw new Error("Se requieren vértices y semillas de articulaciones");
    const count=pos.count,adj=Array.from({length:count},()=>new Set());
    if(index){const a=index.array;for(let i=0;i<a.length;i+=3){const tri=[a[i],a[i+1],a[i+2]];for(let e=0;e<3;e++){const u=tri[e],w=tri[(e+1)%3];adj[u].add(w);adj[w].add(u);}}}
    else for(let i=0;i+2<count;i+=3){for(let e=0;e<3;e++){const u=i+e,w=i+(e+1)%3;adj[u].add(w);adj[w].add(u);}}
    const values=seeds.map(seed=>{const field=new Float32Array(count);const source=new THREE.Vector3(...seed.position);let nearest=-1,dist=Infinity;const p=new THREE.Vector3();for(let i=0;i<count;i++){p.fromBufferAttribute(pos,i);const d=p.distanceToSquared(source);if(d<dist){dist=d;nearest=i;}}if(nearest>=0)field[nearest]=1;
      const next=new Float32Array(count);for(let it=0;it<iterations;it++){for(let i=0;i<count;i++){const ns=adj[i];if(!ns.size){next[i]=field[i];continue;}let sum=0;for(const j of ns)sum+=field[j];next[i]=Math.max(field[i],heat*sum/ns.size);}field.set(next);}return {id:seed.id,field};});
    const indices=new Uint16Array(count*maxInfluences),weights=new Float32Array(count*maxInfluences);
    for(let i=0;i<count;i++){const ranked=values.map((x,k)=>({k,w:x.field[i]})).sort((a,b)=>b.w-a.w).slice(0,maxInfluences);let total=ranked.reduce((s,x)=>s+x.w,0);if(total<=1e-8){ranked.length=0;ranked.push({k:0,w:1});total=1;}ranked.forEach((x,j)=>{indices[i*maxInfluences+j]=x.k;weights[i*maxInfluences+j]=x.w/total;});}
    return {skinIndex:indices,skinWeight:weights,joints:seeds.map(x=>x.id),method:"diffusion de calor sobre grafo de vértices",iterations};
  }
  solveFABRIK(points,target,{iterations=24,tolerance=1e-4}={}){
    if(!Array.isArray(points)||points.length<2)throw new Error("FABRIK necesita una cadena de al menos dos puntos");
    const p=points.map(x=>new THREE.Vector3(...x)),goal=new THREE.Vector3(...target),lengths=p.slice(1).map((x,i)=>x.distanceTo(p[i])),total=lengths.reduce((a,b)=>a+b,0),root=p[0].clone();
    if(goal.distanceTo(root)>=total){const dir=goal.clone().sub(root).normalize();for(let i=1;i<p.length;i++)p[i]=p[i-1].clone().addScaledVector(dir,lengths[i-1]);}
    else for(let it=0;it<iterations&&p[p.length-1].distanceTo(goal)>tolerance;it++){
      p[p.length-1].copy(goal);for(let i=p.length-2;i>=0;i--){const d=p[i].clone().sub(p[i+1]).normalize();p[i].copy(p[i+1]).addScaledVector(d,lengths[i]);}
      p[0].copy(root);for(let i=1;i<p.length;i++){const d=p[i].clone().sub(p[i-1]).normalize();p[i].copy(p[i-1]).addScaledVector(d,lengths[i-1]);}
    }
    return {points:p.map(x=>x.toArray()),converged:p[p.length-1].distanceTo(goal)<=tolerance,error:p[p.length-1].distanceTo(goal),iterations};
  }
  async run(name,args){const adapter=this.adapters.get(name);if(!adapter)throw new Error("Tecnología no configurada: "+name);return adapter.run(args);}
  async runPlan(steps,{stopOnError=true,onStep=()=>{}}={}){
    if(!Array.isArray(steps)||!steps.length)throw new Error("El plan tecnológico debe contener al menos un paso");
    const results=[];
    for(let index=0;index<steps.length;index++){
      const step=steps[index],name=step.technology||step.name;
      try{const value=await this.run(name,step.args||{});const result={index,technology:name,state:"completed",value};results.push(result);onStep(result);}
      catch(error){const result={index,technology:name,state:"failed",error:error.message,optional:!!step.optional};results.push(result);onStep(result);if(stopOnError&&!step.optional)break;}
    }
    return {completed:results.filter(x=>x.state==="completed").length,failed:results.filter(x=>x.state==="failed").length,results,complete:results.length===steps.length&&results.every(x=>x.state==="completed"||x.optional)};
  }
  dispose(){for(const s of this.models.values())s.release?.();this.models.clear();this.modules.clear();}
}

export function createDinoTechnologyCore(options){return new DinoTechnologyCore(THREE,options);}
