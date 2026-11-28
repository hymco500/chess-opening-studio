import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {Chess} from './dist/vendor/chess.js';
import {openings} from './dist/openings.js';
import {Tutor,fromUci} from './dist/teaching.js';

// Run the actual board renderer and event handlers without starting an engine.
const nodes=new Map();
const node=()=>({innerHTML:'',value:'',offsetTop:0,children:[],style:{},querySelectorAll:()=>[],replaceChildren(...children){this.children=children;},showModal(){},close(){}});
const document={body:{dataset:{}},createElement:node,querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},querySelectorAll:()=>[]};
globalThis.document=document;
globalThis.localStorage={getItem:()=>null,setItem(){}};
const context=vm.createContext({Chess,openings,document,
 localStorage:globalThis.localStorage,Tutor,fromUci});
const run=code=>vm.runInContext(code,context);
run(readFileSync(new URL('./dist/app.js',import.meta.url),'utf8').replace(/^import .*;$/gm,''));
const game=run('game');
run("mode='free'");
const targets=()=>[...nodes.get('#board').innerHTML.matchAll(/<button class="[^"]*\bchecking-target\b[^"]*" data-square="([a-h][1-8])"/g)].map(m=>m[1]).sort();
const state=()=>JSON.stringify({fen:game.fen(),history:game.history({verbose:true}),pgn:game.pgn()});
function select(square){run(`clickSquare('${square}')`);}
function fixture(fen,square,expected){
 game.load(fen);run('selected=null; render()');
 const before=state();select(square);
 assert.deepEqual(targets(),expected.sort(),`${square} in ${fen}`);
 run('render(); render()');
 assert.equal(state(),before,'Probing and rendering must preserve the real game');
 select(square);assert.deepEqual(targets(),[],'Deselect clears highlights');
}
fixture('7k/8/8/8/8/8/8/R6K w - - 0 1','a1',['a8']);
fixture('b6k/8/8/8/8/8/8/R6K w - - 0 1','a1',['a8']);
fixture('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1','e2',['a6','b5','c4','d3','d1','f1','f3','g4','h5']);
fixture('8/8/8/R2pP2k/8/8/8/7K w - d6 0 1','e5',['d6']);
fixture('5k2/8/8/8/8/8/8/4K2R w K - 0 1','e1',['g1']);
fixture('8/P1k5/8/8/8/8/8/7K w - - 0 1','a7',['a8']);
fixture('7k/8/8/8/8/8/p1K5/8 b - - 0 1','a2',['a1']);
fixture('4r3/8/8/7k/8/8/4B3/4K3 w - - 0 1','e2',[]);
fixture('7k/8/5KQ1/8/8/8/8/8 w - - 0 1','g6',['e8','g7','g8','h5','h6','h7']);

// Exercise a real game with history, including changing selection and position.
game.reset();for(const move of ['e4','e5','Bc4','Nc6','Qh5','Nf6'])game.move(move);
run('selected=null; render()');
const before=state();select('h5');assert(targets().includes('e5'));
select('c4');assert(targets().includes('f7'));assert(!targets().includes('e5'));
assert(nodes.get('#paths').innerHTML.includes('stroke-dasharray="9 8"'),'Legal paths remain visible');
run('showPaths=false; render()');assert(targets().includes('f7'),'Check highlight is independent of path toggle');
assert.equal(state(),before);
select('f7');assert(game.isCheck());assert.deepEqual(targets(),[],'Moving clears highlights');
nodes.get('#undo').onclick();assert.equal(state(),before,'Undo must undo the played move');assert.deepEqual(targets(),[]);
select('c4');assert(targets().includes('f7'));
nodes.get('#flip').onclick();assert(targets().includes('f7'));
nodes.get('#reset').onclick();assert.deepEqual(targets(),[]);assert.equal(game.fen(),new Chess().fen());
select('b1');assert.deepEqual(targets(),[]);
console.log('通过：可将军目标格、发现将军、吃子、吃过路兵、易位、双方马升变、牵制、将死、取消与重选、翻转、走棋、悔棋、重开及真实棋谱不变。');

