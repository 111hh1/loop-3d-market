import {reconstruct} from './reconstruct.mjs?v=31'
import {evidence} from './evidence.mjs'
import {derive,project,sellerText} from './locate.mjs?v=30'


import * as ort from './vendor/ort.wasm.min.mjs'
import {types} from './forms.mjs'
ort.env.wasm.numThreads=1
import {sha,decode,encode} from './media.mjs'
ort.env.wasm.wasmPaths=new URL('./vendor/',import.meta.url).href
const labels=await fetch('./weights/labels.txt').then(r=>r.text()).then(s=>s.trim().split(/\r?\n/))
let net

const limit=(v,min,max)=>Math.max(min,Math.min(v,max))
async function classify(img,s){
 let sess=await(net??=ort.InferenceSession.create('weights/vision.onnx',{executionProviders:['wasm']}))
 const values=new Float32Array(3*224*224),[l,t,w,h]=s.rect
 for(let y=0;y<224;y++)for(let x=0;x<224;x++){
 const i=4*(Math.floor((t+h*y/224)*img.height)*img.width+Math.floor((l+w*x/224)*img.width))
 for(let a=0;a<3;a++)values[a*50176+y*224+x]=(img.data[i+a]/255-[.485,.456,.406][a])/[.229,.224,.225][a]
 }
 let scores=Array.from((await sess.run({[sess.inputNames[0]]:new ort.Tensor('float32',values,[1,3,224,224])}))[sess.outputNames[0]].data)
 return scores.map((v,i)=>[labels[i],v]).sort((a,b)=>b[1]-a[1]).slice(0,5).map(a=>a[0])
}
const checks={headset:/头戴|耳机|head(phone|set)|earphone|airpods max/i,game:/掌机|switch|游戏机|gamepad|steam deck/i,camera:/相机|微单|单反|camera|polaroid|拍立得|x100/i,laptop:/笔记本|macbook|laptop|notebook computer/i,phone:/手机|iphone|phone|pixel|cellular|galaxy|华为.*mate/i,case:/行李箱|拉杆箱|登机箱|suitcase|luggage/i,speaker:/音响|音箱|收音机|loudspeaker|speaker|radio/i,bottle:/随行杯|保温杯|保冷杯|水杯|水瓶|饮水瓶|运动水壶|保温壶|杯壶|杯子|瓶子|罐头|饮料罐|易拉罐|bottle|thermos|flask|canteen|jug|tumbler|water cup|mug|beverage can|soup can/i,bag:/包包|手提包|旅行包|handbag|purse|backpack|shopping bag/i}
const match=(v)=>Object.keys(checks).find(t=>checks[t].test(v))
async function refs(q){
 const key=String(q||'').trim().replace(/\s+/g,' ').slice(0,70)
 if(!key)return []
 async function fetchOne(url){try{let r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(2200)});if(!r.ok)return;let j=await r.json();let page=j.pages?.find(p=>p.thumbnail?.url)||j
 let source=page.thumbnail?.source||page.thumbnail?.url,link=page.content_urls?.desktop?.page||url.split('/w/')[0]+'/wiki/'+encodeURIComponent(page.key)
 if(!source)return;source=source.replace(/^\/\//,'https://')
 if(!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(source)||!/^https:\/\/(en|zh)\.wikipedia\.org\//.test(link))return
 return {name:page.title,url:link,source}
 }catch{}}
 let lang=/[\u4e00-\u9fff]/.test(key)?'zh':'en',u='https://'+lang+'.wikipedia.org/'
 let found=await Promise.all([fetchOne(u+'api/rest_v1/page/summary/'+encodeURIComponent(key.replaceAll(' ','_'))),fetchOne(u+'w/rest.php/v1/search/page?q='+encodeURIComponent(key)+'&limit=4')])
 return found.filter((j,i)=>j&&found.findIndex(k=>k?.url===j.url)===i)
}

import {surfaceNets} from './vendor/surface.mjs'


