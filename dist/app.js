import {Chess} from './vendor/chess.js';
import {openings} from './openings.js';
import {Tutor,fromUci} from './teaching.js';
import {MoveAudio} from './audio.js';
const $=s=>document.querySelector(s), game=new Chess(), files='abcdefgh';
const names={k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'};
const pieceSvg=(color,type,extraClass='')=>{const side=color==='w'?'white':'black';return `<svg class="piece ${side}${extraClass?` ${extraClass}`:''}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="./pieces.svg#${side}-${type}"></use></svg>`;};
let opening=openings[0],mode='learn',selected=null,flipped=false,showPaths=true,hinted=false,pending=null;
const sound=new MoveAudio();
function renderSound(){const button=$('#soundToggle');button.textContent=sound.enabled?'开':'关';button.setAttribute?.('aria-pressed',String(sound.enabled));}
$('#soundToggle').onclick=()=>{sound.setEnabled(!sound.enabled);renderSound();if(sound.enabled)sound.play({san:'e4'});};
document.addEventListener?.('pointerdown',()=>sound.unlock(),{passive:true});
document.addEventListener?.('keydown',()=>sound.unlock());
renderSound();
const tutor=new Tutor({getGame:()=>game,onChange:()=>render(),onMove:move=>sound.play(move),say:feedback});
$('#opening').innerHTML=openings.map(o=>`<option value="${o.id}">${o.name} · ${o.tag.split(' · ')[0]}</option>`).join('');
try{const s=JSON.parse(localStorage.getItem('opening-studio-v1'));if(s){opening=openings.find(o=>o.id===s.id)||opening;mode=['learn','quiz','free','teach'].includes(s.mode)?s.mode:'learn';flipped=!!s.flipped;showPaths=s.showPaths!==false;for(const m of s.moves||[])game.move(m);if(!['free','teach'].includes(mode)&&!onLine())game.reset();}}catch{game.reset();}
function save(){try{localStorage.setItem('opening-studio-v1',JSON.stringify({id:opening.id,mode,flipped,showPaths,moves:game.history()}));}catch{}}
function onLine(){return game.history().every((m,i)=>m===opening.moves[i]);}
function expected(){return onLine()?opening.moves[game.history().length]:null;}
function point(s){let x=files.indexOf(s[0]),y=8-Number(s[1]);if(flipped){x=7-x;y=7-y;}return [x*100+50,y*100+50];}
function moveText(san){return opening.notes[san]||(san==='O-O'?'短易位，改善王的安全，让车参与战斗。':san==='O-O-O'?'长易位，把王移到后翼并启用车。':san.includes('x')?'通过吃子改变局面；留意交换后的中心结构。':san.startsWith('N')||san.startsWith('B')?'发展轻子，增加棋子的活动范围与中心影响。':'结合中心控制与棋子发展，准备下一阶段的布局。');}
function feedback(t){$('#feedback').textContent=t;}
function status(){if(game.isCheckmate())return `${game.turn()==='w'?'白':'黑'}方被将死，棋局结束`;if(game.isStalemate())return '逼和，棋局结束';if(game.isDraw())return '和棋，棋局结束';return `${game.turn()==='w'?'白':'黑'}方${game.isCheck()?'被将军 · 请应将':'行棋'}`;}
function checkingTargets(){
 const targets=new Set();
 if(!selected||game.get(selected)?.color!==game.turn()||game.isGameOver())return targets;
 // Probe only a temporary position so the real game's history stays intact.
 const probe=new Chess(game.fen());
 for(const move of probe.moves({square:selected,verbose:true})){
  probe.move({from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})});
  if(probe.isCheck())targets.add(move.to);
  probe.undo();
 }
 return targets;
}
function render(){
 if(document.body.dataset.mode!==mode){document.body.dataset.mode=mode;$('#practiceSettings').open=mode!=='teach'&&!globalThis.matchMedia?.('(max-width:850px)').matches;}
 $('#mobileReview').href=mode==='teach'?'#tutorPanel':'#practiceFeedback';$('#mobileReview').textContent=mode==='teach'?'分析':'提示';document.querySelector('h1').textContent={learn:'开局跟练',quiz:'开局测验',free:'自由探索',teach:'对弈教学'}[mode];document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('#opening').value=opening.id;$('#showPaths').checked=showPaths;
 $('#intro').textContent=opening.intro;$('#turn').textContent=status();
 const inCheck=game.isCheck();$('#turn').className=inCheck?'pill in-check':'pill';
 document.querySelectorAll('.tabs [data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
 $('#modeInfo').textContent=mode==='teach'?'从当前局面开始人机或双方手动教学。先想威胁与候选，走后再看分析。':mode==='learn'?'双方轮流跟练一条典型主线。可先思考，再点提示或演示。':mode==='quiz'?'先自己走，提交后核对这条主线。需要时再主动查看提示。':'双方由你操作。自由尝试合法走法，观察不同布局。';
 const hist=game.history({verbose:true}),last=hist.at(-1),rows=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1],cols=flipped?[...files].reverse():[...files];
 const checks=checkingTargets();
 $('#board').innerHTML=rows.map((rank,ri)=>cols.map((file,ci)=>{const sq=file+rank,p=game.get(sq),name=p?(p.color==='w'?'白':'黑')+names[p.type]:'',dark=(files.indexOf(file)+rank)%2===1,checkedKing=inCheck&&p?.type==='k'&&p.color===game.turn();return `<button class="square ${dark?'dark':'light'} ${selected===sq?'selected':''} ${last&&(last.from===sq||last.to===sq)?'last':''} ${checkedKing?'king-in-check':''} ${checks.has(sq)?'checking-target':''}" data-square="${sq}"${name?` title="${name}${checkedKing?' · 被将军':''}"`:''} aria-label="${sq} ${name||'空格'}${checkedKing?' 被将军':''}${checks.has(sq)?' 可将军':''}" aria-pressed="${selected===sq}">${ci===0?`<span class="coord rank">${rank}</span>`:''}${ri===7?`<span class="coord file">${file}</span>`:''}${p?pieceSvg(p.color,p.type):''}</button>`;}).join('')).join('');
 $('#board').querySelectorAll('[data-square]').forEach(b=>b.onclick=()=>clickSquare(b.dataset.square));
 drawPaths();
 $('#progressText').textContent=mode==='teach'?'教学对局':mode==='free'?'自由探索':onLine()&&hist.length===opening.moves.length?'主线已完成':'主线进度';
 $('#count').textContent=['free','teach'].includes(mode)?`${hist.length} 半回合`:`${Math.min(hist.length,opening.moves.length)} / ${opening.moves.length}`;
 $('#bar').style.width=['free','teach'].includes(mode)?'0':`${Math.min(hist.length/opening.moves.length,1)*100}%`;
 const hintParent=$('#boardHintSlot');
 if($('#hint').parentElement!==hintParent)hintParent.append?.($('#hint'));
 $('#next').hidden=mode!=='learn';$('#next').disabled=!expected()||game.isGameOver();$('#hint').disabled=game.isGameOver()||(mode==='teach'?tutor.busy:(!expected()&&mode!=='free'));$('#undo').disabled=!hist.length;
 $('#hint').textContent=mode==='teach'?'分步提示':mode==='free'?'局面要点':'给我提示';
 $('#history').innerHTML=hist.length?hist.map((m,i)=>`${i%2===0?`<span class="move-no">${Math.floor(i/2)+1}.</span>`:''}<span>${m.san}</span>`).join(''):'<span class="empty">走出第一步，棋谱会出现在这里。</span>';
 $('#history').scrollTop=$('#history').scrollHeight;
 $('#selectionNote').textContent=selected?`${selected} ${(game.get(selected).color==='w'?'白':'黑')+names[game.get(selected).type]}：${game.moves({square:selected,verbose:true}).length} 个合法着法。点击目标格走子。`:'点击当前行棋方的棋子，查看合法走向；再点击目标格走子。';tutor.render();save();
}
function drawPaths(){let markup='<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#16553e"/></marker><marker id="hintArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#be7920"/></marker></defs>';
 if(selected&&showPaths){const [x,y]=point(selected),seen=new Set();for(const m of game.moves({square:selected,verbose:true})){if(seen.has(m.to))continue;seen.add(m.to);const [a,b]=point(m.to);let d=`M${x},${y} L${a},${b}`;if(m.piece==='n')d=`M${x},${y} L${x},${b} L${a},${b}`;markup+=`<path d="${d}" fill="none" stroke="#16553e" stroke-width="3.5" stroke-dasharray="9 8" opacity=".7" marker-end="url(#arrow)"/><circle cx="${a}" cy="${b}" r="${m.captured?37:12}" fill="${m.captured?'none':'#16553e'}" fill-opacity=".28" stroke="${m.captured?'#b6553c':'#16553e'}" stroke-width="${m.captured?5:2}"/>`;}}
 if(mode==='teach'&&tutor.hintMove){try{const m=fromUci(tutor.hintMove),[x,y]=point(m.from),[a,b]=point(m.to);markup+=`<path d="M${x},${y} L${a},${b}" stroke="#be7920" stroke-width="8" stroke-dasharray="13 8" marker-end="url(#hintArrow)"/>`;}catch{}}
 if(hinted&&expected()){const c=new Chess(game.fen()),m=c.move(expected()),[x,y]=point(m.from),[a,b]=point(m.to);markup+=`<path d="M${x},${y} L${a},${b}" stroke="#be7920" stroke-width="8" stroke-dasharray="13 8" opacity=".9" marker-end="url(#hintArrow)"/>`;}
 $('#paths').innerHTML=markup;
}
function clickSquare(sq){if(mode==='teach'&&(tutor.busy||!tutor.isHumanTurn())){feedback(tutor.busy?'正在分析，可以等结果，或悔棋取消。':'轮到电脑，请点「电脑应手」；也可切换双方手动。');return;}if(game.isGameOver()){feedback(status()+'。可以悔棋或重新开始。');return;}const p=game.get(sq);if(selected===sq){selected=null;render();return;}if(selected){const opts=game.moves({square:selected,verbose:true}).filter(m=>m.to===sq);if(opts.length){if(opts.some(m=>m.promotion)){pending={from:selected,to:sq};$('#promotion').showModal();return;}attempt({from:selected,to:sq});return;}}
 if(p&&p.color===game.turn()){selected=sq;render();}else{feedback(p?'轮到另一方行棋，请选择当前行棋方的棋子。':'请先选择当前行棋方的棋子；只能走到合法目标格。');}}