// Check the app handlers together with the real tutor after moving its controls.
const tutor=run('tutor');
tutor.engine={start:async()=>{},cancel(){},analyse:async()=>({bestmove:'e2e4',lines:[{rank:1,depth:8,score:{type:'cp',value:30},pv:['e2e4','e7e5']}]})};
run("mode='teach'; selected=null; tutor.setActive(true); render()");
assert.equal(document.body.dataset.mode,'teach');
assert.equal(nodes.get('#practiceSettings').open,false);
assert.equal(nodes.get('#tutorSettings').hidden,false);
nodes.get('#practiceSettings').open=true;run('render()');
assert.equal(nodes.get('#practiceSettings').open,true,'Rendering must preserve a manually opened settings panel');
nodes.get('#hint').onclick();
assert(nodes.get('#tutorFacts').children.length>0);
assert.equal(nodes.get('#tutorCandidates').children.length,0,'First hint must still hide candidates');
async function settled(){for(let i=0;i<10&&tutor.busy;i++)await new Promise(resolve=>setImmediate(resolve));assert.equal(tutor.busy,false);}
document.querySelector('.tutor-analysis').scrollTop=300;
nodes.get('#hint').onclick();await settled();
assert(nodes.get('#tutorCandidates').children.length>0);
assert.equal(nodes.get('.tutor-analysis').scrollTop,0,'New analysis returns the internal panel to the top');
nodes.get('#tutorFacts').offsetTop=400;
nodes.get('#tutorThreats').onclick();assert.equal(nodes.get('.tutor-analysis').scrollTop,364);
nodes.get('#tutorCandidates').offsetTop=200;
nodes.get('#tutorReveal').onclick();await settled();assert.equal(nodes.get('.tutor-analysis').scrollTop,164);
select('e2');select('e4');await settled();
assert.equal(nodes.get('.tutor-analysis').scrollTop,0,'A played move prioritizes its feedback');
assert.equal(game.history().join(' '),'e4');
assert(nodes.get('#tutorResult').children.some(li=>li.textContent.startsWith('e4：')));
nodes.get('#undo').onclick();
assert.equal(game.history().length,0);assert.equal(nodes.get('#tutorResult').children.length,0);
select('e2');select('e4');await settled();nodes.get('#reset').onclick();
assert.equal(game.fen(),new Chess().fen());assert.equal(nodes.get('#tutorResult').children.length,0);
assert.equal(nodes.get('#tutorCandidates').children.length,0);
run("mode='learn'; tutor.setActive(false); render()");
assert.equal(nodes.get('#practiceSettings').open,true);
assert.equal(nodes.get('#tutorPanel').hidden,true);
console.log('通过：教学布局切换、设置折叠保持、分步提示、候选分析滚动复位、教学走棋反馈、悔棋与重开清理。');

for(const mode of ['learn','quiz','free']){
 game.reset();run(`mode='${mode}'; selected=null; render()`);
 assert.equal(document.body.dataset.mode,mode);
 assert.equal(nodes.get('#next').hidden,mode!=='learn');
 assert.equal(nodes.get('#practiceSettings').open,true);
 nodes.get('#practiceSettings').open=false;run('render()');
 assert.equal(nodes.get('#practiceSettings').open,false,'Selection and moves must preserve collapsed settings');
 const beforeHint=state();nodes.get('#hint').onclick();assert.equal(state(),beforeHint);
 assert(nodes.get('#feedback').textContent.length>0);
 if(mode!=='free'){
  select('d2');select('d4');assert.equal(game.history().length,0,'Off-line moves must not advance practice');
 }
 if(mode==='learn')nodes.get('#next').onclick();
 else{select(mode==='free'?'d2':'e2');select(mode==='free'?'d4':'e4');}
 assert.equal(game.history().length,1);
 assert.equal(nodes.get('#practiceSettings').open,false);
 nodes.get('#undo').onclick();assert.equal(game.history().length,0);
 select('e2');select('e4');assert.equal(game.history().length,1);
 nodes.get('#reset').onclick();assert.equal(game.fen(),new Chess().fen());
 assert.equal(nodes.get('#undo').disabled,true);
}
console.log('通过：跟练、测验、自由探索的模式切换、提示、主线核对、演示、走棋、悔棋、重开及设置折叠保持。');
