const parts=[
 ['镜头',/镜头盖|摄像头|镜片|镜头|镜筒|镜面|镜组|前组|后组/,0,.51,.55],
 ['屏幕',/显示屏|液晶屏|屏幕|触摸屏|屏玻璃|外屏|内屏|屏边|屏上|屏有/,0,.5,.5],
 ['取景器',/取景器|目镜/,1,.48,.18],
 ['快门',/快门/,4,.17,.63],['热靴',/热靴|闪光灯/,4,.5,.4],
 ['握把',/手柄|握把|手把|蒙皮/,0,.13,.55],['拨轮',/转盘|拨轮|模式盘|波轮/,0,.83,.16],
 ['电池仓',/电池仓|电池盖|脚架孔|三脚架孔/,5,.31,.52],
 ['背面',/后盖|背板|背壳|后壳|背部|背面|背带/,1,.5,.5],
 ['耳罩',/左耳罩?|左耳机/,0,.2,.76],['耳罩',/右耳罩?|右耳机/,0,.8,.76],
 ['头梁',/头梁|头带|提手|手提带|包带/,0,.5,.1],
 ['接口',/充电口|充电孔|尾插|接口|插孔|数据口/,5,.5,.5],
 ['按键',/音量键|电源键|按键|开关/,3,.5,.32],['键盘',/键盘|键帽/,4,.5,.4],
 ['触控板',/触控板|触摸板/,4,.5,.79],['顶盖',/瓶盖|杯盖|瓶口|杯口|顶盖/,0,.5,.1],
 ['底座',/瓶底|杯底|底座|底边|底部|底面|下沿|底板|包底/,5,.5,.5],
 ['边框',/边框|中框|边角|外框/,0,.94,.52],['拉链',/拉链/,0,.5,.2],
 ['机身',/机身|正面|外壳|包身|机壳|表面|箱体|外观/,0,.5,.5]
]
const damage=/划痕|划伤|划到|划了|划花|刮痕|刮擦|刮伤|刮花|擦伤|擦痕|磕碰|磕伤|磕痕|磕掉|磕了|掉漆|脱漆|磨花|磨损|磨破|凹陷|凹痕|凹坑|小坑|凹了|裂纹|裂缝|开裂|碎裂|裂痕|破裂|裂了|破损|破皮|掉皮|脱皮|褪色|掉色|氧化|发黄|污渍|污点|污迹|污痕|变色|发霉|霉斑|进灰|灰尘|黑点|亮点|坏点|漏液|烧屏|漏光|松动|卡顿|失灵|不灵敏|缺口|变形|受损|损伤|脱胶|开胶|起皮|损坏|坏了|使用痕迹|瑕疵|色差|裂开|划印|花了/
const dirs=/左上|右上|左下|右下|上方|下方|上边|下边|左边|右边|左侧|右侧|顶部|顶面|底部|底面|左面|右面|正面|背面|后面|中间|中央/
const faceZone=[0,7,8,9,5,6]
function locate(t,type,circle){
 let part=parts.filter(p=>p[1].test(t)).at(0)
 let [label,,face,u,v]=part||['',null,0,.5,.5]
 if(label==='镜头'){
 if(type==='phone'){face=1;u=.2;v=.18}
 else if(circle){u=circle.u;v=circle.v}
 }
 if(label==='屏幕'&&type==='camera'){face=1;u=.42;v=.56}
 if(/背面|反面|后面|背部/.test(t))face=1
 if(/正面|前面/.test(t))face=0
 if(/顶部|顶面/.test(t))face=4
 if(/底部|底面/.test(t))face=5
 let corner=['左上','右上','左下','右下'].findIndex(c=>t.includes(c))
 if(corner>=0){
 let scale=label==='镜头'?.11:label==='屏幕'?.285:.396
 if(!/镜头|屏幕/.test(label))u=v=.5
 u+=(corner%2?1:-1)*scale;v+=(corner<2?-1:1)*scale
 }else if(/左边|左侧|左面/.test(t)){if(!label||label==='机身'||label==='边框'){face=2;u=.5}else u-=.135}
 else if(/右边|右侧|右面/.test(t)){if(!label||label==='机身'||label==='边框'){face=3;u=.5}else u+=.135}
 if(/上方|上边/.test(t))v=.16
 if(/下方|下边/.test(t))v=.84
 return {part:corner>=0?(label==='机身'||!label?'':label)+['左上角','右上角','左下角','右下角'][corner]:label==='底座'&&/底部/.test(t)?'底部':label||t.match(dirs)?.[0]||'外观',specific:!!part||dirs.test(t),face,u:Math.min(.975,Math.max(.025,u)),v:Math.min(.975,Math.max(.025,v)),zone:!face&&corner>=0?corner+1:faceZone[face]}
}
export function derive(desc,type,vision={}){
 const result=[]
 let previous=''
 const source=String(desc||'').replace(/(镜头|屏幕|机身|背面|边框|后盖|底部|左上角|右上角)(?:与|及|和|、)(镜头|屏幕|机身|背面|边框|后盖|底部|左上角|右上角)(都|均)([^。，；,\n]+)/g,'$1$4，$2$4')
 for(let s of source.split(/[。！；;!?？\n，,、]|(?:但是|不过|但|然而|另外|以及|还有|并且|同时)|(?:和|及|与|且)(?=镜头|屏幕|背面|右|左|机身|底部|顶部|边框|后盖)|(?<=划痕|磨损|掉漆|磕碰|裂痕|凹陷)\s+(?=\S)/)){
 s=s.trim()
 const name=parts.find(p=>p[1].test(s))
 if(name)previous=s.match(name[1])[0]
 if(!damage.test(s)||/无(?!锡)|没有|并未|未见|未发现|不含|不存在|没(?:啥|有|什么|明显|发现|任何)*$|完好|未曾|未产生|未出现/.test(s.split(damage)[0])||/(?:划痕|划伤|磕碰|磨损|裂痕|掉漆)(?:均)?(?:没有|不存在|已修复|已处理)/.test(s))continue
 if(!name&&!dirs.test(s)&&previous)s=previous+s
 const t=s.slice(0,150)
 if(result.some(f=>f.text===t)||result.length>=10)continue
 result.push({key:t,text:t,...locate(t,type,vision.circle)})
 }
 const links=[]
 for(let a of vision.matches||[])if(a)for(let f of result){
 const delta=Math.hypot(f.u-a.u,f.v-a.v)
 if(!f.specific||(a.face===f.face&&delta<.36))links.push({f,a,cost:(f.specific?delta:.6)-Math.min(a.votes,35)*.002})
 }
 let used=new Set()
 for(let {f,a} of links.sort((a,b)=>a.cost-b.cost)){
 if(f.image!=null||used.has(a.index))continue
 used.add(a.index)
 Object.assign(f,{image:a.index,face:a.face,u:a.u,v:a.v,zone:f.specific?f.zone:faceZone[a.face],votes:a.votes})
 }
 return result
}
export const normals=[[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]]
export function project(f,dims,vertices){
 const {face:i,u,v}=f,x=u-.5,y=.5-v
 const q=[[x,y,.5],[-x,y,-.5],[-.5,y,x],[.5,y,-x],[x,.5,-y],[x,-.5,y]][i]
 const n=normals[i]
 let best=1e6,point
 for(const p of vertices){
 let d=0
 for(let k=0;k<3;k++)d+=(p[k]/dims[k]-q[k])**2*(n[k]?.035:1)
 if(d<best){best=d;point=p}
 }
 return {point,normal:n}
}


export function sellerText(d){
 const desc=String(d.desc||'').trim(),title=String(d.title||'').trim()
 if(!damage.test(title)||damage.test(desc))return desc
 return title+'。'+desc
}

