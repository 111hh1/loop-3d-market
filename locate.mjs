const parts=[
 ['脚贴',/脚贴|脚垫|防滑垫|橡胶垫|鼠标脚|防滑脚/,5,.5,.5],
 ['侧键',/侧键|侧面按键|侧边按键|前进键|后退键/,2,.55,.35],
 ['滚轮',/滚轮|滚珠/,4,.5,.23],['螺丝',/螺丝|螺钉|螺帽|螺栓|固定件/,5,.5,.5],
 ['拉环',/拉环|提环|铆钉|铆点/,4,.5,.5],['瓶身',/杯身|瓶身|罐身|杯体|瓶体/,0,.5,.5],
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
 ['按键',/音量键|电源键|按键|按钮|开关/,3,.5,.32],['键盘',/键盘|键帽/,4,.5,.4],
 ['触控板',/触控板|触摸板/,4,.5,.79],['顶盖',/瓶盖|杯盖|盖子|瓶口|杯口|顶盖|罐盖|上盖/,0,.5,.1],
 ['底座',/瓶底|杯底|底座|底边|底部|底面|下沿|底板|包底/,5,.5,.5],
 ['边框',/边框|中框|边角|外框|边缘/,0,.94,.52],['拉链',/拉链/,0,.5,.2],
 ['机身',/机身|正面|外壳|包身|机壳|表面|箱体|外观|壳体/,0,.5,.5]
]
const damage=/划痕|划伤|划到|划了|划花|刮痕|刮擦|刮伤|刮花|擦伤|擦痕|磕碰|磕伤|磕痕|磕掉|磕了|掉漆|脱漆|磨花|磨损|磨破|凹陷|凹痕|凹坑|小坑|凹了|裂纹|裂缝|开裂|碎裂|裂痕|破裂|裂了|破损|破皮|掉皮|脱皮|褪色|掉色|氧化|发黄|污渍|污点|污迹|污痕|变色|发霉|霉斑|进灰|灰尘|黑点|亮点|坏点|漏液|烧屏|漏光|松动|卡顿|失灵|不灵敏|缺口|变形|受损|损伤|脱胶|开胶|起皮|损坏|坏了|使用痕迹|瑕疵|色差|裂开|划印|花了|缺失|缺少|缺件|少了|少一个|少一颗|少一块|少一片|缺了|缺一块|缺一角|缺了一块|缺了一角|掉了一块|掉了一片|脱落|丢失|遗失|掉了|不见了|找不到了|没了|没有了|断裂|折断|断掉|断了|碎了|断开|损坏|漏水|漏气|故障|不亮|打不开|不能充电|无法充电|无法开机|不工作|无法使用/
// Recognize natural absence without mixing up absence of a component and absence of damage.
const missingPart=/(?:没有|没了|没有了|少(?:了)?(?:一个|一颗|一块|一片|一只)?|缺(?:了)?(?:一个|一颗|一块|一片|一只)?)(?:原装|原本的|一个|一颗|一块|一片|一只|该)?(?:杯盖|瓶盖|盖子|上盖|底盖|镜头盖|脚贴|脚垫|防滑垫|螺丝|螺钉|按键|按钮|滚轮|拉环|零件|部件|配件)(?![\u4e00-\u9fff]*(?:磨损|划痕|破损|缺失))|(?:杯盖|瓶盖|盖子|上盖|底盖|镜头盖|脚贴|脚垫|防滑垫|螺丝|螺钉|按键|按钮|滚轮|拉环|零件|部件)\s*(?:已经|早就|完全)?(?:没有了|没了|不见了|找不到了)/
const kind=t=>/缺失|缺少|缺件|缺了|缺一|少了|少一|脱落|丢失|遗失|掉了|不见了|找不到了|没了|没有了/.test(t)||missingPart.test(t)?'missing':/失灵|不灵敏|故障|不亮|打不开|不能充电|无法充电|无法开机|不工作|无法使用|卡顿/.test(t)?'functional':/裂|断|破损|碎/.test(t)?'break':/划|刮|擦/.test(t)?'scratch':/磨损|磨花|磨破/.test(t)?'wear':/凹|小坑|磕/.test(t)?'dent':/掉漆|脱漆|色差|褪色|掉色|氧化|发黄/.test(t)?'finish':'other'
function hasDamage(s){
 if(!s)return false;
 const absent=missingPart.test(s);
 if(!damage.test(s)&&!absent)return false;
 if(/(没有|并无|无|未见|未发现|不存在|没有任何|不)(?:明显|任何|什么|一点|发生|出现|发生过|存在)?(?:缺件|缺失|断裂|损坏|破损|磨损|划痕|划伤|磕碰|凹陷|掉漆|脱落|故障|问题)/.test(s)&&!absent)return false;
 if(/(?:划痕|划伤|磕碰|磨损|裂痕|掉漆|缺失|缺件)(?:均)?(?:没有|不存在|已修复|已处理)/.test(s))return false;
 const before=s.split(damage)[0];
 if(!absent&&/无(?!锡)|没有|并未|未见|未发现|不含|不存在|没(?:啥|有|什么|明显|发现|任何)*$|完好|未曾|未产生|未出现/.test(before))return false;
 if(/(?:包装盒|原包装|保修卡|说明书|发票|赠品|收纳袋|原装线|充电线|数据线|充电器)(?:已|有|的)?(?:缺失|没有了|没了|不见了|丢失|少了|遗失|缺少)/.test(s)&&!parts.some(p=>p[1].test(s)))return false;
 return true;
}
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
 for(let s of source.split(/[。！；;!?？\n，,、]|(?:但是|不过|但|然而|另外|以及|还有|并且|同时)|(?:和|及|与|且)(?=镜头|屏幕|背面|右|左|机身|底部|顶部|边框|后盖|脚贴|脚垫|杯盖|瓶盖|瓶身|杯身|侧键|滚轮|螺丝|拉环|按钮|按键)|(?:也|并)(?=无|没有|没了|未见|缺少|有)|(?<=划痕|磨损|掉漆|磕碰|裂痕|凹陷)\s+(?=\S)/)){
 s=s.trim()
 const name=parts.find(p=>p[1].test(s))
 if(name)previous=s.match(name[1])[0]
 if(!hasDamage(s))continue
 if(!name&&!dirs.test(s)&&previous)s=previous+s
 const t=s.slice(0,150)
 if(result.some(f=>f.text===t)||result.length>=10)continue
 result.push({key:t,text:t,damageKind:kind(t),...locate(t,type,vision.circle)})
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
 if(!hasDamage(title)||desc.includes(title))return desc
 return title+'。'+desc
}

