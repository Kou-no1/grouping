
"use strict";
const REVEAL_MODES=Object.freeze({
 stage:{label:"スポットライト",ms:650,visual:"✦",intro:"ステージに注目！",confetti:55,finale:110,sound:"stage"},
 roulette:{label:"ルーレット",ms:1450,visual:"",intro:"発表ルーレット",confetti:85,finale:130,sound:"roulette"},
 treasure:{label:"宝箱オープン",ms:1200,visual:"✦",intro:"宝箱をオープン！",confetti:100,finale:140,sound:"treasure"},
 festival:{label:"フェスティバル",ms:850,visual:"✶",intro:"まもなく発表！",confetti:160,finale:220,sound:"festival"},
 simple:{label:"シンプル",ms:0,visual:"",intro:"",confetti:0,finale:0,sound:null}
});
function revealProfile(mode,{quiet=false,reduced=false,sound=false}={}){
 const key=Object.hasOwn(REVEAL_MODES,mode)?mode:"stage",base=REVEAL_MODES[key],still=quiet||reduced||key==="simple";
 return {...base,key,still,ms:still?0:base.ms,confetti:still?0:base.confetti,finale:still?0:base.finale,sound:still||!sound?null:base.sound};
}
let revealMode="stage",revealPhase="idle",revealPending=null,revealTimer=null,revealGeneration=0;
let revealAudio=null,revealVoices=[];
function currentRevealProfile(){return revealProfile(revealMode,{quiet:$("calm-mode").checked,reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,sound:$("reveal-sound").checked})}
function updateRevealModeUI(){
 const profile=currentRevealProfile();
 $("stage").dataset.effect=profile.key;$("stage").classList.toggle("effect-still",profile.still);
 for(const b of document.querySelectorAll("[data-reveal-mode]"))b.setAttribute("aria-pressed",String(b.dataset.revealMode===revealMode));
 $("reveal-mode-label").textContent=profile.label+(profile.still&&revealMode!=="simple"?"（演出を控える設定中）":"");
 $("reveal-sound").disabled=profile.still;
}
function clearRevealTimer(){
 revealGeneration++;
 if(revealTimer!==null)clearTimeout(revealTimer);
 revealTimer=null;revealPending=null;
 $("reveal-intro").classList.remove("active");
}
function stopRevealSound(){
 for(const voice of revealVoices){try{voice.stop()}catch{}}
 revealVoices=[];
}
function cancelRevealEffect(){
 clearRevealTimer();stopRevealSound();revealPhase="idle";
 $("stage").classList.remove("effect-arrival");
}
function armRevealAudio(enabled=currentRevealProfile().sound){
 if(!enabled)return;
 try{
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return;
  if(!revealAudio)revealAudio=new Audio();
  if(revealAudio.state==="suspended")revealAudio.resume().catch(()=>{});
 }catch{}
}
function playRevealSound(kind,finale=false){
 if(!kind||!revealAudio||revealAudio.state!=="running")return;
 stopRevealSound();
 // Original, short, quiet chimes. Sound is opt-in and never loops.
 const notes=finale?[523.25,659.25,783.99,1046.5]:kind==="roulette"?[392,523.25,659.25]:kind==="treasure"?[523.25,659.25,880]:kind==="festival"?[440,659.25,880]:[523.25,783.99];
 try{
  const now=revealAudio.currentTime;
  notes.forEach((freq,i)=>{
   const osc=revealAudio.createOscillator(),gain=revealAudio.createGain(),t=now+i*.12;
   osc.type="sine";osc.frequency.value=freq;
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.032,t+.035);gain.gain.exponentialRampToValueAtTime(.0001,t+.24);
   osc.connect(gain);gain.connect(revealAudio.destination);revealVoices.push(osc);
   osc.onended=()=>{revealVoices=revealVoices.filter(x=>x!==osc);osc.disconnect();gain.disconnect()};
   osc.start(t);osc.stop(t+.26);
  })
 }catch{}
}
function setRevealMode(mode){
 if(!Object.hasOwn(REVEAL_MODES,mode))return;
 revealMode=mode;updateRevealModeUI();
 stopConfetti();stopRevealSound();
 if(revealPhase==="intro"&&revealPending!==null)finishRevealIntro(false);
 else if(revealPhase==="shown")$("stage").classList.remove("effect-arrival");
}
function onRevealSoundChanged(){
 if(!$("reveal-sound").checked)stopRevealSound();else armRevealAudio();
}
function syncRevealAccessibility(){
 updateRevealModeUI();
 if(currentRevealProfile().still){
  stopConfetti();stopRevealSound();if(revealPhase==="intro")finishRevealIntro(false);
 }
}
function resetRevealPreferences(){
 revealMode="stage";$("reveal-sound").checked=false;$("calm-mode").checked=false;
 document.body.classList.remove("calm");cancelRevealEffect();updateRevealModeUI();
}
function startReveal(){
 if(!groups.length){alert("先にグループを生成してください");return}
 armRevealAudio();resetStage();updateRevealModeUI();showReveal(0);
}
function showReveal(idx,{immediate=false}={}){
 if(!groups[idx])return;
 clearRevealTimer();stopConfetti();stopRevealSound();updateRevealModeUI();
 revealIdx=idx;
 $("stage-idle").style.display="none";
 $("reveal-screen").classList.remove("active");
 $("finale-screen").classList.remove("active");
 $("stage").classList.remove("effect-arrival");
 $("rv-members").textContent="";$("rv-title").textContent="—";$("rv-count").textContent="";
 const p=currentRevealProfile();
 $("spotlight").style.display=p.key==="stage"&&!p.still?"block":"none";
 if(immediate||!p.ms){renderRevealGroup(idx,{celebrate:!immediate});return}
 revealPhase="intro";revealPending=idx;
 $("intro-title").textContent=p.intro;$("intro-visual").textContent=p.visual;
 $("intro-number").textContent=(idx+1)+" / "+groups.length+" グループ";
 $("reveal-intro").classList.add("active");
 $("intro-skip").focus({preventScroll:true});
 const ticket=revealGeneration;
 revealTimer=setTimeout(()=>{if(ticket===revealGeneration&&revealPending===idx)finishRevealIntro(true)},p.ms);
}
function finishRevealIntro(celebrate=true){
 const idx=revealPending;if(idx===null)return;
 clearRevealTimer();
 if(groups[idx])renderRevealGroup(idx,{celebrate});
}
function renderRevealGroup(idx,{celebrate=true}={}){
 if(!groups[idx])return;
 revealPhase="shown";revealIdx=idx;
 const profile=currentRevealProfile(),g=groups[idx],c=GROUP_ACCENT_COLORS[idx%GROUP_ACCENT_COLORS.length],screen=$("reveal-screen");
 $("color-bar").style.background=c;
 $("counter-badge").textContent=(idx+1)+" / "+groups.length;
 $("rv-label").textContent=profile.key==="festival"?"TEAM REVEAL":"グループ";
 $("rv-title").textContent=getGroupName(idx);$("rv-count").textContent=g.length+"名";
 const wrap=$("rv-members");wrap.textContent="";
 g.forEach((p,i)=>{const el=document.createElement("div");el.className="mp";el.textContent=p.name+roleSuffix(p);el.style.animationDelay=profile.still?"0s":Math.min(.35,i*.04)+"s";wrap.append(el)});
 $("nav-prev").disabled=idx===0;$("nav-next").textContent=idx===groups.length-1?"完了":"次へ →";
 // Re-start CSS arrival animations without inserting or changing roster data.
 $("stage").classList.remove("effect-arrival");if(!profile.still&&celebrate){void screen.offsetWidth;$("stage").classList.add("effect-arrival")}
 screen.classList.add("active");$("nav-next").focus({preventScroll:true});
 if(celebrate&&!profile.still){if(profile.confetti)fireConfetti(c,profile.confetti);playRevealSound(profile.sound)}
}
function navReveal(dir){
 armRevealAudio();
 if(revealPhase==="intro"){if(dir>0)finishRevealIntro(true);else if(revealIdx>0)showReveal(revealIdx-1,{immediate:true});return}
 if(revealPhase==="finale"){if(dir<0&&groups.length)showReveal(groups.length-1,{immediate:true});return}
 if(revealPhase!=="shown")return;
 const next=revealIdx+dir;if(next<0)return;if(next>=groups.length){showFinale();return}
 showReveal(next,{immediate:dir<0});
}
function replayReveal(){
 if(revealPhase==="idle"||revealPhase==="finale"){startReveal();return}
 armRevealAudio();showReveal(revealIdx);
}
function showFinale(){
 cancelRevealEffect();stopConfetti();
 $("stage-idle").style.display="none";$("reveal-screen").classList.remove("active");
 $("spotlight").style.display="none";$("finale-sub").textContent=eligible().length+"人を"+groups.length+"グループに分けました";
 $("finale-screen").classList.add("active");revealPhase="finale";
 $("finale-close").focus({preventScroll:true});
 const p=currentRevealProfile();if(p.finale)fireBigConfetti(p.finale);playRevealSound(p.sound,true);
}
function closeReveal(){resetStage();switchTab("result")}
function initRevealEffects(){
 updateRevealModeUI();
 const media=matchMedia("(prefers-reduced-motion: reduce)");
 if(media.addEventListener)media.addEventListener("change",syncRevealAccessibility);
 else if(media.addListener)media.addListener(syncRevealAccessibility);
 document.addEventListener("keydown",e=>{
  if(!$("tab-reveal").classList.contains("active")||revealPhase==="idle")return;
  if(e.key==="Escape"){if(!document.fullscreenElement){e.preventDefault();closeReveal()}return}
  if(e.target.matches("input,textarea,select")||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();navReveal(e.key==="ArrowRight"?1:-1)}
 });
}
if(typeof module==="object"&&module.exports)module.exports={REVEAL_MODES,revealProfile};
