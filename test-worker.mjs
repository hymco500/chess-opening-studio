import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {StockfishClient} from './dist/engine.js';
import {Chess} from './dist/vendor/chess.js';
import {fromUci,scoreText} from './dist/teaching.js';
const engineBase=new URL('./dist/vendor/stockfish/',import.meta.url);
const source=await readFile(new URL('stockfish-17.1-lite-single-03e3232.js',engineBase),'utf8');
// Execute the unmodified browser Worker entrypoint, without Node globals.
class BrowserWorkerHarness {
 constructor(){
  this.timers=new Set();
  const worker=this;
  const context={console,URL,Request,Response,WebAssembly,TextDecoder,TextEncoder,performance,
   location:new URL('https://example.test/vendor/stockfish/stockfish-17.1-lite-single-03e3232.js'),
   onmessage:null,importScripts(){throw new Error('Unexpected nested worker import');},
   postMessage(data){queueMicrotask(()=>worker.onmessage?.({data}));},
   setTimeout(fn,time,...args){const id=setTimeout(()=>{worker.timers.delete(id);try{fn(...args);}catch(error){worker.onerror?.(error);}},time);worker.timers.add(id);return id;},
   clearTimeout(id){clearTimeout(id);worker.timers.delete(id);},
   async fetch(request){const url=new URL(typeof request==='string'?request:request.url);const data=await readFile(new URL(url.pathname.split('/').at(-1),engineBase));return new Response(data,{headers:{'Content-Type':'application/wasm'}});}
  };
  context.self=context;
  this.context=context;
  vm.runInNewContext(source,context,{filename:'stockfish-browser-worker.js'});
 }
 postMessage(data){this.context.onmessage({data});}
 terminate(){for(const id of this.timers)clearTimeout(id);this.timers.clear();}
}
const client=new StockfishClient({workerFactory:()=>new BrowserWorkerHarness()});
try{
 const result=await client.analyse({moves:['f2f3','e7e5','g2g4'],time:400,multiPV:3});
 const c=new Chess();for(const move of ['f3','e5','g4'])c.move(move);c.move(fromUci(result.bestmove));assert(c.isCheckmate());
 assert(result.lines.length>0);assert(result.lines[0].score.type==='mate');
 assert(scoreText(result.lines[0].score,'b').startsWith('黑方'));
 console.log('通过：真实引擎浏览器 Worker 入口、WASM fetch、异步消息桥、黑方将死计算与评分方向。');
}finally{client.worker?.terminate();}
