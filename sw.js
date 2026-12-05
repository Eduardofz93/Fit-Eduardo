const CACHE='fit-eduardo-v18';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./firebase-config.js'];

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(CORE.map(async url=>{
   try{
    const response=await fetch(url,{cache:'reload'});
    if(response.ok)await cache.put(url,response);
   }catch(error){}
  }));
  await self.skipWaiting();
 })());
});

self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('fit-eduardo-')&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});

self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;

 // Navegação: servir o HTML em cache imediatamente, sem ficar preso à rede.
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const cached=await cache.match('./index.html');
   if(cached){
    fetch(request).then(response=>{
     if(response&&response.ok)cache.put('./index.html',response.clone()).catch(()=>{});
    }).catch(()=>{});
    return cached;
   }
   try{return await fetch(request)}catch(error){return Response.error()}
  })());
  return;
 }

 // Arquivos estáticos: cache primeiro; atualização de rede em segundo plano.
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  if(cached){
   fetch(request).then(response=>{
    if(response&&response.ok)cache.put(request,response.clone()).catch(()=>{});
   }).catch(()=>{});
   return cached;
  }
  try{
   const response=await fetch(request);
   if(response&&response.ok)cache.put(request,response.clone()).catch(()=>{});
   return response;
  }catch(error){return Response.error()}
 })());
});
