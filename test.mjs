import assert from 'node:assert/strict';
import {Chess} from './dist/vendor/chess.js';
import {openings} from './dist/openings.js';
for(const o of openings){const c=new Chess();for(const san of o.moves){const m=c.move(san);assert.equal(m.san,san,`${o.name}: ${san}`);}for(const san of o.moves)c.undo();assert.equal(c.fen(),new Chess().fen());}
const c=new Chess();assert.equal(c.moves({square:'e2'}).length,2);assert.equal(c.moves({square:'b1'}).length,2);assert.equal(c.moves({square:'c1'}).length,0);
const pinned=new Chess('4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1');assert(pinned.moves({square:'e2',verbose:true}).every(m=>m.to[0]==='e'));
const castle=new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');assert(castle.moves().includes('O-O'));assert(castle.moves().includes('O-O-O'));
const ep=new Chess();for(const m of ['e4','a6','e5','d5'])ep.move(m);assert(ep.moves({square:'e5'}).includes('exd6'));
const promo=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');assert.equal(promo.moves({square:'a7',verbose:true}).filter(m=>m.promotion).length,4);
console.log('通过：8 条主线、悔棋恢复、初始合法走法、牵制限制、双向易位、吃过路兵及四种升变。');
