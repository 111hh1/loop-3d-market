import * as T from 'three'

// Light cards are only visible in reflections. Filter them once for all roughness levels.
export function studio(renderer,one=false){
 const room=new T.Scene(),plane=new T.PlaneGeometry(1,1)
 room.background=new T.Color(.125,.138,.156)
 function card(x,y,z,w,h,power,tint){
  const panel=new T.Mesh(plane,new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power),toneMapped:false}))
  panel.scale.set(w,h,1);panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel)
 }
 if(one){
 room.background=new T.Color(.052,.055,.064)
 card(.14,1.1,5.25,.78,3.51,2.1,0xfffcf8)
 card(-2.01,-.6,5.18,.52,3.9,2.73,0xfffcf9)
 card(-4,3.4,3.4,5.4,5.7,6.1,0xfffcfa)
 card(-3,.66,4.8,1.53,4.92,4.7,0xf4f8ff)
 card(-1.62,.65,4.8,.22,4.87,3.45,0xf7fbff)
 card(3.9,.7,2.1,1.65,5.63,2.85,0xf1f4ff)
 card(4.5,2,-4,4.3,4.3,3.55,0xe5ecff)
 card(0,5,-1,6.2,2.49,2.54,0xfefbff)
 card(-1.6,.6,-4,2.35,4.3,2.85,0xffffff)
 card(0,-4,0,20,20,.36,0xe6e1de)
 }else{
 card(-4,3.8,3.7,5.6,4.2,6.6,0xfffcf8)
 card(4.5,1.3,1.85,1.25,6.6,3.3,0xe2edff)
 card(-1,5,-2,5.8,4.2,3.3,0xf5f8ff)
 card(2.4,1,-4,3.5,5,3.1,0xf5f9ff)
 card(-4,-.8,-1.7,.85,6.3,1.9,0xffffff)
 card(0,-4,0,18,18,.27,0xe3e0d9)
 card(-1.5,.55,5,.65,2.1,2.8,0xffffff)
 card(.1,1.1,5.7,3.2,3.9,1.37,0xf4f8ff)
 }
 const pm=new T.PMREMGenerator(renderer),env=pm.fromScene(room,.012)
 pm.dispose();plane.dispose();room.children.forEach(p=>p.material.dispose())
 return env
}

// Project the bottom of each product into the same perspective as its model.
export function footprint(host,body,bounds){
 const bottom=bounds.min.y, points=[],size=bounds.getSize(new T.Vector3())
 for(const obj of body){
  const a=obj.geometry.attributes.position
  for(let i=0;i<a.count;i++)if(a.getY(i)<bottom+.048*size.y)points.push(new T.Vector3(a.getX(i),bottom,a.getZ(i)))
 }
 const hull=[]
 function push(p){
  while(hull.length>=2){
   const b=hull.at(-1),a=hull.at(-2)
   if((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>0)break
   hull.pop()
  }
  hull.push(p)
 }
 points.sort((a,b)=>a.x-b.x||a.z-b.z)
 points.forEach(push)
 const first=hull.slice(0,-1);hull.length=0;points.reverse().forEach(push)
 const edge=first.concat(hull.slice(0,-1))
 host.style.cssText='position:absolute;inset:0;width:100%;height:100%;background:none;filter:none;pointer-events:none'
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 host.replaceChildren(canvas)
 const p=new T.Vector3()
 return (cam,w,h,chosen)=>{
  const vis=Math.min(1,(cam.position.y-bottom)/Math.max(size.y,.1)*1.3)
  host.hidden=vis<=0||chosen>=0
  if(host.hidden)return
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h)
  ctx.beginPath()
  for(const a of edge){
   p.copy(a).project(cam)
   if(p.z>1||p.z< -1)return
   ctx.lineTo((1+p.x)*w/2,(1-p.y)*h/2)
  }
  ctx.closePath()
  for(const [blur,opacity,shift] of [[.035,.17,.011],[.009,.24,.003],[.003,.14,0]]){
   ctx.save();ctx.translate(h*shift,0);ctx.filter='blur('+Math.max(1,h*blur)+'px)'
   ctx.fillStyle='rgba(28,32,37,'+(opacity*vis)+')';ctx.fill();ctx.restore()
  }
 }
}
