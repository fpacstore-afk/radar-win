import {endpointURL,evaluateSignal} from './live-engine.js';
import {DerivPublicSource} from './deriv-public.js';
let config=null,generation=0,cache={},errors={},timer,controller,publicSource,marketData={};
function emit(){
  if(!config)return;
  const now=Date.now()/1000;
  postMessage({type:'signals',generation,now,marketData,signals:Object.fromEntries(['win','binary'].map(key=>[key,evaluateSignal(cache[key],config.feeds[key],config.options,now,errors[key])]))});
}
async function poll(version){
  if(version!==generation)return;
  const requestController=new AbortController();
  controller=requestController;
  const timeout=setTimeout(()=>requestController.abort(),5000);
  await Promise.all(['win','binary'].map(async key=>{
    const feed=config.feeds[key];
    if(!feed.url||feed.adapter==='deriv-public')return;
    try{
      const response=await fetch(endpointURL(feed.url),{signal:requestController.signal,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{Accept:'application/json'}});
      if(!response.ok)throw Error(`Fonte indisponível (HTTP ${response.status}).`);
      if(Number(response.headers.get('content-length'))>2_000_000)throw Error('Resposta da fonte maior que 2 MB.');
      const body=await response.text();
      if(new TextEncoder().encode(body).length>2_000_000)throw Error('Resposta da fonte maior que 2 MB.');
      const snapshot=JSON.parse(body);
      if(version===generation){cache[key]=snapshot;errors[key]='';}
    }catch(error){if(version===generation){cache[key]=null;errors[key]=error.name==='AbortError'?'A fonte não respondeu no prazo; entrada bloqueada.':error.message==='Failed to fetch'?'Sem conexão com a fonte. Confira endereço, HTTPS e permissão CORS na análise.':error.message;}}
  }));
  clearTimeout(timeout);
  if(version===generation){emit();timer=setTimeout(()=>poll(version),2000);}
}
onmessage=event=>{
  if(event.data?.type!=='configure')return;
  generation=event.data.generation;config=event.data.config;cache={};errors={};marketData={};
  publicSource?.stop();publicSource=null;
  const version=generation;
  if(config.feeds.binary.adapter==='deriv-public'){
    try{publicSource=new DerivPublicSource({feed:config.feeds.binary,options:config.options,onUpdate:update=>{if(version!==generation)return;cache.binary=update.snapshot;errors.binary=update.error;marketData.binary=update.marketData;emit();}}).start();}
    catch(error){errors.binary=error.message;}
  }
  clearTimeout(timer);controller?.abort();emit();poll(generation);
};
setInterval(emit,1000);
