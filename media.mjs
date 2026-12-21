export async function sha(data){
 const b=typeof data==='string'?new TextEncoder().encode(data):data
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function decode(url){
 const b=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
 const bitmap=await createImageBitmap(new Blob([b],{type:'image/jpeg'}))
 const {width:w,height:h}=bitmap,c=new OffscreenCanvas(w,h).getContext('2d')
 c.drawImage(bitmap,0,0);bitmap.close();return c.getImageData(0,0,w,h)
}
export async function encode(pixels,w,h,quality){
 const c=new OffscreenCanvas(w,h)
 c.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0)
 return new Uint8Array(await (await c.convertToBlob({type:'image/jpeg',quality})).arrayBuffer())
}

