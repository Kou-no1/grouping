"use strict";
const TUTORIALS=Object.freeze({"01_roster":{"title":"名簿・出欠管理","desc":"名簿の貼り付け、登録、欠席の設定","file":"tutorials/01_roster.mp4"},"02_grouping":{"title":"条件付き班分け","desc":"人数・同じ班／別の班の条件・生成","file":"tutorials/02_grouping.mp4"},"03_reveal":{"title":"班分けの発表演出","desc":"演出を選び、班を順に発表","file":"tutorials/03_reveal.mp4"},"04_export":{"title":"PDF・Excel・CSV出力","desc":"印刷、Excel・CSVの保存","file":"tutorials/04_export.mp4"},"05_seating":{"title":"席替え・座席表","desc":"教室の形・固定席・前方指定","file":"tutorials/05_seating.mp4"},"06_duties":{"title":"日直・係・当番","desc":"当番案の作成と確定・履歴","file":"tutorials/06_duties.mp4"},"07_cleaning":{"title":"清掃計画","desc":"清掃班と場所のローテーション","file":"tutorials/07_cleaning.mp4"},"08_backup":{"title":"暗号化バックアップ・復元","desc":"パスワードを使って保存・復元","file":"tutorials/08_backup.mp4"},"09_seat_reveal":{"title":"1人ずつ席替え発表","desc":"ルーレット・発表順・自動進行・完成版","file":"tutorials/09_seat_reveal.mp4"}});let guideTrigger=null;
function clearTutorialMedia(){const video=$("guide-video");video.pause();video.removeAttribute("src");video.load()}
function openTutorial(id){
 const guide=TUTORIALS[id],dialog=$("guide-dialog");if(!Object.hasOwn(TUTORIALS,id)||!guide||backupBusy||$("seat-reveal-dialog")?.open||$("seat-project-dialog")?.open||$("duty-project-dialog")?.open||$("clean-project-dialog")?.open)return;
 if(!dialog.open){guideTrigger=document.activeElement;dialog.showModal()}
 clearTutorialMedia();$("guide-title").textContent=guide.title;$("guide-status").textContent=guide.desc+"。再生ボタンを押してください。";
 const video=$("guide-video");video.src="./"+guide.file;const a=$("guide-download");a.href="./"+guide.file;a.download=id+".mp4";
 for(const b of document.querySelectorAll("[data-guide-choice]"))b.setAttribute("aria-pressed",String(b.dataset.guideChoice===id));
 $("guide-close").focus({preventScroll:true});
}
function closeTutorial(){if($("guide-dialog").open)$("guide-dialog").close();clearTutorialMedia()}
function initTutorials(){
 const dialog=$("guide-dialog"),video=$("guide-video");
 dialog.addEventListener("close",()=>{if(dialog.open)return;clearTutorialMedia();guideTrigger?.focus({preventScroll:true});guideTrigger=null});
 video.addEventListener("error",()=>{if(dialog.open&&video.hasAttribute("src"))$("guide-status").textContent="動画を再生できませんでした。MP4保存をお試しください。"});
}
if(typeof module==="object"&&module.exports)module.exports=TUTORIALS;
