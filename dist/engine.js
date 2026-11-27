export function parseInfo(line) {
  if (!line.startsWith('info ') || !line.includes(' pv ') || /\b(lowerbound|upperbound)\b/.test(line)) return null;
  const score = line.match(/\bscore (cp|mate) (-?\d+)/);
  if (!score) return null;
  return {rank:Number(line.match(/\bmultipv (\d+)/)?.[1] || 1),depth:Number(line.match(/\bdepth (\d+)/)?.[1] || 0),score:{type:score[1],value:Number(score[2])},pv:line.split(' pv ')[1].trim().split(/\s+/)};
}
export const aborted = () => new DOMException('局面已改变', 'AbortError');
export class StockfishClient {
  constructor({workerFactory=url=>new Worker(url),onStatus=()=>{}}={}) {
    this.factory=workerFactory;this.onStatus=onStatus;this.worker=null;this.boot=null;this.generation=0;this.chain=Promise.resolve();this.current=null;
  }
  async start() {
    if(this.boot)return this.boot;
    this.onStatus('正在加载 Stockfish 17.1 Lite…');
    this.boot=new Promise((resolve,reject)=>{
      const worker=this.worker=this.factory(new URL('./vendor/stockfish/stockfish-17.1-lite-single-03e3232.js',import.meta.url));
      const timer=setTimeout(()=>fail(new Error('引擎加载超时，请联网刷新重试')),25000);
      const fail=error=>{clearTimeout(timer);this.current?.reject(error);this.current=null;worker.terminate();this.worker=null;this.boot=null;this.onStatus('引擎暂不可用');reject(error);};
      worker.onerror=()=>fail(new Error('引擎加载失败，请确认资源已下载且浏览器支持 WebAssembly'));
      worker.onmessage=event=>{for(const line of String(event.data).split('\n')){
        if(line==='uciok'){worker.postMessage('setoption name Hash value 16');worker.postMessage('isready');}
        else if(line==='readyok'){clearTimeout(timer);this.onStatus('Stockfish 17.1 Lite · 本机计算');resolve();}
        else this.current?.line(line);
      }};
      worker.postMessage('uci');
    });
    try { return await this.boot; } catch(error) { this.boot=null; throw error; }
  }
  cancel(){this.generation++;if(this.current)this.worker?.postMessage('stop');}
  analyse({moves=[],fen=null,time=900,depth=14,multiPV=3,skill=20,searchMove=null}={}) {
    const generation=this.generation;
    const job=async()=>{
      if(generation!==this.generation)throw aborted();
      await this.start();if(generation!==this.generation)throw aborted();
      return new Promise((resolve,reject)=>{
        const lines=new Map();
        const timer=setTimeout(()=>{this.worker?.terminate();this.worker=null;this.boot=null;this.current=null;reject(new Error('引擎计算超时，请重试'));},time+12000);
        const finish=fn=>value=>{clearTimeout(timer);this.current=null;fn(value);};
        this.current={reject:finish(reject),line:line=>{
          const info=parseInfo(line);if(info)lines.set(info.rank,info);
          if(line.startsWith('bestmove ')){
            const result={bestmove:line.split(/\s+/)[1],lines:[...lines.values()].sort((a,b)=>a.rank-b.rank)};
            if(generation!==this.generation)finish(reject)(aborted());else finish(resolve)(result);
          }
        }};
        this.worker.postMessage(`setoption name MultiPV value ${multiPV}`);
        this.worker.postMessage(`setoption name Skill Level value ${skill}`);
        this.worker.postMessage(fen?`position fen ${fen}`:`position startpos${moves.length?' moves '+moves.join(' '):''}`);
        this.worker.postMessage(`go movetime ${time} depth ${depth}${searchMove?' searchmoves '+searchMove:''}`);
      });
    };
    const promise=this.chain.then(job);this.chain=promise.catch(()=>{});return promise;
  }
}
