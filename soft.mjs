import * as T from 'three'
// Perspective z-buffer for browsers where WebGL2 is disabled.
export function software(canvas,body){
 const ctx=canvas.getContext('2d')
 let w,h,pic,depth,rgba
 const prepared=body.map(o=>{
  const g=o.geometry,mat=o.material
  let image,texW,texH
  if(mat.map){
   const t=document.createElement('canvas'),source=mat.map.image
   texW=t.width=source.width;texH=t.height=source.height
   const c=t.getContext('2d');c.drawImage(source,0,0);image=c.getImageData(0,0,texW,texH).data
  }
  return {print:mat.alphaTest>.4&&['logo','bottomPrint','trimWear'].includes(mat.name),ao:g.attributes.shade?.array,lens:mat.userData.kind==="lens",image,texW,texH,uv:g.attributes.uv?.array,p:g.attributes.position.array,n:g.attributes.normal.array,i:g.index?.array||Uint32Array.from({length:g.attributes.position.count},(_,i)=>i),screen:new Float32Array(g.attributes.position.count*4),base:mat.color.clone().convertLinearToSRGB().toArray().map(c=>c*255),rough:mat.roughness,metal:mat.metalness,glow:mat.emissive.getHex()!==0}
 })
 return {resize(a,b){
  const k=Math.min(1.65,1024/Math.max(a,b))
  canvas.width=w=Math.round(a*k);canvas.height=h=Math.round(b*k)
  pic=ctx.createImageData(w,h);rgba=pic.data;depth=new Float32Array(w*h)
 },draw(camera){
  camera.updateMatrixWorld();let m=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
  rgba.fill(0);depth.fill(-Infinity)
  const v=camera.position.clone().normalize(),half=new T.Vector3(-.44,.78,.51).add(v).normalize()
  for(let {p,n,i,print,ao,lens,image,texW,texH,uv,screen:s,base,rough,metal,glow} of prepared){
   for(let j=0,k=0;j<p.length;j+=3,k+=4){
    let x=p[j],y=p[j+1],z=p[j+2],z0=m[3]*x+m[7]*y+m[11]*z+m[15],f=1/z0
    s[k]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*f)*w*.5
    s[k+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*f)*h*.5
    s[k+2]=f
    const a=n[j],b=n[j+1],c=n[j+2],dot=a*half.x+b*half.y+c*half.z
    const light=glow?1.12:.57+.14*b+.43*Math.max(0,-.52*a+.68*b+.52*c)+.22*Math.max(0,.68*a+.42*b-.63*c)+(.21+.4*metal+(lens?1.3:0))*Math.pow(Math.max(dot,0),12/rough)
    s[k+3]=ao?light*Math.sqrt(ao[j/3]/255):light
   }
   for(let j=0;j<i.length;j+=3){
    const a=i[j]*4,b=i[j+1]*4,c=i[j+2]*4
    if(s[a+2]<=0||s[b+2]<=0||s[c+2]<=0)continue
    let x=s[a],y=s[a+1],x1=s[b],y1=s[b+1],x2=s[c],y2=s[c+1]
    let det=(y1-y2)*(x-x2)+(x2-x1)*(y-y2);if(Math.abs(det)<.00001)continue
    let l=Math.max(0,Math.ceil(Math.min(x,x1,x2))),r=Math.min(w-1,Math.floor(Math.max(x,x1,x2))),t=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bot=Math.min(h-1,Math.floor(Math.max(y,y1,y2)))
    for(let v=t;v<=bot;v++)for(let u=l;u<=r;u++){
     let f=((y1-y2)*(u-x2)+(x2-x1)*(v-y2))/det,g=((y2-y)*(u-x2)+(x-x2)*(v-y2))/det,k=1-f-g
     if(f<-.00001||g<-.00001||k<-.00001)continue
     const idx=v*w+u,d=f*s[a+2]+g*s[b+2]+k*s[c+2]
     if(d<=depth[idx])continue
     depth[idx]=d
     const lum=f*s[a+3]+g*s[b+3]+k*s[c+3],spec=Math.max(0,lum-1)*74
     if(image){
      const U=j=>Math.max(0,Math.min(.999999,(f*s[a+2]*uv[a/2+j]+g*s[b+2]*uv[b/2+j]+k*s[c+2]*uv[c/2+j])/d))
      const px=4*(Math.floor(U(0)*texW)+texW*Math.floor(U(1)*texH))
      if(print&&image[px+3]<115)continue
      for(let q=0;q<3;q++)rgba[4*idx+q]=image[px+q]*(ao?lum:.32+.68*lum)*(print?base[q]/255:1)+spec
     }else for(let q=0;q<3;q++)rgba[4*idx+q]=base[q]*lum+spec
     rgba[4*idx+3]=255
    }
   }
  }
  ctx.putImageData(pic,0,0)
 },dispose(){prepared.length=0;pic=rgba=depth=null}}
}
