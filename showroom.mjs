import * as T from 'three'
import {OrbitControls} from './vendor/OrbitControls.js'
import {studio,footprint} from './light.mjs?v=20'
import {prepare} from './shading.mjs?v=20'
const vec=(...a)=>new T.Vector3(...a)
const fromArray=a=>vec(...a)
import {parts,finish} from './surfaces.mjs?v=20'
export async function readModel(buffer,webgl,id,bake){
 const data=parts(buffer),letters=data.letters,obj=new T.Group()
 const meshes=prepare(data.meshes,id)
 let at=0
 if(bake?.length===meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)){
  for(const {geometry:g} of meshes){
   const count=g.attributes.position.count
   g.setAttribute('shade',new T.BufferAttribute(bake.subarray(at,at+count),1,true));at+=count
  }
 }
 obj.add(...await Promise.all(meshes.map(m=>finish(m,webgl))))
 for(let {text,pt,w,h,color,rot,font} of letters){
 const cn=document.createElement('canvas');cn.width=640;cn.height=156
 const t=cn.getContext('2d');t.fillStyle='#'+color;t.font=font+' 128px Arial';t.textAlign='center';t.textBaseline='middle'
 t.scale(605/t.measureText(text).width,1);t.fillText(text,320*t.measureText(text).width/605,84)
 const tx=new T.CanvasTexture(cn);tx.anisotropy=4;tx.colorSpace=T.SRGBColorSpace
 let p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({roughness:.55,map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
 p.position.set(...pt);p.rotation.set(...rot);p.userData.label=true;obj.add(p)
 }
 obj.updateMatrixWorld(true)
 return obj
}
export function hardware(canvas,gl,scene,one=false){
 const r=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,powerPreference:'low-power'})
 r.setPixelRatio(one?Math.min(2,Math.max(1.25,devicePixelRatio||1)):Math.min(2,devicePixelRatio||1))
 const env=studio(r,one)
 scene.environment=env.texture;scene.environmentIntensity=.8
 r.toneMapping=T.AgXToneMapping;r.toneMappingExposure=1.36
 if(one){scene.environmentIntensity=.83;r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=.945}
 const key=new T.DirectionalLight(0xfffbf7,1.42)
 key.position.set(-4,5,4);if(one)key.intensity=.81
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-3.7,right:3.7,bottom:-3.7,top:3.7,near:.1,far:20})
 key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1536,1536)
 key.shadow.normalBias=.007;key.shadow.bias=-.00023;key.shadow.radius=4
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
 const rim=new T.DirectionalLight(0xe2edff,.78);rim.position.set(4,3,-4)
 if(one){rim.intensity=.55;r.shadowMap.enabled=false;key.castShadow=false}
 scene.add(new T.HemisphereLight(0xfafcff,0xd8d7cf,.29),key,rim)
 const fullRatio=r.getPixelRatio()
 return {r,resize:(w,h)=>r.setSize(w,h,false),draw:(c,moving)=>{
  const ratio=one&&moving?Math.min(fullRatio,Math.max(.7,420/Math.max(1,canvas.clientWidth))):fullRatio
  if(ratio!==r.getPixelRatio())r.setPixelRatio(ratio)
  r.render(scene,c)
 },dispose:()=>{env.dispose();key.shadow.dispose();r.dispose();r.forceContextLoss()}}
}
export async function showroom(el,d,select,clear){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
 const oldModel=async()=>{
  const [response,bake]=await Promise.all([fetch('./models/'+d.num+'.pbr'+(d.num===9?'?v=20':'')),
   fetch('./finish/'+d.num+'.ao?v=20').then(async r=>r.ok?new Uint8Array(await r.arrayBuffer()):null).catch(()=>null)])
  if(!response.ok)throw Error('模型暂时未加载')
  return readModel(await response.arrayBuffer(),!!gl,d.num,bake)
 }
 let updated=(d.num===8||d.num===11)&&!!gl
 const obj=updated?await (await import('./console-detail.mjs?v=2')).consoleModel(d.num).catch(()=>{updated=false;return oldModel()}):await oldModel()
 const disposeModel=()=>{for(const m of obj.children){for(const t of [m.material.map,m.material.normalMap,m.material.roughnessMap,m.material.bumpMap])t?.dispose();m.material.dispose();m.geometry.dispose()}}
 if(!el.isConnected){disposeModel();return}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(d.num===9?21:30,1,.02,100)
 scene.add(obj)
 const bounds=new T.Box3().setFromObject(obj),origin=bounds.getCenter(vec()),size=bounds.getSize(vec())
 const body=obj.children.filter(p=>!p.userData.label)
 const renderer=gl?hardware(canvas,gl,scene,d.num===9):(await import('./soft.mjs?v=20')).software(canvas,body)
 const ctrl=new OrbitControls(camera,canvas)
 const layer=document.createElement('div');layer.className='shopPins'
 const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg')
 overlay.classList.add('leaders');el.replaceChildren(canvas,overlay,layer)
 canvas.setAttribute('aria-label',d.title+'，拖动旋转，滚轮或双指缩放')
 const bar=el.closest('.stage'),section=bar.closest('.gallery')
 const shortcuts=section.querySelectorAll('[data-look]')
 const shadow=footprint(bar.querySelector('.floor'),body,bounds)
 const jump=bar.querySelector('[data-action=fit]'),spin=bar.querySelector('[data-action=turn]'),show=bar.querySelector('[data-action=marks]')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 let w=1,h=1,dist,chosen=-1,hidden=false,dead=false,anim=0,rotating=false,pose='home',raf=0,dragging=false,live=false
 const dirs={home:d.home,front:[0,.03,1],side:[1,.08,.015],back:[0,.06,-1],base:[0,-1,.02]}
 const pts=d.flaws.map((m,i)=>{
 const pt=fromArray(m.point),n=fromArray(m.normal),button=document.createElement('button')
 // Preserve the listing's annotation and project its anchor onto the same surface.
 if(updated)obj.userData.surfaceMark(d.num,i,body,m,pt,n)
 button.className='hot';button.textContent=i+1;button.title=m.part+' · '+m.text;button.setAttribute('aria-label','查看'+m.part+'的使用痕迹')
 button.onclick=()=>{focus(i);select(i)};layer.append(button)
 const line=document.createElementNS(overlay.namespaceURI,'path');overlay.append(line)
 return {pt,n,button,line}
 })
 ctrl.enablePan=false;ctrl.rotateSpeed=.78;ctrl.zoomSpeed=.76
 function setLook(){shortcuts.forEach(b=>{b.classList.toggle('current',b.dataset.look===pose);b.setAttribute('aria-pressed',b.dataset.look===pose)})}
 function rayVisible(pt){
 const ray=new T.Raycaster(camera.position,pt.clone().sub(camera.position).normalize(),.01,camera.position.distanceTo(pt)-.043)
 return ray.intersectObjects(body,false).length===0
 }
 function paint(){
 if(dead||!live)return
 renderer.draw(camera,dragging||rotating||!!anim)

 camera.updateMatrixWorld()
 const lineEnd=[]
 for(let [i,{pt,n,button,line}] of pts.entries()){
 const q=pt.clone().project(camera),x=(q.x+1)*w/2,y=(1-q.y)*h/2
 const visible=!hidden&&x>10&&x<w-10&&y>8&&y<h-14&&q.z<1&&camera.position.clone().sub(pt).normalize().dot(n)>.045&&
 ((d.num!==9&&(dragging||rotating||anim))||rayVisible(pt))
 button.hidden=!visible;line.style.display=visible?'':'none'
 if(!visible)continue
 let sign=x<w*.5?-1:1,dx=Math.max(22,Math.min(w-22,x+sign*Math.min(w*.11,57))),dy=y+(y>h*.66?-38:36)
 if(d.num===9&&chosen===i)dy=y+(y>h*.64?-67:67)
 dy=Math.max(26,Math.min(h-50,dy))
 for(let p of lineEnd)if(Math.hypot(dx-p[0],dy-p[1])<39)dy=Math.min(h-22,dy+47)
 if(Math.abs(x-dx)<17&&Math.abs(y-dy)<21)dy=Math.max(20,y-36)
 lineEnd.push([dx,dy])
 button.style.left=dx+'px';button.style.top=dy+'px'
 button.classList.toggle('selected',chosen===i)
 const gap=d.num===9&&chosen===i?.39:chosen===i?.43:.15
 line.setAttribute('d','M'+dx+' '+dy+' L'+(x+(dx-x)*gap)+' '+(y+(dy-y)*gap))
 }
 shadow(camera,w,h,chosen)
 }
 function request(){if(!dead&&!raf)raf=requestAnimationFrame(()=>{raf=0;paint()})}
 function distance(direction){
 // Frame the actual silhouette, including long or curved products.
 const v=direction.clone().normalize(),u=vec(0,1,0).cross(v).normalize(),up=v.clone().cross(u)
 const f=Math.tan(camera.fov*Math.PI/360),b=d.num===9?.82:.78
 let need=0,p=vec()
 for(let o of body){
 const pos=o.geometry.attributes.position
 for(let k=0;k<pos.count;k+=2){
 p.fromBufferAttribute(pos,k).sub(origin)
 need=Math.max(need,p.dot(v)+Math.max(Math.abs(p.dot(u))/camera.aspect,Math.abs(p.dot(up)))/(f*b))
 }}
 return need
 }
 function stop(){
 cancelAnimationFrame(anim);anim=0;rotating=false;ctrl.autoRotate=false;spin.setAttribute('aria-pressed','false');spin.title='自动旋转'
 }
 function move(to,dir,r,smooth=true){
 stop()
 const u=dir.clone().normalize(),a=ctrl.target.clone(),v=camera.position.clone().sub(a),len=v.length();v.normalize()
 if(!smooth||reduce||len<.0001){
  ctrl.target.copy(to);camera.position.copy(to).addScaledVector(u,r)
  ctrl.update();request();return
 }
 const rot=new T.Quaternion().setFromUnitVectors(v,u),identity=new T.Quaternion(),t0=performance.now()
 function step(now){
 if(dead)return
 const t=!smooth||reduce?1:Math.min(1,(now-t0)/535),k=t*t*(3-2*t)
 ctrl.target.lerpVectors(a,to,k)
 camera.position.copy(v).applyQuaternion(identity.clone().slerp(rot,k)).multiplyScalar(len+(r-len)*k).add(ctrl.target)
 ctrl.update();request();anim=t<1?requestAnimationFrame(step):0
 }
 step(t0)
 }
 function overview(key='home',smooth=true){
 chosen=-1;pose=key;setLook();clear();const dir=fromArray(dirs[key]);dist=distance(dir)
 move(origin,dir,dist,smooth)
 }
 function focus(i,smooth=true){
 const f=d.flaws[i];if(!f)return
 chosen=i;pose='';hidden=false;setLook();show.setAttribute('aria-pressed','true')
 const target=pts[i].pt.clone().lerp(origin,updated?.003:d.num===9?.009:.028)
 move(target,fromArray(f.look),updated?(d.num===8?[1.59,1.13]:[1.41,1.2])[i]/Math.min(1,camera.aspect):d.num===9?[2.52,2.18,2.93][i]/Math.min(1,camera.aspect):Math.min(dist*.75,Math.max(1.45,Math.max(size.x,size.y,size.z)*.56)/Math.min(1,camera.aspect)),smooth)
 }
 function fit(){
 if(dead)return
 const W=el.clientWidth,H=el.clientHeight
 if(!W||!H||live&&W===w&&H===h)return
 w=W;h=H;camera.aspect=w/h;camera.updateProjectionMatrix()
 renderer.resize(w,h);live=true;ctrl.minDistance=.54;ctrl.maxDistance=Math.max(22,12/camera.aspect)
 if(chosen>=0)focus(chosen,false);else overview(pose||'home',false)
 }
 const ro=new ResizeObserver(fit);ro.observe(el)
 ctrl.addEventListener('change',request)
 ctrl.addEventListener('start',()=>{stop();dragging=true;pose='';setLook()})
 ctrl.addEventListener('end',()=>{dragging=false;request()})
 jump.onclick=()=>overview()
 spin.onclick=()=>{
 if(rotating){stop();request();return}
 stop();if(chosen>=0)overview('home',false)
 rotating=true;pose='';setLook();spin.setAttribute('aria-pressed','true');spin.title='停止旋转'
 ctrl.autoRotate=true;ctrl.autoRotateSpeed=2
 let last=performance.now()
 function turn(now){if(dead||!rotating)return;ctrl.update(Math.min(.055,(now-last)*.001));last=now;anim=requestAnimationFrame(turn)}
 anim=requestAnimationFrame(turn)
 }
 show.onclick=()=>{hidden=!hidden;show.setAttribute('aria-pressed',String(!hidden));request()}
 shortcuts.forEach(b=>b.onclick=()=>overview(b.dataset.look))
 fit();request()
 return {focus,home:()=>overview(),stop,dispose(){
 dead=true;stop();cancelAnimationFrame(raf);ro.disconnect();ctrl.dispose()
 disposeModel()
 renderer.dispose()
 }}
}
