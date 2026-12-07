
"use strict";
const DUTY_PRESETS={
 daily:{name:"日直",scope:"class",tasks:[{label:"日直",count:2}]},
 duty:{name:"班の係・当番",scope:"groups",tasks:[{label:"班長",count:1},{label:"記録",count:1},{label:"発表",count:1}]},
 clean:{name:"清掃当番",scope:"class",tasks:[{label:"教室",count:4},{label:"廊下",count:3},{label:"黒板",count:2}]},
 custom:{name:"自由設定",scope:"class",tasks:[{label:"当番",count:1}]}
};
const dutyState={category:"daily",scope:"class",tasks:DUTY_PRESETS.daily.tasks.map(t=>({...t})),history:[],current:null,confirmed:false};
function dutyStatus(text=""){$("duty-status").textContent=text}
function dutyCloseProjection(){const dialog=$("duty-project-dialog");if(dialog?.open)dialog.close();$("duty-project-content").textContent=""}
function dutyResetResult(message=""){dutyState.current=null;dutyState.confirmed=false;dutyCloseProjection();invalidateOutputs();dutyStatus(message)}
function dutyClearPrivate(){
 dutyState.category="daily";dutyState.scope="class";dutyState.tasks=DUTY_PRESETS.daily.tasks.map(t=>({...t}));dutyState.history=[];
 $("duty-scope-class").checked=true;dutyResetResult();renderDutyTasks();renderDuty();
}
function dutyRosterChanged(){
 const present=new Set(persons);
 dutyState.history=dutyState.history.map(r=>({...r,assignments:r.assignments.filter(a=>present.has(a.person))})).filter(r=>r.assignments.length);
 dutyResetResult("名簿・出欠が変わったため、当番を再生成してください。確定済みの履歴は保持します。");renderDuty();
}
function dutyGroupsChanged(){
 if(dutyState.scope==="groups"){dutyResetResult("班分けが変わったため、当番を再生成してください。");renderDuty()}
}
function setDutyPreset(key){
 const preset=DUTY_PRESETS[key];if(!preset)return;
 if(dutyState.current&&!dutyState.confirmed&&!confirm("未確定の当番案を消去して、設定を切り替えますか？"))return;
 dutyState.category=key;dutyState.scope=preset.scope;dutyState.tasks=preset.tasks.map(t=>({...t}));
 $("duty-scope-class").checked=preset.scope==="class";$("duty-scope-groups").checked=preset.scope==="groups";
 dutyResetResult("用途を切り替えました。担当名・人数は自由に変更できます。");renderDutyTasks();renderDuty();
}
function setDutyScope(scope){if(dutyState.scope===scope)return;dutyState.scope=scope;dutyResetResult("割り当て範囲を変更しました。");renderDuty()}
function updateDutyTask(index,key,value){if(!dutyState.tasks[index])return;dutyState.tasks[index][key]=value;dutyResetResult("担当設定を変更しました。");renderDuty()}
function addDutyTask(){if(dutyState.tasks.length>=12)return;dutyState.tasks.push({label:"",count:1});dutyResetResult("担当を追加しました。");renderDutyTasks();renderDuty();$("duty-label-"+(dutyState.tasks.length-1))?.focus()}
function removeDutyTask(i){if(dutyState.tasks.length<=1)return;dutyState.tasks.splice(i,1);dutyResetResult("担当を削除しました。");renderDutyTasks();renderDuty()}
function renderDutyTasks(){
 const root=$("duty-task-list");root.textContent="";
 dutyState.tasks.forEach((task,i)=>{
  const row=document.createElement("div");row.className="duty-task-row";
  const left=document.createElement("div"),label=document.createElement("label"),name=document.createElement("input");label.className="lbl";label.htmlFor="duty-label-"+i;label.textContent="担当名 "+(i+1);name.id=label.htmlFor;name.type="text";name.maxLength=40;name.value=task.label;name.placeholder="例：配布";name.autocomplete="off";name.oninput=()=>updateDutyTask(i,"label",name.value);left.append(label,name);
  const right=document.createElement("div"),countLabel=document.createElement("label"),count=document.createElement("input");countLabel.className="lbl";countLabel.htmlFor="duty-count-"+i;countLabel.textContent="人数";count.id=countLabel.htmlFor;count.type="number";count.min="1";count.max="50";count.step="1";count.value=task.count;count.oninput=()=>updateDutyTask(i,"count",count.value);right.append(countLabel,count);
  const remove=document.createElement("button");remove.type="button";remove.className="btn";remove.textContent="削除";remove.disabled=dutyState.tasks.length===1;remove.setAttribute("aria-label","担当 "+(i+1)+" を削除");remove.onclick=()=>removeDutyTask(i);
  row.append(left,right,remove);root.append(row)
 });
 $("duty-add-task").disabled=dutyState.tasks.length>=12;
}
function dutyConfig(){return {groups,scope:dutyState.scope,history:dutyState.history,category:dutyState.category}}
function makeDutyDraft(){
 if(dutyState.history.length>=100){dutyStatus("履歴が100回に達しました。履歴を消去するか新しいセッションで使用してください。");return}
 try{
  const p=eligible(),tasks=normalizeDutyTasks(dutyState.tasks),options=dutyConfig(),result=allocateDuties(p,tasks,options);
  if(!result.assignments){dutyResetResult(result.reason);renderDuty();return}
  if(!validateDutyAssignments(p,tasks,result.assignments,options))throw Error("当番案の整合性を確認できませんでした。");
  const poolNames=dutyState.scope==="groups"?groups.map((_,i)=>getGroupName(i)):["学級全体"];
  dutyResetResult();dutyState.current={category:dutyState.category,tasks,assignments:result.assignments,poolNames};dutyState.confirmed=false;
  dutyStatus("次の当番案を作成しました。確定するまでは履歴・担当回数に反映されません。");renderDuty()
 }catch(e){dutyResetResult(e.message);renderDuty()}
}
function confirmDutyDraft(){
 const c=dutyState.current;if(!c||dutyState.confirmed)return;
 if(dutyState.history.length>=100){dutyStatus("履歴の上限は100回です。");return}
 if(!validateDutyAssignments(eligible(),c.tasks,c.assignments,dutyConfig())){dutyResetResult("名簿または班分けが変わりました。再生成してください。");renderDuty();return}
 dutyState.history.push({category:c.category,assignments:c.assignments.map(a=>({...a})),poolNames:c.poolNames.slice()});dutyState.confirmed=true;invalidateOutputs();dutyStatus("確定しました。担当回数に加算しました。「次の当番案を作る」でローテーションを続けられます。");renderDuty()
}
function undoDutyRound(){
 if(!dutyState.history.length)return;
 const last=dutyState.history[dutyState.history.length-1];
 if(!confirm("直前に確定した「"+DUTY_PRESETS[last.category].name+"」の担当回数を取り消しますか？ 未確定案も消去します。"))return;
 dutyState.history.pop();dutyResetResult("直前の確定を取り消しました。担当回数も戻しました。");renderDuty()
}
function clearDutyHistory(){
 if(!dutyState.history.length)return;
 if(!confirm("すべての用途の当番履歴・担当回数を消去しますか？ この操作は取り消せません。"))return;
 dutyState.history=[];dutyResetResult("当番履歴を消去しました。");renderDuty()
}
function dutyCards(c,{teacher=false}={}){
 const root=document.createElement("div");root.className="duty-cards";
 for(let i=0;i<c.poolNames.length;i++){
  const section=document.createElement("section");section.className="duty-pool-card";
  const title=document.createElement("h3");title.textContent=c.poolNames[i];section.append(title);
  for(const task of c.tasks){const part=document.createElement("div");part.className="duty-role-block";const label=document.createElement("h4");label.textContent=task.label;part.append(label);
   for(const a of c.assignments.filter(x=>x.pool===i&&x.task===task.label)){const name=document.createElement("div");name.className="duty-person";name.textContent=teacher?rosterLabel(a.person):a.person.name;part.append(name)}
   section.append(part)
  }root.append(section)
 }return root
}
function renderDuty(){
 for(const b of document.querySelectorAll("[data-duty-preset]"))b.setAttribute("aria-pressed",String(b.dataset.dutyPreset===dutyState.category));
 $("duty-category").textContent=DUTY_PRESETS[dutyState.category].name;
 const p=eligible(),config=dutyConfig(),history=dutyState.history,counts=dutyCounts(persons,history,dutyState.category);
 let capacityText=p.length+"人出席 ／ "+(persons.length-p.length)+"人欠席";
 try{const tasks=normalizeDutyTasks(dutyState.tasks),required=tasks.reduce((n,t)=>n+t.count,0),pools=dutyPools(p,groups,dutyState.scope);capacityText+=" ／ "+(dutyState.scope==="groups"?"各班":"全体")+" "+required+"人必要";const short=pools.findIndex(g=>g.length<required);if(short>=0)capacityText+="（"+(dutyState.scope==="groups"?getGroupName(short):"全体")+"は人数不足）"}
 catch(e){capacityText+=" ／ "+e.message}
 $("duty-capacity").textContent=capacityText;
 const c=dutyState.current,confirmed=!!c&&dutyState.confirmed,selectedRounds=history.filter(r=>r.category===dutyState.category);
 $("duty-rounds").textContent=selectedRounds.length+"回";
 $("duty-history-total").textContent="全用途 "+history.length+" / 100回";
 const tally=p.map(x=>counts.get(x).total);
 $("duty-spread").textContent=tally.length?Math.max(...tally)-Math.min(...tally)+"回":"—";
 $("duty-generate").disabled=!p.length||history.length>=100;
 $("duty-generate").textContent=c&&!confirmed?"当番案を再抽選":confirmed?"次の当番案を作る":"次の当番案を作る";
 $("duty-confirm").disabled=!c||confirmed||history.length>=100;$("duty-discard").disabled=!c||confirmed;
 $("duty-undo").disabled=!history.length;$("duty-clear-history").disabled=!history.length;
 for(const id of ["duty-project","duty-print","duty-csv"])$(id).disabled=!confirmed;
 $("duty-result-state").textContent=c?(confirmed?"確定済み":"未確定の当番案"):"当番案は未生成";
 const result=$("duty-result");result.textContent="";if(c)result.append(dutyCards(c,{teacher:true}));
 const table=$("duty-count-body");table.textContent="";
 for(const person of persons){const data=counts.get(person),row=document.createElement("tr");for(const text of [rosterLabel(person)+(person.absent?"（欠席）":""),String(data.total),[...data.byRole].map(([role,n])=>role+" "+n+"回").join("、")||"—",data.last?"担当":"—"]){const cell=document.createElement("td");cell.textContent=text;row.append(cell)}table.append(row)}
 $("duty-history-description").textContent=selectedRounds.length?"この用途で確定した担当回数です。欠席者の過去の回数は保持します。":"この用途には確定した履歴がありません。";
}
function discardDutyDraft(){if(!dutyState.current||dutyState.confirmed)return;dutyResetResult("未確定の案を破棄しました。履歴は変更していません。");renderDuty()}
function projectDuty(){const c=dutyState.current;if(!c||!dutyState.confirmed)return;const root=$("duty-project-content");root.textContent="";root.append(dutyCards(c));$("duty-project-dialog").showModal()}
function printDuty(){const c=dutyState.current;if(!c||!dutyState.confirmed)return;const page=$("paper-output");page.textContent="";const title=document.createElement("h1");title.textContent=DUTY_PRESETS[c.category].name+" 一覧";page.append(title,dutyCards(c));$("paper-page-style").textContent="@page { size: A4 landscape; margin: 12mm; }";window.print()}
function downloadDutyCSV(){const c=dutyState.current;if(!c||!dutyState.confirmed)return;const csv=dutyRows(c.assignments,c.poolNames).map(row=>row.map(csvCell).join(",")).join("\r\n");const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="当番一覧.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
