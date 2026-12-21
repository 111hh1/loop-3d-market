import * as T from 'three'
import {OrbitControls} from './vendor/OrbitControls.js'
import {hardware} from './showroom.mjs?v=20'
import {footprint} from './light.mjs?v=20'
import {asset} from './store.mjs?v=27'
const V=(...a)=>new T.Vector3(...a)
const dirs=[[-.84,1.15,.7],[0,1,.002],[-1,.1,.01],[1,.09,.01],[0,.13,-1],[0,.12,1],[0,-1,-.002]]
// Reader for the specific uncompressed, indexed GLB exported by pack.cjs.
async function decode(buf,gl){
 const len=new DataView(buf).getUint32(12,true),offset=28+len
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)))
 function attr(i){
  const a=g.accessors[i],b=g.bufferViews[a.bufferView],A=a.componentType===5125?Uint32Array:Float32Array
  return new T.BufferAttribute(new A(buf,offset+b.byteOffset,b.byteLength/4),{SCALAR:1,VEC2:2,VEC3:3}[a.type])
 }
 const maps=await Promise.all(g.images.map(async image=>{
  const b=g.bufferViews[image.bufferView],url=URL.createObjectURL(new Blob([buf.slice(offset+b.byteOffset,offset+b.byteOffset+b.byteLength)],{type:image.mimeType}))
  try{const t=await new T.TextureLoader().loadAsync(url);t.flipY=false;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;return t}
  finally{URL.revokeObjectURL(url)}
 }))
 const materials=g.materials.map(m=>{
  let p=m.pbrMetallicRoughness,mat=new T.MeshStandardMaterial({name:m.name,color:new T.Color(...p.baseColorFactor.slice(0,3)),metalness:p.metallicFactor,roughness:p.roughnessFactor,side:T.DoubleSide})
  if(p.baseColorTexture){mat.map=maps[p.baseColorTexture.index];mat.map.colorSpace=T.SRGBColorSpace}
  if(m.name==='shell'){mat.roughness=.413;mat.color.setHex(0x424245)}
  if(m.name==='grip')mat.color.setHex(0x505054)
  if(m.normalTexture&&gl){mat.normalMap=maps[m.normalTexture.index];mat.normalScale.setScalar(m.name==="shell"?1.1:m.normalTexture.scale)}
  if(m.alphaMode==='MASK'){mat.alphaTest=.45;mat.polygonOffset=true;mat.polygonOffsetFactor=-1}
  return mat
 })
 const body=g.meshes.map(m=>{
  const p=m.primitives[0],a=p.attributes,geo=new T.BufferGeometry()
  geo.setAttribute('position',attr(a.POSITION));geo.setAttribute('normal',attr(a.NORMAL));geo.setAttribute('uv',attr(a.TEXCOORD_0))
  geo.setIndex(attr(p.indices));geo.scale(30,30,30)
  const o=new T.Mesh(geo,materials[p.material]);o.name=m.name;o.castShadow=!o.material.alphaTest;o.receiveShadow=true;return o
 })
 return {body,dispose(){body.forEach(o=>o.geometry.dispose());materials.forEach(m=>m.dispose());maps.forEach(t=>t.dispose())}}
}
export async function mouseViewer(el,d,onTap,onPick){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 const model=await decode(await (await fetch(asset(d.id))).arrayBuffer(),gl)
 if(!el.isConnected){model.dispose();return}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.03,50),ctrl=new OrbitControls(camera,canvas)
 scene.add(...model.body)
 const renderer=gl?hardware(canvas,gl,scene,true):(await import('./soft.mjs?v=12')).software(canvas,model.body)
 if(gl){
  const key=scene.children.find(o=>o.isDirectionalLight)
  key.castShadow=true;key.shadow.normalBias=.002;key.shadow.bias=-.00015
  renderer.r.shadowMap.enabled=true;renderer.r.shadowMap.needsUpdate=true
  renderer.r.toneMappingExposure=1.07;scene.environmentIntensity=.83
  const softbox=new T.DirectionalLight(0xfffaf3,2.4)
  softbox.position.set(-1.6,-4,1.3)
  const edge=new T.DirectionalLight(0xe4eeff,.73)
  edge.position.set(3,-2,-4)
  scene.add(softbox,edge)
  scene.children.find(o=>o.isHemisphereLight).intensity=.52
 }
 const box=new T.Box3().setFromObject(scene),shade=document.createElement('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),layer=document.createElement('div')
 const shadow=footprint(shade,model.body,box)
 svg.classList.add('leaders');layer.className='pins mousePins'
 canvas.setAttribute('aria-label','M650，拖动旋转，滚轮或双指缩放')
 el.replaceChildren(shade,canvas,svg,layer)
 ctrl.enablePan=false;ctrl.rotateSpeed=.82;ctrl.minDistance=1.6;ctrl.maxDistance=18
 let w=1,h=1,items=[],selected=-1,hidden=false,dead=false,angle=0,down,moving=false,setting=false
 const ray=new T.Raycaster(),origin=V(),directions=[[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1],[0,1,0],[0,-1,0],[0,0,1],[-1,0,0],[1,0,0]]
 function hit(n){
  ray.set(n.clone().multiplyScalar(5),n.clone().negate())
  return ray.intersectObjects(model.body,false)[0]?.point||origin.clone()
 }
 function set(flaws){
  layer.replaceChildren();svg.replaceChildren()
  items=flaws.map((f,i)=>{
   const n=V(...(f.normal||directions[f.zone]||directions[0])).normalize(),p=f.point?V(...f.point):hit(n)
   const pin=document.createElement('button'),label=document.createElement('button'),line=document.createElementNS(svg.namespaceURI,'polyline')
   pin.className='pin';pin.textContent=i+1;pin.setAttribute('aria-label','查看'+(f.part||'标注')+'实拍')
   label.className='callout'
   if(f.pic){const img=new Image();img.src=f.pic;label.append(img)}
   const span=document.createElement('span');span.textContent=f.part||f.text||'标注 '+(i+1);label.append(span)
   label.onclick=pin.onclick=()=>{focus(i);onTap(i)}
   layer.append(pin,label);svg.append(line)
   return {p,n,pin,label,line,side:f.key==='m650-side'}
  })
  if(selected>=items.length)selected=-1
  draw()
 }
 function draw(){
  if(dead)return
  renderer.draw(camera,moving);shadow(camera,w,h,selected)
  let used=[]
  for(const [i,{p,n,pin,label,line}] of items.entries()){
   const q=p.clone().project(camera),x=(1+q.x)*w/2,y=(1-q.y)*h/2
   const dir=camera.position.clone().sub(p).normalize()
   let show=!hidden&&dir.dot(n)>.12&&Math.abs(q.x)<.98&&Math.abs(q.y)<.96&&Math.abs(q.z)<1
   if(show){
    ray.set(camera.position,dir.clone().negate())
    const first=ray.intersectObjects(model.body,false)[0]
    if(first&&first.distance+.044<camera.position.distanceTo(p))show=false
   }
   pin.hidden=label.hidden=!show;line.style.display=show?'':'none'
   if(!show)continue
   pin.classList.toggle('sel',i===selected)
   label.classList.toggle('sel',i===selected)
   const right=x>w*.5,ww=label.offsetWidth,hh=label.offsetHeight
   let top=Math.max(12,Math.min(h-hh-40,y+(y>h*.55?-89:51)))
   if(i===selected)top=Math.min(h-hh-47,y+Math.min(150,h*.27))
   if(w<420&&angle===0&&selected<0)top=14
   if(used.some(v=>Math.abs(v-top)<hh+6))top=Math.max(12,top-hh-13)
   used.push(top)
   const left=right?w-ww-12:12,ex=right?left:left+ww,ey=top+hh/2
   const px=i===selected?x+(ex-x)*.47:x,py=i===selected?ey:y
   pin.style.left=px+'px';pin.style.top=py+'px'
   label.style.left=left+'px';label.style.top=top+'px'
   line.setAttribute('points',x+','+y+' '+(x+(ex-x)*.47)+','+ey+' '+ex+','+ey)
   line.setAttribute('fill','none');line.setAttribute('stroke',selected===i?'#dd9119':'#989c91');line.setAttribute('stroke-width','1.4')
  }
 }
 function pose(n,target,distance){
  setting=true;ctrl.target.copy(target);camera.position.copy(n).normalize().multiplyScalar(distance).add(target)
  ctrl.update();setting=false;draw()
 }
 function look(i=0){
  selected=-1;angle=i
  el.parentElement.querySelector(".cap").hidden=false
  const aspect=w/h
  const distance=i===0?Math.max(8.7,9.25/aspect):i===1||i===6?Math.max(9.7,5.75/aspect):i===2||i===3?Math.max(5.4,9.55/aspect):Math.max(6.6,6.35/aspect)
  pose(V(...dirs[i]),origin,distance)
 }
 function focus(i){
  if(!items[i])return
  hidden=false;selected=i
  el.parentElement.querySelector(".cap").hidden=true
  el.parentElement.querySelector('#hide')?.classList.remove('off')
  const {p,n}=items[i]
  const side=items[i].side
  pose(n,p.clone().multiplyScalar(side ? .96 : .94),side?Math.max(2.94,3.31*h/w):Math.max(2.56,2.95*h/w))
 }
 function fit(){
  if(!el.clientWidth||!el.clientHeight)return
  w=el.clientWidth;h=el.clientHeight
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.resize(w,h)
  selected>=0?focus(selected):look(angle)
 }
 canvas.onpointerdown=e=>down=[e.clientX,e.clientY]
 canvas.onpointerup=e=>{
  if(!onPick||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera)
  const first=ray.intersectObjects(model.body,false)[0]
  if(first)onPick(first.point.toArray(),camera.position.clone().sub(first.point).normalize().toArray())
 }
 ctrl.addEventListener('change',()=>{if(!setting)draw()})
 ctrl.addEventListener('start',()=>{moving=true})
 ctrl.addEventListener('end',()=>{moving=false;draw()})
 const ro=new ResizeObserver(fit);ro.observe(el);fit();set(d.flaws)
 function snapshot(){
  renderer.draw(camera)
  const shot=document.createElement('canvas'),c=shot.getContext('2d')
  shot.width=canvas.width;shot.height=canvas.height;c.fillStyle='#f0f2ed';c.fillRect(0,0,shot.width,shot.height)
  if(!shade.hidden)c.drawImage(shade.firstChild,0,0,shot.width,shot.height)
  c.drawImage(canvas,0,0);return shot.toDataURL('image/jpeg',.92)
 }
 return {set,focus,look,snapshot,home(){look()},toggle(){hidden=!hidden;draw();return hidden},dispose(){dead=true;ro.disconnect();ctrl.dispose();model.dispose();renderer.dispose()}}
}
