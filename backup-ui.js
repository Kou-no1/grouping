
"use strict";
const groupingBackupCore={activeRoster,planSizes,ruleViolations,seatLayout,seatZoneAllowed,validateSeats,normalizeDutyTasks,validateDutyAssignments,cleaningTeams,normalizeCleaningPlaces,validateCleaningWeeks};
let backupBusy=false;
function backupStatus(message=""){$("backup-status").textContent=message}
function backupSupported(){return !!globalThis.crypto?.subtle&&typeof globalThis.crypto.getRandomValues==="function"&&globalThis.isSecureContext!==false}
function backupUpdatePanel(){
 $("backup-summary").textContent=persons.length+"人 ／ 班分け "+groups.length+"班 ／ 当番履歴 "+dutyState.history.length+"回 ／ 清掃履歴 "+cleanState.history.length+"週";
 $("backup-save").disabled=backupBusy||!persons.length||!backupSupported();
 $("backup-open").disabled=backupBusy||!backupSupported();
 $("backup-file").disabled=backupBusy||!backupSupported();
 for(const id of ["backup-password","backup-confirm-password","backup-restore-password"])$(id).disabled=backupBusy||!backupSupported();
 $("backup-support").textContent=backupSupported()?"暗号化を利用できます。":"暗号化を利用できません。対応ブラウザーのHTTPS環境で開いてください。";
}
function backupClearSecrets(){
 for(const id of ["backup-password","backup-confirm-password","backup-restore-password","backup-file"])$(id).value="";
}
function snapshotGrouping(){
 const ids=gs=>gs.map(g=>g.map(p=>p.id));
 const dutyRecord=r=>({category:r.category,poolNames:r.poolNames.slice(),assignments:r.assignments.map(a=>({person:a.person.id,task:a.task,pool:a.pool}))});
 return {
  schema:1,
  people:persons.map(p=>({id:p.id,name:p.name,gender:p.gender,absent:p.absent})),
  group:{config:{method:$("method").value,param:Number($("param").value),order:$("order").value,remainder:$("remainder-mode").value,min:Number($("min-size").value),balance:$("gender-balance-toggle").checked,genderMode:$("gender-mode").value,prefix:$("prefix").value,fmt:$("fmt").value,avoidRepeat:$("avoid-repeat").checked},groups:ids(groups),previous:ids(previousGroups),rules:pairRules.map(r=>({a:r.a.id,b:r.b.id,kind:r.kind})),chosenRoles:[...document.querySelectorAll("[data-role-choice]:checked")].map(x=>x.value),roles:[...roleAssignments].map(([p,r])=>[p.id,r])},
  seat:{rows:seatState.rows,cols:seatState.cols,blocked:[...seatState.blocked],fixed:[...seatState.fixed].map(([p,i])=>[p.id,i]),zones:[...seatState.zones].map(([p,z])=>[p.id,z]),order:seatState.order,seats:seatState.seats?seatState.seats.map(p=>p?.id??null):null},
  duty:{category:dutyState.category,scope:dutyState.scope,tasks:dutyState.tasks.map(t=>({label:t.label,count:Number(t.count)})),history:dutyState.history.map(dutyRecord),current:dutyState.confirmed&&dutyState.current?{...dutyRecord(dutyState.current),tasks:dutyState.current.tasks.map(t=>({...t}))}:null},
  clean:{teams:cleanState.teams.map(t=>({id:t.id,label:t.label,members:t.members.map(p=>p.id)})),places:cleanState.places.map(p=>({id:p.id,label:p.label,teams:Number(p.teams)})),weeks:cleanState.weeks,history:cleanState.history.map(w=>({batch:w.batch,assignments:w.assignments.map(a=>({...a}))})),current:cleanState.confirmed&&cleanState.current?{start:cleanState.current.start,places:cleanState.current.places.map(p=>({...p})),weeks:cleanState.current.weeks.map(w=>({assignments:w.assignments.map(a=>({...a}))}))}:null}
 };
}
function syncBackupSelect(id,value){
 const select=$(id);select.value=String(value);for(const r of document.querySelectorAll('input[name="choice-'+id+'"]'))r.checked=r.value===select.value;
}
function applyGroupingSnapshot(data){
 // Apply only after complete decoding/validation and explicit teacher confirmation.
 fileEpoch++;
 clearPrivateState();
 persons=data.people;nextId=data.nextId;
 renderNames();
 for(const id of ["paste-input","manual-name","file-input","rule-search","seat-person-search"])$(id).value="";
 $("teacher-gender").checked=false;$("role-export").checked=false;
 for(const [id,value] of [["pdf-title","グループ分け名簿"],["xl-title","グループ分け名簿"],["csv-title","グループ分け名簿"],["pdf-sub",""],["xl-sub",""]])$(id).value=value;
 for(const id of ["pdf-gender","xl-gender","csv-gender"])syncBackupSelect(id,"hide");
 const c=data.group.config;
 for(const [id,value] of [["method",c.method],["order",c.order],["remainder-mode",c.remainder],["gender-mode",c.genderMode],["fmt",c.fmt]])syncBackupSelect(id,value);
 $("param").value=String(c.param);$("min-size").value=String(c.min);$("prefix").value=c.prefix;
 $("gender-balance-toggle").checked=c.balance;updateGenderSection();
 $("gender-balance-options").style.display=$("gender-balance-toggle").checked?"block":"none";
 groups=data.group.groups;pairRules=data.group.rules;previousGroups=data.group.previous;roleAssignments=data.group.roles;
 pairPicks=[];pickedMember=null;lastSwap=null;lastRoleAssignments=null;
 for(const el of document.querySelectorAll("[data-role-choice]"))el.checked=data.group.chosen.includes(el.value);
 renderHistory();$("avoid-repeat").checked=c.avoidRepeat&&!!previousGroups.length;
 Object.assign(seatState,data.seat,{mode:"swap",selected:null,first:null,undo:null});
 $("seat-rows").value=String(seatState.rows);$("seat-cols").value=String(seatState.cols);$("seat-mode-swap").checked=true;
 const seatRadio=document.querySelector('input[name="seat-order"][data-order="'+seatState.order+'"]');if(seatRadio)seatRadio.checked=true;
 Object.assign(dutyState,data.duty);$("duty-scope-class").checked=dutyState.scope==="class";$("duty-scope-groups").checked=dutyState.scope==="groups";
 Object.assign(cleanState,data.clean);$("clean-weeks").value=String(cleanState.weeks);
 resetStage();invalidateOutputs();renderRules();renderHistory();updatePreview();renderGroups();refreshTabs();seatRender();renderDutyTasks();renderDuty();renderCleanPlaces();renderCleaning();
 seatMessage(seatState.seats?"座席表を復元しました。":"座席設定を復元しました。");
 dutyStatus("確定履歴と設定を復元しました。");cleanStatus("清掃班・確定履歴・設定を復元しました。");
 $("generation-status").textContent=groups.length?"班分け結果を復元しました。":"班分け設定を復元しました。";
 switchTab("backup");backupUpdatePanel();
}
async function saveGroupingBackup(){
 if(backupBusy||!backupSupported())return;
 let password=$("backup-password").value;
 if(password!==$("backup-confirm-password").value){backupStatus("確認用パスワードが一致しません。");return}
 try{backupPassword(password)}catch(e){backupStatus(e.message);return}
 if(!persons.length){backupStatus("名簿を登録してから保存してください。");return}
 backupBusy=true;fileEpoch++;backupUpdatePanel();refreshTabs();backupClearSecrets();backupStatus("暗号化しています…");
 try{
  const snapshot=snapshotGrouping();
  try{decodeGroupingSnapshot(snapshot,groupingBackupCore)}catch{throw Error("現在の設定に入力途中または不整合があります。人数・担当名・清掃場所などを確認してから保存してください。")}
  const encrypted=await encryptGroupingBackup(snapshot,password);
  const date=new Date(),day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const blob=new Blob([encrypted],{type:"application/json"}),a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="grouping-"+day+".grouping-backup";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  backupStatus("暗号化バックアップのダウンロードを開始しました。学校で許可された保存先に保管してください。")
 }catch(e){backupStatus(e.message||"保存できませんでした。")}
 finally{password="";backupBusy=false;backupUpdatePanel();refreshTabs()}
}
async function restoreGroupingBackup(){
 if(backupBusy||!backupSupported())return;
 const file=$("backup-file").files?.[0];let password=$("backup-restore-password").value;
 if(!file){backupStatus("バックアップファイルを選択してください。");return}
 if(file.size>BACKUP_MAX){backupStatus("バックアップファイルは8MB以下にしてください。");return}
 try{backupPassword(password)}catch(e){backupStatus(e.message);return}
 backupBusy=true;fileEpoch++;backupUpdatePanel();refreshTabs();backupClearSecrets();backupStatus("復号と内容検証をしています…");
 try{
  const raw=await decryptGroupingBackup(await file.text(),password);
  const decoded=decodeGroupingSnapshot(raw,groupingBackupCore);
  const info=decoded.people.length+"人、班分け "+decoded.group.groups.length+"班、当番履歴 "+decoded.duty.history.length+"回、清掃履歴 "+decoded.clean.history.length+"週";
  if(!confirm("バックアップの検証が完了しました（"+info+"）。現在の名簿・設定・結果・履歴を置き換えます。必要なデータは先に別ファイルへ保存してください。復元しますか？")){
   backupStatus("復元を取り消しました。現在のデータは変更していません。");return
  }
  applyGroupingSnapshot(decoded);
  backupStatus("復元しました。内容を確認してから利用してください。")
 }catch(e){backupStatus(e.message||"復元できませんでした。")}
 finally{password="";backupBusy=false;backupClearSecrets();backupUpdatePanel();refreshTabs()}
}
