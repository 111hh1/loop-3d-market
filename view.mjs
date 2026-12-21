import {footprint} from './light.mjs?v=20'
import {hardware} from './showroom.mjs?v=20'
import {project} from './locate.mjs?v=30'
import * as T from 'three'
import {OrbitControls} from './vendor/OrbitControls.js'
import {asset} from './store.mjs?v=31'
export {asset}
const V=(...v)=>new T.Vector3(...v)
export async function viewer(el,d,onTap,onPick){
 if(d.specimen==='M650')return (await import('./mouse-view.mjs?v=31')).mouseViewer(el,d,onTap,onPick)
 const gfx=document.createElement('canvas'), gl=gfx.getContext('webgl2',{alpha:true,antialias:true})
 let buf=await fetch(asset(d.id)).then(r=>r.arrayBuffer()),len=new DataView(buf).getUint32(12,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),off=28+len
 const range=i=>{let v=meta.bufferViews[i];return new Float32Array(buf,off+v.byteOffset,v.byteLength/4)}
 const geo=new T.BufferGeometry()
 for(let [i,name] of ['position','normal','uv'].entries())geo.setAttribute(name,new T.BufferAttribute(range(i),i===2?2:3))
 let tex=meta.bufferViews[3],blob=URL.createObjectURL(new Blob([buf.slice(off+tex.byteOffset,off+tex.byteOffset+tex.byteLength)],{type:'image/jpeg'}))
 let map=await new T.TextureLoader().loadAsync(blob);URL.revokeObjectURL(blob);map.anisotropy=8;map.flipY=false;map.colorSpace=T.SRGBColorSpace
 if(!el.isConnected)return
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.05,60),ctrl=new OrbitControls(camera,gfx)
 const mat=new T.MeshPhysicalMaterial({map,roughness:.54,clearcoat:.13,clearcoatRoughness:.29,side:T.DoubleSide})
 const ranges=meta.extras?.finishes
 if(ranges?.length){
  const kinds=new Float32Array(geo.attributes.position.count)
  ranges.forEach(([start,kind],i)=>kinds.fill(kind,start,ranges[i+1]?.[0]??kinds.length))
  geo.setAttribute('finishId',new T.BufferAttribute(kinds,1))
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float finishId; varying float coating;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coating=finishId;')
   shader.fragmentShader='varying float coating;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float matteMask=step(3.5,coating);
      float glassMask=step(2.5,coating)-matteMask;
      float barrelMask=step(1.5,coating)-step(2.5,coating);
      float enamelMask=step(.5,coating)-step(1.5,coating);
      float brightness=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      roughnessFactor=mix(.59,.435,smoothstep(.04,.75,brightness));
      roughnessFactor=mix(roughnessFactor,.385,enamelMask);
      roughnessFactor=mix(roughnessFactor,.365,barrelMask);
      roughnessFactor=mix(roughnessFactor,.155,glassMask);
      roughnessFactor=mix(roughnessFactor,.86,matteMask);
      // Compress baked highlights on curved glossy surfaces before relighting.
      float sheenMask=glassMask*.38+barrelMask*.43+enamelMask*.18;
      diffuseColor.rgb/=1.+sheenMask*brightness*2.35;
      diffuseColor.rgb*=1.0+.125*smoothstep(.23,.8,brightness)-.27*barrelMask;
    `)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      material.clearcoat=(.043+.17*enamelMask+.41*glassMask)*(1.-matteMask);
      material.clearcoatRoughness=.34-.18*enamelMask-.26*glassMask;
      material.specularColor*=mix(.61+.28*enamelMask+.12*barrelMask+.39*glassMask,.36,matteMask);
    `)
    .replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(vViewPosition);
      vec3 studioRay=reflect(-eyeRay,normal)*mat3(viewMatrix);
      float graze=1.-abs(dot(eyeRay,normal));
      float ribbon=exp(-pow(abs(studioRay.x+.51)*20.,2.))*smoothstep(-.55,-.08,studioRay.y)*smoothstep(.0,.4,studioRay.z);
      float card=exp(-pow(abs(studioRay.x-.65)*9.,2.))*smoothstep(-.42,.37,studioRay.y);
      outgoingLight+=glassMask*(vec3(.118,.164,.174)*ribbon+vec3(.084,.08,.105)*card+vec3(.042,.056,.069)*graze*graze);
      outgoingLight+=enamelMask*vec3(.038,.041,.045)*(card+.34*ribbon);
      #include <opaque_fragment>
    `)
  }
 }
 const obj=new T.Mesh(geo,mat)
 obj.castShadow=obj.receiveShadow=true;scene.add(obj)
 const renderer=gl?hardware(gfx,gl,scene,true):(await import('./soft.mjs?v=12')).software(gfx,[obj])
 if(gl&&ranges?.length){
  const key=scene.children.find(o=>o.isDirectionalLight)
  if(key){
   key.castShadow=true
   key.shadow.normalBias=.004
   key.shadow.bias=-.00015
   key.shadow.radius=3
   renderer.r.shadowMap.enabled=true
   renderer.r.shadowMap.needsUpdate=true
  }
  scene.environmentIntensity=.86
  renderer.r.setPixelRatio(Math.min(2.5,Math.max(1.75,devicePixelRatio||1)))
 }
 const shade=document.createElement('div');shade.className='floor'
 geo.computeBoundingBox();const shadow=footprint(shade,[obj],geo.boundingBox)
 const ray=new T.Raycaster(),lines=document.createElementNS('http://www.w3.org/2000/svg','svg'),layer=document.createElement('div')
 lines.classList.add('leaders');layer.className='pins';el.replaceChildren(shade,gfx,lines,layer)
 ctrl.enablePan=false;ctrl.minDistance=2.65;ctrl.maxDistance=17;ctrl.rotateSpeed=.82
 let w=1,h=1,selected=-1,hide=false,items=[],els=[],dist,dead=false
 let home=()=>{camera.position.copy(V(.485,.267,1).normalize().multiplyScalar(dist));ctrl.update();draw()}
 function fit(){
 if(!el.clientWidth||!el.clientHeight)return
 w=el.clientWidth;h=el.clientHeight
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.resize(w,h)
 let [x,y,z]=d.dims;dist=Math.max(4,Math.max((x+.42*z)/camera.aspect,y+.21*z+.08*x)/.39+.22*z)
 dist=Math.min(dist,16)
 home()
 }
 let verts
 function nearest(f){
 if(f.auto&&!f.point&&Number.isInteger(f.face)){
  if(!verts){verts=[];const a=geo.attributes.position;for(let i=0;i<a.count;i+=3)verts.push([a.getX(i),a.getY(i),a.getZ(i)])}
  Object.assign(f,project(f,d.dims,verts))
 }
 if(f.point)return V(...f.point)
 let [x,y,z]=d.dims,place=[[0,0,1],[-.39,.38,1],[.39,.38,1],[-.39,-.38,1],[.39,-.38,1],[0,1,0],[0,-1,0],[0,0,-1],[-1,0,0],[1,0,0]][f.zone]||[0,0,1]
 const p=V(...place).multiply(V(x,y,z)),v=V(),arr=geo.attributes.position;let best=1e5,q=V()
 for(let k=0;k<arr.count;k+=3){v.fromBufferAttribute(arr,k);let t=v.distanceToSquared(p);if(t<best){best=t;q.copy(v)}}
 return q
 }
 function draw(){
 if(dead)return
 renderer.draw(camera);shadow(camera,w,h,selected)
 lines.replaceChildren();let sides=[[],[]],coords=[]
 items.forEach((f,i)=>{
 let q=f.pt.clone().project(camera),x=(1+q.x)*w*.5,y=(1-q.y)*h*.5
 let {pin,label}=els[i],visible=!hide&&x>=0&&y>=0&&x<w&&y<h
 let dir=camera.position.clone().sub(f.pt).normalize()
 if(f.n&&dir.dot(f.n)<(f.verify?.2:-.1))visible=false
 pin.hidden=label.hidden=!visible
 if(!visible)return
 pin.style.left=x+'px';pin.style.top=y+'px';pin.classList.toggle('sel',i===selected)
 let side=x>w/2?1:0
 if(selected!==i&&((w<450&&selected!==-1)||items.filter(x=>!x.verify).length>4)){label.hidden=true;return}
 sides[side].push({x,y,i,label})
 })
 sides.forEach((list,k)=>{
 list.sort((a,b)=>a.y-b.y)
 let last=10
 list.forEach(({x,y,i,label},index)=>{
 let width=label.offsetWidth,height=label.offsetHeight
 let top=Math.max(last,Math.min(h-48-height-(list.length-index-1)*60,y-(y<h*.5?80:-22)))
 top=Math.max(8,Math.min(h-height-10,top));last=top+height+6
 let left=k?w-width-12:12
 label.style.cssText='left:'+left+'px;top:'+top+'px';label.classList.toggle('sel',i===selected)
 let end=k?left:left+width,ty=top+height/2
 let poly=document.createElementNS(lines.namespaceURI,'polyline');poly.setAttribute('points',x+','+y+' '+(x+(end-x)*.55)+','+ty+' '+end+','+ty);poly.setAttribute('stroke',selected===i?'#dd791b':'#83867c');poly.setAttribute('fill','none');poly.setAttribute('stroke-width','1.4');lines.append(poly)
 })
 })
 }
 function set(flaws){
 items=flaws.map((f,i)=>({pt:nearest(f),...f,n:f.normal?V(...f.normal):V(...([[0,0,1],[0,0,1],[0,0,1],[0,0,1],[0,0,1],[0,1,.03],[0,-1,.03],[0,0,-1],[-1,0,0],[1,0,0]][f.zone]||[0,0,1]))}))
 layer.replaceChildren();els=items.map((f,i)=>{
 let pin=document.createElement('button'),label=document.createElement('button')
 pin.className='pin';pin.textContent=f.verify?'?':i+1;label.className='callout';if(f.verify){pin.style.background='#ffb689';label.style.borderColor='#f3a570'}
 if(f.pic){let img=document.createElement('img');img.src=f.pic;label.append(img)}
 let span=document.createElement('span');span.textContent=f.text||'损耗 '+(i+1);label.append(span)
 label.onclick=pin.onclick=()=>{focus(i);onTap(i)}
 layer.append(pin,label);return {pin,label}
 });draw()
 }
 function focus(i){
 if(!items[i])return
 selected=i;hide=false;let f=items[i],n=f.n||V(...([[0,0,1],[0,0,1],[0,0,1],[0,0,1],[0,0,1],[0,1,.03],[0,-1,.03],[0,0,-1],[-1,0,0],[1,0,0]][f.zone]||[0,0,1]))
 camera.position.copy(n.clone().normalize().multiplyScalar(dist*.91));ctrl.update();draw()
 }
 let down
 gfx.onpointerdown=e=>down=[e.clientX,e.clientY]
 gfx.onpointerup=e=>{
 if(!onPick||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const r=gfx.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera)
 const p=ray.intersectObject(obj)[0];if(p)onPick(p.point.toArray(),camera.position.clone().normalize().toArray())
 }
 ctrl.addEventListener('change',draw);let ro=new ResizeObserver(fit);ro.observe(el);fit();set(d.flaws)
 function snapshot(){
  renderer.draw(camera)
  const shot=document.createElement('canvas'),c=shot.getContext('2d')
  const W=shot.width=Math.min(1280,gfx.width),H=shot.height=Math.round(W*gfx.height/gfx.width)
  const grad=c.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#f1f2ee');grad.addColorStop(1,'#e7e9e5')
  c.fillStyle=grad;c.fillRect(0,0,W,H)
  if(!shade.hidden)c.drawImage(shade.firstChild,0,0,W,H)
  c.drawImage(gfx,0,0,W,H);return shot.toDataURL('image/jpeg',.93)
 }
 return {set,focus,snapshot,home(){selected=-1;home()},toggle(){hide=!hide;draw();return hide},dispose(){dead=true;ro.disconnect();ctrl.dispose();map.dispose();geo.dispose();obj.material.dispose();renderer.dispose()}}
}
