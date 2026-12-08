const assert=require("node:assert/strict");
const {getDashboardState,NAV_SECTIONS}=require("../dashboard.js");
let checks=0;
function ok(value,message){assert.ok(value,message);checks++}
const initial=getDashboardState();
ok(initial.registered===0&&initial.present===0&&initial.absent===0,"initial counts");
ok(initial.groupLabel.includes("未作成")&&initial.seatLabel.includes("未作成"),"initial modules");
ok(initial.excelLabel.includes("未配置"),"Excel fallback");
const current=getDashboardState({people:[{name:"PRIVATE-A",absent:false},{name:"PRIVATE-B",absent:true}],groups:[[{}]],seatReady:true,dutyConfirmed:true,dutyHistory:3,cleanTeams:1,cleanConfirmed:true,cleanHistory:4,excelReady:true});
ok(current.registered===2&&current.present===1&&current.absent===1,"attendance counts");
ok(current.groupLabel.includes("1班")&&current.seatLabel.includes("作成済み"),"generated states");
ok(current.dutyLabel.includes("確定済み")&&current.cleanLabel.includes("確定済み"),"confirmed states");
ok(current.historyLabel.includes("3回")&&current.historyLabel.includes("4週"),"history counts");
ok(!JSON.stringify(current).includes("PRIVATE-"),"no personal names");
const pending=getDashboardState({people:[{absent:true}],dutyDraft:true,cleanDraft:true});
ok(pending.rosterLabel.includes("全員欠席"),"all absent");
ok(pending.dutyLabel.includes("未確定")&&pending.cleanLabel.includes("未確定"),"draft labels");
ok(new Set(NAV_SECTIONS).size===10&&NAV_SECTIONS[0]==="home","navigation sections");
console.log("Dashboard checks:",checks);
