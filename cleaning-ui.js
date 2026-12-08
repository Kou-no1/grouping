
"use strict";
const CLEAN_PLACE_LABELS=["教室","廊下","階段","昇降口","特別教室","黒板"];
const cleanState={teams:[],places:[],history:[],current:null,confirmed:false,weeks:4,nextPlaceId:1};
function cleanStatus(message=""){$("clean-status").textContent=message}
function cleanCloseProjection(){const dialog=$("clean-project-dialog");if(dialog?.open)dialog.close();$("clean-project-content").textContent=""}
function cleanResetPlan(message=""){cleanState.current=null;cleanState.confirmed=false;cleanCloseProjection();invalidateOutputs();cleanStatus(message)}
function cleanClearPrivate(){cleanState.teams=[];cleanState.places=[];cleanState.history=[];cleanState.nextPlaceId=1;cleanState.weeks=4;$("clean-weeks").value="4";cleanResetPlan();renderCleanPlaces();renderCleaning()}
function cleanRosterChanged(){
 const set=new Set(persons);
 const removed=cleanState.teams.some(t=>t.members.some(p=>!set.has(p)));
 if(removed){cleanState.teams=[];cleanState.places=[];cleanState.history=[];cleanResetPlan("登録した清掃班から児童が削除されたため、清掃班と履歴を解除しました。新しい班を登録してください。");renderCleanPlaces()}
 else if(cleanState.teams.length&&cleaningMissing().length&&cleanState.current){cleanResetPlan("新たに登録された児童が清掃班に所属していません。全員分の班を登録し直してください。")}
 renderCleaning();
}
function cleanDefaultPlaces(n){
 const count=Math.min(6,n);
 return Array.from({length:count},(_,i)=>({id:"p"+cleanState.nextPlaceId++,label:CLEAN_PLACE_LABELS[i],teams:Math.floor(n/count)+(i<n%count?1:0)}));
}
function captureCleaningTeams(){
 try{dutyPools(eligible(),groups,"groups");if(groups.length>60)throw Error("清掃班は60班まで登録できます。");
  const missing=persons.length-eligible().length;
  const message=(cleanState.teams.length?"清掃班を登録し直すと、現在の清掃計画と確定履歴が消去されます。":"現在の班分けを独立した清掃班として登録します。")+(missing?" 現在欠席の"+missing+"人は登録されません。復帰時には班を登録し直す必要があります。":"")+" 続けますか？";
  if(!confirm(message))return;
  cleanState.teams=groups.map((g,i)=>({id:"t"+(i+1),label:getGroupName(i),members:g.slice()}));cleanState.history=[];cleanState.places=cleanDefaultPlaces(cleanState.teams.length);
  cleanResetPlan("清掃班を登録しました。場所名と必要班数を調整してください。");renderCleanPlaces();renderCleaning();
 }catch(e){cleanStatus(e.message)}
}
function resetCleaningTeams(){if(!cleanState.teams.length)return;if(!confirm("清掃班、場所設定、計画、履歴をすべて消去しますか？"))return;cleanClearPrivate();cleanStatus("清掃班と履歴を消去しました。")}
function changeCleanPlace(i,key,value){
 const place=cleanState.places[i];if(!place)return;
 place[key]=value;cleanResetPlan("場所の設定を変更しました。新しい計画を作成してください。");renderCleaning()
}
function addCleanPlace(){if(cleanState.places.length>=12)return;cleanState.places.push({id:"p"+cleanState.nextPlaceId++,label:"",teams:1});cleanResetPlan("清掃場所を追加しました。");renderCleanPlaces();renderCleaning();$("clean-label-"+(cleanState.places.length-1))?.focus()}
function removeCleanPlace(i){
 if(cleanState.places.length<=1)return;
 if(cleanState.history.some(w=>w.assignments.some(a=>a.placeId===cleanState.places[i].id))){
  cleanStatus("確定履歴で使われている清掃場所は削除できません。履歴を消去してから変更してください。");return
 }
 cleanState.places.splice(i,1);cleanResetPlan("清掃場所を削除しました。");renderCleanPlaces();renderCleaning()
}
function renderCleanPlaces(){
 const root=$("clean-place-list");root.textContent="";
 cleanState.places.forEach((place,i)=>{
  const row=document.createElement("div");row.className="duty-task-row";
  const left=document.createElement("div"),l=document.createElement("label"),name=document.createElement("input");l.className="lbl";l.htmlFor="clean-label-"+i;l.textContent="場所 "+(i+1);name.id=l.htmlFor;name.type="text";name.maxLength=40;name.value=place.label;name.placeholder="例：廊下";name.autocomplete="off";name.oninput=()=>changeCleanPlace(i,"label",name.value);left.append(l,name);
  const right=document.createElement("div"),cl=document.createElement("label"),count=document.createElement("input");cl.className="lbl";cl.htmlFor="clean-count-"+i;cl.textContent="班数";count.id=cl.htmlFor;count.type="number";count.min="1";count.max="60";count.step="1";count.value=place.teams;count.oninput=()=>changeCleanPlace(i,"teams",count.value);right.append(cl,count);
  const remove=document.createElement("button");remove.type="button";remove.className="btn";remove.textContent="削除";remove.disabled=cleanState.places.length===1;remove.setAttribute("aria-label","場所 "+(i+1)+" を削除");remove.onclick=()=>removeCleanPlace(i);
  row.append(left,right,remove);root.append(row)
 });
 $("clean-add-place").disabled=!cleanState.teams.length||cleanState.places.length>=12;
}
function changeCleanWeeks(value){cleanState.weeks=Number(value);cleanResetPlan("計画する週数を変更しました。");renderCleaning()}
function cleaningMissing(){const members=new Set(cleanState.teams.flatMap(t=>t.members));return persons.filter(p=>!members.has(p))}
function cleanMakeDraft(){
 try{
  if(cleaningMissing().length)throw Error("清掃班に未登録の児童がいます。全員分の班を登録し直してから計画を作成してください。");
  const places=normalizeCleaningPlaces(cleanState.places),out=cleaningPlan(cleanState.teams,places,{weeks:cleanState.weeks,history:cleanState.history});
  if(!out.weeks){cleanResetPlan(out.reason);renderCleaning();return}
  cleanResetPlan();cleanState.current={places:places.map(p=>({...p})),weeks:out.weeks,start:cleanState.history.length+1};
  cleanStatus("計画案を作成しました。確定するまで履歴には反映されません。");renderCleaning()
 }catch(e){cleanResetPlan(e.message);renderCleaning()}
}
function cleanConfirm(){
 const c=cleanState.current;if(!c||cleanState.confirmed)return;
 if(cleaningMissing().length||cleanState.history.length+c.weeks.length>100||!validateCleaningWeeks(cleanState.teams,c.places,c.weeks)){cleanResetPlan("登録班または条件が変わりました。計画を作成し直してください。");renderCleaning();return}
 // Each batch has a start marker so cancellation undoes the whole most recent batch.
 const batch=c.start;
 cleanState.history.push(...c.weeks.map(w=>({batch,assignments:w.assignments.map(a=>({...a}))})));cleanState.confirmed=true;invalidateOutputs();cleanStatus("計画を確定しました。次の計画は第"+(cleanState.history.length+1)+"週から始まります。");renderCleaning()
}
function cleanDiscard(){if(!cleanState.current||cleanState.confirmed)return;cleanResetPlan("未確定案を破棄しました。履歴は変わりません。");renderCleaning()}
function cleanUndo(){
 if(!cleanState.history.length)return;
 const batch=cleanState.history[cleanState.history.length-1].batch;
 if(!confirm("直前に確定した計画（第"+batch+"週〜第"+cleanState.history.length+"週）を取り消しますか？"))return;
 cleanState.history=cleanState.history.filter(w=>w.batch!==batch);cleanResetPlan("直前の確定計画を取り消しました。");renderCleaning()
}
function cleanForget(){
 if(!cleanState.history.length)return;if(!confirm("確定済みの清掃計画履歴をすべて消去しますか？"))return;
 cleanState.history=[];cleanResetPlan("清掃履歴を消去しました。");renderCleaning()
}
function cleaningTable(c,print=false){
 const table=document.createElement("table");table.className="clean-schedule-table"+(print?" clean-print-table":"");const rows=cleaningRows(cleanState.teams,c.places,c.weeks,c.start),thead=document.createElement("thead"),tbody=document.createElement("tbody");
 rows.forEach((row,i)=>{const tr=document.createElement("tr");row.forEach((value,j)=>{const cell=document.createElement(i===0||j===0?"th":"td");cell.textContent=value;if(i===0)cell.scope="col";else if(j===0)cell.scope="row";tr.append(cell)});(i===0?thead:tbody).append(tr)});table.append(thead,tbody);return table
}
function renderCleaning(){
 const teams=cleanState.teams,missing=cleaningMissing(),registered=new Set(teams.flatMap(t=>t.members)),root=$("clean-team-list");root.textContent="";
 for(const t of teams){
  const card=document.createElement("div");card.className="duty-pool-card";const heading=document.createElement("h3");heading.textContent=t.label;const names=document.createElement("p");names.className="teacher-note";names.textContent=t.members.map(p=>rosterLabel(p)+(p.absent?"（欠席）":"")).join("、");
  const attendance=document.createElement("p");attendance.className="teacher-note";const active=t.members.filter(p=>!p.absent).length;attendance.textContent="今日の出席 "+active+" / "+t.members.length+"人"+(!active?"：全員欠席、今日の対応を先生が確認してください。":"");card.append(heading,names,attendance);root.append(card)
 }
 $("clean-team-summary").textContent=teams.length?teams.length+"班・"+registered.size+"人を登録済み":"清掃班は未登録です。名簿から班分けを生成して登録してください。";
 $("clean-missing").textContent=missing.length&&teams.length?"未登録 "+missing.length+"人："+missing.map(rosterLabel).join("、")+"。計画作成には全員の登録が必要です。":"";
 $("clean-capture").disabled=!groups.length;$("clean-reset-teams").disabled=!teams.length;
 const required=cleanState.places.reduce((n,p)=>n+(Number(p.teams)||0),0);
 $("clean-capacity").textContent=teams.length+"班 ／ 担当枠 "+required+"班分"+(teams.length&&required!==teams.length?"（一致させてください）":"");
 $("clean-capacity").classList.toggle("seat-shortage",teams.length!==required);
 $("clean-history-total").textContent="確定済み "+cleanState.history.length+" / 100週";
 $("clean-next").textContent="第"+(cleanState.history.length+1)+"週";
 const current=cleanState.current,confirmed=!!current&&cleanState.confirmed;
 $("clean-generate").disabled=!teams.length||!!missing.length||cleanState.history.length>=100;
 $("clean-confirm").disabled=!current||confirmed;$("clean-discard").disabled=!current||confirmed;
 $("clean-undo").disabled=!cleanState.history.length;$("clean-forget").disabled=!cleanState.history.length;
 for(const id of ["clean-project","clean-print","clean-csv"])$(id).disabled=!confirmed;
 $("clean-result-state").textContent=current?(confirmed?"確定済み":"未確定の計画案")+" ／ 第"+current.start+"週〜第"+(current.start+current.weeks.length-1)+"週":"計画は未生成";
 const result=$("clean-result");result.textContent="";if(current)result.append(cleaningTable(current));
 const history=$("clean-counts");history.textContent="";
 const validPlaces=cleanState.places.filter(p=>p.id&&p.label.trim()),counts=cleaningCounts(teams,validPlaces,cleanState.history);
 if(teams.length){const table=document.createElement("table");table.className="clean-schedule-table";const head=document.createElement("thead"),tr=document.createElement("tr");for(const label of ["清掃班",...validPlaces.map(p=>p.label)]){const th=document.createElement("th");th.scope="col";th.textContent=label;tr.append(th)}head.append(tr);table.append(head);
  const body=document.createElement("tbody");for(const t of teams){const tr=document.createElement("tr"),c=counts.get(t.id);for(const text of [t.label,...validPlaces.map(p=>String(c.places.get(p.id)||0)+"回")]){const td=document.createElement("td");td.textContent=text;tr.append(td)}body.append(tr)}table.append(body);history.append(table)}
}
function projectCleaning(){const c=cleanState.current;if(!c||!cleanState.confirmed)return;const root=$("clean-project-content");root.textContent="";root.append(cleaningTable(c));$("clean-project-dialog").showModal()}
function printCleaning(){const c=cleanState.current;if(!c||!cleanState.confirmed)return;const page=$("paper-output");page.textContent="";const title=document.createElement("h1");title.textContent="清掃場所ローテーション";page.append(title,cleaningTable(c,true));$("paper-page-style").textContent="@page { size: "+(c.weeks.length>6?"A3":"A4")+" landscape; margin: 10mm; }";window.print()}
function downloadCleaningCSV(){const c=cleanState.current;if(!c||!cleanState.confirmed)return;const csv=cleaningRows(cleanState.teams,c.places,c.weeks,c.start).map(row=>row.map(csvCell).join(",")).join("\r\n");const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="清掃場所ローテーション.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
