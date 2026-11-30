import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
const base = new URL('./dist/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', base), 'utf8'));
assert.equal(manifest.display, 'standalone');
for (const icon of [...manifest.icons, {src:'icons/apple-touch-icon.png', sizes:'180x180'}]) {
  const data = await readFile(new URL(icon.src, base));
  assert.equal(data.subarray(1,4).toString(), 'PNG');
  assert.equal(data.readUInt32BE(16), Number(icon.sizes.split('x')[0]));
  assert.equal(data.readUInt32BE(20), Number(icon.sizes.split('x')[1]));
}
const html = await readFile(new URL('index.html', base), 'utf8');
assert(html.includes('apple-mobile-web-app-capable'));
assert(html.includes('manifest.webmanifest'));
assert(html.includes('install.js'));
const pieces = await readFile(new URL('pieces.svg', base), 'utf8');
for (const color of ['white', 'black']) for (const type of ['k', 'q', 'r', 'b', 'n', 'p']) assert(pieces.includes(`id="${color}-${type}"`));
const source = await readFile(new URL('sw.js', base), 'utf8');
const scope = 'https://example.com/chess/';
function harness({fail=false, active=null, storageDenied=false, redirected=false}={}) {
  const listeners = {}, stores = new Map(); let offline=false, calls=0, skipped=0, claimed=0;
  const cacheApi = {
    async open(name) { if(storageDenied)throw new Error('Storage unavailable'); if (!stores.has(name)) stores.set(name,new Map()); const map=stores.get(name); return {
      async put(key,response){map.set(key, response.clone());},
      async match(key){return map.get(key)?.clone();}
    }; },
    async keys(){return [...stores.keys()];}, async delete(name){return stores.delete(name);}
  };
  const context = {URL, Request, Response, AbortController, setTimeout, clearTimeout, caches:cacheApi,
    self:{registration:{scope,active}, addEventListener(type,fn){listeners[type]=fn;}, async skipWaiting(){skipped++;}, clients:{async claim(){claimed++;}}},
    async fetch(request) {
      calls++; if(offline) throw new Error('Offline');
      const path=new URL(typeof request==='string'?request:request.url).pathname;
      const relative=path.replace('/chess/','') || 'index.html';
      if(fail&&relative==='app.js')return new Response('missing',{status:404});
      const body=await readFile(new URL(relative,base));
      const response = new Response(body,{headers:{'content-type':relative.endsWith('.js')?'text/javascript':relative.endsWith('.css')?'text/css':relative.endsWith('.png')?'image/png':relative.endsWith('.svg')?'image/svg+xml':relative.endsWith('.wasm')?'application/wasm':relative.endsWith('.webmanifest')?'application/manifest+json':'text/html'}});
      if(redirected&&(relative==='index.html'))Object.defineProperty(response,'redirected',{value:true});
      return response;
    }
  };
  vm.runInNewContext(source,context);
  return {listeners,stores,cacheApi,setOffline(v){offline=v;},setFailure(v){fail=v;},get calls(){return calls;},get skipped(){return skipped;},get claimed(){return claimed;}};
}
async function lifecycle(h,type,event={}) { let promise;h.listeners[type]({...event,waitUntil(p){promise=p;}});await promise; }
async function request(h,path,{navigate=false,method='GET'}={}) { let promise;h.listeners.fetch({request:{url:new URL(path,scope).href,method,mode:navigate?'navigate':'cors'},respondWith(p){promise=p;}});return promise; }
const h=harness();await lifecycle(h,'install');assert.equal(h.skipped,1);
await h.cacheApi.open('chess-opening-studio-old');await h.cacheApi.open('another-app');
await lifecycle(h,'activate');assert.equal(h.claimed,1);assert(!h.stores.has('chess-opening-studio-old'));assert(h.stores.has('another-app'));
let ready;await lifecycle(h,'message',{data:{type:'CHECK_OFFLINE'},ports:[{postMessage(value){ready=value.ready;}}]});assert(ready);
const cache=[...h.stores.entries()].find(([name])=>name.startsWith('chess-opening-studio-'))[1];
for(const url of cache.keys())await access(new URL(url.replace(scope,'')||'index.html',base));
const onlineCalls=h.calls;assert.equal((await request(h,'app.js')).status,200);assert(h.calls>onlineCalls,'Mutable scripts should check the network first');
const engineCalls=h.calls;assert.equal((await request(h,'vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm')).status,200);assert.equal(h.calls,engineCalls,'The fixed-version engine should use the cache');
const calls=h.calls;h.setOffline(true);
const page=await request(h,'?from=homescreen',{navigate:true});assert((await page.text()).includes('id="board"'));
for(const path of ['app.js','audio.js','pieces.svg','install.js','openings.js','vendor/chess.js','style.css','redesign.css','themes.css','settings.css','responsive.css','layout.js','icons/apple-touch-icon.png','manifest.webmanifest','engine.js','teaching.js','vendor/stockfish/stockfish-17.1-lite-single-03e3232.js','vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm'])assert.equal((await request(h,path)).status,200);
assert(h.calls>calls,'Mutable assets try the network before falling back to offline cache');
assert.equal(await request(h,'https://another.example/app.js'),undefined);
assert.equal(await request(h,'app.js',{method:'POST'}),undefined);
assert.equal(await request(h,'unknown.js'),undefined);
const failed=harness({fail:true});await lifecycle(failed,'install');assert.equal(failed.skipped,1,'A missing asset must not strand first-time online use');
let partialReady;await lifecycle(failed,'message',{data:{type:'CHECK_OFFLINE'},ports:[{postMessage(value){partialReady=value.ready;}}]});assert.equal(partialReady,false,'Partial caches must not claim offline readiness');
assert.equal((await request(failed,'app.js')).status,503,'Invalid content without a valid fallback gets a recoverable error');
failed.setFailure(false);await lifecycle(failed,'message',{data:{type:'REPAIR_OFFLINE'},ports:[{postMessage(value){partialReady=value.ready;}}]});assert.equal(partialReady,true,'Missing assets can be repaired');
failed.setOffline(true);assert.equal((await request(failed,'app.js')).status,200);
const unavailable=harness({storageDenied:true});await lifecycle(unavailable,'install');await lifecycle(unavailable,'activate');assert.equal(unavailable.claimed,1);assert.equal((await request(unavailable,'app.js')).status,200,'Denied cache storage must not prevent online use');
const redirectedPage=harness({redirected:true});await lifecycle(redirectedPage,'install');const redirectedResponse=await request(redirectedPage,'',{navigate:true});assert.equal(redirectedResponse.redirected,false,'Navigation responses must be sanitized for Safari');assert((await redirectedResponse.text()).includes('id="board"'));
const appKey=new URL('app.js',scope).href;cache.set(appKey,new Response('<html>bad cache</html>',{headers:{'content-type':'text/html'}}));
await assert.rejects(request(h,'app.js'),'Corrupt cached scripts must not be served offline');
h.setOffline(false);let repaired;await lifecycle(h,'message',{data:{type:'REPAIR_OFFLINE'},ports:[{postMessage(value){repaired=value.ready;}}]});assert.equal(repaired,true);h.setOffline(true);assert.equal((await request(h,'app.js')).status,200,'Online repair restores a corrupt cached script');
const update=harness({active:{}});await lifecycle(update,'install');assert.equal(update.skipped,0,'Updates must wait for the user');await lifecycle(update,'message',{data:{type:'SKIP_WAITING'}});assert.equal(update.skipped,1);
console.log('通过：安装清单、图标、网络优先与离线回退、引擎缓存、部分缓存修复、存储拒绝降级、Safari重定向清理、损坏缓存修复、更新确认及缓存隔离。');
