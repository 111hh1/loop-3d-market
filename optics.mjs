/** Fit a circular trim on low contrast product photography.
 * Scores require consistent radial transitions in multiple quadrants.
 * Keep image orientation so projected annotations share the same coordinates.
 */
export function darkOptics(a,dims,light,vertex,join,face,setFinish,P){
 const [w,h,d]=dims,aspect=a.aspect
 const dirs=Array.from({length:48},(_,k)=>[Math.cos(k*Math.PI/24)/aspect,Math.sin(k*Math.PI/24)])
 function score(u,v,r){
  const sectors=[0,0,0,0]
  for(let i=0;i<48;i++){
   const [x,y]=dirs[i]
   const l=t=>light(u+x*t,v+y*t)
   const delta=l(r-.013)-l(r+.013)
   sectors[Math.floor(i/12)]+=Math.min(58,Math.abs(delta))
  }
  return (sectors[0]+sectors[1]+sectors[2]+sectors[3]+Math.min(...sectors))/60
 }
 let best=15,fit
 function consider(u,v,r){
  if(v-r<0||v+r>1||u-r/aspect<0||u+r/aspect>1)return
  const s=score(u,v,r)
  if(s>best){best=s;fit={u,v,r}}
 }
 for(let u=.23;u<=.77;u+=.016)for(let v=.24;v<=.76;v+=.016)
  for(let r=.132;r<.422;r+=.012)consider(u,v,r)
 if(!fit)return false
 const seed=fit
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)for(let k=-4;k<=4;k++)
  consider(seed.u+i*.002,seed.v+j*.002,seed.r+k*.002)
 const {u,v,r}=fit
 let outer=r
 const limit=Math.min(v,1-v,u*aspect,(1-u)*aspect,r*1.41)
 for(let t=r+.01;t<limit;t+=.005)if(score(u,v,t)>Math.max(7,best*.19))outer=t
 const R=outer*Math.min(h,w/aspect)
 const z=d*.11,depth=d*.39
 // Rounded sections along each horizontal scan line. A second UV island
 // prevents stretching lettering into regions unseen by the camera.
 const steps=a.B-a.T
 let prev,previousSide
 for(let j=steps;j>=0;j--){
  let t=j/steps,l=0,b=0
  for(let k=-4;k<=4;k++){
   let p=Math.max(0,Math.min(steps,j+k)),weight=(5-Math.abs(k))/25
   l+=(1+a.centers[p]-a.radii[p])*.5*weight
   b+=(1+a.centers[p]+a.radii[p])*.5*weight
  }
  const ring=[],e=Math.min((b-l)*w*.36,d*.088)
  for(let k=0;k<4;k++)for(let i=0;i<=8;i++){
   const theta=(k+i/8)*Math.PI/2,right=k===0||k===3
   const x=(right?b:l)+(e/w)*(Math.cos(theta)+(right?-1:1))
   let Z=(k<2?-d*.5+e:z-e)-e*Math.sin(theta)
   ring.push(vertex((x-.5)*w,(.5-t)*h,Z,x,t))
  }
  const side=ring.map(i=>vertex(...P[i],u,v-r*.69))
  if(prev){
   // The edge from corner 2 to corner 3 spans the front.
   for(let i=0;i<36;i++){
    const next=(i+1)%36
    if(i===26){
     face(prev[i],prev[next],ring[next]);face(prev[i],ring[next],ring[i])
    }else{
     face(previousSide[i],previousSide[next],side[next]);face(previousSide[i],side[next],side[i])
    }
   }
  }
  prev=ring
  previousSide=side
  if(!j||j===steps){
   let c=vertex(((l+b)*.5-.5)*w,(.5-t)*h,(z-d*.5)*.5,u,v-r*.69)
   side.forEach((p,i)=>{const q=side[(i+1)%36];if(j)face(q,p,c);else face(p,q,c)})
  }
 }
 prev=null
 const lip=r/outer
 for(const [size,height] of [[1,-.015],[1,.09],[.991,.115],[.989,.63],[.98,.65],[.98,.91],[.964,.97],[.94,1],[.914,.998],[.9,.963],[lip*.86,.946],[lip*.81,.944],[lip*.78,.899],[lip*.37,.85],[lip*.32,.75],[lip*.23,.78],[lip*.1,.805],[0,.81]]){
  setFinish(size<=lip*.32?3:2)
  let ring=[]
  for(let i=0;i<144;i++){
   let x=Math.cos(i*Math.PI/72),y=Math.sin(i*Math.PI/72)
   let sample=height<.7?r*.7:size*outer
   ring.push(vertex((u-.5)*w+x*R*size,(.5-v)*h+y*R*size,z+depth*height,u+x*sample/aspect,v-y*sample))
  }
  if(prev)join(prev,ring)
  prev=ring
 }
 return true
}
