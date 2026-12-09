
"use strict";
const SEAT_REVEAL_MODES=Object.freeze({
 stage:{label:"スポットライト",ms:700,symbol:"✦",sound:"stage"},
 roulette:{label:"ルーレット",ms:1300,symbol:"",sound:"roulette"},
 shuffle:{label:"シャッフル抽選",ms:1000,symbol:"?",sound:"roulette"},
 festival:{label:"フェスティバル",ms:850,symbol:"✶",sound:"festival"},
 simple:{label:"シンプル",ms:0,symbol:"",sound:null}
});
const SEAT_REVEAL_ORDERS=["random","front","back","roster","group"];
function seatRevealProfile(mode,{quiet=false,reduced=false,sound=false}={}){
 const key=Object.hasOwn(SEAT_REVEAL_MODES,mode)?mode:"stage",base=SEAT_REVEAL_MODES[key],still=quiet||reduced||key==="simple";
 return {...base,key,still,ms:still?0:base.ms,sound:still||!sound?null:base.sound}
}
function seatRevealGroupValid(seats,groups){
 const people=seats.filter(Boolean),flat=groups.flat();
 return people.length>0&&flat.length===people.length&&new Set(flat).size===people.length&&people.every(p=>flat.includes(p));
}
function makeSeatRevealSequence(seats,{order="random",cols=6,roster=[],groups=[],random=Math.random}={}){
 if(!Array.isArray(seats)||!Number.isInteger(cols)||cols<1||!SEAT_REVEAL_ORDERS.includes(order))throw Error("発表順を確認してください。");
 const result=seats.flatMap((person,i)=>person?[i]:[]);
 if(new Set(result.map(i=>seats[i])).size!==result.length)throw Error("座席表に同じ児童が重複しています。");
 if(order==="random")for(let i=result.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));[result[i],result[j]]=[result[j],result[i]]}
 if(order==="back")result.sort((a,b)=>Math.floor(b/cols)-Math.floor(a/cols)||a%cols-b%cols);
 if(order==="roster"||order==="group"){
  if(order==="group"&&!seatRevealGroupValid(seats,groups))throw Error("現在の出席者で班分けを生成してください。");
  const ordered=order==="group"?groups.flat():roster,rank=new Map(ordered.map((p,i)=>[p,i]));
  if(result.some(i=>!rank.has(seats[i])))throw Error("名簿と座席表が一致していません。");
  result.sort((a,b)=>rank.get(seats[a])-rank.get(seats[b]));
 }
 return result
}
function visibleSeatIndices(sequence,count){return new Set(sequence.slice(0,Math.max(0,Math.min(sequence.length,count))))}
function seatRevealCandidates(layout,sequence,count){
 const visible=visibleSeatIndices(sequence,count);
 return layout.slots.filter(slot=>!slot.blocked&&!visible.has(slot.i)).map(slot=>slot.i)
}
function seatRevealDelay(value){return [900,1700,2800].includes(Number(value))?Number(value):1700}
const seatRevealState={source:null,layout:null,seats:null,sequence:[],names:[],count:0,phase:"idle",mode:"festival",quiet:false,sound:false,auto:false,delay:1700,timer:null,ticket:0,scanTimer:null,fit:false,showOverview:false};
const seatRevealMedia=()=>matchMedia("(prefers-reduced-motion: reduce)");
function seatRevealCurrentProfile(){return seatRevealProfile(seatRevealState.mode,{quiet:seatRevealState.quiet,reduced:seatRevealMedia().matches,sound:seatRevealState.sound})}
function seatRevealDialog(){return $("seat-reveal-dialog")}
function seatRevealIsValid(){return !!(seatRevealDialog()?.open&&seatRevealState.source&&seatRevealState.source===seatState.seats)}
function seatRevealStopScan(){
 const st=seatRevealState;if(st.scanTimer!==null)clearInterval(st.scanTimer);st.scanTimer=null;
 for(const cell of $("seat-reveal-grid").querySelectorAll(".sr-scanning"))cell.classList.remove("sr-scanning")
}
function seatRevealClearTimer(){seatRevealState.ticket++;if(seatRevealState.timer!==null)clearTimeout(seatRevealState.timer);seatRevealState.timer=null;seatRevealStopScan()}
function seatRevealStartScan(){
 seatRevealStopScan();
 const st=seatRevealState,p=seatRevealCurrentProfile();
 if(!seatRevealIsValid()||p.still||st.phase!=="intro"||!["roulette","shuffle"].includes(p.key))return;
 const candidates=seatRevealCandidates(st.layout,st.sequence,st.count);
 if(!candidates.length)return;
 // Decorative sweep only; includes vacant usable seats and never reads the next assigned seat.
 let cursor=Math.floor(Math.random()*candidates.length);
 const tick=()=>{
  if(!seatRevealIsValid()||st.phase!=="intro"){seatRevealStopScan();return}
  for(const cell of $("seat-reveal-grid").querySelectorAll(".sr-scanning"))cell.classList.remove("sr-scanning");
  const cell=$("seat-reveal-grid").querySelector('[data-seat-index="'+candidates[cursor%candidates.length]+'"]');
  if(cell)cell.classList.add("sr-scanning");
  cursor++;
 };
 tick();st.scanTimer=setInterval(tick,280)
}
function seatRevealClearConfetti(){$("seat-reveal-confetti").textContent=""}
function seatRevealClean(){
 seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti();
 Object.assign(seatRevealState,{source:null,layout:null,seats:null,sequence:[],names:[],count:0,phase:"idle",auto:false,fit:false,showOverview:false});
 for(const id of ["seat-reveal-grid","seat-reveal-name","seat-reveal-location","seat-reveal-progress-label","seat-reveal-live","seat-reveal-symbol"])$(id).textContent="";
 $("seat-reveal-progress").value=0;
 $("seat-reveal-final-banner").hidden=true;$("seat-reveal-options-panel").hidden=true;$("seat-reveal-options-toggle").setAttribute("aria-expanded","false");
}
function closeSeatReveal(){
 const dialog=seatRevealDialog();if(!dialog)return;
 if(document.fullscreenElement===dialog)document.exitFullscreen?.().catch(()=>{});
 seatRevealClean();
 if(dialog.open)dialog.close();
}
function syncSeatRevealAvailability(){
 const trigger=$("seat-reveal-open");if(!trigger)return;
 trigger.disabled=!seatState.seats;
 const available=!!seatState.seats&&seatRevealGroupValid(seatState.seats,groups);
 const choice=$("seat-reveal-order-group");choice.disabled=!available;
 if(!available&&choice.checked)$("seat-reveal-order-front").checked=true;
}
function openSeatReveal(){
 const layout=currentSeatLayout(),seats=seatState.seats;
 if(!seats||!validateSeats(eligible(),layout,seats,seatOptions())){seatMessage("有効な座席表を生成してから発表してください。");return}
 const order=document.querySelector('input[name="seat-reveal-order"]:checked')?.value||"random";
 let sequence;try{sequence=makeSeatRevealSequence(seats,{order,cols:layout.cols,roster:persons,groups})}catch(e){seatMessage(e.message);return}
 if(!sequence.length)return;
 closeSeatReveal();
 const duplicate=new Map();seats.filter(Boolean).forEach(p=>duplicate.set(p.name,(duplicate.get(p.name)||0)+1));
 const names=seats.map(p=>p?(duplicate.get(p.name)>1?(persons.indexOf(p)+1)+"番 "+p.name:p.name):"");
 Object.assign(seatRevealState,{source:seats,layout,seats:seats.slice(),sequence,names,count:0,phase:"ready",mode:document.querySelector('input[name="seat-reveal-mode"]:checked')?.value||"festival",quiet:$("seat-reveal-quiet").checked,sound:$("seat-reveal-audio").checked,auto:false,delay:seatRevealDelay(document.querySelector('input[name="seat-reveal-speed"]:checked')?.value),fit:layout.cols<=8&&layout.rows<=8,showOverview:false});
 const dialog=seatRevealDialog();dialog.showModal();armRevealAudio(seatRevealCurrentProfile().sound);
 renderSeatReveal();$("seat-reveal-next").focus({preventScroll:true});
}
function seatRevealStatus(){
 const st=seatRevealState,n=st.sequence.length,p=seatRevealCurrentProfile();
 $("seat-reveal-mode-label").textContent=p.label+(p.still&&p.key!=="simple"?"（動き・音なし）":"");
 $("seat-reveal-progress-label").textContent=st.count+" / "+n+"人";
 $("seat-reveal-progress").max=Math.max(1,n);$("seat-reveal-progress").value=st.count;
 $("seat-reveal-next").disabled=st.count>=n&&st.phase!=="intro";
 $("seat-reveal-next").textContent=st.phase==="intro"?"すぐに席を表示":st.count===0?"1人目を発表":st.count>=n?"発表完了":"次の人へ";
 $("seat-reveal-prev").disabled=st.count===0&&st.phase!=="intro";
 $("seat-reveal-replay").disabled=st.count===0||st.phase==="intro";
 $("seat-reveal-all").disabled=st.count>=n;
 $("seat-reveal-auto").disabled=st.count>=n;
 $("seat-reveal-auto").textContent=st.auto?"自動進行を停止":"自動進行を開始";
 $("seat-reveal-auto").setAttribute("aria-pressed",String(st.auto));
 $("seat-reveal-mute").textContent=st.sound?"効果音をオフ":"効果音をオン";
 $("seat-reveal-mute").disabled=p.still;
 $("seat-reveal-mute").setAttribute("aria-pressed",String(st.sound&&!p.still));
 $("seat-reveal-motion").textContent=st.quiet?"演出を元に戻す":"動きを控える";
 $("seat-reveal-motion").setAttribute("aria-pressed",String(st.quiet));
 $("seat-reveal-fit").textContent=st.fit?"ゆったり表示":"全体表示";
 $("seat-reveal-fit").setAttribute("aria-pressed",String(st.fit));
 $("seat-reveal-all").disabled=st.count>=n&&st.showOverview;
 $("seat-reveal-final-banner").hidden=st.phase!=="complete";
 for(const b of document.querySelectorAll("[data-seat-stage-mode]"))b.setAttribute("aria-pressed",String(b.dataset.seatStageMode===st.mode));
 for(const b of document.querySelectorAll("[data-seat-stage-speed]"))b.setAttribute("aria-pressed",String(Number(b.dataset.seatStageSpeed)===st.delay));
}
function renderSeatReveal(){
 const st=seatRevealState;if(!seatRevealIsValid()){closeSeatReveal();return}
 const p=seatRevealCurrentProfile(),dialog=seatRevealDialog();dialog.dataset.seatEffect=p.key;dialog.dataset.seatPhase=st.phase;dialog.classList.toggle("sr-still",p.still);
 const visible=visibleSeatIndices(st.sequence,st.count),pending=st.phase==="intro"?st.sequence[st.count]:null,last=st.count?st.sequence[st.count-1]:null;
 const grid=$("seat-reveal-grid"),old=grid.parentElement?.scrollTop||0,left=grid.parentElement?.scrollLeft||0;
 grid.style.setProperty("--sr-cols",st.layout.cols);grid.style.setProperty("--sr-rows",st.layout.rows);grid.classList.toggle("sr-fit",st.fit);grid.textContent="";
 for(const slot of st.layout.slots){
  const cell=document.createElement("div");cell.className="sr-seat";cell.dataset.seatIndex=String(slot.i);
  const num=document.createElement("span");num.className="sr-seat-num";num.textContent=(slot.row+1)+"-"+(slot.col+1);
  const text=document.createElement("strong");
  if(slot.blocked){cell.classList.add("sr-blocked");text.textContent="—"}
  else if(visible.has(slot.i)){cell.classList.add("sr-filled");text.textContent=st.names[slot.i];if(last===slot.i&&st.phase!=="intro"&&!st.showOverview)cell.classList.add("sr-latest")}
  else if(st.phase==="complete"){text.textContent="空席";cell.classList.add("sr-empty")}
  else{text.textContent="？"}
  cell.append(num,text);grid.append(cell)
 }
 grid.parentElement.scrollTop=old;grid.parentElement.scrollLeft=left;
 const name=$("seat-reveal-name"),location=$("seat-reveal-location"),symbol=$("seat-reveal-symbol");
 symbol.textContent=st.phase==="intro"?p.symbol:"";
 if(st.phase==="intro"){name.textContent=st.names[pending]+" さん";location.textContent="どの席になるかな？"}
 else if(st.phase==="complete"&&st.showOverview){name.textContent="全員の席が決まりました！";location.textContent=st.sequence.length+"人の座席表が完成しました。"}
 else if(last!==null){name.textContent=st.names[last]+" さん";location.textContent=seatCoordinate(last)+" に決定！"}
 else{name.textContent="席替えスタート！";location.textContent="次の人を発表すると、座席表に名前が入ります。"}
 // No hidden future names in DOM, attributes or live region; only current name is announced.
 $("seat-reveal-live").textContent=name.textContent+" "+location.textContent+" "+st.count+"/"+st.sequence.length+"人";
 seatRevealStatus();
 if(last!==null&&(st.phase==="shown"||st.phase==="complete"&&!st.showOverview)){
  const cell=grid.querySelector('[data-seat-index="'+last+'"]');if(cell)cell.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"})
 }
}
function seatRevealCelebrate(finale=false){
 const p=seatRevealCurrentProfile();if(p.still)return;
 playRevealSound(p.sound,finale);
 if(p.key!=="festival"&&!finale)return;
 const wrap=$("seat-reveal-confetti");wrap.textContent="";
 const n=finale?72:32;
 for(let i=0;i<n;i++){const part=document.createElement("i");part.style.setProperty("--sx",(i*37%100)+"%");part.style.setProperty("--sr",((i*83)%360)+"deg");part.style.setProperty("--sd",((i%9)*.035)+"s");part.style.background=["#ffd166","#9bdcd9","#f5a9d0","#f7f3e9","#91bafa"][i%5];wrap.append(part)}
}
function scheduleSeatReveal(){
 const st=seatRevealState;seatRevealClearTimer();
 if(!seatRevealIsValid()||!st.auto||st.count>=st.sequence.length||st.phase==="intro")return;
 const ticket=st.ticket;st.timer=setTimeout(()=>{if(ticket===st.ticket&&seatRevealIsValid()&&st.auto){st.timer=null;seatRevealAdvance(true)}},st.delay)
}
function finishSeatRevealPerson(celebrate=true){
 const st=seatRevealState;if(!seatRevealIsValid()||st.phase!=="intro")return;
 seatRevealClearTimer();st.showOverview=false;st.count++;
 st.phase=st.count===st.sequence.length?"complete":"shown";
 if(st.phase==="complete")st.auto=false;
 renderSeatReveal();if(celebrate)seatRevealCelebrate(st.phase==="complete");scheduleSeatReveal()
}
function seatRevealAdvance(fromAuto=false){
 const st=seatRevealState;if(!seatRevealIsValid())return;
 $("seat-reveal-options-panel").hidden=true;$("seat-reveal-options-toggle").setAttribute("aria-expanded","false");
 if(!fromAuto){st.auto=false;armRevealAudio(seatRevealCurrentProfile().sound)}
 if(st.phase==="intro"){finishSeatRevealPerson(true);return}
 if(st.count>=st.sequence.length)return;
 seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti();
 st.showOverview=false;st.phase="intro";const p=seatRevealCurrentProfile();
 if(!p.ms){finishSeatRevealPerson(false);return}
 renderSeatReveal();seatRevealStartScan();const ticket=st.ticket;st.timer=setTimeout(()=>{if(ticket===st.ticket&&seatRevealIsValid())finishSeatRevealPerson(true)},p.ms)
}
function seatRevealPrevious(){
 const st=seatRevealState;if(!seatRevealIsValid())return;
 st.auto=false;seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti();
 if(st.phase!=="intro"&&st.count>0)st.count--;
 st.showOverview=false;st.phase=st.count?"shown":"ready";renderSeatReveal()
}
function seatRevealReplay(){
 const st=seatRevealState;if(!seatRevealIsValid()||!st.count||st.phase==="intro")return;
 st.auto=false;st.count--;st.phase=st.count?"shown":"ready";seatRevealAdvance(false)
}
function seatRevealShowAll(){
 const st=seatRevealState;if(!seatRevealIsValid())return;
 st.auto=false;seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti();st.count=st.sequence.length;st.phase="complete";st.showOverview=true;st.fit=true;renderSeatReveal()
}
function toggleSeatRevealFit(){
 if(!seatRevealIsValid())return;seatRevealState.fit=!seatRevealState.fit;renderSeatReveal();
 if(seatRevealState.phase==="intro")seatRevealStartScan()
}
function toggleSeatRevealOptions(){
 if(!seatRevealIsValid())return;
 const panel=$("seat-reveal-options-panel"),opening=panel.hidden;
 if(opening){seatRevealState.auto=false;if(seatRevealState.phase==="intro")finishSeatRevealPerson(false);else seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti()}
 panel.hidden=!opening;$("seat-reveal-options-toggle").setAttribute("aria-expanded",String(opening));
 seatRevealStatus()
}
function setSeatStageMode(mode){
 if(!seatRevealIsValid()||!Object.hasOwn(SEAT_REVEAL_MODES,mode))return;
 seatRevealState.mode=mode;syncSeatRevealMotion()
}
function setSeatStageSpeed(value){
 if(!seatRevealIsValid())return;seatRevealState.delay=seatRevealDelay(value);seatRevealStatus()
}
function toggleSeatRevealAuto(){
 const st=seatRevealState;if(!seatRevealIsValid()||st.count>=st.sequence.length)return;
 st.auto=!st.auto;$("seat-reveal-options-panel").hidden=true;$("seat-reveal-options-toggle").setAttribute("aria-expanded","false");armRevealAudio(seatRevealCurrentProfile().sound);
 if(st.phase!=="intro"){seatRevealClearTimer();if(st.auto)seatRevealAdvance(true)}
 seatRevealStatus();
}
function toggleSeatRevealSound(){
 const st=seatRevealState;if(!seatRevealIsValid()||seatRevealCurrentProfile().still)return;
 st.sound=!st.sound;if(st.sound)armRevealAudio(seatRevealCurrentProfile().sound);else stopRevealSound();
 seatRevealStatus()
}
function syncSeatRevealMotion(){
 if(!seatRevealIsValid())return;
 if(seatRevealCurrentProfile().still){stopRevealSound();seatRevealClearConfetti();if(seatRevealState.phase==="intro"){finishSeatRevealPerson(false);return}}
 renderSeatReveal()
}
function toggleSeatRevealMotion(){if(!seatRevealIsValid())return;seatRevealState.quiet=!seatRevealState.quiet;syncSeatRevealMotion()}
async function toggleSeatRevealFullscreen(){
 const d=seatRevealDialog();if(!d?.open)return;
 try{if(document.fullscreenElement===d)await document.exitFullscreen();else if(d.requestFullscreen)await d.requestFullscreen();else $("seat-reveal-live").textContent="この端末では全画面に対応していません。"}catch{$("seat-reveal-live").textContent="全画面に切り替えられませんでした。"}
}
function resetSeatRevealSettings(){
 closeSeatReveal();
 $("seat-reveal-mode-festival").checked=true;$("seat-reveal-order-random").checked=true;$("seat-reveal-speed-normal").checked=true;$("seat-reveal-quiet").checked=false;$("seat-reveal-audio").checked=false
}
function initSeatReveal(){
 const d=seatRevealDialog();
 d.addEventListener("cancel",e=>{e.preventDefault();closeSeatReveal()});
 d.addEventListener("close",()=>{if(!d.open)seatRevealClean()});
 d.addEventListener("keydown",e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches("input,textarea,select"))return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();e.key==="ArrowRight"?seatRevealAdvance():seatRevealPrevious()}
 });
 const m=seatRevealMedia();if(m.addEventListener)m.addEventListener("change",syncSeatRevealMotion);else m.addListener?.(syncSeatRevealMotion);
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&seatRevealIsValid()){seatRevealState.auto=false;seatRevealClearTimer();stopRevealSound();seatRevealClearConfetti();if(seatRevealState.phase==="intro")finishSeatRevealPerson(false);else seatRevealStatus()}});
 syncSeatRevealAvailability()
}
if(typeof module==="object"&&module.exports)module.exports={SEAT_REVEAL_MODES,seatRevealProfile,seatRevealGroupValid,makeSeatRevealSequence,visibleSeatIndices,seatRevealCandidates,seatRevealDelay};
