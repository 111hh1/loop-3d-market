import * as T from 'three'

// Decode the bundled, uncompressed product GLB into the existing showroom's coordinate frame.
export async function consoleModel(){
 const response=await fetch('./models/8-detail.glb?v=1')
 if(!response.ok)throw Error('模型暂时未加载')
 const buffer=await response.arrayBuffer(),header=new DataView(buffer)
 if(header.getUint32(0,true)!==0x46546c67)throw Error('模型文件不完整')
 const length=header.getUint32(12,true),offset=28+length
 const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)))
 const types={5123:Uint16Array,5125:Uint32Array,5126:Float32Array},sizes={SCALAR:1,VEC2:2,VEC3:3}
 const attr=i=>{
  const a=gltf.accessors[i],b=gltf.bufferViews[a.bufferView],n=sizes[a.type],View=types[a.componentType]
  return new T.BufferAttribute(new View(buffer,offset+(b.byteOffset||0)+(a.byteOffset||0),a.count*n).slice(),n)
 }
 const textures=await Promise.all(gltf.images.map(async image=>{
  const b=gltf.bufferViews[image.bufferView],blob=new Blob([new Uint8Array(buffer,offset+(b.byteOffset||0),b.byteLength)],{type:image.mimeType})
  const url=URL.createObjectURL(blob)
  try{
   const t=await new T.TextureLoader().loadAsync(url)
   t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
  }finally{URL.revokeObjectURL(url)}
 }))
 const model=new T.Group()
 for(const mesh of gltf.meshes)for(const primitive of mesh.primitives){
  const geometry=new T.BufferGeometry(),a=primitive.attributes
  geometry.setAttribute('position',attr(a.POSITION));geometry.setAttribute('normal',attr(a.NORMAL))
  if(a.TEXCOORD_0!==undefined)geometry.setAttribute('uv',attr(a.TEXCOORD_0))
  geometry.setIndex(attr(primitive.indices));geometry.scale(39.6,39.6,39.6);geometry.translate(0,.085,-.02)
  const p=gltf.materials[primitive.material].pbrMetallicRoughness
  const material=new T.MeshStandardMaterial({color:new T.Color().fromArray(p.baseColorFactor),roughness:p.roughnessFactor,metalness:p.metallicFactor,side:T.DoubleSide,map:textures[p.baseColorTexture?.index]||null})
  const child=new T.Mesh(geometry,material)
  child.castShadow=true;child.receiveShadow=true;model.add(child)
 }
 model.updateMatrixWorld(true)
 return model
}
