// Image registration in the original viewing directions. No filename or upload order priors.

const clamp=x=>Math.min(1,Math.max(0,x))
function gray(im,w){
 const h=Math.round(im.height*w/im.width),v=new Float32Array(w*h),s=im.width/w
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let sum=0
 for(const u of [.25,.75])for(const t of [.25,.75]){
 let k=4*(Math.floor((x+u)*s)+im.width*Math.floor((y+t)*im.height/h))
 sum+=.299*im.data[k]+.587*im.data[k+1]+.114*im.data[k+2]}
 v[x+y*w]=sum*.25
 }
 return {v,w,h}
}
// Search concentric elliptical boundaries in the foreground, including oblique lenses.
function lens(p){
 let {v,w,h}=gray(p.img,240),[l,t,b,a]=p.rect
 l*=w;t*=h;b*=w;a*=h
 let best=0,result
 let angles=Array.from({length:42},(_,i)=>[Math.cos(i*Math.PI/21),Math.sin(i*Math.PI/21)])
 for(let cy=t+a*.3;cy<t+a*.79;cy+=3)for(let cx=l+.24*b;cx<l+b*.78;cx+=3){
 if(!p.mask[Math.floor(cx*320/w)+320*Math.floor(cy*320/h)])continue
 for(let ratio of [.56,.72,.87,1,1.14]){
 let scores=[]
 for(let r=Math.max(9,Math.min(a,b)*.15);r<=Math.min(a,b)*.44;r+=2){
 let strength=0,used=0,polarity=0
 for(let [x,y] of angles){
 let dx=x*ratio,px=cx+dx*r,py=cy+y*r
 if(px<3||py<3||px>w-4||py>h-4)continue
 let g=v[Math.round(px+dx*1.6)+Math.round(py+y*1.6)*w]-v[Math.round(px-dx*1.6)+Math.round(py-y*1.6)*w]
 let k=Math.round(px)+w*Math.round(py),gx=v[k+1]-v[k-1],gy=v[k+w]-v[k-w],cos=(gx*x/ratio+gy*y)/(Math.hypot(gx,gy)*Math.hypot(x/ratio,y)+1),align=cos**4
 strength+=align*Math.min(1,Math.abs(g)/11);polarity+=align*Math.max(-1,Math.min(1,g/11));used++
 }
 if(used>33)scores.push((strength+1.6*Math.abs(polarity))/42)
 }
 let u=(cx-l)/b,z=(cy-t)/a
 let score=scores.sort((a,b)=>b-a).slice(0,5).reduce((a,b)=>a+b,0)*(1-3.8*((u-.5)**2+(z-.56)**2))
 if(score>best){best=score;result={u,v:z,score:+score.toFixed(3)}}
 }}
 return best>0.85?result:null
}
// Multi-scale corner features with local contrast-normalized gradient histograms.
function features(im){
 const all=[]
 let biggest=Math.max(im.width,im.height)
 for(let scale of [620,438,310,219,155,110]){
 const {v,w,h}=gray(im,Math.max(24,Math.round(scale*im.width/biggest)))
 const dx=new Float32Array(v.length),dy=dx.slice(),a=[]
 for(let i=w+1;i<v.length-w-1;i++){dx[i]=v[i+1]-v[i-1];dy[i]=v[i+w]-v[i-w]}
 for(let y=14;y<h-14;y+=2)for(let x=14;x<w-14;x+=2){
 let xx=0,xy=0,yy=0,k=x+y*w
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){let p=k+j*w+i;xx+=dx[p]**2;xy+=dx[p]*dy[p];yy+=dy[p]**2}
 let s=(xx*yy-xy*xy)/(xx+yy+1)
 if(s>470)a.push({x,y,s})
 }
 const taken=new Uint8Array(v.length);let n=0
 for(let {x,y} of a.sort((a,b)=>b.s-a.s)){
 if(taken[y*w+x])continue
 for(let d=-6;d<=6;d++)taken.fill(1,(y+d)*w+x-6,(y+d)*w+x+7)
 const vec=new Float32Array(128)
 for(let j=-12;j<12;j++)for(let i=-12;i<12;i++){
 let k=x+i+(y+j)*w,r=dx[k],s=dy[k],mag=Math.sqrt(r*r+s*s),ang=4+Math.atan2(s,r)*4/Math.PI,m=Math.floor(ang)
 let offset=(Math.floor((j+12)/6)*4+Math.floor((i+12)/6))*8
 vec[offset+(m%8)]+=mag*(m+1-ang);vec[offset+((m+1)%8)]+=mag*(ang-m)
 }
 let len=Math.hypot(...vec)||1
 for(let i=0;i<128;i++)vec[i]=Math.min(.24,vec[i]/len)
 len=Math.hypot(...vec)||1
 for(let i=0;i<128;i++)vec[i]/=len
 all.push({x:x/w,y:y/w,w,vec})
 if(++n>=Math.min(150,scale*.42))break
 }
 }
 return all
}
function match(a,b,ratio){
 const pairs=[]
 for(let q of a){
 let min=.68,next=10,hit
 for(let p of b){
 if(p.w<q.w*.72)continue
 let v=0
 for(let i=0;i<128;i++){let d=p.vec[i]-q.vec[i];v+=d*d;if(v>next)break}
 if(v<min){next=min;min=v;hit=p}else if(v<next)next=v
 }
 if(hit&&min<next*.78)pairs.push({q,p:hit,min})
 }
 pairs.sort((a,b)=>a.min-b.min);pairs.length=Math.min(110,pairs.length)
 let best=0,candidate=null
 for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
 let {p,q}=pairs[i],{p:r,q:s}=pairs[j],x=s.x-q.x,y=s.y-q.y,l=x*x+y*y
 if(l<.007)continue
 let u=((r.x-p.x)*x+(r.y-p.y)*y)/l,v=((r.y-p.y)*x-(r.x-p.x)*y)/l
 if(u<.045||u>1.15||Math.abs(v)>u*.55)continue
 const X=p.x-u*q.x+v*q.y,Y=p.y-u*q.y-v*q.x
 let votes=0,cells=new Set()
 for(let {p,q} of pairs){
 let err=(X+u*q.x-v*q.y-p.x)**2+(Y+u*q.y+v*q.x-p.y)**2
 if(err<(0.009+.02*u)**2){let key=Math.round(q.x*14)+Math.round(q.y*14)*17;if(!cells.has(key)){votes++;cells.add(key)}}
 }
 if(votes>=4&&votes>best){best=votes;candidate={votes,x:X+.5*(u-v*ratio),y:Y+.5*(u*ratio+v)}}
 }
 return candidate
}
export function evidence(usable,details,type){
 const circle=type==='camera'?lens(usable[0]):null
 const images=details.map((src,index)=>{
 const img=src
 return {index,ratio:img.height/img.width,desc:features(img)}
 })
 let matches=images.map(()=>[])
 if(images.length)for(const p of usable){
 const data=features(p.img)
 for(let {index,ratio,desc} of images){
 const result=match(desc,data,ratio)
 if(!result)continue
 let [l,t,w,h]=p.rect,u=(result.x-l)/w,v=(result.y*p.img.width/p.img.height-t)/h
 if(u<-.06||u>1.06||v<-.06||v>1.06)continue
 matches[index].push({index,face:p.i,u:clamp(u),v:clamp(v),votes:result.votes})
 }
 }
 return {circle,matches:matches.map(a=>a.sort((x,y)=>y.votes-x.votes)[0]||null)}
}

