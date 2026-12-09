"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{execFileSync}=require("node:child_process"),{chromium}=require("playwright"),XLSX=require("../vendor/xlsx.full.min.js");
const root=path.resolve(__dirname,".."),out=path.join(root,"tutorials"),scratch=path.join(root,".tutorial-work");fs.mkdirSync(out,{recursive:true});fs.mkdirSync(scratch,{recursive:true});
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png",".svg":"image/svg+xml",".mp4":"video/mp4"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+decodeURIComponent(u.pathname==="/" ? "/index.html":u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader("Content-Type",types[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res)});
const guide=require("../tutorials.js"),only=process.env.TUTORIAL_ONLY||"",manifest=only?JSON.parse(fs.readFileSync(path.join(out,"manifest.json"))).filter(x=>x.id!==only):[];
if(only&&!Object.hasOwn(guide,only))throw Error("Unknown tutorial ID");
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;const browser=await chromium.launch({headless:true});
 const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,acceptDownloads:true,reducedMotion:"reduce",locale:"ja-JP"});p.on("dialog",d=>d.accept());p.on("pageerror",e=>{console.error("PAGE ERROR",e.message);process.exitCode=1});await p.route("**/*",r=>r.request().url().startsWith(origin+"/")||r.request().url().startsWith("blob:")?r.continue():r.abort());await p.addInitScript(()=>window.print=()=>{});
 let frames=[],dir="",current="",scene=0;
 const click=s=>p.locator(s).first().click(),nav=t=>click('.workspace-nav-main [data-nav-tab="'+t+'"]'),step=t=>click('#group-step-nav [data-nav-tab="'+t+'"]'),wait=f=>p.waitForFunction(f,null,{timeout:10000});
 const roster=Array.from({length:12},(_,i)=>["架空児童"+String(i+1).padStart(2,"0"),i%2?"女":"男"]);
 async function start(id){current=id;frames=[];scene=0;dir=path.join(scratch,id);fs.mkdirSync(dir,{recursive:true});await p.goto(origin+"/",{waitUntil:"load"});await wait(()=>document.querySelector("#home-registered").textContent==="0人")}
 async function shot(sel,title,sub="",seconds=3.5,{scroll=true,settle=100}={}){
  let box=null;if(sel){const el=p.locator(sel).first();await el.waitFor({state:"visible"});if(scroll)await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));await p.waitForTimeout(settle);box=await el.boundingBox()}
  const index=String(++scene).padStart(4,"0"),filename=index+".png";await p.evaluate(({title,sub,box,header})=>{
   const parent=[...document.querySelectorAll("dialog[open]")].at(-1)||document.fullscreenElement||document.body;
   const overlay=document.createElement("div");overlay.id="tutorial-shot-overlay";overlay.style.cssText="position:fixed;inset:0;z-index:2147483647;pointer-events:none;color:white;font-family:'Noto Sans CJK JP','IPA Gothic',sans-serif;";
   if(box){const r=document.createElement("div");r.style.cssText="position:fixed;border:3px solid #f5bd46;border-radius:8px;box-shadow:0 0 0 2px #20170066;left:"+Math.max(1,box.x-3)+"px;top:"+Math.max(1,box.y-3)+"px;width:"+Math.min(box.width+6,1278-Math.max(1,box.x-3))+"px;height:"+Math.min(box.height+6,718-Math.max(1,box.y-3))+"px;";overlay.append(r)}
   const bar=document.createElement("div");bar.style.cssText="position:fixed;left:0;right:0;bottom:0;height:98px;background:#132d46f5;padding:10px 24px;display:flex;flex-direction:column;justify-content:center;gap:3px;border-top:3px solid #edbd62";
   const k=document.createElement("div");k.textContent="まなびたね ｜ "+header;k.style.cssText="font-size:15px;font-weight:700;color:#b8d3e6";
   const a=document.createElement("div");a.textContent=title;a.style.cssText="font-size:25px;font-weight:800;line-height:1.2";
   const b=document.createElement("div");b.textContent=sub;b.style.cssText="font-size:17px;color:#e3eff8;line-height:1.25";
   bar.append(k,a,b);overlay.append(bar);parent.append(overlay)
  },{title,sub,box,header:guide[current].title});
  if(current==="03_reveal"){
   // Preserve the whole real stage, including bottom controls: use a separate caption strip.
   const annotated=path.join(dir,index+"-caption.png"),clean=path.join(dir,index+"-clean.png");
   await p.screenshot({path:annotated,animations:"allow"});
   await p.locator("#tutorial-shot-overlay > div:last-child").evaluate(e=>e.style.visibility="hidden");
   await p.screenshot({path:clean,animations:"allow"});
   await p.locator("#tutorial-shot-overlay").evaluate(e=>e.remove());
   execFileSync("ffmpeg",["-y","-hide_banner","-loglevel","error","-threads","1","-i",clean,"-i",annotated,"-filter_complex_threads","1","-filter_complex","[0:v]scale=1104:622,pad=1280:622:(ow-iw)/2:0:color=0x132d46[a];[1:v]crop=1280:98:0:622[b];[a][b]vstack=inputs=2[out]","-map","[out]","-frames:v","1",path.join(dir,filename)],{stdio:"inherit"});
  }else{await p.screenshot({path:path.join(dir,filename),animations:"allow"});await p.locator("#tutorial-shot-overlay").evaluate(e=>e.remove())}
  frames.push({filename,seconds})
 }
 async function finish(){
  const concat=frames.map(f=>"file '"+f.filename+"'\nduration "+f.seconds).join("\n")+"\nfile '"+frames.at(-1).filename+"'\n";fs.writeFileSync(path.join(dir,"frames.txt"),concat);
  const file=path.join(out,current+".mp4");execFileSync("ffmpeg",["-y","-hide_banner","-loglevel","error","-f","concat","-safe","0","-i",path.join(dir,"frames.txt"),"-vf","fps=20,format=yuv420p","-c:v","libx264","-preset","veryfast","-crf","23","-threads","2","-movflags","+faststart","-an",file],{stdio:"inherit"});
  const meta=JSON.parse(execFileSync("ffprobe",["-v","error","-show_streams","-show_format","-of","json",file],{encoding:"utf8"}));if(meta.streams.length!==1||meta.streams[0].codec_type!=="video")throw Error("audio or invalid video");
  manifest.push({id:current,file:"tutorials/"+current+".mp4",seconds:Math.round(Number(meta.format.duration)),frames:frames.length,bytes:fs.statSync(file).size});console.log("VIDEO",current,manifest.at(-1));
 }
 async function setupRoster(){await nav("input");const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([["氏名","性別"],...roster]),"名簿");await p.locator("#file-input").setInputFiles({name:"架空名簿.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(XLSX.write(w,{type:"array",bookType:"xlsx"}))});await wait(()=>persons.length===12)}
 async function setupGroups(){await setupRoster();await nav("settings");await click('button[onclick="applyGroupPreset(\'class\')"]');await click('button[onclick="generateAndGoResult()"]');await wait(()=>groups.length===3)}
 async function setupSeats(){await setupRoster();await nav("seats");await click('button[onclick="setSeatDimensions(6,6)"]');await p.locator("#seat-rows").fill("3");await p.locator("#seat-rows").dispatchEvent("change");await p.locator("#seat-cols").fill("4");await p.locator("#seat-cols").dispatchEvent("change")}
 try{
 if(!only||only==="01_roster"){
 await start("01_roster");await shot('[data-home-target="input"]',"ホームから「名簿・出欠」へ","一度登録した名簿をすべての機能で使います。");await nav("input");await click("#mb-paste");await shot("#paste-input","名簿を貼り付ける","Excelやスプレッドシートからコピーできます。");await p.locator("#paste-input").fill("氏名,性別\n"+roster.map(x=>x.join(",")).join("\n"));await shot('button[onclick="parsePaste()"]',"入力内容を確認して「確定」","氏名のみでも登録できます。");await click('button[onclick="parsePaste()"]');await wait(()=>persons.length===12);await shot("#names-preview","12人の架空名簿を登録","同姓同名も別々の児童として扱います。");await click("#attendance-0");await shot("#stats-bar","欠席ボタンで出欠を切り替える","欠席者は班分け・席替え・当番の対象外になります。");await finish();

 }
 if(!only||only==="02_grouping"){
 await start("02_grouping");await setupRoster();await nav("settings");await shot('button[onclick="applyGroupPreset(\'class\')"]',"活動に合わせて人数を選ぶ","班活動は4人、ペアは2人が目安です。");await click('button[onclick="applyGroupPreset(\'class\')"]');await shot("#preview-hint","人数と班数の見込みを確認","12人なら4人ずつ3班。");await click("#rules-details summary");await click("#rule-person-1");await click("#rule-person-2");await p.locator("#pair-kind-apart").check();await shot("#add-rule","必要な場合は同班・別班の条件を追加","この操作は先生だけが行います。");await click("#add-rule");await shot('button[onclick="generateAndGoResult()"]',"「グループを生成」を押す","条件を満たせない場合は理由が表示されます。");await click('button[onclick="generateAndGoResult()"]');await wait(()=>groups.length===3);await shot("#groups-grid","班分けが完成","名前を2人選ぶと条件の範囲内で交換できます。");await finish();

 }
 if(!only||only==="03_reveal"){
 await start("03_reveal");await setupGroups();await step("reveal");await shot('[data-reveal-mode="roulette"]',"発表画面で演出を選ぶ","スポットライト・宝箱・紙吹雪など5種類。");await click('[data-reveal-mode="roulette"]');await p.emulateMedia({reducedMotion:"no-preference"});await shot('button[onclick="startReveal()"]',"演出スタート","実際の班分けは変わりません。");await click('button[onclick="startReveal()"]');
 await p.locator("#stage").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
 if(await p.locator("#reveal-intro").isVisible())await shot(null,"ルーレットで発表","「すぐに結果を表示」で短縮できます。",3.5,{scroll:false,settle:0});
 await wait(()=>revealPhase==="shown");await p.waitForTimeout(700);
 await shot("#stage","1班目のメンバーが登場","次へを押すと次の班を発表します。",4.5,{settle:100});
 await click('[data-reveal-mode="festival"]');await click('button[onclick="replayReveal()"]');
 await p.locator("#stage").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
 await wait(()=>revealPhase==="shown");await p.waitForTimeout(650);
 await shot("#stage","フェスティバルでお祝い","音は初期設定でオフ。動きを控える設定もあります。",4.5,{settle:0});
 await p.emulateMedia({reducedMotion:"reduce"});await finish();

 }
 if(!only||only==="04_export"){
 await start("04_export");await setupGroups();await step("export");await shot('button[onclick="printGroups()"]',"PDF・印刷を選ぶ","紙サイズや向き、タイトルを確認します。");await click('button[onclick="printGroups()"]');await p.emulateMedia({media:"print"});await shot(null,"印刷用の班分け名簿","ブラウザーの印刷画面からPDFとして保存できます。");await p.emulateMedia({media:"screen"});await p.evaluate(()=>window.dispatchEvent(new Event("afterprint")));await click('button[onclick="switchExport(\'excel\')"]');await shot('button[onclick="downloadExcel()"]',"Excel形式で保存","班分け一覧とサマリーを含みます。");const [xl]=await Promise.all([p.waitForEvent("download"),click('button[onclick="downloadExcel()"]')]);if(!await xl.path())throw Error("no Excel");await click('button[onclick="switchExport(\'csv\')"]');await shot('button[onclick="downloadCSV()"]',"CSV形式でも保存できる","必要な出力形式を選びます。");await finish();

 }
 if(!only||only==="05_seating"){
 await start("05_seating");await setupSeats();await shot("#seat-capacity","教室の行数・列数を設定","出席者と使用可能席数を確認します。");await click("#tab-seats details summary");await click("#seat-person-1");await click('[data-seat-zone="front"]');await shot("#seat-person-current","必要な場合は固定席・前方／後方を指定","先生専用の配慮条件です。");await p.locator('input[name="seat-mode"][onchange="setSeatMode(\'fixed\')"]').check();await click("#seat-cell-0");await shot("#seat-generate","座席表を生成","指定した席・位置条件を守って配置します。");await click("#seat-generate");await shot("#seat-grid","座席表の完成","入れ替えモードで席を2つ選ぶと交換できます。");await click("#seat-project");await shot("#seat-project-dialog","児童向けの座席表","固定席・配慮条件は表示されません。");await click("#seat-project-dialog button");await finish();

 }
 if(!only||only==="06_duties"){
 await start("06_duties");await setupRoster();await nav("duties");await shot('[data-duty-preset="daily"]',"日直・係・当番から用途を選ぶ","担当名と必要人数を調整できます。");await shot("#duty-generate","「次の当番案を作る」を押す","まだ履歴には追加されません。");await click("#duty-generate");await shot("#duty-confirm","案を確認して確定","確定した回だけ担当回数として記録されます。");await click("#duty-confirm");await shot("#duty-history-total","担当回数を確認","次回は少ない回数の人を優先します。");await click("#duty-project");await shot("#duty-project-dialog","児童向けに当番を発表","確定した結果だけを表示します。");await click("#duty-project-dialog button");await finish();

 }
 if(!only||only==="07_cleaning"){
 await start("07_cleaning");await setupGroups();await nav("cleaning");await shot("#clean-capture","現在の班分けを清掃班に登録","授業の班分けとは別に保持します。");await click("#clean-capture");await shot("#clean-place-list","清掃場所と必要班数を確認","場所の担当枠の合計を班数に合わせます。");await shot("#clean-weeks","何週分を作成するか選ぶ","1〜12週の計画を作れます。");await click("#clean-generate");await shot("#clean-confirm","計画を確認して確定","確定した計画だけ履歴に追加されます。");await click("#clean-confirm");await click("#clean-project");await shot("#clean-project-dialog","児童向け清掃計画を表示","週ごとの担当場所を確認できます。");await click("#clean-project-dialog button");await finish();

 }
 if(!only||only==="08_backup"){
 await start("08_backup");await setupGroups();await nav("backup");await shot("#backup-summary","保存するデータを確認","自動保存は行いません。");const pw="tutorial-demo-password-2026";await p.locator("#backup-password").fill(pw);await p.locator("#backup-confirm-password").fill(pw);await shot("#backup-save","12文字以上のパスワードを2回入力して保存","忘れると復元できません。ファイルとは別に管理します。");const [dl]=await Promise.all([p.waitForEvent("download"),click("#backup-save")]);const encrypted=fs.readFileSync(await dl.path());if(encrypted.toString().includes("架空児童"))throw Error("unencrypted fixture");await p.reload();await wait(()=>persons.length===0);await shot("#home-registered","再読み込みで名簿が消える","自動保存しないため、続きはバックアップから復元します。");await nav("backup");await p.locator("#backup-file").setInputFiles({name:"demo.grouping-backup",mimeType:"application/json",buffer:encrypted});await p.locator("#backup-restore-password").fill(pw);await shot("#backup-open","ファイルとパスワードを指定して復元","検証後、現在のデータを置き換える確認が出ます。");await click("#backup-open");await wait(()=>document.querySelector("#backup-status").textContent.includes("復元しました"));if(!await p.evaluate(()=>persons.length===12&&groups.length===3))throw Error("restore mismatch");await shot("#backup-summary","復元完了","学校の情報管理ルールに従って保管してください。");await finish();

 }
 if(!only||only==="09_seat_reveal"){
 await start("09_seat_reveal");await setupSeats();await click("#seat-generate");await shot("#seat-reveal-mode-roulette","座席表を生成して発表演出を選ぶ","ルーレット、シャッフル、フェスティバルなど5種類。");await p.locator("#seat-reveal-mode-roulette").check();await shot("#seat-reveal-open","「1人ずつ席替えを発表する」","発表順や速度も変更できます。");await click("#seat-reveal-open");await shot("#seat-reveal-grid","空の座席表からスタート","先生用の固定席・配慮条件は表示しません。");await p.emulateMedia({reducedMotion:"no-preference"});await click("#seat-reveal-next");
 for(let i=0;i<5;i++){if(await p.evaluate(()=>seatRevealState.phase==="intro"))await shot(null,"ルーレットで次の席を発表","未発表の席が順に照らされます。",.18,{settle:0});await p.waitForTimeout(80)}
 await wait(()=>seatRevealState.count===1);await shot("#seat-reveal-name","1人目の席が決定！","名前と位置が表示されます。");await click("#seat-reveal-options-toggle");await shot("#seat-reveal-options-panel","発表中に演出・速度を変更","設定を開くと自動進行が停止します。");await click('[data-seat-stage-mode="simple"]');await click("#seat-reveal-options-toggle");await click("#seat-reveal-auto");await wait(()=>seatRevealState.count>=2);await click("#seat-reveal-auto");await shot("#seat-reveal-grid","自動進行・停止・戻るを選べる","結果そのものは変わりません。");await click("#seat-reveal-all");await shot("#seat-reveal-grid","完成版を表示","全員の座席が確認できます。");await finish();await click('#seat-reveal-dialog button[onclick="closeSeatReveal()"]');
 }
 manifest.sort((a,b)=>a.id.localeCompare(b.id));fs.writeFileSync(path.join(out,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");console.log("Generated tutorials",manifest.length);
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
