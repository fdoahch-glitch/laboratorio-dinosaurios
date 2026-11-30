// Motor procedural de dinosaurios (three.js): torso+cuello+cola continuo, patas, cabeza con mandíbula, esqueleto y animaciones.
// Basado en el "Laboratorio procedural de dinosaurios" del usuario; sin textura de referencia embebida.
import * as THREE from "../vendor/three/three.js";
import * as BGU from "../vendor/three/utils/BufferGeometryUtils.js";
import {ConvexGeometry} from "../vendor/three/geometries/ConvexGeometry.js";
import {MeshSurfaceSampler} from "../vendor/three/math/MeshSurfaceSampler.js";
export {THREE};
const V3=THREE.Vector3,PI=Math.PI,TAU=PI*2;
export const MOB=typeof navigator!=="undefined"&&/Android|iPhone|iPad/i.test(navigator.userAgent);
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},G=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
function KV(K,x){if(x<=K[0][0])return K[0].slice(1);for(let i=1;i<K.length;i++)if(x<=K[i][0]){const a=K[i-1],b=K[i],u=sm(0,1,(x-a[0])/((b[0]-a[0])||1));return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u)}return K[K.length-1].slice(1)}
// ---------- parámetros y especies ----------
export const DEF0={L:2,neck:1.9,tail:2.9,rise:.75,neckT:.22,H:.62,W:.58,leg:1.1,thick:1,head:.5,snout:.6,biped:0,arm:1,teeth:.3,musc:.5,horns:0,spikes:0,plates:0,claws:.5,sickle:0,tailDrop:.3,stripes:0,scale:1,detail:MOB?.8:1,style:0,res:MOB?256:512,rough:1,nrm:1.2,seed:7,hdrop:0,c5:"#2a2118",c1:"#b99a67",c2:"#e3d3a8",c3:"#7a5b3a",c4:"#d9a521"};
export const SP={
 // --- los 5 dinosaurios chilenos (punto de partida; se afinan contra los GLB de Huellas) ---
 "Gonkoken":{L:1.9,neck:.6,tail:2.2,rise:.35,neckT:.45,H:.6,W:.45,leg:1,thick:.9,head:.7,snout:1,biped:1,arm:.6,teeth:0,musc:.5,claws:.25,tailDrop:.1,stripes:6,scale:.9,c1:"#7aa35a",c2:"#e9deb0",c3:"#3f6b3a",c4:"#f0b429",c5:"#3a2a1c"},
 "Atacama Titán":{L:2,neck:1.9,tail:2.9,rise:.75,neckT:.24,leg:1.15,thick:1.1,head:.42,snout:.45,teeth:.25,musc:.7,claws:.3,stripes:36,scale:.8,hdrop:.4,c1:"#dca45a",c2:"#e6d5a9",c3:"#7c3f22",c4:"#c8a030",c5:"#eadcc0"},
 "Stegourus":{L:1.5,neck:.35,tail:1.5,rise:0,neckT:.7,H:.5,W:.6,leg:.55,thick:1.1,head:.35,snout:.6,teeth:.1,plates:12,tailDrop:.1,scale:1,c1:"#6a7f4b",c2:"#cfc48d",c3:"#b8452a",c4:"#ddb020"},
 "Chilesaurio":{L:1.5,neck:1.2,tail:2,rise:.55,neckT:.3,H:.4,W:.35,leg:1.1,thick:.7,head:.35,snout:.5,biped:1,arm:.8,teeth:.1,musc:.5,claws:.9,tailDrop:0,stripes:8,scale:.7,c1:"#8a9a5b",c2:"#efe3b5",c3:"#4a5a2c",c4:"#e8b020"},
 "Arackar":{L:2.1,neck:1.7,tail:2.5,rise:.7,neckT:.26,leg:1.15,thick:1.15,head:.4,snout:.5,teeth:.2,musc:.7,claws:.3,stripes:20,scale:.85,hdrop:.45,c1:"#e8a04a",c2:"#f0e2b8",c3:"#8a4a24",c4:"#d9a521",c5:"#eadcc0"},
 // --- especies del laboratorio original ---
 "T-Rex":{L:2.6,neck:.9,tail:3.1,rise:.5,neckT:.6,H:.75,W:.6,leg:1.35,thick:1.25,head:1.1,snout:.85,biped:1,arm:.35,teeth:1,musc:.9,claws:.6,tailDrop:0,stripes:3,style:1,scale:.8,c1:"#6d6c3b",c2:"#d4c892",c3:"#3b3920",c4:"#e0a21a"},
 "Velociraptor":{L:1.3,neck:.7,tail:1.9,rise:.45,neckT:.4,H:.3,W:.22,leg:1,thick:.55,head:.55,snout:1,biped:1,arm:.7,teeth:.8,musc:.5,claws:1,sickle:1,tailDrop:0,stripes:9,style:2,scale:.5,c1:"#a4562b",c2:"#ecd6a6",c3:"#2b1a12",c4:"#ffcc00"},
 "Cornudo":{L:2.8,neck:.35,tail:1.4,rise:.1,neckT:1,H:.7,W:.75,leg:.8,thick:1.35,head:1.25,snout:.45,teeth:.25,musc:.8,horns:3,claws:.4,tailDrop:.35,scale:1.4,c1:"#7d8a5c",c2:"#d8d1a2",c3:"#5a4a30",c4:"#8b5a1a"},
 "Placado":{L:2.6,neck:.7,tail:2.3,rise:0,neckT:.5,H:.65,W:.42,leg:.85,head:.4,snout:.9,teeth:.15,plates:12,tailDrop:.15,scale:1.2,c1:"#6a7f4b",c2:"#cfc48d",c3:"#b8452a",c4:"#ddb020"}};
