const CACHE='hia-lam-20261231-v1';
const ASSETS=['./','./index.html','./style.css','./core.js','./app.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png','./thai.ttf','./thai-bold.ttf','./latin.ttf','./latin-bold.ttf'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('hia-lam-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
 const path=new URL(req.url).pathname;if(req.mode==='navigate'){e.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return;}
 if(ASSETS.some(a=>new URL(a,self.registration.scope).pathname===path)){e.respondWith(caches.match(req).then(c=>c||fetch(req)));}});
