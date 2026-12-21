import {sha,encode} from './media.mjs'
function concat(parts){const a=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));let k=0;for(const b of parts){a.set(b,k);k+=b.length}return a}
function words(...a){return new Uint8Array(new Uint32Array(a).buffer)}
function pad(b,v=0){return concat([b,new Uint8Array((4-b.length%4)%4).fill(v)])}
export async function makeAsset(P,F,uv,tex,path,atlas,aw,ah){
 const n=F.length*3,positions=new Float32Array(3*n),norms=new Float32Array(3*n),coords=new Float32Array(2*n),normals=P.map(()=>[0,0,0])
 let min=[9,9,9],max=[-9,-9,-9]
 F.forEach(([a,b,c])=>{let [x,y,z]=P[b].map((v,i)=>v-P[a][i]),[u,v,w]=P[c].map((v,i)=>v-P[a][i]),m=[y*w-z*v,z*u-x*w,x*v-y*u];for(let j of [a,b,c])for(let i=0;i<3;i++)normals[j][i]+=m[i]})
 normals.forEach(v=>{let s=Math.hypot(...v)||1;for(let i=0;i<3;i++)v[i]/=s})
 F.forEach((f,i)=>{coords.set(uv[i],i*6);f.forEach((a,j)=>{positions.set(P[a],9*i+3*j);norms.set(normals[a],9*i+3*j);P[a].forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)})})})
 let off=0,bufs=[positions,norms,coords].map(a=>new Uint8Array(a.buffer)).concat(tex),bufferViews=bufs.map(b=>{let r={buffer:0,byteOffset:off,byteLength:b.length};off+=pad(b).length;return r})
 let json={extras:{finishes:F.finishes||[]},asset:{version:'2.0',generator:'LOOP photo to visual hull'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},material:0}]}],materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.8}}],textures:[{source:0}],images:[{bufferView:3,mimeType:'image/jpeg'}],accessors:[0,1,2].map(i=>({bufferView:i,componentType:5126,count:n,type:i===2?'VEC2':'VEC3',...(i?{}:{min:min.map(Math.fround),max:max.map(Math.fround)})})),bufferViews,buffers:[{byteLength:off}]}
 let js=pad(new TextEncoder().encode(JSON.stringify(json)),32),file=concat([words(0x46546c67,2,28+js.length+off,js.length,0x4e4f534a),js,words(off,0x004e4942),...bufs.map(b=>pad(b))])
 path['asset.glb']=new Blob([file],{type:'model/gltf-binary'});path['atlas.jpg']=new Blob([tex],{type:'image/jpeg'})
 const views=[[0,0],[Math.PI,0],[-Math.PI/2,0],[Math.PI/2,0],[0,Math.PI/2],[0,-Math.PI/2],[.44,.26]]
 for(let [index,[a,b]] of views.entries()){
 let size=460,pix=new Uint8ClampedArray(size*size*4).fill(255),zbuf=new Float32Array(size*size).fill(-100)
 const cosa=Math.cos(a),sina=Math.sin(a),cosb=Math.cos(b),sinb=Math.sin(b)
 let project=([x,y,z])=>[x*cosa-z*sina,y*cosb-(x*sina+z*cosa)*sinb,y*sinb+(x*sina+z*cosa)*cosb]
 let Q=P.map(project),scale=.435*size/Q.reduce((m,p)=>Math.max(m,Math.abs(p[0]),Math.abs(p[1])),0)
 Q.forEach(p=>{p[0]=p[0]*scale+size/2;p[1]=-p[1]*scale+size/2})
 for(let p=0;p<pix.length;p+=4){pix[p]=244;pix[p+1]=244;pix[p+2]=240}
 F.forEach(([A,B,C],i)=>{
 let [x,y,z]=Q[A],[u,v,w]=Q[B],[a,b,c]=Q[C]
 let det=(v-b)*(x-a)+(a-u)*(y-b);if(Math.abs(det)<.000001)return
 let [U,V,J,K,L,M]=uv[i],normal=project(normals[A]),l=.88+.12*normal[2]+.09*normal[1]-.06*normal[0]
 for(let j=Math.ceil(Math.min(y,v,b));j<=Math.max(y,v,b);j++)for(let k=Math.ceil(Math.min(x,u,a));k<=Math.max(x,u,a);k++){
 let alpha=((v-b)*(k-a)+(a-u)*(j-b))/det,beta=((b-y)*(k-a)+(x-a)*(j-b))/det,gamma=1-alpha-beta
 if(alpha<-.00001||beta<-.00001||gamma<-.00001)continue
 let t=alpha*z+beta*w+gamma*c,pos=j*size+k;if(zbuf[pos]>t)continue
 zbuf[pos]=t;let offset=(Math.floor((U*alpha+J*beta+L*gamma)*aw)+Math.floor((V*alpha+K*beta+M*gamma)*ah)*aw)*4
 for(let q=0;q<3;q++)pix[pos*4+q]=Math.min(255,atlas[offset+q]*l)
 }
 })
 path['view'+index+'.jpg']=new Blob([await encode(pix,size,size,.89)],{type:'image/jpeg'})
 }
 return {vertices:P.length,triangles:F.length,glbBytes:file.length,hash:await sha(file)}
}