export const ANIM={spd:1,runF:2.2,runA:.55,walkF:1,walkA:.34,breath:.03,breathF:.5,tail:.14,tailF:1,jaw:.55,jawF:.35,bOn:1,tOn:1,jOn:0};
// ---------- texturas procedurales (escamas, normal, rugosidad) ----------
const tcache={};
export function disposeTex(){for(const k in tcache){["map","nrm","rgh"].forEach(n=>tcache[k][n].dispose());delete tcache[k]}}
export function getTex(res,style){const k=res+"_"+style;if(tcache[k])return tcache[k];const n=8,cs=res/n,h=new Float32Array(res*res),hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5;return s-Math.floor(s)};
for(let y=0;y<res;y++){const row=Math.floor(y/cs),off=(row%2)*cs/2,fy=(y%cs)/cs-.5;for(let x=0;x<res;x++){const xx=x+off,col=Math.floor(xx/cs)%n,fx=(xx%cs)/cs-.5;let d;
if(style==1)d=(Math.abs(fx)+Math.abs(fy))*1.9;else if(style==2)d=Math.hypot(fx*1.5,fy*.8)*2+(Math.abs(fx)>.03?.12*Math.abs(fx)*4:0);else d=Math.hypot(fx,fy*1.1)*2;
const r=hash(row,col);h[y*res+x]=Math.max(0,1-d**2.2)*(.75+.25*r)+(1-clamp(d,0,1))*.05}}
const nd=new Uint8Array(res*res*4),ad=new Uint8Array(res*res*4),rd=new Uint8Array(res*res*4),g=(x,y)=>h[((y+res)%res)*res+(x+res)%res];
for(let y=0;y<res;y++)for(let x=0;x<res;x++){const i=(y*res+x)*4,dx=g(x+1,y)-g(x-1,y),dy=g(x,y+1)-g(x,y-1);let nx=-dx*4,ny=-dy*4,nz=1;const l=Math.hypot(nx,ny,nz);nd.set([(nx/l*.5+.5)*255,(ny/l*.5+.5)*255,(nz/l*.5+.5)*255,255],i);
const v=h[y*res+x],a=(.5+.5*v)*255,r=(.97-.3*v)*255;ad.set([a,a,a,255],i);rd.set([r,r,r,255],i)}
const mk=(d,srgb)=>{const t=new THREE.DataTexture(d,res,res,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
return tcache[k]={map:mk(ad,1),nrm:mk(nd),rgh:mk(rd),res}}
export const texBytes=()=>Object.values(tcache).reduce((s,t)=>s+t.res*t.res*4*1.33*3,0);
// ---------- materiales ----------
export const MAT={skin:new THREE.MeshPhysicalMaterial({vertexColors:true,sheen:.4,sheenRoughness:.6,sheenColor:new THREE.Color(1,.85,.6)}),head:new THREE.MeshPhysicalMaterial({sheen:.3,sheenRoughness:.6,sheenColor:new THREE.Color(1,.85,.6)}),jaw:new THREE.MeshPhysicalMaterial({}),
toe:new THREE.MeshStandardMaterial({color:0xd8cdb0,roughness:.7}),claw:new THREE.MeshStandardMaterial({color:0x2a2118,roughness:.35}),horn:new THREE.MeshStandardMaterial({color:0xcfc3a0,roughness:.5}),tooth:new THREE.MeshStandardMaterial({color:0xf2ead2,roughness:.4}),plate:new THREE.MeshStandardMaterial({roughness:.6,side:THREE.DoubleSide}),pupil:new THREE.MeshStandardMaterial({color:0x080604,roughness:.2})};
export function applyLook(P){const T=getTex(P.res,P.style);for(const m of[MAT.skin,MAT.head,MAT.jaw]){m.normalMap=T.nrm;m.roughnessMap=T.rgh;m.normalScale.set(P.nrm,P.nrm);m.roughness=P.rough;m.needsUpdate=true}
MAT.skin.map=T.map;MAT.head.map=MAT.jaw.map=T.map;MAT.head.color.set(P.c1);MAT.jaw.color.set(P.c2);MAT.plate.color.set(P.c3);MAT.claw.color.set(P.c5);MAT.toe.color.set(P.c2);
for(const t of[T.map,T.nrm,T.rgh])t.repeat.set(1/P.scale,1/P.scale);MAT.skin.needsUpdate=true}
export function paint(g,P){const m=g.attributes.mask,n=m.count,c=new Float32Array(n*3),a=new THREE.Color(P.c1),b=new THREE.Color(P.c2),d=new THREE.Color(P.c3),t=new THREE.Color;for(let i=0;i<n;i++){t.copy(b).lerp(a,m.getX(i)).lerp(d,m.getY(i)*.85);c[i*3]=t.r;c[i*3+1]=t.g;c[i*3+2]=t.b}g.setAttribute("color",new THREE.BufferAttribute(c,3))}
// ---------- geometría: tubo orgánico continuo ----------
function tube(C,rad,seg,nu,vc,wf,ref){const L=C.length,S1=seg+1,pos=[],uv=[],mk=[],si=[],sw=[],idx=[],t=new V3,s=new V3,up=new V3;let arc=0;
for(let i=0;i<L;i++){if(i)arc+=C[i].distanceTo(C[i-1]);t.subVectors(C[Math.min(L-1,i+1)],C[Math.max(0,i-1)]).normalize();s.set(1,0,0).addScaledVector(t,-t.x).normalize();up.crossVectors(t,s);if(up.dot(ref)<0)up.negate();
for(let k=0;k<=seg;k++){const a=k/seg*TAU,r=rad(i,a),ca=Math.cos(a),sa=Math.sin(a);pos.push(C[i].x+s.x*r[0]*ca+up.x*r[1]*sa,C[i].y+s.y*r[0]*ca+up.y*r[1]*sa,C[i].z+s.z*r[0]*ca+up.z*r[1]*sa);uv.push(k/seg*nu,arc/1.6);const m=vc(i,a);mk.push(m[0],m[1]);if(wf){const w=wf(i,pos[pos.length-2]);si.push(...w[0]);sw.push(...w[1])}}}
for(let i=1;i<L;i++)for(let k=0;k<seg;k++){const a=(i-1)*S1+k,b=a+1,c=i*S1+k,d=c+1;idx.push(a,c,b,b,c,d)}
{const i=L>>1,a=(i-1)*S1,A0=new V3().fromArray(pos,a*3),C0=new V3().fromArray(pos,(i*S1)*3),B0=new V3().fromArray(pos,(a+1)*3);const nrm=C0.sub(A0).cross(B0.sub(A0));if(nrm.dot(A0.sub(C[i-1]))<0)for(let j=0;j<idx.length;j+=3){const q=idx[j+1];idx[j+1]=idx[j+2];idx[j+2]=q}}
const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setAttribute("mask",new THREE.Float32BufferAttribute(mk,2));
if(wf){g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(si,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(sw,4))}g.setIndex(idx);g.computeVertexNormals();
const nA=g.attributes.normal;for(let i=0;i<L;i++){const a=i*S1,b=a+seg;t.set(nA.getX(a)+nA.getX(b),nA.getY(a)+nA.getY(b),nA.getZ(a)+nA.getZ(b)).normalize();nA.setXYZ(a,t.x,t.y,t.z);nA.setXYZ(b,t.x,t.y,t.z)}return g}
const SPH=new THREE.SphereGeometry(1,16,12);
const ell=(m,sx,sy,sz,x,y,z)=>{const e=new THREE.Mesh(SPH,m);e.scale.set(sx,sy,sz);e.position.set(x,y,z);return e};
const clawG=(()=>{const g=new THREE.ConeGeometry(.032,.2,8,8);g.rotateX(PI/2);g.translate(0,0,.1);const q=g.attributes.position;for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)-3.2*q.getZ(i)**2);g.computeVertexNormals();return g})();
const hornG=(()=>{const g=new THREE.ConeGeometry(.06,.5,10,8);g.translate(0,.25,0);const q=g.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,q.getZ(i)+.5*q.getY(i)**2);g.computeVertexNormals();return g})();
const SHARED=new Set([SPH,clawG,hornG]);
// ---------- constructor del dinosaurio ----------
export function build(p){let s=p.seed*9301+49297;const rnd=()=>(s=(s*9301+49297)%233280)/233280;
const bones=[],cy=p.leg+.14+.35*p.H,hz=-p.L/2,cz=p.L/2,N=p.neck,T=p.tail,th=.2+p.rise*.6,own=[];
const pts=[[cz+N*Math.cos(th)*.9,cy+.05+N*Math.sin(th)],[cz+N*.5,cy+.1+N*Math.sin(th)*.4],[cz,cy+.1*p.H],[0,cy+.16*p.H],[hz,cy+.1*p.H],[hz-T*.3,cy-p.tailDrop*T*.12],[hz-T*.65,cy-p.tailDrop*T*.3],[hz-T,cy-p.tailDrop*T*.6]].map(a=>new V3(0,a[1],a[0]));
const cur=new THREE.CatmullRomCurve3(pts,false,"centripetal"),at=u=>cur.getPointAt(clamp(u,0,1)),DS=200,dense=[];for(let i=0;i<=DS;i++)dense.push(cur.getPointAt(i/DS));
const near=q=>{let b=0,d=1e9;dense.forEach((v,i)=>{const e=v.distanceToSquared(q);if(e<d){d=e;b=i}});return b/DS},uC=near(pts[2]),uH=near(pts[4]);
const mkB=(n,u,par)=>{const b=new THREE.Bone();b.name=n;b.userData.p=at(u).clone();bones.push(b);if(par){par.add(b);b.position.copy(b.userData.p).sub(par.userData.p)}else b.position.copy(b.userData.p);return b};
const root=mkB("root",uH),chest=mkB("chest",uC,root);let pr=chest;const neck=[];for(let k=0;k<5;k++){pr=mkB("neck"+k,uC*(.88-.19*k),pr);neck.push(pr)}const head=mkB("head",0,pr);
pr=root;const tail=[];for(let k=0;k<7;k++){pr=mkB("tail"+k,uH+(1-uH)*(k+.6)/7.5,pr);tail.push(pr)}
const chain=[[head,0],...neck.slice().reverse().map((b,i)=>[b,uC*(.88-.19*(4-i))]),[chest,uC],[root,uH],...tail.map((b,k)=>[b,uH+(1-uH)*(k+.6)/7.5])],chI=chain.map(c=>bones.indexOf(c[0]));
const wU=u=>{let k=0;while(k<chain.length-1&&chain[k+1][1]<=u)k++;if(k>=chain.length-1)return[[chI[k],0,0,0],[1,0,0,0]];const a=chain[k][1],b=chain[k+1][1],w=clamp((u-a)/(b-a),0,1);return[[chI[k],chI[k+1],0,0],[1-w,w,0,0]]};
const M=Math.round(110*p.detail),SEG=Math.round(26*p.detail),NU=Math.max(2,Math.round(TAU*(p.H+p.W)/2/1.6)),C=[],ringW=[];for(let i=0;i<M;i++){C.push(at(i/(M-1)));ringW.push(wU(i/(M-1)))}
const keys=[[0,p.neckT*.8],[uC*.5,p.neckT],[uC*.92,.85],[uC,.95],[(uC+uH)/2,1],[uH,.97],[uH+(1-uH)*.22,.6],[uH+(1-uH)*.6,.28],[1,.04]];
const rad=(i,a)=>{const u=i/(M-1),f=KV(keys,u)[0],c2=.6+.4*Math.cos(2*a),d=p.musc*(.16*G(u,uC+.02,.05)*c2+.18*G(u,uH,.055)*c2+.04*Math.sin(u*170)*G(u,(uC+uH)/2,.12)*Math.max(0,Math.cos(a)));return[p.W*f*(1+d),p.H*f*(1+d)*(Math.sin(a)<0?.9:1)]};
const vc=(i,a)=>{const u=i/(M-1),b=sm(-.45,.25,Math.sin(a));return[b,p.stripes>0?sm(.2,.6,Math.sin(u*p.stripes*TAU))*sm(.35,.85,Math.sin(a))*(1-sm(.82,1,u)*.8):0]};
const torsoG=tube(C,rad,SEG,NU,vc,i=>ringW[i],new V3(0,1,0)),legGs=[],legs=[],rp=root.userData.p;
const addLeg=(id,sx,z,arm,ph)=>{const dig=p.biped&&!arm,hipY=arm?cy-.1*p.H:p.leg+.14,ankY=arm?hipY-.75*p.arm:.14,tot=hipY-ankY,kneeY=hipY-tot*.5,kz=dig?tot*.22:0,az=dig?-tot*.14:0,xo=sx*p.W*(arm?.55:.62);
const hip=new THREE.Bone(),knee=new THREE.Bone(),ank=new THREE.Bone();hip.name=id+"h";knee.name=id+"k";ank.name=id+"a";
hip.position.set(xo,hipY,z).sub(rp);knee.position.set(0,kneeY-hipY,kz);ank.position.set(0,ankY-kneeY,az-kz);root.add(hip);hip.add(knee);knee.add(ank);bones.push(hip,knee,ank);const hI=bones.indexOf(hip);
const lc=new THREE.CatmullRomCurve3([new V3(xo,hipY+.14,z),new V3(xo,hipY,z),new V3(xo,kneeY,z+kz),new V3(xo,ankY,z+az),new V3(xo,ankY-.08,z+az+.1)],false,"centripetal"),LM=Math.round(22*p.detail),LC=[];for(let i=0;i<LM;i++)LC.push(lc.getPointAt(i/(LM-1)));
const R0=.3*p.thick*(p.biped&&!arm?1.15:1)*(arm?.45*Math.min(1,p.arm+.3):1),LK=(dig||arm)?[[0,1],[.18,1.1],[.45,.72],[.55,.7],[.75,dig?.38:.5],[.92,.55],[1,.4]]:[[0,1],[.18,1.1],[.45,.78],[.55,.74],[.75,.62],[.92,.68],[1,.62]];
const lg=tube(LC,(i,a)=>{const u=i/(LM-1),f=KV(LK,u)[0]*R0*(1+p.musc*.12*G(u,.2,.18));return[f,f*(u<.4?1.15:1)]},14,2,()=>[.75,0],(i,y)=>{const wk=sm(0,1,(kneeY+.16-y)/.32),wa=sm(0,1,(ankY+.12-y)/.24);return[[hI,hI+1,hI+2,0],[1-wk,wk*(1-wa),wa,0]]},new V3(0,0,1));legGs.push(lg);
const nt=dig?3:arm?2:4,toeL=.2*p.thick*(arm?.5:1)*(dig?1.25:1),cl=p.claws;
for(let t=0;t<nt;t++){const a=(t-(nt-1)/2)*.38,y=-(ankY-.045),sk=p.sickle&&dig&&t==0;const tm=new THREE.Mesh(SPH,MAT.toe);tm.scale.set((dig?.05:.08)*p.thick,.04*p.thick,toeL*.6);tm.position.set(Math.sin(a)*toeL*.6,y,Math.cos(a)*toeL*.6+.02);tm.rotation.y=a;ank.add(tm);
const c=new THREE.Mesh(clawG,MAT.claw);c.scale.setScalar(cl*(arm?.8:1)*(sk?2.4:1)*(dig?1.2:1));c.position.set(Math.sin(a)*toeL*1.2,sk?y+.14:y,Math.cos(a)*toeL*1.2+.02);c.rotation.y=a;if(sk)c.rotation.x=-.9;ank.add(c)}
if(!dig&&!arm)ank.add(ell(MAT.head,R0*.75,.05,R0*.85,0,-(ankY-.04),.05));
legs.push({id,hip,knee,ank,ph,sx,arm,dig})};
const fz=cz-.12,rz=hz+.1;
if(p.biped){addLeg("LH",1,rz,0,0);addLeg("RH",-1,rz,0,PI);addLeg("LF",1,fz,1,PI);addLeg("RF",-1,fz,1,0)}else{addLeg("LF",1,fz,0,0);addLeg("RF",-1,fz,0,PI);addLeg("LH",1,rz,0,PI);addLeg("RH",-1,rz,0,0)}
const parts=[torsoG,...legGs];
if(p.spikes>0){const smp=new MeshSurfaceSampler(new THREE.Mesh(torsoG)).build(),P0=new V3,N0=new V3,q=new THREE.Quaternion,sp=[];let tr=0;
while(sp.length<p.spikes&&tr++<p.spikes*10){smp.sample(P0,N0);if(N0.y<.55||Math.abs(P0.x)>.4*p.W)continue;const u=near(P0),f=KV(keys,u)[0],h=(.05+.1*rnd())*(.4+f)*1.2,g=new THREE.ConeGeometry(h*.35,h,6,1),w=wU(u),n=g.attributes.position.count;
g.translate(0,h*.45,0);g.applyQuaternion(q.setFromUnitVectors(new V3(0,1,0),N0));g.translate(P0.x,P0.y,P0.z);g.setAttribute("mask",new THREE.Float32BufferAttribute(new Float32Array(n*2).map((v,i)=>i%2),2));
const si=[],sw=[];for(let i=0;i<n;i++){si.push(...w[0]);sw.push(...w[1])}g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(si,4));g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(sw,4));sp.push(g)}
if(sp.length)parts.push(BGU.mergeGeometries(sp))}
const bodyG=BGU.mergeGeometries(parts);
paint(bodyG,p);
const body=new THREE.SkinnedMesh(bodyG,MAT.skin);body.frustumCulled=false;body.add(root);body.updateMatrixWorld(true);const skel=new THREE.Skeleton(bones);body.bind(skel);
// cabeza (cráneo, mandíbula, dientes, ojos, cuernos)
const hp=new THREE.Object3D();hp.rotation.x=clamp(th*.7+p.hdrop,0,1.4);head.add(hp);
const hl=p.head*(.75+.6*p.snout),hw=p.head*.42,hh=p.head*.4,z0=-.28*hl,HK=[[0,.7,.8,0],[.22,.8,.9,.06],[.5,.58,.6,-.04],[.8,.44,.45,-.1],[1,.34,.34,-.14]],HM=34,hC=[];
const hz_=f=>z0+f*(hl-z0);for(let i=0;i<HM;i++){const f=i/(HM-1);hC.push(new V3(0,KV(HK,f)[2]*hh,hz_(f)))}
const skull=new THREE.Mesh(tube(hC,(i,a)=>{const k=KV(HK,i/(HM-1));return[k[0]*hw,k[1]*hh]},20,2,()=>[1,0],null,new V3(0,1,0)),MAT.head);hp.add(skull);
const kT=KV(HK,1),kB=KV(HK,0);hp.add(ell(MAT.head,kT[0]*hw,kT[1]*hh,kT[0]*hw*.9,0,kT[2]*hh,hl),ell(MAT.head,kB[0]*hw,kB[1]*hh,.3*hw,0,0,z0));
const kb=KV(HK,.25),ez=hz_(.28),ke=KV(HK,.28),er=hh*.2,eyeM=new THREE.MeshPhysicalMaterial({color:p.c4,roughness:.15,clearcoat:1});own.push(eyeM);
for(const sx of[-1,1]){hp.add(ell(MAT.head,hw*.35,hh*.2,hw*.5,sx*hw*.62,kb[2]*hh+kb[1]*hh*.72,hz_(.25)));const ex=sx*hw*.8;hp.add(ell(eyeM,er,er,er,ex,ke[2]*hh+ke[1]*hh*.3,ez),ell(MAT.pupil,er*.22,er*.8,er*.35,ex+sx*er*.78,ke[2]*hh+ke[1]*hh*.3,ez),ell(MAT.pupil,hw*.06,hw*.05,hw*.07,sx*hw*.14,kT[2]*hh+kT[1]*hh*.55,hl-hl*.08))}
const hj=new V3(0,-.45*hh,.05*hl),jaw=new THREE.Bone();jaw.name="jaw";jaw.position.copy(hj);hp.add(jaw);
const JK=[[0,.56,.38,-.55],[.35,.46,.26,-.65],[.7,.34,.2,-.66],[1,.24,.14,-.62]],jl=hl*.9,JM=26,jC=[];for(let i=0;i<JM;i++){const f=i/(JM-1);jC.push(new V3(0,KV(JK,f)[2]*hh-hj.y,f*jl))}
jaw.add(new THREE.Mesh(tube(jC,(i,a)=>{const k=KV(JK,i/(JM-1));return[k[0]*hw,k[1]*hh]},16,2,()=>[0,0],null,new V3(0,1,0)),MAT.jaw));
jaw.add(ell(MAT.jaw,.24*hw,.14*hh,.24*hw,0,KV(JK,1)[2]*hh-hj.y,jl));
if(p.teeth>.02){const tg=(up,list)=>BGU.mergeGeometries(list.map(([x,y,z,h])=>{const g=new THREE.ConeGeometry(h*.32,h,6,1);if(up)g.translate(0,h/2,0);else{g.rotateX(PI);g.translate(0,-h/2,0)}g.translate(x,y,z);return g})),U=[],D=[],nT=Math.round(8+p.teeth*6);
for(let i=0;i<nT;i++){const f=.3+.68*i/(nT-1),k=KV(HK,f),z=hz_(f),h=p.teeth*.09*p.head*(1-.35*f)*1.2,jf=clamp(f,0,1),jk=KV(JK,jf*.92);for(const sx of[-1,1]){U.push([sx*k[0]*hw*.8,k[2]*hh-k[1]*hh*.92,z,h]);D.push([sx*jk[0]*hw*.78,jk[2]*hh+jk[1]*hh*.9-hj.y,jf*.92*jl,h*.85])}}
hp.add(new THREE.Mesh(tg(0,U),MAT.tooth));jaw.add(new THREE.Mesh(tg(1,D),MAT.tooth))}
const hs=p.head*1.1,hz1=hz_(.3);const horn=(x,y,z,rx,ry,sc)=>{const m=new THREE.Mesh(hornG,MAT.horn);m.position.set(x,y,z);m.rotation.set(rx,0,ry);m.scale.setScalar(hs*sc);hp.add(m)},topY=kb[2]*hh+kb[1]*hh;
const nh=p.horns;if(nh>=2){for(const sx of[-1,1])horn(sx*hw*.6,topY,hz1,.9,sx*-.25,1.2)}if(nh==1||nh==3||nh==5)horn(0,kT[2]*hh+kT[1]*hh*.8,hz_(.82),.4,0,.7);if(nh>=4)for(const sx of[-1,1])horn(sx*hw*.9,topY-hh*.3,hz_(.5),1.1,sx*-.7,.7);
if(nh>=3){const fp=[];for(let j=0;j<9;j++){const a=-1.35+j*.34;for(const dz of[0,-.08*hl])fp.push(new V3(Math.sin(a)*hw*1.9,Math.cos(a)*hh*1.7+hh*.4,z0+dz))}const fr=new THREE.Mesh(new ConvexGeometry(fp),MAT.plate);fr.rotation.x=-.5;hp.add(fr)}
if(p.plates>0){const pg=new ConvexGeometry([new V3(-.04,0,-.28),new V3(.04,0,-.28),new V3(-.04,0,.28),new V3(.04,0,.28),new V3(-.03,.55,-.2),new V3(.03,.55,-.2),new V3(-.03,.55,.2),new V3(.03,.55,.2),new V3(0,1,0)]);
for(let j=0;j<p.plates;j++){const u=uC*.6+(uH+(1-uH)*.55-uC*.6)*j/Math.max(1,p.plates-1),c=at(u),f=KV(keys,u)[0],h=(.3+.7*Math.sin(PI*(j+.5)/p.plates))*(p.H+.3)*.9,m=new THREE.Mesh(pg,MAT.plate);let bi=0,bd=9;chain.forEach((e,i)=>{const d=Math.abs(e[1]-u);if(d<bd){bd=d;bi=i}});const b=chain[bi][0];
m.position.set((j%2?.1:-.1),c.y+p.H*f*.9,c.z).sub(b.userData.p);m.scale.set(1,h,1);b.add(m)}}
const g=new THREE.Group();g.add(body);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});g.scale.setScalar(.75);
return{group:g,body,bones,root,chest,neck,head,jaw,tail,legs,rp,skel,own,chain,pr:{uC,uH}}}
export function disposeDino(o,scene){o.group.traverse(m=>{if(m.geometry&&!SHARED.has(m.geometry))m.geometry.dispose()});o.own.forEach(m=>m.dispose());scene.remove(o.group)}
// ---------- animación (AnimationMixer, capas independientes) ----------
function qt(b,fn){const t=[],v=[],e=new THREE.Euler,q=new THREE.Quaternion;for(let i=0;i<=24;i++){t.push(i/24);const r=fn(i/24*TAU);e.set(r[0]||0,r[1]||0,r[2]||0);q.setFromEuler(e);v.push(q.x,q.y,q.z,q.w)}return new THREE.QuaternionKeyframeTrack(b.name+".quaternion",t,v)}
export function clipsFor(d,A){const gait=(A0,Bk,bob,e)=>{const tr=[];for(const L of d.legs){const k=L.arm?.45:1,hf=t=>-A0*k*Math.sin(t+L.ph),kf=t=>Bk*k*Math.max(0,Math.cos(t+L.ph));tr.push(qt(L.hip,t=>[hf(t)]),qt(L.knee,t=>[kf(t)]),qt(L.ank,t=>[-(hf(t)+kf(t))*.7]))}
const ts=[],vs=[];for(let i=0;i<=24;i++){const t=i/24*TAU;ts.push(i/24);vs.push(d.rp.x,d.rp.y+Math.abs(Math.sin(t))*bob,d.rp.z)}tr.push(new THREE.VectorKeyframeTrack("root.position",ts,vs),qt(d.root,t=>[Math.sin(2*t)*.012*e,0,Math.sin(t)*bob*.35]));
d.neck.forEach((b,i)=>tr.push(qt(b,t=>[Math.sin(2*t-i*.5)*.035*e+(i==0?-.02:0)])));tr.push(qt(d.head,t=>[-Math.sin(2*t-1.5)*.05*e]),qt(d.chest,t=>[Math.sin(2*t-.4)*.012*e]));return new THREE.AnimationClip("g",1,tr)};
const ts=[],vs=[];for(let i=0;i<=24;i++){ts.push(i/24);const s=Math.sin(i/24*TAU)*A.breath;vs.push(1+.5*s,1+s,1+.7*s)}
return{run:gait(A.runA,.9,.09,1),walk:gait(A.walkA,.5,.035,.45),idle:gait(.03,0,.004,.2),breath:new THREE.AnimationClip("b",1,[new THREE.VectorKeyframeTrack("chest.scale",ts,vs)]),
tail:new THREE.AnimationClip("t",1,d.tail.map((b,i)=>qt(b,t=>[Math.sin(2*t-i*.5)*.03,Math.sin(t-i*.6)*A.tail*(.5+i*.12)]))),
jaw:new THREE.AnimationClip("j",1,[qt(d.jaw,t=>{const ph=t/TAU;return[A.jaw*sm(0,.2,ph)*(1-sm(.5,.85,ph))]})])}}
