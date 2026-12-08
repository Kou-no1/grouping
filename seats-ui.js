
"use strict";
const seatState={rows:6,cols:6,blocked:new Set(),fixed:new Map(),zones:new Map(),seats:null,mode:"swap",selected:null,first:null,undo:null,order:"random"};
function seatName(p){return rosterLabel(p)}
function seatCoordinate(i){return "前から"+(Math.floor(i/seatState.cols)+1)+"行・左から"+(i%seatState.cols+1)+"列"}
function currentSeatLayout(){return seatLayout(seatState.rows,seatState.cols,[...seatState.blocked])}
function seatOptions(){return {fixed:seatState.fixed,zones:seatState.zones,order:seatState.order,groups}}
function seatMessage(message=""){ $("seat-status").textContent=message }
function seatResultReset(message=""){closeSeatReveal();seatState.seats=null;seatState.first=null;seatState.undo=null;if($("seat-project-dialog")?.open)$("seat-project-dialog").close();invalidateOutputs();seatMessage(message)}
function resetSeatPrivate(){
 resetSeatRevealSettings();seatState.fixed.clear();seatState.zones.clear();seatState.selected=null;seatState.blocked.clear();seatState.mode="swap";seatState.order="random";seatState.rows=6;seatState.cols=6;
 $("seat-rows").value="6";$("seat-cols").value="6";$("seat-person-search").value="";$("seat-mode-swap").checked=true;$("seat-order-random").checked=true;
 seatResultReset();seatRender();
}
function seatRosterChanged(){
 const valid=new Set(persons);
 for(const p of seatState.fixed.keys())if(!valid.has(p))seatState.fixed.delete(p);
 for(const p of seatState.zones.keys())if(!valid.has(p))seatState.zones.delete(p);
 if(!valid.has(seatState.selected))seatState.selected=null;
 seatResultReset("名簿・出欠が変わったため座席表を再生成してください。");seatRender();
}
function seatGroupsChanged(){
 if(seatState.order==="group"){seatResultReset("班分けが変わったため座席表を再生成してください。");seatRender()}
 else if($("tab-seats").classList.contains("active"))seatRender();
}
function setSeatDimensions(rows,cols){
 if(rows===seatState.rows&&cols===seatState.cols)return;
 try{seatLayout(rows,cols)}catch(e){$("seat-rows").value=seatState.rows;$("seat-cols").value=seatState.cols;seatMessage(e.message);return}
 if((seatState.fixed.size||seatState.blocked.size)&&!confirm("教室の形を変えると固定席・使用しない席の設定が解除されます。前方・後方の指定は保持します。変更しますか？")){
  $("seat-rows").value=seatState.rows;$("seat-cols").value=seatState.cols;return
 }
 seatState.rows=rows;seatState.cols=cols;seatState.fixed.clear();seatState.blocked.clear();
 $("seat-rows").value=rows;$("seat-cols").value=cols;seatResultReset("教室の形を変更しました。");seatRender();
}
function readSeatDimensions(){setSeatDimensions(Number($("seat-rows").value),Number($("seat-cols").value))}
function setSeatOrder(order){if(!["random","seq","group"].includes(order))return;if(seatState.order!==order){seatState.order=order;seatResultReset("並び方を変更しました。");seatRender()}}
function setSeatMode(mode){seatState.mode=mode;seatState.first=null;seatRender()}
function pickSeatPerson(p){seatState.selected=seatState.selected===p?null:p;seatState.first=null;seatRender();$("seat-person-"+p.id)?.focus({preventScroll:true})}
function setSeatZone(zone){
 const p=seatState.selected;if(!p){seatMessage("先に児童を選んでください。");return}
 if(zone!=="any"&&seatState.fixed.has(p)&&!seatZoneAllowed(currentSeatLayout().slots[seatState.fixed.get(p)],seatState.rows,zone)){
  seatMessage("現在の固定席と位置指定が矛盾します。固定席を解除してから設定してください。");return
 }
 if(zone==="any")seatState.zones.delete(p);else seatState.zones.set(p,zone);
 seatResultReset("位置指定を変更しました。");seatRender();
}
function removeSeatFixed(p=seatState.selected){if(!p||!seatState.fixed.has(p))return;seatState.fixed.delete(p);seatResultReset("固定席を解除しました。");seatRender()}
function clearSeatConditions(){
 if(!seatState.fixed.size&&!seatState.zones.size&&!seatState.blocked.size)return;
 if(!confirm("固定席・前方後方の指定・使用しない席をすべて解除しますか？"))return;
 seatState.fixed.clear();seatState.zones.clear();seatState.blocked.clear();seatResultReset("座席の条件を全解除しました。");seatRender()
}
function seatClick(i){
 const layout=currentSeatLayout(),slot=layout.slots[i];if(!slot)return;
 if(seatState.mode==="block"){
  if([...seatState.fixed.values()].includes(i)){seatMessage("固定席を解除してから使用しない席に変更してください。");return}
  if(seatState.blocked.has(i))seatState.blocked.delete(i);else seatState.blocked.add(i);
  seatResultReset("使用する席を変更しました。");seatRender();
 }else if(seatState.mode==="fixed"){
  const p=seatState.selected;
  if(!p){seatMessage("先に名簿から児童を選んでください。");return}
  if(slot.blocked){seatMessage("使用しない席には固定できません。");return}
  if([...seatState.fixed].some(([q,j])=>q!==p&&j===i)){seatMessage("別の児童の固定席です。解除してから指定してください。");return}
  if(!seatZoneAllowed(slot,layout.rows,seatState.zones.get(p))){seatMessage("前方・後方の指定と矛盾する席です。");return}
  seatState.fixed.set(p,i);seatResultReset("固定席を設定しました。");seatRender();
 }else{
  if(slot.blocked){seatMessage("使用しない席です。");return}
  if(!seatState.seats){seatMessage("先に座席表を生成してください。");return}
  if(seatState.first===null){seatState.first=i;seatMessage("移動先の席を選んでください。");seatRender();}
  else if(seatState.first===i){seatState.first=null;seatMessage("選択を解除しました。");seatRender()}
  else{
   const result=swapSeats(eligible(),layout,seatState.seats,seatState.first,i,seatOptions());seatState.first=null;
   if(!result){seatMessage("固定席または前方・後方の指定に反するため交換できません。");seatRender();return}
   closeSeatReveal();seatState.undo=seatState.seats.slice();seatState.seats=result;invalidateOutputs();seatMessage("座席を交換しました。");seatRender();
  }
 }
 $("seat-cell-"+i)?.focus({preventScroll:true})
}
function undoSeatSwap(){if(!seatState.undo)return;closeSeatReveal();seatState.seats=seatState.undo;seatState.undo=null;seatState.first=null;invalidateOutputs();seatMessage("直前の交換を戻しました。");seatRender()}
function generateSeats(){
 closeSeatReveal();
 try{const result=makeSeats(eligible(),currentSeatLayout(),seatOptions());if(!result.seats){seatResultReset(result.reason);seatRender();return}
  seatState.seats=result.seats;seatState.first=null;seatState.undo=null;seatState.mode="swap";$("seat-mode-swap").checked=true;invalidateOutputs();
  seatMessage("座席表を生成しました。すべての固定席と位置指定を満たしています。"+(seatState.order==="group"?"班ごとの近接は目安です。":""));seatRender();
 }catch(e){seatResultReset(e.message);seatRender()}
}
function renderSeatPeople(){
 const pool=$("seat-person-pool"),q=$("seat-person-search").value.trim().toLocaleLowerCase();pool.textContent="";
 const selected=seatState.selected;
 for(const p of persons.filter(p=>!q||seatName(p).toLocaleLowerCase().includes(q))){
  const btn=document.createElement("button");btn.type="button";btn.id="seat-person-"+p.id;btn.className="btn rule-person";btn.textContent=seatName(p)+(p.absent?"（欠席）":"")+(seatState.fixed.has(p)?"・固定":"")+(seatState.zones.has(p)?(seatState.zones.get(p)==="front"?"・前方":"・後方"):"");
  btn.setAttribute("aria-pressed",String(p===selected));btn.onclick=()=>pickSeatPerson(p);pool.append(btn)
 }
 $("seat-person-current").textContent=selected?seatName(selected)+(selected.absent?"（欠席・条件は一時停止）":"")+(seatState.fixed.has(selected)?"／"+seatCoordinate(seatState.fixed.get(selected)):""):"名簿から児童を選んでください。";
 for(const button of document.querySelectorAll("[data-seat-zone]")){button.disabled=!selected;button.setAttribute("aria-pressed",String(!!selected&&(seatState.zones.get(selected)||"any")===button.dataset.seatZone))}
 $("seat-unfix").disabled=!selected||!seatState.fixed.has(selected);
 const list=$("seat-condition-list");list.textContent="";
 const records=persons.filter(p=>seatState.fixed.has(p)||seatState.zones.has(p));
 for(const p of records){const line=document.createElement("div");line.className="rule-line";const label=document.createElement("span");label.textContent=seatName(p)+(seatState.fixed.has(p)?"／固定："+seatCoordinate(seatState.fixed.get(p)):"")+(seatState.zones.has(p)?(seatState.zones.get(p)==="front"?"／前方":"／後方"):"")+(p.absent?"（欠席・一時停止）":"");const btn=document.createElement("button");btn.type="button";btn.className="btn sm";btn.textContent="解除";btn.setAttribute("aria-label",seatName(p)+" の座席指定を解除");btn.onclick=()=>{seatState.fixed.delete(p);seatState.zones.delete(p);seatResultReset("座席指定を解除しました。");seatRender()};line.append(label,btn);list.append(line)}
 $("seat-condition-count").textContent=records.length+"人／未使用 "+seatState.blocked.size+"席";
}
function seatRender(){
 const layout=currentSeatLayout(),p=eligible(),grid=$("seat-grid");renderSeatPeople();
 $("seat-capacity").textContent=p.length+"人（欠席 "+(persons.length-p.length)+"人）／ 使用可能 "+layout.capacity+"席";
 $("seat-capacity").classList.toggle("seat-shortage",layout.capacity<p.length);
 $("seat-mode-hint").textContent=seatState.mode==="block"?"使用しない席を選択／解除できます。":seatState.mode==="fixed"?"名簿から児童を選んで、固定したい席を押します。":"座席表生成後、移動したい席を2つ順に押します（空席への移動も可）。";
 $("seat-generate").disabled=!p.length;$("seat-undo").disabled=!seatState.undo;
 syncSeatRevealAvailability();$("seat-project").disabled=!seatState.seats;$("seat-print").disabled=!seatState.seats;$("seat-csv").disabled=!seatState.seats;
 grid.textContent="";grid.style.setProperty("--seat-cols",layout.cols);
 const fixedAt=new Map([...seatState.fixed].map(([q,i])=>[i,q]));
 for(const slot of layout.slots){
  const btn=document.createElement("button");btn.type="button";btn.id="seat-cell-"+slot.i;btn.className="seat-cell"+(slot.blocked?" blocked":"")+(seatState.first===slot.i?" picked":"");
  const person=seatState.seats?.[slot.i],fixed=fixedAt.get(slot.i),small=document.createElement("span");small.className="seat-coordinate";small.textContent=(slot.row+1)+"-"+(slot.col+1);
  const name=document.createElement("span");name.className="seat-name";name.textContent=slot.blocked?"使用しない":person?person.name:fixed&&!fixed.absent?fixed.name:"空席";
  const hint=document.createElement("span");hint.className="seat-hint";
  if(fixed)hint.textContent=fixed.absent?"固定（一時停止）":"固定席";
  else if(person&&seatState.order==="group"){const g=groups.findIndex(x=>x.includes(person));if(g>=0)hint.textContent=getGroupName(g)}
  btn.append(small,name,hint);btn.setAttribute("aria-label",seatCoordinate(slot.i)+" "+name.textContent+(hint.textContent?" "+hint.textContent:""));btn.setAttribute("aria-pressed",String(seatState.first===slot.i||(seatState.mode==="block"&&slot.blocked)));
  btn.onclick=()=>seatClick(slot.i);grid.append(btn)
 }
}
function seatTable(layout,seats,{print=false}={}){
 const table=document.createElement("table");table.className=print?"seat-print-table":"seat-view-table";
 const caption=document.createElement("caption");caption.textContent="黒板・教卓";table.append(caption);
 const body=document.createElement("tbody");
 for(let r=0;r<layout.rows;r++){const tr=document.createElement("tr");for(let c=0;c<layout.cols;c++){const i=r*layout.cols+c,td=document.createElement("td");td.textContent=layout.slots[i].blocked?"—":seats[i]?.name||"空席";if(layout.slots[i].blocked)td.className="blocked";tr.append(td)}body.append(tr)}table.append(body);return table
}
function projectSeats(){
 if(!seatState.seats)return;
 const panel=$("seat-project-content");panel.textContent="";panel.append(seatTable(currentSeatLayout(),seatState.seats));
 $("seat-project-dialog").showModal();
}
function printSeats(){
 if(!seatState.seats)return;
 const page=$("paper-output");page.textContent="";const title=document.createElement("h1");title.textContent="座席表";const summary=document.createElement("p");summary.textContent=eligible().length+"名 ／ 児童から黒板を見た向き";page.append(title,summary,seatTable(currentSeatLayout(),seatState.seats,{print:true}));
 $("paper-page-style").textContent="@page { size: "+($("seat-paper-a3").checked?"A3":"A4")+" landscape; margin: 10mm; }";window.print();
}
function downloadSeatsCSV(){
 if(!seatState.seats)return;
 const rows=seatRows(currentSeatLayout(),seatState.seats),csv=rows.map(r=>r.map(csvCell).join(",")).join("\r\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="座席表.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function applyGroupPreset(kind){
 const cfg={pair:["bySize",2,"distribute"],class:["bySize",4,"distribute"],sport:["byCount",4,"distribute"],clean:["byCount",6,"distribute"]}[kind];if(!cfg)return;
 $("param").value=cfg[1];$("method").value=cfg[0];$("remainder-mode").value=cfg[2];
 for(const id of ["method","remainder-mode"])$(id).dispatchEvent(new Event("change",{bubbles:true}));
 invalidate();updatePreview();$("preset-status").textContent="人数・班数の目安を設定しました。条件・並び順は変更していません。実際の人数に合わせて調整してください。";
}
