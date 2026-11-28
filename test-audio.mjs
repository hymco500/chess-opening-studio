import assert from 'node:assert/strict';
import {MoveAudio} from './dist/audio.js';
const saved=new Map();
globalThis.localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
let contexts=0,tones=[],resumes=0;
const parameter=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
globalThis.AudioContext=class {
 constructor(){contexts++;this.state='suspended';this.currentTime=0;this.destination={};}
 async resume(){resumes++;this.state='running';}
 createGain(){return {gain:parameter(),connect(){},disconnect(){}};}
 createOscillator(){return {frequency:{setValueAtTime(value){tones.push(value);}},connect(){},disconnect(){},start(){},stop(){this.onended();}};}
};
const audio=new MoveAudio();
assert.equal(contexts,0,'Do not create audio before interaction');
for(const [move,expected] of [
 [{san:'e4'},[440]],
 [{san:'exd5',captured:'p'},[220,150]],
 [{san:'Qxf7+',captured:'p'},[660,880]],
 [{san:'Qh4#'},[523,659,784]],
 [{san:'O-O'},[440]],
 [{san:'a8=Q+'},[660,880]]
]){tones=[];await audio.play(move);assert.deepEqual(tones,expected);}
assert.equal(contexts,1);assert.equal(resumes,1);
tones=[];audio.setEnabled(false);await audio.play({san:'e4'});
assert.deepEqual(tones,[]);assert.equal(audio.output.gain.value,0);
assert.equal(new MoveAudio().enabled,false,'Remember mute after reload');
audio.setEnabled(true);
const pending=audio.play({san:'e4'});audio.setEnabled(false);await pending;
assert.deepEqual(tones,[],'Muting cancels pending playback');
delete globalThis.AudioContext;
await new MoveAudio().play({san:'e4'});
audio.setEnabled(true);await new MoveAudio().play({san:'e4'});
globalThis.AudioContext=class {constructor(){throw new Error('Unavailable');}};
await new MoveAudio().play({san:'e4'});
console.log('通过：走棋、吃子、将军、将死、易位、升变音效，开关持久保存，静音取消及音频不可用降级。');
