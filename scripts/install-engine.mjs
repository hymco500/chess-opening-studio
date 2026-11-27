import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
export const engineFile=new URL('../dist/vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm',import.meta.url);
const expected='7ca31bedd166148931a1cc84dbd8dd9cf001744e9994caf23a3c6ff4988d7086';
const valid=data=>createHash('sha256').update(data).digest('hex')===expected;
export async function ensureEngine(){
 try{if(valid(await readFile(engineFile)))return;}catch{}
 console.log('首次准备：下载 Stockfish 17.1 Lite（约 7.3 MB）…');
 const response=await fetch('https://unpkg.com/stockfish@17.1.0/src/stockfish-17.1-lite-single-03e3232.wasm',{signal:AbortSignal.timeout(120000)});
 if(!response.ok)throw new Error('引擎下载失败：HTTP '+response.status);
 const data=Buffer.from(await response.arrayBuffer());if(!valid(data))throw new Error('引擎校验失败，拒绝使用该文件');
 await mkdir(new URL('../dist/vendor/stockfish/',import.meta.url),{recursive:true});
 const temporary=new URL(engineFile.href+'.tmp');await writeFile(temporary,data);await rename(temporary,engineFile);console.log('引擎校验通过，可离线使用。');
}
if(process.argv[1]===fileURLToPath(import.meta.url))await ensureEngine();