function attempt(input,demo=false){if(mode==='teach'){selected=null;hinted=false;tutor.play(input);return;}const c=new Chess(game.fen());let m;try{m=c.move(input);}catch{return;}if(mode!=='free'&&m.san!==expected()){feedback(`你选择了 ${m.san}，这是合法着法，但不属于当前示例主线。请再试一次；也可切换自由探索研究这个变化。`);hinted=false;selected=null;render();return;}
 const played=game.move(input);sound.play(played);selected=null;hinted=false;const completed=mode!=='free'&&!expected();feedback(`${demo?'演示':mode==='quiz'?'正确':'已走'}：${m.san}。${moveText(m.san)}${completed?' 本条主线已完成！可重新测验或进入自由探索。':''}`);render();}
$('#hint').onclick=()=>{if(mode==='teach'){tutor.hint();return;}if(mode==='free'){feedback(game.isCheck()?'当前被将军：先考虑吃掉将军子、挡住线路，或移王。':'先检查对手的将军、吃子和威胁，再考虑中心、发展尚未出动的轻子，以及王的安全。');return;}hinted=true;feedback(`推荐 ${expected()}。${moveText(expected())}`);render();};
$('#next').onclick=()=>{if(expected())attempt(expected(),true);};
$('#undo').onclick=()=>{tutor.invalidate();game.undo();selected=null;hinted=false;feedback('已回退一步。重新观察局面，再作选择。');render();};
$('#reset').onclick=()=>{tutor.invalidate();game.reset();selected=null;hinted=false;feedback('新一轮练习开始。先判断中心与出子方向，再走第一步。');render();};
$('#flip').onclick=()=>{flipped=!flipped;render();};$('#showPaths').onchange=e=>{showPaths=e.target.checked;render();};
$('#opening').onchange=e=>{tutor.invalidate();opening=openings.find(o=>o.id===e.target.value);game.reset();selected=null;hinted=false;feedback('已切换开局，从初始局面开始。请先尝试第一步。');render();};
 document.querySelectorAll('.tabs [data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;tutor.setActive(mode==='teach');if(!['free','teach'].includes(mode)&&!onLine())game.reset();selected=null;hinted=false;feedback(mode==='teach'?'对弈教学已开启。先判断威胁与候选；走完后再看反馈。':mode==='quiz'?'测验开始：请走出当前主线的下一步。不会自动揭晓答案。':mode==='free'?'自由探索已开启，双方都由你操作。':'跟练已开启，先思考，再根据需要查看提示。');render();});
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(game.pgn());feedback('PGN 棋谱已复制。');}catch{feedback('浏览器未允许复制，请从棋谱面板读取着法。');}};
$('#promotionChoices').innerHTML=['q','r','b','n'].map(p=>`<button data-p="${p}" aria-label="升变为${names[p]}">${pieceSvg('w',p,'promotion-piece')}</button>`).join('');
$('#promotionChoices').querySelectorAll('button').forEach(b=>b.onclick=()=>{const v={...pending,promotion:b.dataset.p};$('#promotion').close();pending=null;attempt(v);});$('#cancelPromotion').onclick=()=>{$('#promotion').close();pending=null;};
if(mode==='teach')tutor.setActive(true);
feedback(game.history().length?'已恢复上次棋局。继续观察局面，走出下一步。':'欢迎来到开局研习室。先选择棋子，虚线会显示它在当前局面的合法走向。');render();

$('#mobileSettings').onclick=()=>{$('#practiceSettings').open=true;};
