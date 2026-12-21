import * as T from 'three'

// Deterministic midpoint refinement keeps the shade data independent of UV seams.
export function refine(mesh,limit){
 const g=mesh.geometry, pos=Array.from(g.attributes.position.array), norm=Array.from(g.attributes.normal.array)
 const uv=g.attributes.uv?Array.from(g.attributes.uv.array):null,faces=[],cache=new Map()
 const length2=(a,b)=>{a*=3;b*=3;return (pos[a]-pos[b])**2+(pos[a+1]-pos[b+1])**2+(pos[a+2]-pos[b+2])**2}
 function split(a,b,c){
  const ab=length2(a,b),bc=length2(b,c),ca=length2(c,a)
  if(Math.max(ab,bc,ca)<limit*limit){faces.push(a,b,c);return}
  if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a]
  else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b]
  const key=Math.min(a,b)*16777216+Math.max(a,b)
  let m=cache.get(key)
  if(m===undefined){
   m=pos.length/3;cache.set(key,m)
   for(let j=0;j<3;j++){
    pos.push((pos[a*3+j]+pos[b*3+j])*.5)
    norm.push((norm[a*3+j]+norm[b*3+j])*.5)
   }
   if(uv)for(let j=0;j<2;j++)uv.push((uv[a*2+j]+uv[b*2+j])*.5)
  }
  split(a,m,c);split(m,b,c)
 }
 const idx=g.index.array
 for(let j=0;j<idx.length;j+=3)split(idx[j],idx[j+1],idx[j+2])
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(faces)
}
export function prepare(meshes,id){
 const cameras=id===1||id===9
 return meshes.filter(m=>!cameras||!['739895:g','344966:g'].includes(m.name)).map(m=>{
  m.item=id
  if(id!==9||/:(porcelain|base|back|door|charcoal|shell)/.test(m.name))refine(m,id===9?.18:id===5?.09:.11)
  return m
 })
}
