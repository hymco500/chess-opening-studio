import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Chess} from './dist/vendor/chess.js';
import {StockfishClient,parseInfo} from './dist/engine.js';
import {fromUci,pvSan,scoreText,lossVerdict,positionFacts,Tutor} from './dist/teaching.js';
assert.equal(parseInfo('info depth 9 multipv 2 score cp -42 nodes 100 pv e7e5 g1f3').score.value,-42);
assert.equal(parseInfo('info depth 9 score cp 200 lowerbound pv e2e4'),null);
assert.equal(scoreText({type:'cp',value:150},'b'),'-1.50（白方视角）');
assert(scoreText({type:'mate',value:-2},'b').startsWith('白方'));
assert.equal(lossVerdict({type:'cp',value:100},{type:'cp',value:-120}).label,'需要重点复盘');
assert.equal(lossVerdict({type:'mate',value:2},{type:'cp',value:900}).label,'可能错过将死');
assert.equal(lossVerdict({type:'cp',value:20},{type:'mate',value:-3}).label,'出现被将死风险');
assert.deepEqual(fromUci('a7a8n'),{from:'a7',to:'a8',promotion:'n'});
assert.deepEqual(pvSan(new Chess().fen(),['e2e4','e7e5','g1f3']),['e4','e5','Nf3']);
assert(positionFacts(new Chess('6k1/8/8/8/8/4r3/4Q3/6K1 w - - 0 1')).some(t=>t.includes('e2')));
const mate=new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');assert(positionFacts(mate)[0].includes('将死'));
class FakeWorker {
 constructor(){this.commands=[];}
 send(s){queueMicrotask(()=>this.onmessage?.({data:s}));}
 postMessage(s){this.commands.push(s);if(s==='uci')this.send('uciok');else if(s==='isready')this.send('readyok');else if(s.startsWith('go ')){this.send('info depth 8 multipv 1 score cp 30 pv e2e4 e7e5');this.timer=setTimeout(()=>this.send('bestmove e2e4'),20);}else if(s==='stop'){clearTimeout(this.timer);this.send('bestmove e2e4');}}
 terminate(){clearTimeout(this.timer);}
}
let worker;const client=new StockfishClient({workerFactory:()=>worker=new FakeWorker()});
const one=await client.analyse();assert.equal(one.bestmove,'e2e4');assert(worker.commands.some(s=>s==='setoption name Skill Level value 20'));
const cancelled=client.analyse();await new Promise(r=>setTimeout(r,3));client.cancel();await assert.rejects(cancelled,{name:'AbortError'});
const two=await client.analyse({moves:['e2e4'],skill:2,multiPV:1});assert.equal(two.bestmove,'e2e4');assert(worker.commands.includes('position startpos moves e2e4'));
// Exercise teaching state without browser globals, including stale result cancellation.
const nodes=new Map();const node=()=>({value:'',textContent:'',hidden:false,disabled:false,children:[],replaceChildren(...children){this.children=children;}});
globalThis.document={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},createElement:()=>node()};
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
const game=new Chess();let message='';const tutor=new Tutor({getGame:()=>game,onChange:()=>tutor.render(),say:t=>message=t});
const result={bestmove:'e2e4',lines:[{rank:1,depth:8,score:{type:'cp',value:30},pv:['e2e4','e7e5']}]};
tutor.engine={start:async()=>{},cancel(){},analyse:async()=>result};tutor.setActive(true);
await tutor.hint();assert.equal(nodes.get('#tutorCandidates').children.length,0,'First hint must not reveal candidates');
await tutor.play({from:'e2',to:'e4'});assert.equal(game.history().length,1);assert(nodes.get('#tutorResult').children.length>0);assert.equal(tutor.isHumanTurn(),false);
let finish;tutor.side='both';tutor.engine.analyse=()=>new Promise(resolve=>finish=resolve);
const pending=tutor.play({from:'e7',to:'e5'});assert.equal(game.history().length,2);tutor.invalidate();game.undo();finish(result);await pending;
assert.equal(game.history().length,1);assert.equal(nodes.get('#tutorResult').children.length,0,'Old analysis must not update reset UI');assert.equal(tutor.busy,false);
console.log('通过：评分方向、将死分类、候选记谱、分步提示、走后反馈、取消计算及过期结果隔离。');
// Run the actual distributed engine, not a substitute evaluator.
const enginePath=fileURLToPath(new URL('./dist/vendor/stockfish/stockfish-17.1-lite-single-03e3232.js',import.meta.url));
await new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,[enginePath],{stdio:['pipe','pipe','pipe']});let buffer='',errors='',settled=false;
 const timeout=setTimeout(()=>done(new Error('Real engine test timed out: '+errors)),30000);
 const done=e=>{if(settled)return;settled=true;clearTimeout(timeout);child.kill();e?reject(e):resolve();};
 child.on('error',done);child.stderr.on('data',d=>errors+=d);
 child.on('exit',code=>{if(!settled)done(new Error('Engine exited '+code+': '+errors));});
 child.stdout.on('data',d=>{buffer+=d;let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);if(line==='uciok')child.stdin.write('isready\n');if(line==='readyok')child.stdin.write('setoption name MultiPV value 3\nposition fen 7k/5Q2/6K1/8/8/8/8/8 w - - 0 1\ngo movetime 350 depth 12\n');if(line.startsWith('bestmove ')){try{const c=new Chess('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');c.move(fromUci(line.split(' ')[1]));assert(c.isCheckmate());done();}catch(e){done(e);}}}});
 child.stdin.write('uci\n');
});
console.log('通过：真实 Stockfish WASM 初始化、UCI 握手、计算并找到一步将死。');