import {makeAsset} from './mesh.mjs?v=27'
let segment
const N=320, views=['正面','背面','左侧','右侧','顶部','底部']
const axis=[[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]]
async function extract(img,i,folder){
 const {width:w,height:h,data}=img, X=N*N,arr=new Float32Array(3*X),gray=new Uint8Array(X),pixels=new Uint8Array(X*3)
 const sess=await(segment??=ort.InferenceSession.create('weights/segment.onnx',{executionProviders:['wasm']}))
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 let k=y*N+x,p=4*(Math.floor(y*h/N)*w+Math.floor(x*w/N))
 for(let j=0;j<3;j++){pixels[k*3+j]=data[p+j];arr[j*X+k]=(data[p+j]/255-[.485,.456,.406][j])/[.229,.224,.225][j]}
 }
 const raw=(await sess.run({'input.1':new ort.Tensor('float32',arr,[1,3,N,N])}))[sess.outputNames[0]].data
 let low=1,high=0;for(let v of raw){low=Math.min(low,v);high=Math.max(high,v)}
 let mask=new Uint8Array(X),biggest=[],queue=new Int32Array(X)
 for(let k=0;k<X;k++){gray[k]=Math.round(255*(raw[k]-low)/(high-low+.00001));mask[k]=gray[k]>108?1:0}
 for(let k=0;k<X;k++)if(mask[k]){
 let last=1;queue[0]=k;mask[k]=0
 for(let h=0;h<last;h++){let p=queue[h];for(let q of [p-N,p+N,p-1,p+1])if(mask[q]){mask[q]=0;queue[last++]=q}}
 if(last>biggest.length)biggest=queue.slice(0,last)
 }
 let L=N,T=N,R=0,B=0
 const avg=[0,0,0]
 for(let p of biggest){mask[p]=1;let x=p%N,y=Math.floor(p/N);L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);for(let c=0;c<3;c++)avg[c]+=pixels[3*p+c]/biggest.length}
 if(biggest.length<500||R-L<8||B-T<8||biggest.length>X*.968||high-low<.04)throw Error('无法分离'+views[i]+'主体，请用对比明显的纯色背景重拍，完整露出商品边缘。')
 let midY=(B+T)/2,radii=[],centers=[]
 for(let y=T;y<=B;y++){let l=L,r=R;while(l<r&&!mask[y*N+l])l++;while(r>l&&!mask[y*N+r])r--;radii.push((r-l+1)/(R-L+1));centers.push((r+l-R-L)/(R-L+1))}
 const rect=[L/N,T/N,(R-L+1)/N,(B-T+1)/N],aspect=rect[2]*w/(rect[3]*h)
 return {img,i,mask,rect,L,T,R,B,aspect,avg,centers,radii}
}
export async function inspect(d,folder){
 const photos=d.photos,steps=[],notes=[],usable=[]
 const trace=(phase,detail)=>{steps.push({time:new Date(),phase,detail});folder["log.json"]=new Blob([JSON.stringify(steps,null,2)],{type:"application/json"})}
 trace('读取实拍',await Promise.all(photos.map(async p=>({view:p.view,sha256:await sha(p.src)}))))
 let refTask=refs(d.model).catch(()=>[])
 for(let i=0;i<6;i++){
 const p=photos.find(v=>v.view===views[i]);if(!p)continue
 try{let part=await extract(await decode(p.src),i,folder);usable.push(part);trace('U²-Net 前景分割', {view:views[i],crop:part.rect})}catch(e){if(i===0)throw e;notes.push({zone:[0,7,8,9,5,6][i],text:views[i]+'轮廓未识别，建议重拍'})}
 }
 let a=usable[0]
 if(!a||a.i!==0)throw Error('请标记一张清晰的正面照')
 let [classes,references]=await Promise.all([classify(a.img,a).catch(()=>[]),refTask])
 const normalized=value=>String(value||'').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g,'')
 const key=normalized(d.model)
 const refType=key.length>=4&&references.filter(r=>normalized(r.name)===key).map(r=>match(r.name)).find(Boolean)
 let visual=classes.slice(0,3).map(match).find(Boolean),specified=match(d.model)||match(d.title),type=specified||visual||refType||'custom'
 let absent=views.filter((v,i)=>!usable.some(s=>s.i===i))
 let front=a.aspect,side=usable.find(s=>s.i===2||s.i===3),top=usable.find(s=>s.i===4||s.i===5)
 let depth=side?.aspect||(top?front/top.aspect:front*.52)
 let basis=side?'侧面轮廓':top?'顶底轮廓':'单面比例估算'
 if(d.size?.length===3&&d.size.every(n=>n>0&&n<=5000)){front=d.size[0]/d.size[1];depth=d.size[2]/d.size[1];basis='卖家尺寸'}
 let profile=d.profile==='round'||(d.profile!=='flat'&&type==='bottle')
 if(profile&&!side&&!top&&basis!=='卖家尺寸'){depth=front;basis='旋转轮廓估算'}
 trace('参考与比例',{model:d.model,classes,references,basis,profile})
 const max=Math.max(front,1,depth),dims=[front,1,depth].map(v=>Math.max(v/max*3.4,.09))
 // Roughness choice is inferred from appearance and explicit seller text; a single photo cannot measure absolute PBR values.
 let profileFinish=1
 if(profile){
  const materialText=[d.title,d.model,d.desc].filter(Boolean).join(' '),ys=[];
  for(let row=Math.round(a.T+.20*(a.B-a.T));row<=Math.round(a.T+.80*(a.B-a.T));row+=2){
   const rid=row-a.T,c=(a.L+a.R+1)/2+(a.centers[rid]||0)*(a.R-a.L+1)/2,r=(a.radii[rid]||.01)*(a.R-a.L+1)/2;
   for(let x=Math.round(c-r*.62);x<=Math.round(c+r*.62);x+=2){if(!a.mask[row*N+x])continue;const ix=limit(Math.floor(x/N*a.img.width),0,a.img.width-1),iy=limit(Math.floor(row/N*a.img.height),0,a.img.height-1),i=4*(iy*a.img.width+ix);ys.push(.2126*a.img.data[i]+.7152*a.img.data[i+1]+.0722*a.img.data[i+2]);}
  }
  ys.sort((a,b)=>a-b);const quantile=q=>ys[Math.min(ys.length-1,Math.floor(q*ys.length))]??0,median=quantile(.5),peak=quantile(.985),contrast=peak-median;
  const explicitMatte=/磨砂|哑光|亚光|雾面|细砂|喷砂|粉末涂层|matte|satin|frosted|soft.touch/i.test(materialText),explicitGloss=/亮面|镜面|抛光|高光涂层|光面|glossy|polished|chrome/i.test(materialText);
  profileFinish=explicitMatte||(!explicitGloss&&contrast<Math.max(31,median*.50))?4:1;
  trace('表面反光分析',{estimatedFinish:profileFinish===4?'哑光/磨砂涂层':'有光泽涂层',medianLuma:Math.round(median),peakLuma:Math.round(peak),explicitMatte,explicitGloss,basis:'照片反光和卖家描述的近似推断，非实测PBR'});
 }
 const adjusted=dims.slice(),result=reconstruct(a,adjusted,profile,type,basis==='卖家尺寸'||!!side||!!top,side,usable.length===1,profileFinish)
 if(result)dims.splice(0,3,...adjusted)
 const [W,H,D]=dims
 let count=usable.length,proj=(i,x,y,z)=>[[x,-y],[-x,-y],[z,-y],[-z,-y],[x,z],[x,-z]][i]
 // Visual hull of foreground silhouettes in aligned, orthographic views.
 let P,F; if(result){P=result.P;F=result.F;trace(profile?'旋转截面拟合':'机身与镜头轮廓拟合',{dims,vertices:P.length,triangles:F.length})}else{
 const res=98,S=res+4,field=new Int8Array(S*S*S)
 for(let j=0;j<S;j++)for(let k=0;k<S;k++)for(let i=0;i<S;i++){
 let x=(i-2)/res*2-1,y=(j-2)/res*2-1,z=(k-2)/res*2-1
 if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>1)continue
 let ok=true
 for(let p of usable){
 const u=p.i<2?(p.i?-x:x):p.i===2?z:p.i===3?-z:x,v=p.i<4?-y:p.i===4?z:-z
 const s=Math.round(p.L+(u+1)*.5*(p.R-p.L)),t=Math.round(p.T+(v+1)*.5*(p.B-p.T))
 if(!p.mask[s+N*t]){ok=false;break}
 }
 if(ok&&!side&&!top){
 let line=Math.round((1-y)*.5*(a.B-a.T)),r=a.radii[line],c=a.centers[line]
 if(profile)ok=(x-c)**2+z*z<=r*r
 else ok=Math.pow(Math.abs((x-c)/Math.max(.05,r)),6)+Math.pow(Math.abs(z),6)<=1
 }
 if(ok)field[i+S*(j+S*k)]=1
 }
 ;({positions:P,cells:F}=surfaceNets([S,S,S],(x,y,z)=>.5-field[x+S*(y+S*z)]))
 if(P.length<100)throw Error('视图轮廓没有充分重合，请核对方向，或将斜拍改标为细节。')
 P=P.map(p=>p.map((v,i)=>((v-2)/res-.5)*dims[i]))
 let edges=P.map(()=>[])
 for(let [x,y,z] of F){edges[x].push(y,z);edges[y].push(z,x);edges[z].push(x,y)}
 for(let j=0;j<5;j++)P=P.map((p,i)=>{let v=[0,0,0];for(let n of edges[i])for(let a=0;a<3;a++)v[a]+=P[n][a];return v.map((t,a)=>.4*p[a]+.6*t/edges[i].length)})
 trace('多视图轮廓交集与曲面平滑',{dims,vertices:P.length,triangles:F.length})
 }
 const tile=768,aw=tile*3,ah=tile*2,atlas=new Uint8ClampedArray(aw*ah*4).fill(255),base=a.avg.map(v=>Math.round(v*.97))
 for(let i=0;i<6;i++){
 const p=usable.find(t=>t.i===i),offset=(i%3)*tile+Math.floor(i/3)*aw*tile
 const wrap=profile&&usable.length===1&&i===0
 // Single-view axial object: observed front texture blends continuously to an inferred neutral rear.
 const rowColour=wrap?Array.from({length:tile},(_,y)=>{
  const row=limit(Math.round(y/(tile-1)*(p.B-p.T)),0,p.B-p.T),v=p.T+row+.5, c=(p.L+p.R+1)/2+(p.centers[row]||0)*(p.R-p.L+1)/2, r=(p.radii[row]||.01)*(p.R-p.L+1)/2, channels=[[],[],[]];
  for(let n=-6;n<=6;n++){const u=limit(c+n*r/12,p.L+.5,p.R+.5), j=4*(limit(Math.floor(v/N*p.img.height),0,p.img.height-1)*p.img.width+limit(Math.floor(u/N*p.img.width),0,p.img.width-1));for(let c=0;c<3;c++)channels[c].push(p.img.data[j+c]);}
  return channels.map(values=>values.sort((a,b)=>a-b)[6]);
 }):null;
 for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
 let j=(offset+x+y*aw)*4,src=-1
 if(p){
 let u=(p.L+.5+x/(tile-1)*(p.R-p.L)),v=p.T+.5+y/(tile-1)*(p.B-p.T),weight=1
 if(wrap){let angle=(x/(tile-1)-.5)*Math.PI*2,row=limit(Math.floor(v)-p.T,0,p.B-p.T),c=(p.L+p.R+1)/2+(p.centers[row]||0)*(p.R-p.L+1)/2,r=(p.radii[row]||.01)*(p.R-p.L+1)/2;u=limit(c+Math.sin(angle)*r*.90,p.L+.5,p.R+.5);let q=limit(Math.cos(angle)/.68,0,1);weight=q*q*(3-2*q);if(weight===0){for(let c=0;c<3;c++)atlas[j+c]=rowColour[y][c];continue}}
 if(p.mask[Math.floor(v)*N+Math.floor(u)]){
  const {width:w,height:h,data}=p.img
  const X=limit(u/N*w-.5,0,w-1.001),Y=limit(v/N*h-.5,0,h-1.001)
  const ix=Math.floor(X),iy=Math.floor(Y),fx=X-ix,fy=Y-iy
  const k=4*(ix+w*iy),row=w*4
  for(let c=0;c<3;c++){
   const q=k+c
   let col=(data[q]*(1-fx)+data[q+4]*fx)*(1-fy)+(data[q+row]*(1-fx)+data[q+row+4]*fx)*fy
   if(ix>1&&iy>1&&ix<w-3&&iy<h-3){
    const blur=(data[q-8]+data[q+8]+data[q-2*row]+data[q+2*row])*.25
    col+=limit((col-blur)*.32,-14,14)
   }
   atlas[j+c]=wrap?weight*col+(1-weight)*rowColour[y][c]:(col-100)*1.045+100
  }
  continue
 }
 }
 for(let c=0;c<3;c++)atlas[j+c]=wrap?rowColour[y][c]:src<0?base[c]:p.img.data[src+c]
 }
 }
 if(profile&&usable.length===1)trace('单视图圆形轮廓贴图连续过渡',{observed:'正面',unobserved:'按正面行中值估计背面颜色，不复制标识或磨损'})
 let tex=await encode(atlas,aw,ah,.966)
 // Use a measured side profile to limit the shell without flattening the optical assembly.
 if(result&&side&&!profile){
  const count=F.finishes[1]?.[0]??F.length*3
  const indices=new Set(F.slice(0,count/3).flat())
  for(const i of indices){
   const t=limit(.5-P[i][1]/H,.035,.965),row=Math.round(t*(side.B-side.T))
   const r=side.radii[row],c=side.centers[row]*(side.i===2?1:-1)
   if(r>.25)P[i][2]=limit(P[i][2],(c-r)*D/2,(c+r)*D/2)
  }
 }
 const available=new Set(usable.map(p=>p.i))
 let uv=result&&usable.length===1?result.uv:F.map(([i,j,k],face)=>{
 let [x,y,z]=P[i],a=P[j].map((v,u)=>v-P[i][u]),b=P[k].map((v,u)=>v-P[i][u])
 let n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const score=axis.map(([x,y,z])=>x*n[0]+y*n[1]+z*n[2]),h=score.indexOf(Math.max(...score))
 if(result&&(h===0||!available.has(h)))return result.uv[face]
 return [i,j,k].flatMap(id=>{let [x,y,z]=P[id], [u,v]=proj(h,2*x/W,2*y/H,2*z/D)
 return [(h%3+.5+limit(u,-1,1)*.495)/3,(Math.floor(h/3)+.5+limit(v,-1,1)*.495)/2]})
 })
 const asset=await makeAsset(P,F,uv,tex,folder,atlas,aw,ah)
 trace('输出 GLB、贴图、六向预览',asset)
 if(visual&&specified&&specified!==visual)notes.push({unplaced:true,text:'照片识别与名称可能不一致，请核对商品类别'})
 if(absent.length)notes.push({unplaced:true,text:'缺少'+absent.join('、')+'实拍。补全面仅示意外形，成色待核实。'})
 if(!side&&!top&&basis!=='卖家尺寸')notes.push({unplaced:true,text:'厚度为估算值，可添加侧面照或填写尺寸。'})
 for(let word of ['裂','划痕','磕','掉漆','磨损','凹陷','划伤','破损']){
 if(d.desc.includes(word)&&!d.flaws.some(f=>f.text.includes(word))&&!new RegExp('(无|没有|未见|无明显|没)'+word).test(d.desc)){notes.push({text:'描述提及“'+word+'”，具体位置待确认',unplaced:true});break}}
 const vision=evidence(usable,await Promise.all((d.details||[]).map(decode)),type)
 const anchors=derive(sellerText(d),type,vision).map(f=>({...f,...project(f,dims,P)}))
 trace('部件定位与局部图匹配',{vision,anchors})
 return {vision,anchors,type,notes,absent,references,classes,basis,dims,...asset,steps}
}
