import { fail } from './state.mjs'
export async function readBytes(request,limit) {
  if(Number(request.headers.get('content-length'))>limit)fail('TOO_LARGE','请求内容超过大小限制。',413)
  const reader=request.body?.getReader();if(!reader)return Buffer.alloc(0)
  const chunks=[];let size=0
  try {while(true){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>limit){void reader.cancel();fail('TOO_LARGE','请求内容超过大小限制。',413)}chunks.push(Buffer.from(next.value))}}finally{reader.releaseLock()}
  return Buffer.concat(chunks,size)
}
export async function readText(request,limit){return (await readBytes(request,limit)).toString('utf8')}
export async function readForm(request){const bytes=await readBytes(request,64*1024*1024);return new Response(bytes,{headers:{'content-type':request.headers.get('content-type')??''}}).formData()}
