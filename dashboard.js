
"use strict";
const NAV_SECTIONS=["home","input","settings","result","reveal","export","seats","duties","cleaning","backup"];
function getDashboardState({people=[],groups=[],seatReady=false,dutyConfirmed=false,dutyDraft=false,dutyHistory=0,cleanTeams=0,cleanConfirmed=false,cleanDraft=false,cleanHistory=0,excelReady=false}={}){
 const present=people.filter(p=>!p.absent).length;
 return {
  registered:people.length,present,absent:people.length-present,
  groups:groups.length,groupLabel:groups.length?groups.length+"班を作成済み":"班分けは未作成",
  seatLabel:seatReady?"座席表を作成済み":"座席表は未作成",
  dutyLabel:dutyConfirmed?"当番を確定済み":dutyDraft?"未確定の当番案あり":dutyHistory?dutyHistory+"回の確定履歴":"当番は未作成",
  cleanLabel:cleanConfirmed?"計画を確定済み":cleanDraft?"未確定の計画案あり":cleanTeams?cleanTeams+"班を登録済み":"清掃班は未登録",
  historyLabel:dutyHistory+"回の当番・"+cleanHistory+"週の清掃履歴",
  excelLabel:excelReady?"Excel読み込み・出力：利用可能":"Excelライブラリ未配置：CSV・テキスト・印刷は利用可能",
  rosterLabel:!people.length?"最初に名簿を登録してください。":!present?"全員欠席です。出席者を確認してください。":"名簿を登録済み。使いたい機能を選んでください。"
 };
}
function renderDashboard(){
 const state=getDashboardState({people:persons,groups,seatReady:!!seatState.seats,dutyConfirmed:dutyState.confirmed,dutyDraft:!!dutyState.current,dutyHistory:dutyState.history.length,cleanTeams:cleanState.teams.length,cleanConfirmed:cleanState.confirmed,cleanDraft:!!cleanState.current,cleanHistory:cleanState.history.length,excelReady:typeof XLSX!=="undefined"});
 for(const [id,value] of Object.entries({"home-registered":state.registered+"人","home-present":state.present+"人","home-absent":state.absent+"人","home-roster-status":state.rosterLabel,"home-group-status":state.groupLabel,"home-seat-status":state.seatLabel,"home-duty-status":state.dutyLabel,"home-clean-status":state.cleanLabel,"home-history-status":state.historyLabel,"home-excel-status":state.excelLabel,"nav-count":state.present+" / "+state.registered+"人出席"}))$(id).textContent=value;
 $("home-clear").disabled=!persons.length;
 $("home-backup-status").textContent=backupSupported()?"暗号化ファイルで手動保存":"暗号化非対応環境";
}
function refreshWorkspaceNavigation(){
 const active=document.querySelector(".section.active")?.id?.replace("tab-","")||"home";
 const groupSteps=["settings","result","reveal","export"];
 const stepNav=$("group-step-nav");stepNav.hidden=!groupSteps.includes(active);
 for(const b of document.querySelectorAll("[data-nav-tab]")){
  const target=b.dataset.navTab,sectionActive=target===active||(target==="settings"&&b.closest(".workspace-nav-main")&&groupSteps.includes(active));
  b.classList.toggle("active",sectionActive);
  b.setAttribute("aria-current",target===active?"page":sectionActive?"true":"false");
  b.disabled=(["result","reveal","export"].includes(target)&&!groups.length)||(backupBusy&&target!=="backup");
 }
 for(const b of document.querySelectorAll("[data-home-target]"))b.disabled=backupBusy;
 $("nav-count").textContent=persons.filter(p=>!p.absent).length+" / "+persons.length+"人出席";
 if(active==="home")renderDashboard();
}
function openHomeTool(target){
 if(!NAV_SECTIONS.includes(target))return;
 if(target==="settings"&&!persons.length){switchTab("input");return}
 switchTab(target);
}
if(typeof module==="object"&&module.exports)module.exports={getDashboardState,NAV_SECTIONS};
