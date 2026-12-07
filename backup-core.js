
"use strict";
// Explicit, portable encrypted snapshots. No browser storage or network APIs.
const BACKUP_FORMAT="manabitane-grouping-backup",BACKUP_VERSION=1,BACKUP_ITERATIONS=600000,BACKUP_MAX=8*1024*1024;
const BACKUP_ROLES=["班長","副班長","記録","発表","配布"];
function backupError(){throw Error("保存データの形式または整合性を確認できません。現在のデータは変更していません。")}
function backupAssert(value){if(!value)backupError()}
function backupObject(v){backupAssert(v!==null&&typeof v==="object"&&!Array.isArray(v));return v}
function backupArray(v,max){backupAssert(Array.isArray(v)&&v.length<=max);return v}
function backupString(v,max=200,min=0){backupAssert(typeof v==="string"&&v.length>=min&&v.length<=max);return v}
function backupInt(v,min,max){backupAssert(Number.isSafeInteger(v)&&v>=min&&v<=max);return v}
function backupEnum(v,values){backupAssert(values.includes(v));return v}
function backupBool(v){backupAssert(typeof v==="boolean");return v}
function backupUnique(v){backupAssert(new Set(v).size===v.length);return v}
function backupPassword(p){if(typeof p!=="string"||[...p].length<12||p.length>256)throw Error("パスワードは12文字以上、256文字以内にしてください。");return p}
function backupBase64(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function backupUnbase64(s,max){
 backupAssert(typeof s==="string"&&s.length<=4*Math.ceil(max/3)&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s));
 const bin=atob(s);backupAssert(bin.length<=max);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);backupAssert(backupBase64(out)===s);return out
}
function backupCrypto(provider){if(!provider?.subtle||typeof provider.getRandomValues!=="function")throw Error("暗号化に対応したHTTPS環境が必要です。対応ブラウザーで開いてください。");return provider}
function backupAAD(){return new TextEncoder().encode(BACKUP_FORMAT+"|"+BACKUP_VERSION+"|PBKDF2-SHA256|"+BACKUP_ITERATIONS+"|AES-256-GCM")}
async function backupKey(provider,password,salt,usage){
 const material=await provider.subtle.importKey("raw",new TextEncoder().encode(backupPassword(password)),"PBKDF2",false,["deriveKey"]);
 return provider.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:BACKUP_ITERATIONS},material,{name:"AES-GCM",length:256},false,[usage]);
}
async function encryptGroupingBackup(snapshot,password,provider=globalThis.crypto){
 provider=backupCrypto(provider);backupPassword(password);
 const salt=provider.getRandomValues(new Uint8Array(16)),iv=provider.getRandomValues(new Uint8Array(12));
 const bytes=new TextEncoder().encode(JSON.stringify(snapshot));if(bytes.length>5*1024*1024)throw Error("保存データが大きすぎます。");
 try{
  const key=await backupKey(provider,password,salt,"encrypt");
  const encrypted=await provider.subtle.encrypt({name:"AES-GCM",iv,additionalData:backupAAD(),tagLength:128},key,bytes);
  const envelope={format:BACKUP_FORMAT,version:BACKUP_VERSION,kdf:"PBKDF2-SHA256",iterations:BACKUP_ITERATIONS,cipher:"AES-256-GCM",salt:backupBase64(salt),iv:backupBase64(iv),data:backupBase64(new Uint8Array(encrypted))};
  return JSON.stringify(envelope);
 }finally{bytes.fill(0)}
}
async function decryptGroupingBackup(text,password,provider=globalThis.crypto){
 provider=backupCrypto(provider);backupPassword(password);
 if(typeof text!=="string"||text.length>BACKUP_MAX)throw Error("バックアップファイルが大きすぎます。");
 let e;try{e=JSON.parse(text)}catch{throw Error("バックアップファイルの形式が正しくありません。")}
 if(e?.format!==BACKUP_FORMAT||e.version!==BACKUP_VERSION||e.kdf!=="PBKDF2-SHA256"||e.iterations!==BACKUP_ITERATIONS||e.cipher!=="AES-256-GCM")throw Error("対応していないバックアップ形式・バージョンです。");
 try{
  const salt=backupUnbase64(e.salt,16),iv=backupUnbase64(e.iv,12),data=backupUnbase64(e.data,5*1024*1024+16);backupAssert(salt.length===16&&iv.length===12&&data.length>=16);
  const key=await backupKey(provider,password,salt,"decrypt");
  const raw=new Uint8Array(await provider.subtle.decrypt({name:"AES-GCM",iv,additionalData:backupAAD(),tagLength:128},key,data));
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))}finally{raw.fill(0)}
 }catch{throw Error("復元できませんでした。パスワードまたはファイルの破損を確認してください。")}
}
// Validate every cross-reference, bounds and current-result invariant before changing UI state.
function decodeGroupingSnapshot(value,core){
 const s=backupObject(value);backupAssert(s.schema===1);
 const people=backupArray(s.people,500).map(p=>{backupObject(p);return {id:backupInt(p.id,1,100000000),name:backupString(p.name,200,1),gender:backupEnum(p.gender,["m","f",null]),absent:backupBool(p.absent)}});
 backupUnique(people.map(p=>p.id));const map=new Map(people.map(p=>[p.id,p])),person=id=>{backupAssert(map.has(id));return map.get(id)},active=core.activeRoster(people);
 function lists(v,max=500){const gs=backupArray(v,max).map(g=>{const a=backupArray(g,500).map(person);backupAssert(a.length>0);return a});backupUnique(gs.flat());return gs}
 const g=backupObject(s.group);
 const cfg=backupObject(g.config),config={method:backupEnum(cfg.method,["bySize","byCount"]),param:backupInt(cfg.param,1,500),order:backupEnum(cfg.order,["seq","random","alpha"]),remainder:backupEnum(cfg.remainder,["distribute","new-group","min-size"]),min:backupInt(cfg.min,1,500),balance:backupBool(cfg.balance),genderMode:backupEnum(cfg.genderMode,["equal","ratio"]),prefix:backupString(cfg.prefix,100),fmt:backupEnum(cfg.fmt,["num","alpha","kanji"]),avoidRepeat:backupBool(cfg.avoidRepeat)};
 const groups=lists(g.groups),previous=lists(g.previous),rules=backupArray(g.rules,200).map(r=>{backupObject(r);const a=person(r.a),b=person(r.b);backupAssert(a!==b);return {a,b,kind:backupEnum(r.kind,["same","apart"])}});
 backupUnique(rules.map(r=>[Math.min(r.a.id,r.b.id),Math.max(r.a.id,r.b.id),r.kind].join(":")));
 if(groups.length){backupAssert(groups.flat().length===active.length&&groups.flat().every(p=>!p.absent));const plan=core.planSizes(active.length,config.method,config.param,config.remainder,config.min);backupAssert(JSON.stringify(plan.sizes)===JSON.stringify(groups.map(g=>g.length)));backupAssert(core.ruleViolations(groups,rules).length===0)}
 const chosen=backupUnique(backupArray(g.chosenRoles,5).map(x=>backupEnum(x,BACKUP_ROLES)));
 const roles=new Map();for(const r of backupArray(g.roles,500)){backupAssert(Array.isArray(r)&&r.length===2);const p=person(r[0]);backupAssert(groups.flat().includes(p)&&!roles.has(p));roles.set(p,backupEnum(r[1],chosen))}
 for(const team of groups)backupUnique(team.filter(p=>roles.has(p)).map(p=>roles.get(p)));
 if(config.avoidRepeat&&!previous.length)config.avoidRepeat=false;
 const z=backupObject(s.seat),rows=backupInt(z.rows,1,12),cols=backupInt(z.cols,1,12),blocked=backupUnique(backupArray(z.blocked,144).map(i=>backupInt(i,0,rows*cols-1))),layout=core.seatLayout(rows,cols,blocked),fixed=new Map(),zones=new Map(),order=backupEnum(z.order,["random","seq","group"]);
 for(const x of backupArray(z.fixed,500)){backupAssert(Array.isArray(x)&&x.length===2);const p=person(x[0]),i=backupInt(x[1],0,rows*cols-1);backupAssert(!fixed.has(p)&&!layout.slots[i].blocked);fixed.set(p,i)}
 backupUnique([...fixed.values()]);
 for(const x of backupArray(z.zones,500)){backupAssert(Array.isArray(x)&&x.length===2);const p=person(x[0]);backupAssert(!zones.has(p));zones.set(p,backupEnum(x[1],["front","back"]))}
 for(const [p,i] of fixed)backupAssert(core.seatZoneAllowed(layout.slots[i],rows,zones.get(p)));
 const seats=z.seats===null?null:backupArray(z.seats,144).map(x=>x===null?null:person(x));
 if(seats){backupAssert(core.validateSeats(active,layout,seats,{fixed,zones}));if(order==="group")backupAssert(groups.length>0)}
 const seat={rows,cols,blocked:new Set(blocked),fixed,zones,order,seats};
 const duty=backupObject(s.duty),categories=["daily","duty","clean","custom"],category=backupEnum(duty.category,categories),scope=backupEnum(duty.scope,["class","groups"]),tasks=core.normalizeDutyTasks(backupArray(duty.tasks,12).map(t=>({label:backupString(t.label,40,1),count:backupInt(t.count,1,50)})));
 function dutyRecord(record){backupObject(record);const poolNames=backupArray(record.poolNames,500).map(x=>backupString(x,200,1));backupAssert(poolNames.length>0);const assignments=backupArray(record.assignments,500).map(a=>({person:person(a.person),task:backupString(a.task,40,1),pool:backupInt(a.pool,0,poolNames.length-1)}));backupUnique(assignments.map(a=>a.person));backupAssert(assignments.length>0);return {category:backupEnum(record.category,categories),assignments,poolNames}}
 const dutyHistory=backupArray(duty.history,100).map(dutyRecord);
 let dutyCurrent=null;
 if(duty.current!==null){const r=dutyRecord(duty.current);const currentTasks=core.normalizeDutyTasks(backupArray(duty.current.tasks,12).map(t=>({label:backupString(t.label,40,1),count:backupInt(t.count,1,50)})));backupAssert(r.category===category&&JSON.stringify(currentTasks)===JSON.stringify(tasks));backupAssert(core.validateDutyAssignments(active,currentTasks,r.assignments,{groups,scope}));const last=dutyHistory.at(-1);const key=v=>JSON.stringify(v&&[v.category,v.poolNames,v.assignments.map(a=>[a.person.id,a.task,a.pool])]);backupAssert(key(r)===key(last));dutyCurrent={...r,tasks:currentTasks}}
 const clean=backupObject(s.clean),teams=backupArray(clean.teams,60).map(t=>({id:backupString(t.id,40,1),label:backupString(t.label,200,1),members:backupArray(t.members,500).map(person)}));
 if(teams.length)core.cleaningTeams(teams);
 const places=teams.length?core.normalizeCleaningPlaces(backupArray(clean.places,12).map(p=>({id:backupString(p.id,40,1),label:backupString(p.label,40,1),teams:backupInt(p.teams,1,60)}))):[];
 backupAssert(teams.length||backupArray(clean.places,12).length===0);
 const teamIds=new Set(teams.map(t=>t.id)),placeIds=new Set(places.map(p=>p.id));
 function cleanRecord(w){const assignments=backupArray(w.assignments,60).map(a=>{backupAssert(teamIds.has(a.teamId)&&placeIds.has(a.placeId));return {teamId:a.teamId,placeId:a.placeId}});backupAssert(assignments.length===teams.length&&teams.length>0);backupUnique(assignments.map(a=>a.teamId));return assignments}
 let batch=0;
 const cleanHistory=backupArray(clean.history,100).map((w,i)=>{backupObject(w);const b=backupInt(w.batch,1,i+1);backupAssert(b===batch||b===i+1);batch=b;return {batch:b,assignments:cleanRecord(w)}});
 const weeks=backupInt(clean.weeks,1,12);let cleanCurrent=null;
 if(clean.current!==null){const x=backupObject(clean.current),start=backupInt(x.start,1,100),currentPlaces=core.normalizeCleaningPlaces(backupArray(x.places,12)),currentWeeks=backupArray(x.weeks,12).map(w=>({assignments:cleanRecord(w)}));backupAssert(teams.flatMap(t=>t.members).length===people.length&&core.validateCleaningWeeks(teams,currentPlaces,currentWeeks)&&JSON.stringify(currentPlaces)===JSON.stringify(places));backupAssert(start+currentWeeks.length-1===cleanHistory.length&&cleanHistory.slice(start-1).every((w,i)=>w.batch===start&&JSON.stringify(w.assignments)===JSON.stringify(currentWeeks[i].assignments)));cleanCurrent={start,places:currentPlaces,weeks:currentWeeks}}
 const nextPlaceId=Math.max(1,...places.map(p=>/^p\d+$/.test(p.id)?Number(p.id.slice(1))+1:1));backupAssert(nextPlaceId<=100000000);
 return {people,nextId:Math.max(0,...people.map(p=>p.id))+1,group:{config,groups,previous,rules,roles,chosen},seat,duty:{category,scope,tasks,history:dutyHistory,current:dutyCurrent,confirmed:!!dutyCurrent},clean:{teams,places,history:cleanHistory,weeks,nextPlaceId,current:cleanCurrent,confirmed:!!cleanCurrent}};
}
if(typeof module==="object"&&module.exports)module.exports={BACKUP_FORMAT,BACKUP_VERSION,BACKUP_ITERATIONS,BACKUP_MAX,backupPassword,encryptGroupingBackup,decryptGroupingBackup,decodeGroupingSnapshot};
