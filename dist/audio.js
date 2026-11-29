// Short, local Web Audio tones; no downloads or network requests.
export class MoveAudio {
 constructor(){
  this.enabled=true;this.context=null;this.output=null;this.sequence=0;
  try{this.enabled=localStorage.getItem('chess-sound-enabled')!=='false';}catch{}
 }
 setEnabled(value){
  this.enabled=!!value;this.sequence++;
  if(this.output)this.output.gain.value=this.enabled?0.16:0;
  // Guarantee silence the instant the switch flips off, even if notes are mid-schedule.
  try{if(!this.enabled&&this.context&&this.context.state==='running')this.context.suspend();}catch{}
  try{localStorage.setItem('chess-sound-enabled',String(this.enabled));}catch{}
 }
 async unlock(){
  if(!this.enabled)return null;
  try{
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!Audio)return null;
   if(!this.context){this.context=new Audio();this.output=this.context.createGain();this.output.gain.value=0.16;this.output.connect(this.context.destination);}
   if(this.context.state==='suspended')await this.context.resume();
   return this.context.state==='running'?this.context:null;
  }catch{return null;}
 }
 async play(move){
  if(!this.enabled||!move)return;
  const sequence=++this.sequence,context=await this.unlock();
  if(!context||!this.enabled||sequence!==this.sequence)return;
  // Prioritize check/mate over captures so each move has one clear cue.
  const notes=move.san.endsWith('#')?[[523,0,.1],[659,.11,.1],[784,.22,.2]]:
   move.san.endsWith('+')?[[660,0,.09],[880,.1,.14]]:
   move.captured?[[220,0,.07],[150,.06,.1]]:[[440,0,.08]];
  for(const [frequency,delay,duration] of notes){
   const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+delay;
   oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,start);
   gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.65,start+.008);gain.gain.exponentialRampToValueAtTime(.001,start+duration);
   oscillator.connect(gain);gain.connect(this.output);
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
   oscillator.start(start);oscillator.stop(start+duration+.01);
  }
 }
}
