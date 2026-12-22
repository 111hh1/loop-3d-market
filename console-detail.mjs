import * as T from 'three'

// Decode the bundled, uncompressed product GLB into the existing showroom's coordinate frame.
export async function consoleModel(id=8){
 if(id!==8&&id!==11)throw Error('商品不匹配')
 const response=await fetch('./models/'+id+'-detail.glb?v=2')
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
   t.flipY=false;t.anisotropy=8;return t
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
  if(material.map)material.map.colorSpace=T.SRGBColorSpace
  const normal=gltf.materials[primitive.material].normalTexture
  if(normal){
   material.normalMap=textures[normal.index]
   material.normalScale.setScalar(normal.scale??1)
  }
  const child=new T.Mesh(geometry,material)
  child.name=mesh.name
  child.castShadow=true;child.receiveShadow=true;model.add(child)
 }
 model.updateMatrixWorld(true)
 model.userData.surfaceMark=surfaceMark
 return model
}

// Original sample listing conditions, in showroom coordinates. One hit controls both the finish and leader.
const targets={
 8:[['Sweep 1',[.5,-.778,.787],[1,0,0],.126,.013,.26],['Fascia',[-.048,-.48,1.21],[0,0,1],.049,.0024,-.48]],
 11:[['Touch panel 1',[1.58,-1.15,.394],[1,0,0],.085,.0027,.53],['Sliding joint -1',[-1.46,.193,-.111],[-1,0,0],.062,.009,.15]]
}
function surfaceMark(id,i,body,f,pt,n){
 const [name,at,axis,len,width,angle]=targets[id][i]
 const outward=new T.Vector3(...axis)
 const ray=new T.Raycaster(new T.Vector3(...at).addScaledVector(outward,1),outward.clone().negate(),.01,1.35)
 const hit=ray.intersectObjects(body.filter(o=>o.name===name),false)[0]
 if(!hit)throw Error('无法定位 '+f.part)
 pt.copy(hit.point)
 n.copy(hit.face.normal)
 if(n.dot(outward)<0)n.negate()
 const horizontal=new T.Vector3().crossVectors(n,new T.Vector3(0,1,0)).normalize().applyAxisAngle(n,angle)
 const vertical=new T.Vector3().crossVectors(horizontal,n).normalize()
 const mat=hit.object.material
 mat.customProgramCacheKey=()=> 'listing-mark-'+id+'-'+i
 mat.onBeforeCompile=shader=>{
  const uniforms={markPoint:pt,markU:horizontal,markV:vertical,markN:n,markTint:new T.Color('#'+f.color),markSize:new T.Vector2(len,width),markKind:f.kind}
  for(const [k,value] of Object.entries(uniforms))shader.uniforms[k]={value}
  shader.vertexShader='varying vec3 markPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmarkPos=position;')
  shader.fragmentShader=`
varying vec3 markPos;
uniform vec3 markPoint,markU,markV,markN,markTint;
uniform vec2 markSize;
uniform int markKind;
float speckle(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float markLine(float x,float y,float width,float aa){
 float taper=1.-smoothstep(.42,1.,abs(x));
 return (1.-smoothstep(max(.0,width*taper-aa),width*taper+aa,abs(y)))*taper;
}
`+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
vec3 delta=markPos-markPoint;
vec2 m=vec2(dot(delta,markU),dot(delta,markV))/markSize;
float grain=speckle(floor(m*vec2(79.,8.)));
float ax=min(3.,max(.08,fwidth(m.y)*.65));
float y=m.y+.24*sin(m.x*3.)+.09*sin(m.x*13.)+.21*(grain-.5);
float wear=markLine(m.x,y,1.,ax);
if(markKind==2){
 wear=max(wear,markLine((m.x-.13)*1.32,y-4.8+.65*m.x,.84,ax));
}else{
 wear*=.46+.47*grain+.07*sin(55.*y);
 wear+=.21*markLine(m.x*1.41+.22,y-1.1,.38,ax);
}
if(markKind==1)wear*=.46;
wear=clamp(wear*(1.-smoothstep(.013,.029,abs(dot(delta,markN)))),0.,1.);
diffuseColor.rgb=mix(diffuseColor.rgb,markTint,wear*.87);
roughnessFactor=mix(roughnessFactor,.77,wear);
`)
 }
}
