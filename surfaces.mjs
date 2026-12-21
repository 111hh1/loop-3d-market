import * as T from 'three'
export function parts(buffer){
 const n=new DataView(buffer).getUint32(0,true)
 const {sections,letters,compact}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
 let off=4+n
 function take(count,type=Float32Array){let b=new type(buffer,off,count);off+=count*4;return b}
 function unpack(count,type,scale){
  let a=new type(buffer,off,count);off+=Math.ceil(a.byteLength/4)*4
  return scale?Float32Array.from(a,x=>x/scale):a
 }
 const meshes=sections.map(({name,props,tex,v,f})=>{
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(compact?unpack(v*3,Int16Array,16000):take(v*3),3))
  geometry.setAttribute('normal',new T.BufferAttribute(compact?unpack(v*3,Int8Array,127):take(v*3),3))
  geometry.setIndex(new T.BufferAttribute(compact?unpack(f*3,Uint16Array):take(f*3,Uint32Array),1))
  if(tex)geometry.setAttribute('uv',new T.BufferAttribute(compact?unpack(v*2,Int16Array,512):take(v*2),2))
  return {name,props,tex,geometry}
 })
 if(off!==buffer.byteLength)throw Error('模型文件不完整')
 return {meshes,letters}
}
export async function finish({name,props,tex,geometry,item},webgl){
 const c=new T.Color().fromArray(props.baseColorFactor)
 let type=name.split(':')[1]||'p'
 if(item===5&&['577866:f','54725f','628470','434f43'].includes(name))type='coat'
 if((item===9||item===1)&&name==='0c2729:g')type='lens'
 const options={color:c,roughness:props.roughnessFactor,metalness:props.metallicFactor,side:T.DoubleSide}
 if(type==='l')Object.assign(options,{emissive:c,emissiveIntensity:1.04})
 if(type==='g')Object.assign(options,{clearcoat:.32,clearcoatRoughness:.095,metalness:.015,ior:1.47})
 if(type==='lens')Object.assign(options,{roughness:.065,metalness:.04,ior:1.51,clearcoat:.28,clearcoatRoughness:.052,specularColor:new T.Color(0x93d9ce),color:new T.Color(0x051515)})
 if(item===9&&['354052:g','161e2b:g','464868:g'].includes(name)){
  type='finder';options.color.multiplyScalar(1.38);options.clearcoat=.67
 }
 if(type==='f')Object.assign(options,{sheen:.15,sheenRoughness:.71,sheenColor:c})
 if(type==='coat')Object.assign(options,{roughness:name==='577866:f'?.69:.58,metalness:0,ior:1.45})
 if(type==='p')Object.assign(options,{roughness:c.r>.6?.44:.51,metalness:0})
 const camera=item===9
 if(camera){
  type=type.split('-')[0]
  if(type==='optic')Object.assign(options,{transparent:true,opacity:.56,depthWrite:false,side:T.FrontSide,metalness:.31,specularColor:new T.Color(0x82e0d2),ior:1.55,clearcoat:.32,clearcoatRoughness:.082})
  if(type==='flash'||type==='window')Object.assign(options,{transparent:true,opacity:type==='window'?.36:.29,depthWrite:false,side:T.FrontSide,ior:1.49,clearcoat:.58,clearcoatRoughness:.086})
  if(type==='red'||type==='goldLED')Object.assign(options,{clearcoat:.74,clearcoatRoughness:.084})
  if(type==='finder')Object.assign(options,{metalness:.25,clearcoat:.21,clearcoatRoughness:.1})
  if(type==='pupil')Object.assign(options,{color:new T.Color(0x000506),roughness:.36,metalness:.45})
  if(['groove','slot'].includes(type))Object.assign(options,{envMapIntensity:.35})
  if(type==='iris')Object.assign(options,{envMapIntensity:.46})
  if(type==='diffuser')Object.assign(options,{emissive:c,emissiveIntensity:.39})
  if(type==='porcelain'||type==='shell')Object.assign(options,{envMapIntensity:1.12})
  if(!webgl&&type==='optic')options.color=new T.Color(0x07524b)
 }
 const baseRough=options.roughness
 if(tex){
  const read=async s=>{const t=await new T.TextureLoader().loadAsync('./finish/'+tex+s+'.png'+(camera?'?v=20':''));t.flipY=false;t.anisotropy=8;if(s==='c')t.colorSpace=T.SRGBColorSpace;return t}
  const [col,r,h]=await Promise.all([read('c'),webgl?read('r'):null,webgl?read('h'):null])
  Object.assign(options,{color:new T.Color(1,1,1),map:col,roughness:r?baseRough/props.roughnessFactor:baseRough,roughnessMap:r,bumpMap:h,bumpScale:camera?[.00055,.00094,.00128][+tex.at(-1)]:.00125})
 }
 const mat=new T.MeshPhysicalMaterial(options)
 mat.userData.kind=type
 if(webgl){
  const ao=!!geometry.attributes.shade
  const grain={porcelain:[228,.106,.043,.039],shell:[228,.104,.038,.033],base:[147,.21,.198,.087],back:[154,.206,.158,.085],door:[132,.204,.156,.086],charcoal:[174,.138,.101,.064],barrel:[189,.126,.09,.04],coat:[102,.22,.11,.087],p:[166,.095,.047,.034],f:[82,.18,.13,.11],m:[212,.056,.03,.016],s:[192,.09,.04,.027]}[type]
  mat.onBeforeCompile=shader=>{
   const decl='varying vec3 loopPos; varying float obscurity;\n'
   shader.vertexShader=decl+(ao?'attribute float shade;\n':'')+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloopPos=position;obscurity='+(ao?'shade':'1.0')+';')
   shader.fragmentShader=decl+`
   vec3 loopHash(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.xxy+p.yxx)*p.zyx)-.5;
   }
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight *= mix(1., obscurity, .79);
    #include <opaque_fragment>`)
   if(grain){
    const [freq,r,col,bump]=grain
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec3 microPos=loopPos*${type==='s'?'vec3(16.,395.,213.)':freq+'.0'};
     vec3 fine=loopHash(floor(microPos));
     float footprintSize=length(fwidth(microPos));
     vec3 fleck=fine*(1.-smoothstep(.48,2.4,footprintSize))+loopHash(floor(microPos*.37))*.41*(1.-smoothstep(1.45,5.,footprintSize));
     roughnessFactor=clamp(roughnessFactor+fleck.x*${r},.07,1.);
     diffuseColor.rgb*=1.+fleck.y*${col};
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     normal=normalize(normal+mat3(viewMatrix)*fleck*${bump});`)
   }
   if(camera){
    if(grain){
     shader.fragmentShader=shader.fragmentShader.replace('vec3 fine=loopHash(floor(microPos));',`
       microPos=mat3(.8,.6,0.,-.48,.64,.6,.36,-.48,.8)*microPos*1.72;
       vec3 o=floor(microPos),d=smoothstep(vec3(0.),vec3(1.),fract(microPos));
       vec3 fine=mix(mix(loopHash(o),loopHash(o+vec3(1,0,0)),d.x),mix(loopHash(o+vec3(0,1,0)),loopHash(o+vec3(1,1,0)),d.x),d.y);
       fine+=loopHash(floor(microPos*2.83))*.45;
      `).replace('loopHash(floor(microPos*.37))*.41','loopHash(floor(microPos*.63))*.17')
    }
    shader.fragmentShader=shader.fragmentShader.replace('outgoingLight *= mix(1., obscurity, .79);','outgoingLight *= mix(1., obscurity, .39); outgoingLight+=vec3(.016,.0155,.015)*obscurity;')
    const film={
     optic: `vec3 v=normalize(vViewPosition);float g=1.-abs(dot(normal,v));
       vec3 reflected=reflect(-v,normal);
       float soft=pow(max(0.,dot(reflected,normalize(mat3(viewMatrix)*vec3(-.84,.62,.75)))),30.);
       outgoingLight*=vec3(.60,.84,.83);
       vec3 sky=reflected*mat3(viewMatrix);
       float streak=exp(-pow((abs(sky.x+.49))*17.,2.))*smoothstep(-.4,.15,sky.y);
       outgoingLight+=vec3(.16,.51,.41)*streak;outgoingLight+=vec3(.15,.43,.33)*soft+vec3(.06,.018,.085)*g*g;`,
     flash: `float flute=sin(loopPos.x*316.)*.5+.5;
       outgoingLight+=vec3(.49,.52,.57)*pow(flute,5.)*(1.-smoothstep(.013,.027,fwidth(loopPos.x)));
       outgoingLight+=vec3(.28)*pow(.5+.5*cos(loopPos.y*76.),4.);`,
     window: `vec3 ray=normalize(cameraPosition-loopPos);float band=loopPos.x-.29*ray.x-.06*loopPos.y;
       float frag=pow(.5+.5*cos((band+ray.y*.02)*113.),6.);
       outgoingLight+=vec3(.33,.31,.32)*frag*exp(-pow(abs(loopPos.y-.92)*11.,2.));
       outgoingLight+=vec3(.25,.245,.49)*exp(-pow(abs(band-.831)*8.,2.))+vec3(.44,.447,.53)*exp(-pow(abs(band-.91)*70.,2.))+vec3(.49,.45,.385)*smoothstep(1.11,1.19,band);`,
     finder:`outgoingLight*=vec3(.66,.64,.78); outgoingLight+=vec3(.05,.06,.085)*smoothstep(.88,1.21,loopPos.y);`,
     porcelain:`vec2 delta=loopPos.xy-vec2(.045,.569);
       float shade=smoothstep(.625,.81,length(delta));outgoingLight*=mix(.68,.963,shade);`
    }[type]
    if(film)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',film+'\n#include <opaque_fragment>')
   }
   if(!camera&&type==='finder')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 ray=normalize(cameraPosition-loopPos);
    float slant=loopPos.x-.19*loopPos.y-.19*ray.x;
    float glint=smoothstep(.57,.71,slant)*(1.-smoothstep(.73,.88,slant));
    diffuseColor.rgb+=glint*vec3(.076,.063,.10);
   `)
   if(type==='lens')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float radius=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
    diffuseColor.rgb+=vec3(.002,.032,.022)*smoothstep(.015,.39,radius);
   `)
  }
  mat.customProgramCacheKey=()=>(camera?(grain?'abs':(['optic','window','flash','porcelain','finder'].includes(type)?type:'poly')):type)+ao+(camera&&grain?grain.join('_'):'')
 }
 const mesh=new T.Mesh(geometry,mat);mesh.castShadow=mesh.receiveShadow=!mat.transparent;if(camera&&mat.transparent)mesh.renderOrder=2;return mesh
}
