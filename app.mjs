import {identify,isDetail,exact,order} from './specimen.mjs'
import {catalog} from './catalog.mjs?v=20'
import {derive,sellerText} from './locate.mjs?v=30'
import {cats,types,zone} from './forms.mjs'
import {viewer,asset} from './view.mjs?v=31'
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],root=$('#root'),icons=()=>lucide.createIcons(),ico=n=>'<i data-lucide="'+n+'"></i>',esc=v=>String(v??'').replace(/[<>"'&]/g,k=>'&#'+k.charCodeAt(0)+';')
let active=null,serial=0,tt,search='',state='',lastDraft=null,watch
function toast(s){$('#toast').textContent=s;$('#toast').className='on';clearTimeout(tt);tt=setTimeout(()=>$('#toast').className='',3200)}
function pop(inner){$('#inside').innerHTML=inner;$('#modal').showModal();icons()}
$('#modal').onclick=e=>{if(e.target===$('#modal'))$('#modal').close()}
function zoom(src){pop('<img class="large" src="'+src+'">')}
import {api,studioFrame} from './store.mjs?v=31'
const saved=()=>JSON.parse(localStorage.getItem('saved')||'[]')
function like(id){let l=saved(),is=l.includes(id);localStorage.setItem('saved',JSON.stringify(is?l.filter(v=>v!==id):l.concat(id)));toast(is?'取消收藏':'已收藏');return !is}
function go(hash){if(location.hash===hash)route();else location.hash=hash}
$('#search').onsubmit=e=>{e.preventDefault();search=$('#search input').value.trim();go('#/')}
$('#brand').onclick=()=>{search='';$('#search input').value='';if(!location.hash||location.hash==='#/')route()}
const options=(a,v)=>a.map(k=>'<option '+(v===k?'selected':'')+'>'+esc(k)+'</option>').join('')
const scrollTop=()=>window.scrollTo({top:0})
const blank=`<aside class="art"><svg viewBox="0 0 440 250" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="#222720" stroke-width="2.2" stroke-linejoin="round"><ellipse cx="221" cy="206" rx="154" ry="16" stroke="none" fill="#d9b636" opacity=".38"/><g transform="rotate(-15 150 136)"><rect x="70" y="49" width="171" height="145" rx="17" fill="#fffdf3"/><rect x="84" y="63" width="143" height="108" rx="9" fill="#c4d2ec"/><circle cx="115" cy="95" r="13" fill="#ffdf4a"/><path d="M84 147l41-30 30 18 42-32 30 19v40q0 9-9 9H93q-9 0-9-9Z" fill="#738daa"/></g><g transform="rotate(10 268 119)"><rect x="169" y="38" width="180" height="166" rx="18" fill="#242922"/><rect x="163" y="32" width="180" height="166" rx="18" fill="#fffdf3"/><path d="M183 77V57h20m100 0h20v20m0 76v20h-20m-100 0h-20v-20"/><path d="M253 61l52 28v53l-52 28-52-28V89Z" fill="#ffdc40"/><path d="M201 89l52 28 52-28-52-28Z" fill="#fff2a5"/><path d="M305 89l-52 28v53l52-28Z" fill="#eaba34"/><path d="M226 76l53 28v52m-78-39 52 27 52-27" opacity=".6"/></g><path d="M342 109C412 152 240 226 121 213C34 203 32 165 65 144" stroke-dasharray="5 5"/><path d="M368 52q0 21 21 22-21 1-21 22-1-21-22-22 21-1 22-22Z" fill="#fff"/><path d="M107 11v30M92 26h30" stroke-width="4"/></g></svg></aside>`
async function home(fav,token){
 let products=(await api('list')).concat(catalog);if(token!==serial)return
 let cat='全部',city='',sort='新发布'
 root.innerHTML=`<section class="hero ${products.length?'narrow':''}"><div><div class="eyebrow"><em></em> LOOP MARKET　/　3D 看物</div><h1>换个角度，看见成色。</h1><p>转动商品，查看卖家标注的每一处使用痕迹。</p><a href="#/sell" class="btn dark">发布我的闲置 ${ico('arrow-up-right')}</a></div>${blank}</section>
 <div class="head"><div class="tabs"><a href="#/" class="${!fav?'on':''}">逛一逛</a><a href="#/saved" class="${fav?'on':''}">我的收藏</a></div><div class="flex"><select id="city" aria-label="城市">${options(['全部城市',...new Set(products.map(p=>p.city))])}</select><select id="sort" aria-label="排序">${options(['新发布','价格从低到高','价格从高到低'])}</select></div></div>
 <div class="chips">${['全部',...cats].map((c,i)=>'<button data-c="'+c+'" class="'+(!i?'active':'')+'">'+ico(['layout-grid','camera','smartphone','laptop','briefcase','gamepad-2','armchair','shapes'][i])+c+'</button>').join('')}</div>
 <div id="goods"></div>`;icons()
 function show(){
 let l=saved(),a=products.filter(p=>(!fav||l.includes(p.id))&&(!city||city===p.city)&&(cat==='全部'||cat===p.cat)&&[p.title,p.model,p.cat,p.city].join(' ').toLowerCase().includes(search.toLowerCase()))
 if(sort!=='新发布')a.sort((x,y)=>(x.price-y.price)*(sort.includes('低到高')?1:-1))
 $('#goods').innerHTML=a.length?'<div class="grid">'+a.map(p=>`<article><a href="#/item/${p.id}"><div class="thumb ${p.listing?'cover':''}"><img alt="${esc(p.title)}" src="${p.photos[0].src}">${'<b>'+ico('box')+' 3D 看物</b>'}</div><div class="meta"><h3>${esc(p.title)}</h3><div class="sub">${esc(p.grade)}　·　${p.count+' 处标注'}</div><div class="row"><strong class="price">¥${p.price}</strong><small>${esc(p.city)} · ${esc(p.ship)}</small></div></div></a><button data-heart="${p.id}" class="love ${l.includes(p.id)?'liked':''}" aria-label="收藏">${ico('heart')}</button></article>`).join('')+'</div>':`<div class="empty">${ico('package-open')}<h3>${fav?'这里还没有收藏':products.length?'没有匹配的闲置':'还没有人发布闲置'}</h3><p>${fav?'在商品页点击爱心，随时回来查看。':products.length?'试试其他关键词或分类。':'上传第一件商品的照片，生成可以旋转查看的三维模型。'}</p><a class="link" href="${fav?'#/':'#/sell'}">${fav?'去逛逛':'发闲置'} ${ico('arrow-right')}</a></div>`
 $$('[data-heart]').forEach(b=>b.onclick=()=>{like(b.dataset.heart);show()});icons()
 }
 $$('[data-c]').forEach(b=>b.onclick=()=>{cat=b.dataset.c;$$('[data-c]').forEach(n=>n.classList.toggle('active',n===b));show()})
 $('#city').onchange=e=>{city=e.target.selectedIndex?e.target.value:'';show()}
 $('#sort').onchange=e=>{sort=e.target.value;show()};show()
}
const views=['正面','右侧','背面','左侧','顶部','底部']
async function shrink(file,kind){
 const url=URL.createObjectURL(file),img=new Image();img.src=url
 try{await img.decode()}catch{throw Error('无法读取照片，请转换为 JPG、PNG 或 WebP')}finally{URL.revokeObjectURL(url)}
 const scale=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=img.naturalWidth*scale;c.height=img.naturalHeight*scale
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);if(kind==='左侧'||kind==='右侧'){
  const w=c.width,h=c.height;c.width=h;c.height=w;ctx.translate(h/2,w/2);ctx.rotate(kind==='左侧'?Math.PI/2:-Math.PI/2);ctx.drawImage(img,-w/2,-h/2,w,h)
 }else ctx.drawImage(img,0,0,c.width,c.height)
 return c.toDataURL('image/jpeg',.9)
}
const stage=()=>`<div class="stage"><div class="view"></div><div class="tools"><button id="reset" title="恢复视角">${ico('rotate-ccw')}</button><button id="hide" title="显示或隐藏引线">${ico('tags')}</button></div><small class="cap">${ico('rotate-3d')} 拖动旋转 · 滚轮或双指缩放</small></div>`
function bar(){if(active){$('#reset').onclick=()=>active.home();$('#hide').onclick=()=>$('#hide').classList.toggle('off',active.toggle())}}
function processBlock(d){
 if(d.specimen)return '<div class="strip specimenThumbs">'+d.photos.map(p=>'<button data-zoom="'+p.src+'"><img src="'+p.src+'">'+p.view+'</button>').join('')+'</div>'
 return `<details class="record"><summary>${ico('layers')} 查看各面细节</summary>
 <div class="strip">${['正面','背面','左侧','右侧','顶部','底部'].map((v,i)=>`<button data-zoom="${asset(d.id,'view'+i+'.jpg')}"><img src="${asset(d.id,'view'+i+'.jpg')}">${v}图</button>`).join('')}</div>
 </details>`
}
function monitor(d){ $$('[data-zoom]').forEach(b=>b.onclick=()=>zoom(b.dataset.zoom))
}
async function sell(token){
 const draft=lastDraft||await api('draft')
 if(token!==serial)return
 let d=draft||{photos:[],flaws:[],city:'无锡',cat:'数码',grade:'九成新',ship:'包邮',size:[],profile:'auto'},selected=-1,job=0,model=null
 root.innerHTML=`<div class="pageTitle"><a href="#/">${ico('chevron-left')} 首页</a><h2>发布闲置</h2><button class="link" id="save">${ico('save')} 保存草稿</button></div><div class="cols"><section class="paper edit">
 <div class="head"><h3>整体视图</h3><span id="counter"></span></div>
 <p>请上传商品各面照片，最多 6 张。局部特写可在下方补充。<br>照片、草稿和发布的商品仅保存在当前浏览器。</p>
 <button class="link" id="example">用随行杯照片试一试</button><div id="photos"></div><input hidden type="file" accept="image/*" multiple id="files">
 <div class="head minihead"><h3>局部细节图 <small>选填</small></h3><span id="detailCount"></span></div>
 <p>让磨损处位于画面中央，保留周围的按键、边缘或纹理，方便自动匹配。</p>
 <div id="closeups"></div><input hidden type="file" accept="image/*" multiple id="detailFiles">
 <label>商品标题 <input data-f="title" maxlength="60" placeholder="例如：尼康 D7000 单反相机机身"></label>
 <div class="two"><label>品牌与型号<input data-f="model" placeholder="例如 Nikon D7000" maxlength="60"></label><label>分类<select data-f="cat">${options(cats,d.cat)}</select></label></div>
 <label>商品描述<textarea data-f="desc" placeholder="例如，镜头有划痕，右上角轻微掉漆。" maxlength="1200"></textarea></label>
 <details><summary>外形与尺寸（可选）</summary><p></p>
 <div class="two"><select id="profile" aria-label="商品外形"><option value="auto">自动识别</option><option value="flat">扁平物品（如平板）</option><option value="round">圆形瓶罐（如随行杯）</option></select></div>
 <div class="three">${['宽 mm','高 mm','厚 mm'].map((v,i)=>`<input data-s="${i}" type="number" min="0.1" max="5000" value="${Number(d.size?.[i])||''}" placeholder="${v}">`).join('')}</div></details>
 <div class="two"><label>售价（元）<input type="number" data-f="price" placeholder="0.00" min="0.01"></label><label>入手价（选填）<input type="number" data-f="origin" placeholder="0.00"></label></div>
 <div class="three"><label>成色<select data-f="grade">${options(['全新','几乎全新','九五新','九成新','八成新','明显使用痕迹'],d.grade)}</select></label><label>交易方式<select data-f="ship">${options(['包邮','买家付邮','同城自提','包邮 / 可自提'],d.ship)}</select></label><label>所在城市<input data-f="city" maxlength="16"></label></div>
 </section><div class="right"><section class="paper rightPane"><div class="head"><h3>商品预览</h3><span id="stageTag"></span></div><div id="preview"></div>
 <button id="generate" class="btn dark full">${ico('scan')} 生成 3D 预览</button>
 <div id="process"></div>
 <div class="head rule"><h3>损耗标注</h3><button class="link" id="add">${ico('plus-circle')} 添加标注</button></div><p id="tip">填写实际使用痕迹，可给每处标注附一张照片。</p><div id="marks"></div>
 <div class="actions"><button id="post" class="btn yellow full">发布到首页 ${ico('arrow-right')}</button></div>
 </section></div></div>`
 d.details??=[];d.ignored??=[];d.detailKinds??=d.details.map(()=>null)
 for(const p of d.photos.filter(p=>p.view==='细节'))if(d.details.length<8)d.details.push(p.src)
 while(d.detailKinds.length<d.details.length)d.detailKinds.push(null)
 d.photos=d.photos.filter(p=>p.view!=='细节')
 const invalidate=()=>{job++;delete d.studio;delete d.savedAngle;d.id=null;model=null;selected=-1;d.flaws=d.flaws.filter(f=>!f.key?.startsWith("m650-"));d.flaws.forEach(f=>{delete f.point;delete f.normal});preview()}
 $$('[data-f]').forEach(n=>{let k=n.dataset.f;n.value=d[k]??n.value;n.oninput=()=>{d[k]=n.value;if(['title','model'].includes(k)&&(d.id||model))invalidate();if(k==='desc'||k==='title')syncMarks()}})
 $('#profile').value=d.profile||'auto';$('#profile').onchange=e=>{d.profile=e.target.value;invalidate()}
 $$('[data-s]').forEach(n=>n.onchange=()=>{d.size=$$('[data-s]').map(t=>Number(t.value));invalidate()})
 $('#example').onclick=async()=>{try{let r=await fetch('./catalog/5.jpg');await upload([await r.blob()]);for(let [k,v] of Object.entries({title:'雾绿随行杯',price:'58',cat:'家居',desc:'杯身有轻微磨损'})){const n=document.querySelector('[data-f='+k+']');if(!n.value||k==='cat'){n.value=v;n.dispatchEvent(new Event('input'))}}await build()}catch(e){toast(e.message)}}
 function photos(){
 $('#example').hidden=!!d.photos.length
 $('#counter').textContent=d.photos.length+' / 6'
 $('#photos').innerHTML=d.photos.map((v,i)=>`<div class="shot"><img src="${v.src}"><select aria-label="照片角度" data-v="${i}">${options(views,v.view)}</select><button data-r="${i}" aria-label="移除照片">×</button></div>`).join('')+(d.photos.length<6?`<button id="drop">${ico('image-plus')}<span>${d.photos.length?'继续添加':'上传照片'}</span><small>支持多选或拖入</small></button>`:'')
 $$('[data-v]').forEach(e=>e.onchange=()=>{const p=d.photos[e.dataset.v],other=d.photos.find(v=>v!==p&&v.view===e.value);if(other)other.view=p.view;p.view=e.value;photos();invalidate()})
 $$('[data-r]').forEach(e=>e.onclick=()=>{d.photos.splice(+e.dataset.r,1);if(d.photos.length&&!d.photos.every(v=>v.sample)&&!d.photos.some(v=>v.view==='正面'))d.photos[0].view='正面';photos();invalidate()})
 if($('#drop'))$('#drop').onclick=()=>$('#files').click()
 icons()
 }
 function details(){
 $('#detailCount').textContent=d.details.length+' / 8'
 $('#closeups').innerHTML=d.details.map((src,i)=>{
 const n=d.flaws.findIndex(f=>f.pic===src)
 return '<div class="shot"><img src="'+src+'" data-preview="'+i+'"><button data-unlink="'+i+'" aria-label="移除特写">×</button><small>'+(n>=0?'标注 '+(n+1):'特写 '+(i+1))+'</small></div>'
 }).join('')+(d.details.length<8?'<button id="detailDrop">'+ico('image-plus')+'<span>上传特写</span></button>':'')
 if($('#detailDrop'))$('#detailDrop').onclick=()=>$('#detailFiles').click()
 $$('[data-preview]').forEach(n=>n.onclick=()=>zoom(d.details[n.dataset.preview]))
 $$('[data-unlink]').forEach(n=>n.onclick=()=>{let [src]=d.details.splice(+n.dataset.unlink,1);d.detailKinds.splice(+n.dataset.unlink,1);d.flaws.forEach(f=>{if(f.pic===src){delete f.pic;delete f.image}});refreshDetails()})
 icons()
 }
 function refreshDetails(){
 const ready=!!model
 invalidate();syncMarks()
 if(ready)build()
 }
 async function uploadDetails(files){
 $('#post').disabled=$('#generate').disabled=true
 try{for(let file of files){if(d.details.length>=8)break;const kind=await identify(file);d.details.push(await shrink(file));d.detailKinds.push(kind)}}
 catch(e){toast(e.message)}
 finally{$('#detailFiles').value='';$('#post').disabled=$('#generate').disabled=false;refreshDetails()}
 }
 $('#detailFiles').onchange=e=>uploadDetails(e.target.files)
 $('#closeups').ondragover=e=>e.preventDefault();$('#closeups').ondrop=e=>{e.preventDefault();uploadDetails(e.dataTransfer.files)}
 async function upload(files){
 const field=$('#files');$('#post').disabled=true;$('#generate').disabled=true
 try{
 const batch=Array.from(files)
 let skipped=0
 for(const file of batch){
  const kind=await identify(file)
  if(isDetail(kind)&&d.details.length<8){d.details.push(await shrink(file));d.detailKinds.push(kind);continue}
  if(d.photos.length>=6){skipped++;continue}
  const src=await shrink(file,kind),view=kind&&!isDetail(kind)&&!d.photos.some(p=>p.view===kind)?kind:views.find(v=>!d.photos.some(p=>p.view===v))||'正面'
  d.photos.push({view,src,sample:kind})
 }
 if(skipped)toast('整体照片最多 6 张，其余照片请添加至局部细节图')
 if(exact(d))d.photos.sort(order)
 invalidate();photos();syncMarks()
 }
 catch(e){toast(e.message)}finally{field.value='';$('#post').disabled=false;$('#generate').disabled=false}
 }
 $('#files').onchange=e=>upload(e.target.files)
 $('#photos').ondragover=e=>e.preventDefault();$('#photos').ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files)}
 function marks(){
 $('#marks').innerHTML=d.flaws.map((f,i)=>`<div class="mark ${selected===i?'focus':''}"><div class="row"><b>${i+1}</b><select data-zone="${i}">${f.auto?'<option selected disabled>'+esc(f.part)+'</option>':''}${options(zone,f.auto?'':zone[f.zone])}</select><button data-pin="${i}" class="link">${ico('map-pin')}${f.auto?'调整位置':f.point?'已定位':'选点'}</button><button data-del="${i}" title="移除">${ico('trash-2')}</button></div>
 <div class="flex"><input data-text="${i}" placeholder="例如：边角有轻微掉漆" maxlength="150" value="${esc(f.text)}"><label class="pic">${f.pic?'<img src="'+f.pic+'">':ico('image-plus')+'附图'}<input type="file" hidden accept="image/*" data-pic="${i}"></label>${f.pic?'<button data-clear="'+i+'">移除图</button>':''}</div>
 ${d.details.length?'<select class="matchChoice" aria-label="匹配特写" data-match="'+i+'"><option value="">不附图</option>'+d.details.map((v,k)=>'<option value="'+k+'" '+(f.pic===v?'selected':'')+'>'+(f.pic===v&&!f.customPic?'已自动匹配 · ':'')+'特写 '+(k+1)+'</option>').join('')+'</select>':''}</div>`).join('')
 $('#tip').textContent=selected>=0&&active?'在模型上轻点第 '+(selected+1)+' 处损耗，拖动可旋转。点击「已定位」结束。':'描述可以包含缺失、磨损、破损、变形等情况。系统提取部件与位置，生成待核对标注并匹配特写。'
 $$('[data-zone]').forEach(n=>n.onchange=()=>{let f=d.flaws[n.dataset.zone];f.zone=zone.indexOf(n.value);f.auto=false;f.moved=true;f.part=n.value;delete f.point;delete f.normal;marks();active?.focus(+n.dataset.zone)})
 $$('[data-text]').forEach(n=>n.oninput=()=>{d.flaws[n.dataset.text].text=n.value;d.flaws[n.dataset.text].edited=true;active?.set(d.flaws)})
 $$('[data-pin]').forEach(n=>n.onclick=()=>{if(!active)return toast('请先生成三维模型');selected=selected===+n.dataset.pin?-1:+n.dataset.pin;marks();if(selected>=0){active.focus(selected);toast('请在模型上点击损耗位置');$('.stage').scrollIntoView({block:'center',behavior:'smooth'})}})
 $$('[data-del]').forEach(n=>n.onclick=()=>{const [removed]=d.flaws.splice(n.dataset.del,1);if(removed.key)d.ignored.push(removed.key);selected=-1;marks()})
 $$('[data-pic]').forEach(n=>n.onchange=async()=>{try{if(n.files[0]){d.flaws[n.dataset.pic].pic=await shrink(n.files[0]);d.flaws[n.dataset.pic].customPic=true;marks()}}catch(e){toast(e.message)}})
 $$('[data-match]').forEach(n=>n.onchange=()=>{let f=d.flaws[n.dataset.match];f.pic=n.value===''?null:d.details[+n.value];f.customPic=true;marks()})
 $$('[data-clear]').forEach(n=>n.onclick=()=>{delete d.flaws[n.dataset.clear].pic;d.flaws[n.dataset.clear].customPic=true;marks()})
 if(model?.specimen&&selected<0)$('#tip').textContent='请核对自动识别的卖家描述与实拍，点「调整位置」可重新选点。'
 active?.set(d.flaws);details();icons()
 }
 function syncMarks(){
 const prior=d.flaws,manual=prior.filter(f=>!f.key)
 let type=model?.type||(/手机|iphone/i.test(d.title)?'phone':/相机|单反|微单/.test(d.title)?'camera':'custom')
 const parsed=derive(sellerText(d),type,model?.vision)
 let queue=(model?.specimen?[...model.evidence,...parsed.filter(f=>!model.evidence.some(e=>e.part.includes(f.part)&&(f.damageKind==='missing'?/缺失|脱落/.test(e.text):f.damageKind==='wear'?/磨损/.test(e.text):e.text.includes(f.text))))]:parsed).filter(f=>!d.ignored.includes(f.key)&&!manual.some(m=>m.text===f.text))
 d.flaws=manual.concat(queue.map(f=>{
 const old=prior.find(v=>v.key===f.key),found=model?.anchors?.find(v=>v.key===f.key)
 const next={...f,auto:true,pic:f.image!=null?d.details[f.image]:null}
 if(found){next.point=found.point;next.normal=found.normal}
 if(old?.edited){next.text=old.text;next.edited=true}
 if(old?.moved&&old.point)Object.assign(next,{auto:false,zone:old.zone,point:old.point,normal:old.normal,moved:true,part:old.part})
 if(old?.customPic)Object.assign(next,{customPic:true,pic:old.pic})
 return next
 })).slice(0,10)
 selected=-1;marks()
 }
 $('#add').onclick=()=>{if(d.flaws.length>=10)return toast('最多 10 处标注');d.flaws.push({zone:0,text:''});selected=-1;marks();$$('[data-text]').at(-1).focus()}
 async function preview(msg){
 active?.dispose();active=null;$('#process').innerHTML=''
 $('#stageTag').textContent=model?'3D 看物':''
 $('#generate').disabled=!!msg
 if(!model){$('#preview').innerHTML=`<div class="waiting">${ico(msg?'loader':'scan-line')}<b>${msg||'等待商品照片'}</b><small>${msg?'请保持页面打开':'添加整体视图，开启三维预览'}</small></div>`;icons();return}
 let item={...d,...model}
 $('#preview').innerHTML=stage();$('#process').innerHTML=processBlock(item)
 icons();monitor(item)
 const handle=await viewer($('.view'),item,i=>{selected=i;marks()},(p,n)=>{if(selected<0)return toast('点击标注旁的位置按钮调整落点');d.flaws[selected].auto=false;d.flaws[selected].moved=true;d.flaws[selected].point=p;d.flaws[selected].normal=n;selected=-1;marks();toast('标注已固定到模型表面')})
 if(serial!==token||!handle||item.id!==d.id){handle?.dispose();return}
 active=handle;bar();marks()
 d.studio ||= handle.snapshot()
 const tools=document.createElement('div')
 tools.className='renderTools'
 tools.innerHTML='<button class="link" id="shot">查看已存视角</button><button class="link" id="capture">保存当前视角</button>'
 $('#preview').append(tools)
 if(item.localMiss)toast('本机建模暂不可用，已保留照片生成的模型')
 if(item.frameJob){
  const btn=document.createElement('button')
  btn.className='link';btn.disabled=true;btn.textContent='棚拍图处理中'
  tools.append(btn)
  studioFrame(item.id,item.frameJob,()=>tools.isConnected).catch(()=>null).then(src=>{
   if(!tools.isConnected)return
   if(!src){btn.textContent='棚拍图暂不可用';return}
   btn.disabled=false;btn.textContent='查看棚拍图';btn.onclick=()=>zoom(src)
  })
 }
 $('#shot').onclick=()=>zoom(d.studio)
 $('#capture').onclick=async()=>{d.studio=active.snapshot();d.savedAngle=true;await api('draft',d);toast('已保存当前视角')}

 }
 async function build(recover=false){
 if(d.photos.length&&d.photos.every(p=>p.sample)&&!exact(d)){toast('请补齐六个不同方向的整体照片，并核对拍摄角度');return false}
 if(!d.photos.some(p=>p.view==='正面')){toast('请至少上传一张正面照');return false}
 if(d.size?.some(n=>n>0)&&d.size.filter(n=>n>0&&n<=5000).length!==3){toast('请完整填写宽、高、厚，或全部留空');return false}
 if(!recover){delete d.studio;d.id=null;d.flaws.forEach(f=>{delete f.point;delete f.normal})}
 let own=++job;model=null;$('#post').disabled=true;preview('正在整理照片与商品预览…')
 try{
 if(!d.id){let r=await api('build',d);if(own!==job||serial!==token)return false;d.id=r.id;await api('draft',d)}
 for(let i=0;i<240;i++){
 let v=await api('build/'+d.id);if(own!==job||serial!==token)return false
 if(!v.pending){model=v;syncMarks();await preview();await api('draft',d);return true}
 await new Promise(r=>setTimeout(r,640))
 }
 throw Error('生成时间较长，请稍后重新打开草稿')
 }catch(e){if(serial===token&&job===own){d.id=null;model=null;preview();toast(e.message)}return false}
 finally{if(serial===token){$('#post').disabled=false;if(own===job)$('#generate').disabled=false}}
 }
 $('#generate').onclick=()=>build()
 $('#save').onclick=async()=>{await api('draft',d);toast('草稿已保存')}
 $('#post').onclick=async()=>{
 if(!d.title?.trim()||!(Number(d.price)>0)||!d.city?.trim())return toast('请填写商品标题、售价和城市')
 if(d.flaws.some(f=>!f.text.trim()))return toast('请补充损耗说明，或移除空白标注')
 if(!model){if(await build())toast('模型已生成，点击发布到首页');return}
 $('#post').disabled=true
 try{let {id}=await api('publish',d);lastDraft=null;search='';$('#search input').value='';go('#/item/'+id);toast('已发布到此浏览器的首页')}catch(e){toast(e.message);$('#post').disabled=false}
 }
 photos();marks();preview()
 if(d.id)await build(true)
 lastDraft=d
}
const mouseLooks=()=>'<div class="looks mouseLooks">'+['整体','顶部','侧键','另一侧','正面','背面','底部'].map((t,i)=>'<button data-angle="'+i+'" class="'+(i?'':'current')+'">'+t+'</button>').join('')+'</div>'
const showcase=()=>`<div class="stage showroom">
 <div class="floor"></div><div class="view"><span class="load3">正在加载 3D 商品…</span></div>
 <div class="tools"><button data-action="turn" title="自动旋转" aria-label="自动旋转" aria-pressed="false">${ico('rotate-3d')}</button><button data-action="marks" title="显示或隐藏标注" aria-label="显示或隐藏标注" aria-pressed="true">${ico('tags')}</button><button data-action="fit" title="恢复视角" aria-label="恢复视角">${ico('rotate-ccw')}</button></div>
 <small class="cap">拖动旋转 · 滚轮或双指缩放</small></div>
 <div class="looks">${['整体','正面','侧面','背面','底部'].map((name,i)=>'<button data-look="'+['home','front','side','back','base'][i]+'">'+name+'</button>').join('')}</div>`
