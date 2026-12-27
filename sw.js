/* Life Hub service worker: keeps the empty shell for a fast start, fetches photos with the signed-in session, shows notifications. */
const V='lh-shell-4',SHELL=['./','./manifest.json','./icon-192.png','./icon-512.png','./badge-96.png','./config.js'];
importScripts('./config.js');
addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));skipWaiting()});
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(/^lh-shell-/.test(k)&&k!==V)await caches.delete(k);await clients.claim()})()));
async function session(){const r=await(await caches.open('lh-auth')).match('./__s');return r?r.text():''}
async function api(fn,...args){const s=await session();if(!s)throw new Error('signed out');
  const j=await(await fetch(self.__LH_EXEC,{method:'POST',body:JSON.stringify({fn,s,args}),credentials:'omit',redirect:'follow'})).json();if(!j.ok)throw new Error(j.e);return j.r}
async function photo(id){const c=await caches.open('lh-img'),k='./__img/'+id;const hit=await c.match(k);if(hit&&await session())return hit;
  try{const f=await api('file',id),b=Uint8Array.from(atob(f.b64),x=>x.charCodeAt(0));
    const r=new Response(b,{headers:{'Content-Type':f.type==='application/pdf'?f.type:'image/jpeg','X-Content-Type-Options':'nosniff'}});await c.put(k,r.clone());return r}
  catch(e){return new Response('Not available right now.',{status:503,headers:{'Content-Type':'text/plain'}})}}
/* the phone's Share button posts here. The files wait on this phone until the Snap pop-up sends or drops them */
async function shared(req){try{const L=(await req.formData()).getAll('files').filter(f=>f instanceof File&&/^(image\/|application\/pdf$)/.test(f.type)).slice(0,12);await caches.delete('lh-share');const c=await caches.open('lh-share');
  for(let i=0;i<L.length;i++)await c.put('./__share/'+String(i).padStart(2,'0'),new Response(L[i],{headers:{'Content-Type':L[i].type}}))}catch(e){}
  return Response.redirect(new URL('./#snap',registration.scope).href,303)}
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method==='POST'&&u.origin===location.origin&&u.pathname==='/share'){e.respondWith(shared(e.request));return}
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const m=u.pathname.match(/\/(?:_blob\/([0-9a-f]{32})|(plant\d{1,3}\.jpg))$/);
  if(m){e.respondWith(photo(m[1]||m[2]));return}
  if(e.request.mode==='navigate'&&!u.pathname.includes('/_blob/')){e.respondWith(caches.match('./',{cacheName:V}).then(r=>r||fetch(e.request)));return}
  e.respondWith(caches.match(e.request,{cacheName:V}).then(r=>r||fetch(e.request)))});
addEventListener('push',e=>e.waitUntil((async()=>{
  const show=(t,o)=>registration.showNotification(t,{icon:'./icon-192.png',badge:'./badge-96.png',...o});
  try{const c=await caches.open('lh-auth'),last=await c.match('./__n'),after=last?+await last.text():Date.now()-6*3600e3;
    const L=(await api('pushPeek',after)).slice(-5);
    if(L.length){await c.put('./__n',new Response(String(L[L.length-1].id)));for(const n of L)await show(n.title,{body:n.body,tag:'lh-'+n.t,renotify:true,data:n.url});return}
    if((await registration.getNotifications()).length)return}catch(err){}
  await show('Life Hub',{body:'Something needs a look.',tag:'lh',data:'#home'})})()));
addEventListener('notificationclick',e=>{e.notification.close();const h=/^#[a-z]+$/.test(e.notification.data||'')?e.notification.data:'#home',url=new URL('./'+h,registration.scope).href;
  e.waitUntil((async()=>{for(const c of await clients.matchAll({type:'window',includeUncontrolled:true}))if(c.url.startsWith(registration.scope)&&!c.url.includes('/_blob/')){await c.focus();c.postMessage({go:h});return}await clients.openWindow(url)})())});
