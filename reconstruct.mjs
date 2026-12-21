import {darkOptics} from './optics.mjs'
// Single-view reconstruction. Coordinates in the foreground crop run from 0 to 1.
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h))
const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
export function reconstruct(a,dims,profile,type,manual,side,singleView=false,profileFinish=1){
 const [W,H,D]=dims, P=[],F=[],uv=[],U=[]
 function vertex(x,y,z,u,v){
  U.push([(.008+.984*clamp(u))/3,(.008+.984*clamp(v))/2])
  return P.push([x,y,z])-1
 }
 let finish=profile?profileFinish:0
 F.finishes=[]
 function face(...f){if(F.finishes.at(-1)?.[1]!==finish)F.finishes.push([F.length*3,finish]);F.push(f);uv.push(f.flatMap(i=>U[i]))}
 function join(lo,hi){
  for(let i=0;i<lo.length;i++){
   let j=(i+1)%lo.length
   face(lo[i],lo[j],hi[j]);face(lo[i],hi[j],hi[i])
  }
 }
 const n=a.B-a.T,m=a.R-a.L
 const radius=t=>a.radii[Math.round(clamp(t)*n)]
 const center=t=>a.centers[Math.round(clamp(t)*n)]*.5+.5
 const left=t=>center(t)-radius(t)*.5
 const right=t=>center(t)+radius(t)*.5
 const smooth=(f,t)=>median([-2,-1,0,1,2].map(j=>f(t+j/n)))
 const light=(u,v)=>{
  const {data,width,height}=a.img
  let k=4*(Math.floor((a.L+.5+clamp(u)*m)*width/320)+width*Math.floor((a.T+.5+clamp(v)*n)*height/320))
  return .25*data[k]+.6*data[k+1]+.15*data[k+2]
 }
 if(profile){
  // Elliptical sections preserve independently supplied width and depth.
  const steps=Math.max(88,n),segments=144
  const filter=(fn,t,width)=>{
   let sum=0,total=0
   for(let i=-6;i<=6;i++){
    const weight=Math.exp(-.5*(i/width)**2)
    sum+=weight*fn(t+i/n);total+=weight
   }
   return sum/total
  }
  let prev
  for(let j=steps;j>=0;j--){
   let t=j/steps,q=clamp(t,.026,.974)
   let r=filter(radius,q,Math.abs(radius(q-2/n)-radius(q+2/n))>.13?1.05:2.08)
   let c=filter(center,q,2.9), ring=[]
   const sideRadius=side?filter(t=>side.radii[Math.round(clamp(t)*(side.B-side.T))],q,1.8):r
   let bevel=1-.042*Math.pow(1-Math.min(1,Math.min(t,1-t)*46),2)
   for(let i=0;i<segments;i++){
    let angle=2*Math.PI*i/segments-(singleView?Math.PI:0),x=Math.sin(angle),z=Math.cos(angle)
    let u=c+.48*r*(z>=0?x:Math.sign(x)*(.98+.02*Math.abs(x)))
    if(z<0)u=c+.46*r*Math.sign(x||1)
    if(singleView)u=i/segments
    ring.push(vertex((c-.5+x*r*bevel*.5)*W,(.5-t)*H,z*sideRadius*bevel*.5*D,u,q))
   }
   if(prev){
    join(prev,ring)
    if(singleView){
     // UV seam is behind the object, both ends of the inferred rear texture use the same row colour.
     for(const tri of uv.slice(-2))for(let k=0;k<6;k+=2)if(tri[k]<.02/3)tri[k]=.992/3
    }else{
     const offset=uv.length-2*segments+segments-2, edge=(.008+.984*clamp(c+.46*r))/3
     for(const tri of uv.slice(offset,offset+4))for(let k=0;k<6;k+=2)tri[k]=edge
    }
   }
   if(!j||j===steps){
    ring=ring.map(i=>vertex(...P[i],c,q));let pole=vertex((c-.5)*W,(.5-t)*H,0,c,q)
    for(let i=0;i<segments;i++){
     let b=ring[i],e=ring[(i+1)%segments]
     if(j)face(e,b,pole);else face(b,e,pole)
    }
   }
   prev=ring
  }
  return {P,F,uv}
 }
 if(type!=='camera'||a.aspect<.82||n<40)return
 if(a.avg.every(c=>c<97)&&darkOptics(a,dims,light,vertex,join,face,k=>finish=k,P))return {P,F,uv}
 // A receding side is measured from the change in slope of the lower silhouette.
 let edge=[]
 for(let i=0;i<=m;i++){
  let y=a.B;while(y>a.T&&!a.mask[y*320+a.L+i])y--
  edge.push((y-a.T)/n)
 }
 let peak=edge.reduce((best,v,i)=>v>=.989?[...best,i/m]:best,[])
 let corner=peak.length?median(peak):1,flip=corner<.5
 if(flip){corner=1-corner;edge.reverse()}
 if(corner<.56||corner>.9||edge[Math.round(.94*m)]>.965)corner=1
 const L=t=>flip?1-left(t)-radius(t):left(t),R=t=>flip?1-left(t):right(t)
 const mirror=x=>flip?1-x:x
 let split=1,jump=.052
 for(let j=Math.ceil(n*.28);j<n*.85;j++){
  const t=j/n,d=smooth(L,t-.034)-smooth(L,t+.034)
  if(d>jump){split=t;jump=d}
 }
 if(split<1)split+=.041
 let slope=clamp(1-edge[Math.round(.065*m)],0,.115)
 if(corner===1)slope=0
 const topL=smooth(L,split*.4),topR=smooth(R,split*.4)
 const frontWidth=Math.min(corner,topR-topL)
 if(frontWidth<.38)return
 if(!manual){
  let ratio=corner*a.aspect/(1-.5*slope)*Math.sqrt(1+((1-corner)/corner)**2)
  let depth=Math.max(.31, Math.min(1.05,.29+1.65*(1-corner)))*ratio
  let scale=3.4/Math.max(ratio,depth,1)
  dims.splice(0,3,ratio*scale,scale,depth*scale)
 }
 const [w,h,d]=dims
 // Fit a dark annular edge. Reject weak, incomplete or low contrast detections.
 let best=36,lens
 for(let r=.08;r<Math.min(.4,split*.49);r+=.012){
  for(let v=r;v<split-r+.018;v+=.016)for(let u=topL+r/a.aspect;u<topL+frontWidth-r/a.aspect;u+=.016){
   let score=0
   for(let k=0;k<24;k++){
    let x=Math.cos(k*Math.PI/12)*r/a.aspect*.96,y=Math.sin(k*Math.PI/12)*r
    let inner=light(mirror(u+x*.87),v+y*.87),outer=light(mirror(u+x*1.1),v+y*1.1)
    score+=clamp(outer-inner,-65,135)/24
   }
   if(score>best){best=score;lens={u,v,r}}
  }
 }
 if(!lens&&split===1&&corner===1)return
 // Build bevelled solids from measured tiers. Separate front and side UV islands.
 function solid(t,b,z0,z1,l,r,side,bevel,back=false){
  let e=Math.min(bevel,(b-t)*h*.24,(z1-z0)*.24,w*.08)
  const raw=(x,y)=>[mirror(l+(r-l)*x),t+(b-t)*y-slope*(1-x)*(t+(b-t)*y)]
  const sample=(x,y,z)=>{
   const q=flip?1-x:x
   if(z>.74&&!back)return raw(q,y)
   let u=side
   if(side==null)u=l+.042*(r-l)
   let v=t+(b-t)*(back||side!=null?.47:clamp(y,.09,.91))-slope*.22
   return [mirror(u),v]
  }
  let prev
  // Rounded rectangles in XY, increasing CCW towards the viewer.
  for(let k=0;k<=9;k++){
   let a=k<5?(k-4)*Math.PI/8:(k-5)*Math.PI/8
   let z=k<5?z0+e+e*Math.sin(a):z1-e+e*Math.sin(a)
   let rad=e*(1.12+Math.cos(a)),ring=[]
   for(let j=0;j<4;j++)for(let i=0;i<=7;i++){
    let theta=(j+i/7)*Math.PI/2
    let x=(j===0||j===3?1:-1)*(w/2-2.12*e)+rad*Math.cos(theta)
    let y=(j<2?1:-1)*((b-t)*h/2-2.12*e)+rad*Math.sin(theta)
    let u=x/w+.5,v=.5-y/((b-t)*h)
    ring.push(vertex(x,(.5-(t+b)/2)*h+y,z,...sample(u,v,(z-z0)/(z1-z0))))
   }
   if(k===5&&!back){const sideRing=ring.map(i=>{const [x,y,z]=P[i];return vertex(x,y,z,...sample(x/w+.5,.5-y/h,0))});join(prev,sideRing);prev=null}
   if(k===9){for(let i=0;i<prev.length;i++){let p=P[prev[i]];U[prev[i]]=sample(p[0]/w+.5,.5-(p[1]-(.5-(t+b)/2)*h)/((b-t)*h),1).map((v,j)=>(.008+.984*clamp(v))/(j?2:3))}}
   if(prev)join(prev,ring)
   if(!k||k===9){
    const c=vertex(0,(.5-(t+b)/2)*h,z,...sample(.5,.5,k/9))
    for(let i=0;i<ring.length;i++){
     let a=ring[i],b=ring[(i+1)%ring.length]
     if(k)face(a,b,c);else face(b,a,c)
    }
   }
   prev=ring
  }
 }
 let zFace=d*(split<1?.19:.38)
 let s=corner<1?corner+(1-corner)*.35:null
 let band=topL+frontWidth
 if(split<1&&band<topR-.026){
  let seam=zFace-.17*d
  // Sweep the observed receding contour as rounded horizontal sections.
  const upper=smooth(R,split*.17),extent=smooth(R,split*.90)-upper
  const sideU=upper-Math.min(.027,(upper-band)*.4)
  if(extent>.055&&corner<1){
   let prev
   const gap=seam+d*.5,e=Math.min(w*.024,h*.026,gap*.08)
   for(let j=0;j<=96;j++){
    const t=split*(1-j/96),q=clamp(t,.04,split-.03)
    let contour=0
    for(let i=-4;i<=4;i++)contour+=(5-Math.abs(i))*smooth(R,q+i/n)/25
    const span=gap*(.44+.56*clamp((contour-upper)/extent))
    const roll=e*(1-Math.sqrt(1-(1-Math.min(1,Math.min(t,split-t)*h/e))**2))
    const ring=[]
    for(let k=0;k<4;k++)for(let i=0;i<=6;i++){
     const angle=(k+i/6)*Math.PI/2
     const x=(k===0||k===3?1:-1)*(w*.496-e)+(e-roll*.92)*Math.cos(angle)
     const z=seam-span*.5-(k<2?1:-1)*(span*.5-e)-(e-roll*.92)*Math.sin(angle)
     ring.push(vertex(x,h*(.5-t),z,mirror(sideU),split*.17))
    }
    if(prev)join(prev,ring)
    if(!j||j===96){
     const c=vertex(0,h*(.5-t),seam-span*.5,mirror(sideU),split*.17)
     ring.forEach((v,i)=>{const b=ring[(i+1)%ring.length];if(j)face(v,b,c);else face(b,v,c)})
    }
    prev=ring
   }
  }else solid(0,split,-d/2,seam,topL,band,sideU,.022*h,true)
  solid(0,split,seam,zFace,topL,band,band-.024,.026*h)
 }else solid(0,split,-d/2,zFace,topL,band,s,.023*h)
 if(split<1){
  let cut=split,change=48
  for(let y=split+.035;y<Math.min(.94,split+.15);y+=.005){
   let diff=0
   for(let x of [.12,.24,.68,.85])diff+=(light(mirror(corner*x),y-slope*(1-x)*y-.012)-light(mirror(corner*x),y-slope*(1-x)*y+.012))/4
   if(diff>change){cut=y;change=diff}
  }
  if(cut>split)solid(split,cut,zFace-.17*d,d/2,0,corner,corner*.17,.014*h)
  const rows=Array.from({length:60},(_,i)=>{
   const t=cut+(1-cut)*i/60
   return median(Array.from({length:25},(_,j)=>{
    const x=.14+j*.03
    return light(mirror(corner*x),t-slope*(1-x)*t)
   }))
  })
  const floor=Math.min(...rows),mid=median(rows.slice()),at=rows.indexOf(floor)
  let lo=at,hi=at
  while(lo>0&&rows[lo-1]<(mid+floor)*.5)lo--
  while(hi<59&&rows[hi+1]<(mid+floor)*.5)hi++
  if(mid-floor>17&&lo>8&&hi<50&&hi-lo>=3){
   const t=cut+(1-cut)*lo/60,b=cut+(1-cut)*(hi+1)/60
   solid(cut,t,-d/2,d/2,0,corner,s,.009*h)
   solid(t,b,-d/2,d*.469,0,corner,s,.003*h)
   solid(b,1,-d/2,d*.496,0,corner,s,.008*h)
  }else solid(cut,1,-d/2,d/2,0,corner,s,.013*h)
 }
 if(lens){
  let {u,v,r}=lens,x=(mirror((u-topL)/frontWidth)-.5)*w,y=(.5-v/(1-slope*(1-(u-topL)/frontWidth)))*h
  let R=Math.min(r*h,w*.46),depth=Math.min(d*.12,R*.404)
  // Segment isolated controls against the panel, excluding the barrel.
  const N=180,M=clamp(Math.round(N*split*h/w),48,360),mask=new Uint8Array(N*M)
  const source=(i,j)=>[mirror(topL+i/N*frontWidth),j/M*split*(1-slope*(1-i/N))]
  const panel=median(Array.from({length:41},(_,i)=>light(...source(5+i*4,M*.926))))
  for(let j=1;j<M-1;j++)for(let i=1;i<N-1;i++){
   const [U,V]=source(i,j)
   if(Math.hypot((U-mirror(u))*a.aspect,V-v)<r*1.04)continue
   if(light(U,V)<panel-42)mask[i+j*N]=1
  }
  for(let start=0;start<mask.length;start++)if(mask[start]){
   const queue=[start];mask[start]=0
   let l=N,t=M,b=0,right=0
   for(const k of queue){
    const i=k%N,j=Math.floor(k/N)
    l=Math.min(l,i);right=Math.max(right,i);t=Math.min(t,j);b=Math.max(b,j)
    for(const q of [k+1,k-1,k+N,k-N])if(mask[q]){mask[q]=0;queue.push(q)}
   }
   const A=right-l,B=b-t,fill=queue.length/((A+1)*(B+1))
   if(l<3||right>N-3||t<2||b>M-3||A<9||B<7||A>N*.31||B>M*.72||fill<.28||A/B>3||B/A>3)continue
   const cx=(l+right)/2,cy=(t+b)/2,X=(mirror(cx/N)-.5)*w,Y=(.5-cy/M*split)*h
   if(Math.hypot(X-x,Y-y)<R+Math.min(A,B)*w/N*.47)continue
   const round=A/B>.7&&A/B<1.38&&fill<.845
   const power=round?1:.28,height=Math.min(d*.035,Math.min(A,B)*w/N*(round?.26:.068))
   let last
   finish=3
   for(const [size,z] of [[1.03,-.05],[1,.64],[.96,.89],[.9,1],[.55,round?1.12:1],[0,round?1.16:1]]){
    const ring=[]
    for(let i=0;i<64;i++){
     const angle=i*Math.PI/32,axis=v=>Math.sign(v)*Math.pow(Math.abs(v),power)*size*.5
     const dx=axis(Math.cos(angle))*A,dy=axis(Math.sin(angle))*B
     ring.push(vertex(X+dx*w/N,Y+dy*split*h/M,zFace+height*z,...source(cx+(flip?-dx:dx),cy-dy)))
    }
    if(last)join(last,ring)
    last=ring
   }
  }
  let prev
  const grooves=[]
  for(let k=0;k<6;k++){
   let f=.82-k*.061,g=.94-k*.034
   grooves.push([f,g],[f-.019,g+.013],[f-.041,g-.034])
  }
  for(let [scale,offset] of [[1,-.025],[1,.78],[.995,.93],[.968,1],[.91,1],[.89,.94],[.86,.97],...grooves,[.43,.67],[.4,.74],[.36,.71],[.31,.51],[.27,.555],[.21,.61],[.14,.65],[.07,.675],[0,.68]]){
   finish=scale<=.31?3:2
   let ring=[]
   const sample=offset<.8&&scale>.97?.79:scale
   for(let i=0;i<112;i++){
    let X=Math.cos(i*Math.PI/56)*scale,Y=Math.sin(i*Math.PI/56)*scale
    ring.push(vertex(x+X*R,y+Y*R,zFace+offset*depth,mirror(u)+(flip?1:-1)*.025*r/a.aspect+Math.cos(i*Math.PI/56)*sample*r*.855/a.aspect,v-Math.sin(i*Math.PI/56)*sample*r*.91))
   }
   if(prev)join(prev,ring)
   prev=ring
  }
 }
 return {P,F,uv}
}