async function detail(id,token){
 const d=catalog.find(g=>g.id===id)||await api('item/'+id);if(token!==serial)return
 const points=d.flaws,one=id==='goods-9'&&d.listing
 root.innerHTML=`<div class="pageTitle"><a href="#/">${ico('chevron-left')} 返回首页</a><span> /　${esc(d.cat)}　 /　商品详情</span></div>
 <div class="cols detail"><section class="paper gallery">
 <div class="tabs"><button class="on" data-mode="mesh">${ico('box')} 3D 看物</button><button data-mode="photos">${ico('image')} ${one?'外观照片':'商品实拍'}</button>${d.studio&&(!d.specimen||d.savedAngle)?'<button data-mode="studio">已存视角</button>':''}</div>
 <div id="mesh">${d.listing?showcase():stage()+(d.specimen?mouseLooks():'')}</div>
 <div id="flat" hidden><img class="flat" alt="${esc(d.title)}"></div>
 <div class="strip" id="realPhotos" hidden>${d.photos.map((p,i)=>`<button data-photo="${i}"><img src="${p.src}">${esc(p.view)}</button>`).join('')}</div>
 <div id="evidence" aria-live="polite"></div>
 </section><section class="paper info">
 <div class="row"><div class="seller"><span>${esc(d.owner[0])}</span>${esc(d.owner)}</div><small>${esc(d.city)}${d.stamp?' · '+new Date(d.stamp).toLocaleDateString('zh-CN'):''}</small></div>
 <h2>${esc(d.title)}</h2><div class="cost"><strong class="price">¥${d.price}</strong> ${d.origin?'<del>¥'+d.origin+'</del>':''}</div>
 <div class="badges">${[d.grade,d.ship,d.model].filter(Boolean).map(s=>'<span>'+esc(s)+'</span>').join('')}</div>
 <p class="desc">${esc(d.desc)}</p>
 ${points.length?`<div class="head rule"><h3>${one?'磨损示意':'成色细节'}</h3><span>点击定位 · ${points.length} 处</span></div>
 ${points.map((f,i)=>`<button class="entry" aria-pressed="false" data-spot="${i}"><b>${i+1}</b><span><strong>${esc(f.part||zone[f.zone])}</strong><small>${esc(f.text)}</small></span>${f.pic?'<img src="'+f.pic+'">':''}${ico('scan')}</button>`).join('')}
 <p class="fineprint">${one?'三处磨损为示意，特写由模型渲染。':[8,11].includes(d.num)&&d.listing?'模型上的使用痕迹为示意，实际成色请向卖家核实。':'模型用于查看标注位置，实际成色请结合商品实拍与卖家说明判断。'}</p>`:''}
 <div class="flex actions"><button class="btn muted" id="star">${ico('heart')}<span></span></button><button class="btn yellow full" id="ask">${ico('message-circle')} 询问卖家</button></div></section></div>`
 icons()
 let chosen=-1
 function star(){let yes=saved().includes(id);$('#star').classList.toggle('liked',yes);$('#star span').textContent=yes?'已收藏':'收藏'}
 star();$('#star').onclick=()=>{like(id);star()}
 $('#ask').onclick=()=>{const f=points[chosen];pop(`<h2>询问卖家</h2><textarea id="question">${esc(localStorage.getItem('ask-'+id+'-'+chosen)||('你好，想了解一下「'+d.title+'」'+(f?'第 '+(chosen+1)+' 处标注“'+f.text+'”的具体情况，方便再补拍一张吗？':'的使用情况，还在吗？')))}</textarea><button class="btn yellow" id="copy">保存并复制</button>`);$('#copy').onclick=async()=>{let t=$('#question').value;localStorage.setItem('ask-'+id+'-'+chosen,t);try{await navigator.clipboard.writeText(t);$('#modal').close();toast('已复制询问内容')}catch{$('#question').select();$('#copy').textContent='已保存，按 Ctrl+C 复制'}}}
 function mode(m,i=0){
 $('#mesh').hidden=m!=='mesh';$('#flat').hidden=m==='mesh';$('#realPhotos').hidden=m!=='photos'||d.photos.length<2
 $('#evidence').hidden=m!=='mesh'
 $$('[data-mode]').forEach(n=>n.classList.toggle('on',n.dataset.mode===m))
 if(m!=='mesh'){active?.stop?.();let src=m==='render'?asset(id,'redshift.png'):m==='studio'?d.studio:d.photos[i].src;$('#flat img').src=src;$('#flat img').onclick=()=>zoom(src)}
 }
 if(d.frameJob)studioFrame(id,d.frameJob,()=>serial===token).then(src=>{
  if(!src||serial!==token)return
  const b=document.createElement('button')
  b.dataset.mode='render';b.textContent='棚拍图';b.onclick=()=>mode('render')
  $('.gallery .tabs').append(b)
 }).catch(()=>{})
 $$('[data-mode]').forEach(b=>b.onclick=()=>mode(b.dataset.mode));$$('[data-photo]').forEach(b=>b.onclick=()=>mode('photos',+b.dataset.photo))
 function mark(i){chosen=i;if(d.specimen)$$('[data-angle]').forEach(x=>x.classList.remove('current'));let f=points[i];$$('[data-spot]').forEach((n,j)=>{n.classList.toggle('chosen',i===j);n.setAttribute('aria-pressed',String(i===j))})
 $('#evidence').innerHTML=f?`<div class="evi">${f.pic?'<img src="'+f.pic+'">':''}<div><small>成色细节 ${i+1}　${esc(f.part||zone[f.zone])}</small><h3>${esc(f.text)}</h3></div></div>`:''
 if(one){
     const bar=$('#mesh .stage'),cap=bar.querySelector('.cap')
     bar.querySelector('.detailThumb')?.remove()
     cap.hidden=!!f
     if(f){
      const src='./finish/9-'+i+'-detail.jpg'
      const btn=document.createElement('button');btn.className='detailThumb'
      btn.innerHTML='<img alt="" src="'+src+'"><span>磨损示意<b>查看特写</b></span>'
      btn.setAttribute('aria-label','查看'+f.part+'的磨损示意特写')
      btn.onclick=()=>{
       pop('<div class="detailPhoto"><img class="large" src="'+src+'" alt="'+f.part+'磨损示意"><div><strong>'+f.part+' · 磨损示意</strong><p>'+f.text+'</p><small>特写由当前模型渲染，仅用于展示磨损位置与形态。</small></div><button id="returnPin" class="btn muted">返回标注</button><button id="returnBody" class="btn yellow">查看整体</button></div>')
       $('#returnPin').onclick=()=>{$('#modal').close();active?.focus(i)}
       $('#returnBody').onclick=()=>{$('#modal').close();active?.home()}
      }
      bar.append(btn)
      $('#evidence').innerHTML='<div class="evi"><div><small>磨损示意 '+(i+1)+'　'+f.part+'</small><h3>'+f.text+'</h3></div><button id="askDetail" class="link">请卖家补拍</button></div>'
      $('#askDetail').onclick=()=>$('#ask').click()
     }
    }
   if(f?.pic){$('#evidence img').onclick=()=>zoom(f.pic)
 if(d.specimen){const button=document.createElement('button');button.className='link realDetail';button.textContent='放大实拍';button.onclick=()=>zoom(f.pic);$('#evidence .evi').append(button)}
 }}
 $$('[data-spot]').forEach((n,i)=>n.onclick=()=>{mode('mesh');mark(i);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(serial===token)active?.focus(i)}));if(innerWidth<850)$('#mesh').scrollIntoView({block:'center',behavior:'smooth'})})
 const el=$('.view')
 try{
 let handle=d.listing?await (await import('./showroom.mjs?v=22')).showroom(el,d,mark,()=>mark(-1)):await viewer(el,d,mark)
 if(serial!==token){handle?.dispose();return}
 active=handle;if(!d.listing)bar()
 if(d.specimen){
 const buttons=$$('[data-angle]')
 buttons.forEach((b,i)=>b.onclick=()=>{mark(-1);active.look(i);buttons.forEach(x=>x.classList.toggle('current',x===b))})
 $('#reset').onclick=()=>buttons[0].click()
 }
 if(chosen>=0)active?.focus(chosen)
 }catch(e){if(serial!==token)return;console.error(e);el.innerHTML='<button class="load3">模型加载失败，点击重试</button>';$('.load3').onclick=()=>route()}
}

async function route(){
 const token=++serial;clearTimeout(watch);active?.dispose();active=null;scrollTop();$('#modal').close()
 let h=location.hash;root.innerHTML='<div class="empty">正在读取…</div>'
 try{if(h==='#/sell')await sell(token);else if(h.startsWith('#/item/'))await detail(h.split('/')[2],token);else await home(h==='#/saved',token)}
 catch(e){console.error(e);root.innerHTML='<div class="empty"><h3>页面加载失败</h3><p>'+esc(e.message)+'</p><a class="btn dark" href="#/">返回首页</a></div>'}
}
window.addEventListener('hashchange',route);icons();route()
