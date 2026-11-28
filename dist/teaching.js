import {Chess} from './vendor/chess.js';
import {StockfishClient} from './engine.js';
const names={p:'兵',n:'马',b:'象',r:'车',q:'后',k:'王'},values={p:1,n:3,b:3,r:5,q:9,k:0};
export const fromUci=uci=>({from:uci.slice(0,2),to:uci.slice(2,4),...(uci.length===5?{promotion:uci[4]}:{})});
export function pvSan(fen,pv,limit=6){const c=new Chess(fen),out=[];for(const uci of pv.slice(0,limit)){try{out.push(c.move(fromUci(uci)).san);}catch{break;}}return out;}
export function scoreText(score,turn){if(!score)return '暂无评分';const white=(turn==='w'?1:-1)*score.value;if(score.type==='mate')return white===0?'已将死':`${white>0?'白':'黑'}方可在 ${Math.abs(white)} 步内将死（引擎估计）`;return `${white>=0?'+':''}${(white/100).toFixed(2)}（白方视角）`;}
export function lossVerdict(best,played){
 if(!best||!played)return {label:'暂不评级',detail:'当前计算未给出可比较的评分。'};
 if(best.type==='mate'||played.type==='mate'){
  if(best.type==='mate'&&best.value>0&&!(played.type==='mate'&&played.value>0))return {label:'可能错过将死',detail:'推荐路线存在将死机会；你的走法未在本次搜索中保留该机会。'};
  if(played.type==='mate'&&played.value<0&&!(best.type==='mate'&&best.value<0))return {label:'出现被将死风险',detail:'引擎找到对方的强制将死路线，请重点复查王的安全。'};
  return {label:'将死局面',detail:'请沿具体变化核对；不把将死分数换算成普通兵值。'};
 }
 const loss=Math.max(0,(best.value-played.value)/100);
 return {label:loss<.3?'接近推荐选择':loss<1?'有改进空间':loss<2?'明显让步':'需要重点复盘',detail:`相对本次推荐选择，估计损失约 ${loss.toFixed(2)} 分。短时搜索可能波动，这不是固定棋力评级。`,loss};
}
export function positionFacts(game){
 const own=game.turn(),enemy=own==='w'?'b':'w',pieces=game.board().flat().filter(Boolean),facts=[],material={w:0,b:0};
 for(const p of pieces)material[p.color]+=values[p.type];
 if(game.isCheckmate())return ['当前行棋方已被将死，本局结束。'];
 if(game.isStalemate())return ['当前没有合法着法且未被将军，是逼和。'];
 if(game.isDraw())return ['当前符合此规则库的和棋条件，本局结束。'];
 if(game.isCheck())facts.push('当前被将军，必须先处理将军：移王、吃掉将军子，或挡住线路。');
 const loose=pieces.filter(p=>p.color===own&&p.type!=='k'&&game.isAttacked(p.square,enemy)&&!game.isAttacked(p.square,own));
 if(loose.length)facts.push(`优先检查：${loose.map(p=>p.square+' 的'+names[p.type]).join('、')}被攻击且没有己方棋子直接保护。是否会丢子还需计算交换。`);
 const diff=material.w-material.b;facts.push(`子力粗计：${diff===0?'双方相当':(diff>0?'白':'黑')+'方多约 '+Math.abs(diff)+' 分'}（兵1、马象3、车5、后9；不等于局面评分）。`);
 if(game.history().length<24){const home=own==='w'?'1':'8',undeveloped=pieces.filter(p=>p.color===own&&['b','n'].includes(p.type)&&p.square[1]===home);if(undeveloped.length)facts.push(`发展计划：检查仍在底线的${undeveloped.map(p=>p.square+' '+names[p.type]).join('、')}是否能进入有效位置。`);}
 facts.push('先列出对手的将军、吃子和直接威胁，再考虑中心、王的安全与最不活跃的棋子。');return facts;
}
export function explainMove(fen,uci){const c=new Chess(fen),m=c.move(fromUci(uci)),parts=[];if(c.isCheckmate())parts.push('完成将死。');else if(c.isCheck())parts.push('给对方将军，要求对方立即应对。');if(m.captured)parts.push(`吃掉对方的${names[m.captured]}，要继续核对随后的回吃。`);if(m.isKingsideCastle?.()||m.isQueensideCastle?.())parts.push('通过易位调整王的位置并启用车。');if(m.promotion)parts.push(`兵升变为${names[m.promotion]}。`);if(['d4','e4','d5','e5'].includes(m.to))parts.push('棋子进入中心区域。');if(['n','b'].includes(m.piece)&&['1','8'].includes(m.from[1]))parts.push('把轻子从底线发展出来。');if(!parts.length)parts.push('结合后续变化，观察它如何改变棋子活动范围与局面。');return parts.join('');}
export class Tutor {
 constructor({getGame,onChange,onMove=()=>{},say}){
  this.getGame=getGame;this.onChange=onChange;this.onMove=onMove;this.say=say;this.active=false;this.busy=false;this.version=0;this.current=null;this.review=null;this.hintMove=null;this.hintStep=0;this.side='w';this.level=2;
  this.$=s=>document.querySelector(s);
  try{const p=JSON.parse(localStorage.getItem('chess-tutor-prefs'));if(['w','b','both'].includes(p?.side))this.side=p.side;if([2,8,15].includes(p?.level))this.level=p.level;}catch{}
  // Older saved preferences use the beginner level by default.
  if(![2,8,15].includes(this.level))this.level=2;
  this.engine=new StockfishClient({onStatus:text=>{this.$('#engineStatus').textContent=text;}});
  this.$('#tutorSide').value=this.side;this.$('#tutorLevel').value=this.level;
  this.$('#tutorSide').onchange=e=>{this.side=e.target.value;this.invalidate();this.persist();this.say('执棋方式已改变。电脑的回合请点「电脑应手」；不会自动替你走棋。');this.onChange();};
  this.$('#tutorLevel').onchange=e=>{this.level=Number(e.target.value);this.invalidate();this.persist();this.onChange();};
  this.$('#tutorThreats').onclick=()=>this.showFacts();this.$('#tutorReveal').onclick=()=>this.reveal();this.$('#tutorReply').onclick=()=>this.reply();
 }
 persist(){try{localStorage.setItem('chess-tutor-prefs',JSON.stringify({side:this.side,level:this.level}));}catch{}}
 isHumanTurn(){return this.side==='both'||this.getGame().turn()===this.side;}
 invalidate(){this.version++;this.engine.cancel();this.busy=false;this.current=null;this.review=null;this.hintMove=null;this.hintStep=0;this.$('#tutorThought').value='';this.$('#tutorFacts').replaceChildren();this.$('#tutorResult').replaceChildren();this.$('#tutorCandidates').replaceChildren();}
 setActive(value){this.invalidate();this.active=value;if(value)this.engine.start().catch(e=>{if(this.active)this.error(e);});}
 render(){this.$('#tutorControls').hidden=!this.active;this.$('#tutorSettings').hidden=!this.active;this.$('#tutorPanel').hidden=!this.active;this.$('#tutorReply').hidden=!this.active||this.side==='both';if(!this.active)return;
 const game=this.getGame();this.$('#tutorReply').disabled=this.busy||this.isHumanTurn()||game.isGameOver();this.$('#tutorReveal').disabled=this.busy;this.$('#tutorThreats').disabled=this.busy;
 this.$('#tutorPhase').textContent=this.busy?'正在本机计算…':game.isGameOver()?'本局已结束':this.isHumanTurn()?'先思考，再落子':'先看走后反馈，再点「电脑应手」';
 this.$('#tutorThought').disabled=this.busy||!this.isHumanTurn()||game.isGameOver();
 }
 list(id,texts){const ul=this.$(id);ul.replaceChildren(...texts.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));if(id==='#tutorResult'||id==='#tutorCandidates')this.$('.tutor-analysis').scrollTop=0;}
 focusAnalysis(id){this.$('.tutor-analysis').scrollTop=Math.max(0,this.$(id).offsetTop-36);}
 showFacts(){this.list('#tutorFacts',positionFacts(this.getGame()));this.focusAnalysis('#tutorFacts');this.say('先查看局面要点，再写下你认为的威胁与候选着法。这里尚未揭晓引擎推荐。');}
 error(e){if(e.name==='AbortError')return;this.say(e.message+'。可切换「双方手动」继续练习，已有棋谱不会丢失。');this.$('#engineStatus').textContent='引擎暂不可用 · 可重试';}
 snapshot(){return {fen:this.getGame().fen(),moves:this.getGame().history({verbose:true}).map(m=>m.lan),turn:this.getGame().turn()};}
 async analyse(snapshot){if(this.current?.fen===snapshot.fen)return this.current.result;const result=await this.engine.analyse({moves:snapshot.moves});this.current={fen:snapshot.fen,result};return result;}
 candidates(snapshot,result){const rows=result.lines.slice(0,3).map(line=>{const san=pvSan(snapshot.fen,line.pv);return `${san[0]||'—'} · ${scoreText(line.score,snapshot.turn)} · 深度 ${line.depth}\n变化：${san.join(' ')}\n${line.pv[0]?explainMove(snapshot.fen,line.pv[0]):''}`;});this.list('#tutorCandidates',rows.length?rows:['本次搜索未返回候选变化，请稍后重试。']);}
 async hint(){if(this.hintStep++===0){this.showFacts();return;}await this.reveal();}
 async reveal(){if(!this.active||this.busy)return;const version=this.version,s=this.snapshot();this.busy=true;this.onChange();
 try{if(this.getGame().isGameOver()){this.showFacts();return;}const result=await this.analyse(s);if(version!==this.version)return;this.candidates(s,result);this.focusAnalysis('#tutorCandidates');this.hintMove=result.lines[0]?.pv[0]||null;this.say('已揭晓当前局面的候选着法。先比较它们的目的，再决定自己的选择。');}
 catch(e){if(version===this.version)this.error(e);}finally{if(version===this.version){this.busy=false;this.onChange();}}}
 async play(input){if(!this.active||this.busy||!this.isHumanTurn())return;const game=this.getGame(),before=this.snapshot(),probe=new Chess(before.fen);let move;try{move=probe.move(input);}catch{return;}
 const thought=this.$('#tutorThought').value.trim(),version=++this.version;this.engine.cancel();this.hintMove=null;this.current=null;this.review=null;this.hintStep=0;this.busy=true;
 // Commit the learner's choice immediately; reveal analysis only after they have answered.
 const played=game.move(input);this.onMove(played);this.$('#tutorThought').value='';this.$('#tutorCandidates').replaceChildren();this.list('#tutorFacts',positionFacts(game));this.say(`你已走 ${move.san}。正在比较这步棋与其他候选…`);this.onChange();
 try{
  const best=await this.engine.analyse({moves:before.moves});if(version!==this.version)return;
  const played=best.lines.find(line=>line.pv[0]===move.lan)|| (await this.engine.analyse({moves:before.moves,multiPV:1,searchMove:move.lan,time:900})).lines[0];if(version!==this.version)return;
  const verdict=lossVerdict(best.lines[0]?.score,played?.score);
  const chosenBest=best.lines[0]?.pv[0]===move.lan;
  const report=[`${move.san}：${chosenBest?'本次引擎首选':verdict.label}。`,verdict.detail,`你的选择：${scoreText(played?.score,before.turn)}；推荐选择：${scoreText(best.lines[0]?.score,before.turn)}。`,explainMove(before.fen,move.lan)];
  if(thought)report.unshift('你落子前的判断：'+thought);
  this.list('#tutorResult',report);this.candidates(before,best);this.review={before,move:move.san};this.say(game.isGameOver()?'本局已结束。可以查看走后反馈，或悔棋重新练习。':'走后分析已完成。候选变化针对你刚才落子前的局面；当前棋盘已更新。');
 }catch(e){if(version===this.version)this.error(e);}finally{if(version===this.version){this.busy=false;this.onChange();}}}
 async reply(){if(!this.active||this.busy||this.isHumanTurn()||this.getGame().isGameOver())return;const version=++this.version,s=this.snapshot();this.engine.cancel();this.busy=true;this.hintMove=null;this.current=null;this.onChange();
 try{const result=await this.engine.analyse({moves:s.moves,multiPV:1,skill:this.level,time:600,depth:12});if(version!==this.version)return;
 const game=this.getGame(),move=game.move(fromUci(result.bestmove));this.onMove(move);this.current=null;this.review=null;this.hintStep=0;this.$('#tutorResult').replaceChildren();this.$('#tutorCandidates').replaceChildren();this.$('#tutorFacts').replaceChildren();
 this.say(`电脑走了 ${move.san}。${game.isGameOver()?'本局已结束。':'先判断它的威胁，再写下你的候选着法。'}`);
 }catch(e){if(version===this.version)this.error(e);}finally{if(version===this.version){this.busy=false;this.onChange();}}}
}
