const urls=new Map()
export function asset(id,name='asset.glb'){return urls.get(id+'/'+name)}
function loadFiles(id,files){
 if(asset(id))return
 for(const u of urls.values())URL.revokeObjectURL(u)
 urls.clear()
 for(const [key,blob] of Object.entries(files))urls.set(id+'/'+key,URL.createObjectURL(blob))
}
const db=new Promise((resolve,reject)=>{
 const r=indexedDB.open('loop-market-web',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('items')
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
})
async function read(key){
 const d=await db
 return new Promise((res,rej)=>{
 const req=d.transaction('items').objectStore('items').get(key)
 req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)
 })
}
async function write(values){
 const d=await db
 return new Promise((res,rej)=>{
 const tx=d.transaction('items','readwrite'),store=tx.objectStore('items')
 for(const [k,v] of Object.entries(values))v===null?store.delete(k):store.put(v,k)
 tx.oncomplete=()=>res(true);tx.onabort=()=>rej(Error('保存失败，请检查浏览器剩余空间'))
 })
}
function model(data){
 return new Promise((resolve,reject)=>{
 const w=new Worker(new URL('./worker.mjs?v=27',import.meta.url),{type:'module'})
 const timer=setTimeout(()=>finish({error:'加载超时，请检查网络后重试'}),180000)
 function finish(v){clearTimeout(timer);w.terminate();v.error?reject(Error(v.error)):resolve(v)}
 w.onmessage=e=>finish(e.data)
 w.onerror=e=>finish({error:e.message||'浏览器无法启动建模，请使用新版 Chrome 或 Edge'})
 w.postMessage(data)
 })
}
const localStudio=location.origin==='http://127.0.0.1:48127'
async function refine(result,input){
 const {out,files}=result
 const mm=out.basis==='卖家尺寸'?Math.max(...input.size):0
 try{
  const response=await fetch('/process',{method:'POST',headers:{'X-Loop':'seller','X-Size':String(mm)},body:files['asset.glb'],signal:AbortSignal.timeout(42000)})
  if(!response.ok)throw Error('Rhino unavailable')
  const refined=await response.blob()
  if(refined.size!==files['asset.glb'].size)throw Error('Incomplete file')
  const {sha}=await import('./media.mjs')
  out.hash=await sha(await refined.arrayBuffer())
  files['asset.glb']=refined
  out.frameJob=response.headers.get('x-job')
  out.steps.push({time:new Date(),phase:'Rhino 分件与法线调整',detail:{hash:out.hash}})
 }catch{out.localMiss=true}
 files['log.json']=new Blob([JSON.stringify(out.steps,null,2)],{type:'application/json'})
}
export async function studioFrame(id,job,alive){
 if(!job)return
 if(asset(id,'redshift.png'))return asset(id,'redshift.png')
 if(!localStudio||job==='M650')return
 for(let i=0;i<100&&alive();i++){
  const r=await fetch('/frames/'+job,{headers:{'X-Loop':'seller'},signal:AbortSignal.timeout(6500)})
  if(r.status===202){await new Promise(ok=>setTimeout(ok,3000));continue}
  if(r.status!==200||r.headers.get('content-type')!=='image/png')return
  const blob=await r.blob(),bm=await createImageBitmap(blob)
  const valid=bm.width===1200&&bm.height===960
  bm.close()
  if(!valid)return
  const saved=await read('model/'+id)
  if(saved?.out.frameJob!==job)return
  saved.files['redshift.png']=blob
  await write({['model/'+id]:saved})
  if(!alive())return
  if(!asset(id,'redshift.png'))urls.set(id+'/redshift.png',URL.createObjectURL(blob))
  return asset(id,'redshift.png')
 }
}
export async function api(url,data){
 const [action,id]=url.split('/')
 if(action==='list')return await read('list').catch(()=>[])||[]
 if(action==='draft')return data?write({draft:data}):read('draft')
 if(action==='build'&&!id){
 const input=structuredClone(data),key=crypto.randomUUID()
 input.desc??='';input.title??='';input.model??=''
 const result=await (await import('./specimen.mjs')).preset(input) || await model(input)
 if(localStudio&&!result.out.specimen)await refine(result,input)
 await write({['model/'+key]:result})
 return {id:key}
 }
 if(action==='item'||action==='build'){
 const result=await read('model/'+id)
 if(!result)throw Error('当前浏览器中没有这件商品，请返回首页')
 loadFiles(id,result.files)
 if(action==='build')return result.out
 const item=await read('item/'+id)
 if(!item)throw Error('该商品尚未发布')
 return {...item,...result.out}
 }
 if(action==='publish'){
 const item={...data,price:Number(data.price),origin:Number(data.origin)||0,stamp:Date.now(),owner:'我的小铺'}
 if(!item.id||!asset(item.id)||!item.title.trim()||!(item.price>0))throw Error('请核对商品信息并完成建模')
 const {id,title,city,price,grade,ship,model,owner,cat}=item
 const card={id,title,city,price,grade,ship,model,owner,cat,photos:item.photos.slice(0,1),count:item.flaws.length}
 const list=await read('list')||[]
 await write({['item/'+id]:item,draft:null,list:[card,...list.filter(v=>v.id!==id)]})
 return {id}
 }
 throw Error('操作失败')
}
