self.onmessage=async ({data})=>{
 try {
 const {inspect}=await import('./engine.mjs?v=31')
 const files={}, out=await inspect(data,files)
 self.postMessage({out,files})
 }catch(e){self.postMessage({error:e.message||String(e)})}
}
