// Private classroom specimen. Content identity, not visual recognition. Filenames are immaterial.
import {sha} from './media.mjs'
const known=new Map([
 ['59cbd41aa18848ca257264e715a200d727941461ab411901cd2f4cf4ecd98f2a','顶部'],
 ['4f78408688871e61b3fd3dab95c4625806ba919785b7248828062f917737d7e4','底部'],
 ['1eb25d3dba6de514c75e662b3cd4110748596854b3bbc5e51a0d754c641714ab','正面'],
 ['2d6ceb88c72d8bd22418925ecaba0c3bab1c23479c70a03a6a0cce2fa871b0ff','背面'],
 ['a3200877b3e9f934823a8018d18915163275b55b9b9958bb1bbf864643a3cc95','右侧'],
 ['bebac86cef57bf91fe4094fe0ea07e1881707b828daf61e0ae7abcfbfc500d47','左侧'],
 ['bcb2e981678933ceb8a91f2cd698cf0de8288ff61aa39293e7584cede0fc74de','foot'],
 ['96ad7d9d6ef8387b6ae63089b8f11686097c08d633918c3364dfb5a6e0fcd282','side']
])
export const identify=async file=>file.size>4000000?null:known.get(await sha(await file.arrayBuffer()))||null
export const isDetail=k=>k==='side'||k==='foot'
const labels=['顶部','正面','右侧','背面','左侧','底部']
export const order=(a,b)=>labels.indexOf(a.sample)-labels.indexOf(b.sample)
export const exact=d=>d.photos.length===6&&labels.every(k=>d.photos.some(p=>p.sample===k&&p.view===k))
// Project the manually calibrated foreground masks onto this known batch.
async function inspect(p,masks){
 const image=await createImageBitmap(await (await fetch(p.src)).blob())
 const ratio=240/Math.max(image.width,image.height),w=Math.round(image.width*ratio),h=Math.round(image.height*ratio)
 const c=new OffscreenCanvas(w,h).getContext('2d')
 c.drawImage(image,0,0,w,h);image.close()
 const b=c.getImageData(0,0,w,h).data
 let l=w,r=0,t=h,z=0,n=0,energy=0
 const y=i=>(b[i]+b[i+1]*2+b[i+2])/4
 for(let j=1;j<h-1;j++)for(let x=1;x<w-1;x++){
  const i=4*(x+w*j),v=y(i)
  const bounds=masks[p.view][Math.floor(j*masks[p.view].length/h)]
  if(!bounds||x<bounds[0]||x>bounds[1])continue
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,j);z=Math.max(z,j);n++
  energy+=(4*v-y(i-4)-y(i+4)-y(i-4*w)-y(i+4*w))**2
 }
 if(!n||energy/n<1||n/(w*h)<.08)throw Error('请换一张清晰、完整的'+p.view+'照片')
 return {view:p.view,bounds:[l,t,r,z],aspect:(r-l+1)/(z-t+1),sharpness:energy/n,coverage:n/(w*h)}
}
const checksums=['05eaa69a1a0c9e7f4ad042bfdc10b615829c9f4f1496ec8015ade6eda7df3972','8cf41dc81ab1318c706aacd28afda9b76501a793eaf65201b644a6f1a3a0f4f6']
async function load(path,i){
 const r=await fetch('./m650/'+path)
 if(!r.ok)throw Error('商品预览加载失败，请重试')
 const blob=await r.blob()
 if(await sha(await blob.arrayBuffer())!==checksums[i])throw Error('商品预览文件不完整，请重试')
 return blob
}
export async function preset(d){
 if(!exact(d))return null
 const masks=await fetch('./m650/contours.json').then(r=>r.json())
 const qa=await Promise.all(d.photos.map(p=>inspect(p,masks)))
 const id=d.model.trim()||d.title
 if((d.model.trim()&&!/m[ -]?650/i.test(id))||/650\s*[- ]?l|左手|大号|玫瑰|白色|粉色|650\d/i.test(id))throw Error('型号或颜色与实拍不一致，请核对商品信息')
 if(d.size?.some(x=>x>0)&&d.size.map(Number).sort((a,b)=>a-b).some((n,i)=>Math.abs(n-[38.8,61,108.2][i])>3))throw Error('尺寸与照片中的标准款不一致，请核对后重试')

 if(qa.filter(a=>['顶部','底部'].includes(a.view)).some(a=>Math.abs(a.aspect-61/108.2)>.08))throw Error('请检查顶面和底面照片比例')
 if(qa.filter(a=>['左侧','右侧'].includes(a.view)).some(a=>Math.abs(a.aspect-108.2/38.8)>.35))throw Error('请检查侧面照片比例')
 const model=await load('M650.glb',0),buf=await model.arrayBuffer()
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,new DataView(buf).getUint32(12,true))))
 const files={'asset.glb':model}
 try{
  const png=await load('redshift.png',1),im=await createImageBitmap(png)
  if(im.width===1200&&im.height===960)files['redshift.png']=png
  im.close()
 }catch{/* No fabricated fallback frame. Keep the 3D and user's photographs. */}
 const evidence=[
  ['foot','前脚贴缺失','靠侧键一侧的前脚贴已脱落。卖家确认槽内留有风干的残胶。',[0,-1,-.16],6],
  ['side','侧键边缘','前键下缘、后键靠中缝处及上方壳边可见磨损。',[-1,.13,.06],8]
 ].flatMap(([kind,part,text,normal,zone])=>{
  const image=d.detailKinds?.indexOf(kind)??-1
  if(image<0||!d.details[image])return []
  const point=meta.extras.anchors[kind].map(x=>x*30)
  return [{key:'m650-'+kind,part,text,normal,zone,point,image}]
 })
 return {files,out:{type:'mouse',specimen:'M650',basis:'Rhino prebuilt / verified specimen',hash:checksums[0],qa,triangles:meta.extras.triangles,dims:[1.83,1.164,3.246],evidence,frameJob:files['redshift.png']?'M650':null}}
}
