"use strict";
function planSizes(n,method,param,mode,min=3){
  if(!Number.isInteger(n)||n<1||n>500)throw Error("名簿は1〜500人にしてください。");
  if(!Number.isInteger(param)||param<1||param>500)throw Error("人数・班数は1〜500の整数で指定してください。");
  if(!["bySize","byCount"].includes(method)||!["distribute","new-group","min-size"].includes(mode))throw Error("分け方を確認してください。");
  if(mode==="min-size"&&(!Number.isInteger(min)||min<1||min>500))throw Error("最小人数は1〜500の整数で指定してください。");
  let warnings=[], count=method==="bySize"?Math.ceil(n/param):Math.min(param,n);
  if(method==="byCount"&&param>n)warnings.push("空の班を作らないため班数を"+n+"に調整しました。");
  if(method==="bySize"&&mode==="distribute")count=Math.max(1,Math.floor(n/param));
  if(mode==="new-group"){
    const k=method==="bySize"?Math.floor(n/param):count;
    const size=method==="bySize"?param:Math.floor(n/k);
    const rest=n-k*size;
    return {sizes:[...Array(k).fill(size),...(rest?[rest]:[])],warnings};
  }
  if(mode==="min-size"){
    const before=count;count=Math.max(1,Math.min(count,Math.floor(n/min)));
    if(min>n)warnings.push("最小人数を満たせないため全員を1班にします。");
    else if(count<before)warnings.push("最小人数を満たすため班数を"+count+"に減らしました。");
  }
  const base=Math.floor(n/count),r=n%count;
  return {sizes:Array.from({length:count},(_,i)=>base+(i<r?1:0)),warnings};
}

function allocate(people,sizes,{order="seq",balance=false,mode="equal",random=Math.random}={}){
  if(!sizes.length||sizes.some(x=>!Number.isInteger(x)||x<1)||sizes.reduce((a,b)=>a+b,0)!==people.length)throw Error("人数計画が不正です。");
  function ordered(arr){const a=arr.slice();if(order==="alpha")a.sort((x,y)=>x.name.localeCompare(y.name,"ja"));if(order==="random")for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a}
  const sorted=ordered(people),groups=sizes.map(()=>[]);
  if(!balance){let offset=0;return sizes.map(size=>{const result=sorted.slice(offset,offset+size);offset+=size;return result})}
  const kind=p=>p.gender==="m"?"m":p.gender==="f"?"f":"u";
  const buckets=["m","f","u"].map(k=>({k,members:sorted.filter(p=>kind(p)===k)})).sort((a,b)=>b.members.length-a.members.length);
  for(const bucket of buckets){
    const counts=sizes.map(()=>0), total=bucket.members.length;
    const targets=sizes.map(size=>mode==="ratio"?total*size/people.length:total/sizes.length);
    for(const person of bucket.members){
      let best=-1,score=Infinity;
      for(let i=0;i<sizes.length;i++){
        if(groups[i].length>=sizes[i])continue;
        const cost=2*(counts[i]-targets[i])+1+(groups[i].length/sizes[i])*0.001;
        if(cost<score){best=i;score=cost;}
      }
      if(best<0)throw Error("班の割り当てに失敗しました。");
      groups[best].push(person);counts[best]++;
    }
  }
  const rank=new Map(sorted.map((p,i)=>[p,i]));
  groups.forEach(g=>g.sort((a,b)=>rank.get(a)-rank.get(b)));
  return groups;
}

function genderValue(value){const g=String(value??"").trim();return /^(m|男|男子|男性|male|boy)$/i.test(g)?"m":/^(f|女|女子|女性|female|girl)$/i.test(g)?"f":null;}

function rosterRows(rows,excel=false){
  const clean=v=>String(v??"").replace(/^\uFEFF/,"").trim();
  const nonempty=rows.filter(row=>row.some(v=>clean(v)));
  if(!nonempty.length)return [];
  const header=nonempty[0].map(clean);
  const ni=header.findIndex(v=>/^(名前|氏名|児童名|生徒名|参加者名|name)$/i.test(v));
  const gi=header.findIndex(v=>/^(性別|gender)$/i.test(v));
  if(ni>=0)return nonempty.slice(1).flatMap(row=>{const name=clean(row[ni]);return name?[{name,gender:gi>=0?genderValue(row[gi]):null}]:[]});
  const values=excel?nonempty.map(row=>row[0]):nonempty.flat();
  return values.map(clean).filter(Boolean).map(name=>({name,gender:null}));
}

function parseDelimited(value){
  const s=String(value).replace(/^\uFEFF/,"");
  const delimiter=s.includes("\t")?"\t":s.includes(",")?",":"、";
  const rows=[];let row=[],cell="",quoted=false,closed=false;
  const push=()=>{row.push(cell);cell="";closed=false};
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(quoted){if(c==='"'&&s[i+1]==='"'){cell+='"';i++}else if(c==='"'){quoted=false;closed=true}else cell+=c;continue}
    if(c==='"'&&cell===""&&!closed){quoted=true;continue}
    if(c===delimiter){push();continue}
    if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;push();rows.push(row);row=[];continue}
    if(closed&&c.trim())throw Error("引用符の後の区切りを確認してください。");
    if(!closed)cell+=c;
  }
  if(quoted)throw Error("閉じていない引用符があります。");
  push();rows.push(row);return rows;
}

function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function csvCell(value){let s=String(value??"");if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}

function alphaNumber(i){let s="";for(let n=i+1;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function activeRoster(people){return people.filter(p=>!p.absent)}

function activeRules(people,rules){const set=new Set(people);return rules.filter(r=>set.has(r.a)&&set.has(r.b))}

function ruleViolations(groups,rules){const where=new Map(groups.flatMap((g,i)=>g.map(p=>[p,i])));return rules.filter(r=>where.has(r.a)&&where.has(r.b)&&(r.kind==="same"?where.get(r.a)!==where.get(r.b):where.get(r.a)===where.get(r.b)))}

function repeatPairs(groups,previous){const before=new Map();previous.forEach((g,i)=>g.forEach(p=>before.set(p,i)));let count=0;for(const g of groups){const tally=new Map();for(const p of g){if(!before.has(p))continue;const i=before.get(p);count+=tally.get(i)||0;tally.set(i,(tally.get(i)||0)+1)}}return count}

function constrainedAllocate(people,sizes,{rules=[],previous=[],avoidRepeat=false,order="seq",balance=false,mode="equal",random=Math.random,budget=16000}={}){
 const baseline=allocate(people,sizes,{order,balance,mode,random}),active=activeRules(people,rules),prior=avoidRepeat?previous:[];
 let best=ruleViolations(baseline,active).length?null:baseline,bestRepeat=best?repeatPairs(best,prior):Infinity;
 if(best&&(!avoidRepeat||!bestRepeat))return {groups:best,repeat:bestRepeat};
 const parent=new Map(people.map(p=>[p,p]));
 function root(p){while(parent.get(p)!==p){parent.set(p,parent.get(parent.get(p)));p=parent.get(p)}return p}
 for(const r of active)if(r.kind==="same")parent.set(root(r.a),root(r.b));
 const byRoot=new Map();for(const p of people){const key=root(p);if(!byRoot.has(key))byRoot.set(key,{members:[],links:new Set()});byRoot.get(key).members.push(p)}
 const units=[...byRoot.values()];
 if(units.some(u=>u.members.length>Math.max(...sizes)))return {groups:null,reason:"同じ班にする条件が最大の班人数を超えています。"};
 for(const r of active)if(r.kind==="apart"){const a=byRoot.get(root(r.a)),b=byRoot.get(root(r.b));if(a===b)return {groups:null,reason:"同じ班・別の班にする条件が互いに矛盾しています。"};a.links.add(b);b.links.add(a)}
 const rank=new Map(),preferred=new Map();baseline.forEach((g,i)=>g.forEach(p=>{preferred.set(p,i);rank.set(p,rank.size)}));
 for(const u of units){u.preferred=preferred.get(u.members[0]);u.rank=Math.min(...u.members.map(p=>rank.get(p)))}
 units.sort((a,b)=>Number(b.links.size>0||b.members.length>1)-Number(a.links.size>0||a.members.length>1)||b.members.length-a.members.length||b.links.size-a.links.size||a.rank-b.rank);
 const gs=sizes.map(()=>[]),placed=new Map(),prevIndex=new Map(),counts=sizes.map(()=>({m:0,f:0,u:0})),kind=p=>p.gender==="m"?"m":p.gender==="f"?"f":"u";
 prior.forEach((g,i)=>g.forEach(p=>prevIndex.set(p,i)));
 const totals={m:0,f:0,u:0};people.forEach(p=>totals[kind(p)]++);
 const targets=sizes.map(s=>Object.fromEntries(Object.entries(totals).map(([k,n])=>[k,mode==="ratio"?n*s/people.length:n/sizes.length])));
 let visits=0,scans=0,stopped=false;
 function walk(at){
  if(++visits>budget||scans>1500000){stopped=true;return false}
  if(at===units.length){const candidate=gs.map(g=>g.slice().sort((a,b)=>rank.get(a)-rank.get(b))),repeats=repeatPairs(candidate,prior);if(!best||repeats<bestRepeat){best=candidate;bestRepeat=repeats}return !avoidRepeat||bestRepeat===0}
  const u=units[at],options=[],tally={m:0,f:0,u:0};u.members.forEach(p=>tally[kind(p)]++);
  for(let i=0;i<gs.length;i++){scans++;if(gs[i].length+u.members.length>sizes[i]||[...u.links].some(v=>placed.get(v)===i))continue;let score=(i===u.preferred?0:1)+(gs[i].length/sizes[i])*.01;
   if(balance)for(const k of ["m","f","u"])score+=2*((counts[i][k]-targets[i][k]+tally[k])**2-(counts[i][k]-targets[i][k])**2);
   if(avoidRepeat)for(const p of u.members){if(!prevIndex.has(p))continue;for(const q of gs[i])if(prevIndex.get(q)===prevIndex.get(p))score+=12}
   options.push({i,score})}
  options.sort((a,b)=>a.score-b.score||a.i-b.i);
  const symmetry=new Set();for(const {i} of options){if(!avoidRepeat&&!gs[i].length){if(symmetry.has(sizes[i]))continue;symmetry.add(sizes[i])}gs[i].push(...u.members);placed.set(u,i);for(const k of ["m","f","u"])counts[i][k]+=tally[k];if(walk(at+1))return true;gs[i].length-=u.members.length;placed.delete(u);for(const k of ["m","f","u"])counts[i][k]-=tally[k];if(stopped)return false}
  return false;
 }
 walk(0);
 if(!best)return {groups:null,reason:stopped?"探索上限内で条件を満たす班分けが見つかりませんでした。条件または人数を見直してください。":"指定の人数と条件を同時に満たす班分けがありません。条件または人数を見直してください。",limited:stopped};
 if(ruleViolations(best,active).length||best.some((g,i)=>g.length!==sizes[i])||new Set(best.flat()).size!==people.length)throw Error("条件付き班分けの整合性を確認できませんでした。");
 return {groups:best,repeat:bestRepeat,limited:stopped};
}

function assignRoles(groups,labels,random=Math.random){const unique=[...new Set(labels.filter(Boolean))],assignments=new Map();for(const group of groups){const shuffled=group.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}unique.slice(0,shuffled.length).forEach((label,i)=>assignments.set(shuffled[i],label))}return assignments}

function groupRows(groups,names,{layout="wide",gender=false,roles=new Map(),includeRoles=false}={}){const gval=p=>p.gender==="m"?"男":p.gender==="f"?"女":"",extra=p=>[...(gender?[gval(p)]:[]),...(includeRoles?[roles.get(p)||""]:[])],extras=[...(gender?["性別"]:[]),...(includeRoles?["役割"]:[])];if(layout==="tall")return [["グループ","番号","名前",...extras],...groups.flatMap((g,i)=>g.map((p,j)=>[names[i],j+1,p.name,...extra(p)]))];return [names.flatMap(n=>[n,...extras]),...Array.from({length:Math.max(0,...groups.map(g=>g.length))},(_,j)=>groups.flatMap(g=>g[j]?[g[j].name,...extra(g[j])]:Array(1+extras.length).fill("")))]}
function seatLayout(rows,cols,blocked=[]){
 if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<1||cols<1||rows>12||cols>12)throw Error("縦・横は1〜12の整数で指定してください。");
 const invalid=new Set(blocked);
 if([...invalid].some(i=>!Number.isInteger(i)||i<0||i>=rows*cols))throw Error("使用しない席が教室の範囲外です。");
 const slots=Array.from({length:rows*cols},(_,i)=>({i,row:Math.floor(i/cols),col:i%cols,blocked:invalid.has(i)}));
 return {rows,cols,slots,capacity:slots.filter(s=>!s.blocked).length};
}

function seatZoneAllowed(slot,rows,zone){
 if(zone==="front")return slot.row<Math.max(1,Math.ceil(rows/3));
 if(zone==="back")return slot.row>=rows-Math.max(1,Math.ceil(rows/3));
 return zone===undefined||zone===null||zone==="any";
}

function validateSeats(people,layout,seats,{fixed=new Map(),zones=new Map()}={}){
 if(!Array.isArray(seats)||seats.length!==layout.slots.length)return false;
 const active=new Set(people),used=new Set();
 for(const slot of layout.slots){const p=seats[slot.i];if(p==null)continue;if(slot.blocked||!active.has(p)||used.has(p)||!seatZoneAllowed(slot,layout.rows,zones.get(p))||(fixed.has(p)&&fixed.get(p)!==slot.i))return false;used.add(p)}
 return used.size===people.length;
}

function makeSeats(people,layout,{fixed=new Map(),zones=new Map(),order="random",groups=[],random=Math.random}={}){
 const active=new Set(people);
 if(!people.length)return {seats:null,reason:"出席者を登録してください。"};
 if(active.size!==people.length)return {seats:null,reason:"名簿の識別情報が重複しています。"};
 if(layout.capacity<people.length)return {seats:null,reason:"座席が足りません。"+(people.length-layout.capacity)+"席以上追加してください。"};
 const seats=layout.slots.map(()=>null),locked=new Set();
 const fail=reason=>({seats:null,reason});
 for(const [p,i] of fixed){
  if(!active.has(p))continue;
  const slot=layout.slots[i];
  if(!Number.isInteger(i)||!slot||slot.blocked)return fail("固定席が使用できません。固定席または教室設定を見直してください。");
  if(seats[i])return fail("同じ席に複数の児童が固定されています。");
  if(!seatZoneAllowed(slot,layout.rows,zones.get(p)))return fail("固定席と前方・後方の指定が矛盾しています。");
  seats[i]=p;locked.add(i);
 }
 const shuffle=arr=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 let ordered=people.slice();
 if(order==="random")ordered=shuffle(ordered);
 if(order==="group"){
  const members=groups.flat();if(members.length!==people.length||new Set(members).size!==people.length||members.some(p=>!active.has(p)))return fail("先に現在の出席者で班分けを生成してください。");
  ordered=members.slice();
 }
 const available=layout.slots.filter(s=>!s.blocked&&!locked.has(s.i));
 // Seat order is classroom row-major; group mode uses a serpentine path.
 const path=order==="group"?available.slice().sort((a,b)=>a.row-b.row||(a.row%2?b.col-a.col:a.col-b.col)):order==="random"?shuffle(available):available;
 const freePeople=ordered.filter(p=>!fixed.has(p));
 const rank=new Map(ordered.map((p,i)=>[p,i]));
 const restricted=freePeople.filter(p=>zones.has(p)&&zones.get(p)!=="any");
 const candidates=new Map(restricted.map(p=>[p,path.filter(s=>seatZoneAllowed(s,layout.rows,zones.get(p))).map(s=>s.i)]));
 restricted.sort((a,b)=>candidates.get(a).length-candidates.get(b).length||rank.get(a)-rank.get(b));
 // Augmenting-path matching finds a feasible assignment for all restricted pupils.
 function match(p,seen){for(const i of candidates.get(p)){if(seen.has(i))continue;seen.add(i);if(!seats[i]||match(seats[i],seen)){seats[i]=p;return true}}return false}
 for(const p of restricted)if(!match(p,new Set()))return fail("前方・後方に必要な席数を確保できません。固定席・使用しない席・位置指定を見直してください。");
 const empty=path.filter(s=>!seats[s.i]);
 freePeople.filter(p=>!candidates.has(p)).forEach((p,j)=>{seats[empty[j].i]=p});
 if(!validateSeats(people,layout,seats,{fixed,zones}))return fail("座席表の整合性を確認できませんでした。");
 return {seats};
}

function swapSeats(people,layout,seats,a,b,options={}){
 if(!Number.isInteger(a)||!Number.isInteger(b)||!layout.slots[a]||!layout.slots[b]||layout.slots[a].blocked||layout.slots[b].blocked)return null;
 const result=seats.slice();[result[a],result[b]]=[result[b],result[a]];
 return validateSeats(people,layout,result,options)?result:null;
}

function seatRows(layout,seats){return [["黒板側",...Array.from({length:layout.cols},(_,i)=>"列"+(i+1))],...Array.from({length:layout.rows},(_,r)=>["行"+(r+1),...Array.from({length:layout.cols},(_,c)=>{const i=r*layout.cols+c;return layout.slots[i].blocked?"使用しない":seats[i]?.name||""})])]}
function normalizeDutyTasks(tasks){
 if(!Array.isArray(tasks)||!tasks.length||tasks.length>12)throw Error("担当を1〜12種類設定してください。");
 const names=new Set();
 return tasks.map(t=>{const label=String(t.label??"").trim(),count=Number(t.count);if(!label||label.length>40||names.has(label))throw Error("担当名は40文字以内で重複なく入力してください。");if(!Number.isInteger(count)||count<1||count>50)throw Error("担当人数は1〜50の整数で指定してください。");names.add(label);return {label,count}});
}

function dutyCounts(people,history,category){
 const counts=new Map(people.map(p=>[p,{total:0,byRole:new Map(),last:false}]));
 const rounds=history.filter(r=>r.category===category);
 for(let i=0;i<rounds.length;i++)for(const a of rounds[i].assignments){
  const c=counts.get(a.person);if(!c)continue;c.total++;c.byRole.set(a.task,(c.byRole.get(a.task)||0)+1);if(i===rounds.length-1)c.last=true;
 }
 return counts;
}

function dutyPools(people,groups,scope){
 const active=new Set(people);
 if(active.size!==people.length||!people.length)throw Error("出席者を登録してください。");
 if(scope==="class")return [people.slice()];
 if(scope!=="groups")throw Error("割り当て範囲を確認してください。");
 const flat=groups.flat();if(!groups.length||groups.some(g=>!g.length)||flat.length!==people.length||new Set(flat).size!==people.length||flat.some(p=>!active.has(p)))throw Error("先に現在の出席者で班分けを生成してください。");
 return groups.map(g=>g.slice());
}

function allocateDuties(people,tasks,{groups=[],scope="class",history=[],category="daily",random=Math.random}={}){
 const normalized=normalizeDutyTasks(tasks),pools=dutyPools(people,groups,scope),required=normalized.reduce((n,t)=>n+t.count,0);
 for(let i=0;i<pools.length;i++)if(pools[i].length<required)return {assignments:null,reason:(scope==="groups"?(i+1)+"班":"出席者全体")+"は"+pools[i].length+"人ですが、担当には"+required+"人必要です。担当人数を調整してください。"};
 const counts=dutyCounts(people,history,category),assignments=[];
 for(let pool=0;pool<pools.length;pool++){
  const available=pools[pool].slice();
  for(const task of normalized)for(let slot=0;slot<task.count;slot++){
   let best=[],score=null;
   for(const p of available){const c=counts.get(p),v=[c.total,c.byRole.get(task.label)||0,c.last?1:0];let cmp=score===null?-1:0;if(score)for(let k=0;k<v.length;k++){if(v[k]!==score[k]){cmp=v[k]-score[k];break}}
    if(cmp<0){score=v;best=[p]}else if(cmp===0)best.push(p);
   }
   const person=best[Math.min(best.length-1,Math.max(0,Math.floor(random()*best.length)))];available.splice(available.indexOf(person),1);
   assignments.push({person,task:task.label,pool});
  }
 }
 return {assignments};
}

function validateDutyAssignments(people,tasks,assignments,{groups=[],scope="class"}={}){
 try{const normalized=normalizeDutyTasks(tasks),pools=dutyPools(people,groups,scope),required=normalized.reduce((n,t)=>n+t.count,0);
 if(!Array.isArray(assignments)||assignments.length!==required*pools.length||new Set(assignments.map(a=>a.person)).size!==assignments.length)return false;
 const expected=new Map(normalized.map(t=>[t.label,t.count]));
 for(const a of assignments)if(!Number.isInteger(a.pool)||!pools[a.pool]?.includes(a.person)||!expected.has(a.task))return false;
 for(let i=0;i<pools.length;i++)for(const [task,count] of expected)if(assignments.filter(a=>a.pool===i&&a.task===task).length!==count)return false;
 return true;
 }catch{return false}
}

function dutyRows(assignments,poolNames){return [["範囲","担当","名前"],...assignments.map(a=>[poolNames[a.pool]||"",a.task,a.person.name])]}
function normalizeCleaningPlaces(places){
 if(!Array.isArray(places)||!places.length||places.length>12)throw Error("清掃場所は1〜12種類にしてください。");
 const keys=new Set(),labels=new Set();
 return places.map(p=>{const id=String(p.id??""),label=String(p.label??"").trim(),teams=Number(p.teams);if(!id||keys.has(id)||!label||label.length>40||labels.has(label))throw Error("場所名は40文字以内で重複なく設定してください。");if(!Number.isInteger(teams)||teams<1||teams>60)throw Error("担当班数は1〜60の整数にしてください。");keys.add(id);labels.add(label);return {id,label,teams}});
}

function cleaningTeams(teams){
 if(!Array.isArray(teams)||!teams.length||teams.length>60)throw Error("清掃班を1〜60班設定してください。");
 const ids=new Set(),members=new Set();
 for(const t of teams){if(typeof t.id!=="string"||!t.id||ids.has(t.id)||!Array.isArray(t.members)||!t.members.length)throw Error("清掃班の構成を確認してください。");ids.add(t.id);for(const p of t.members){if(members.has(p))throw Error("清掃班のメンバーが重複しています。");members.add(p)}}
 return teams;
}

function cleaningCounts(teams,places,history){
 const counts=new Map(teams.map(t=>[t.id,{total:0,places:new Map(places.map(p=>[p.id,0])),last:null}]));
 for(const week of history)for(const a of week.assignments){const c=counts.get(a.teamId);if(!c)continue;c.total++;if(c.places.has(a.placeId))c.places.set(a.placeId,c.places.get(a.placeId)+1);c.last=a.placeId}
 return counts;
}

function minCostMatching(cost){
 const n=cost.length;if(!n||cost.some(r=>r.length!==n||r.some(x=>!Number.isFinite(x))))throw Error("割り当ての費用表が不正です。");
 const u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
 for(let i=1;i<=n;i++){
  p[0]=i;let j0=0;const minv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
  do{used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=n;j++)if(!used[j]){const cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0}if(minv[j]<delta){delta=minv[j];j1=j}}
   for(let j=0;j<=n;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta}else minv[j]-=delta;
   j0=j1;
  }while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1}while(j0);
 }
 const result=Array(n);for(let j=1;j<=n;j++)result[p[j]-1]=j-1;return result;
}

function validateCleaningWeeks(teams,places,weeks){
 try{cleaningTeams(teams);const normalized=normalizeCleaningPlaces(places),capacities=new Map(normalized.map(p=>[p.id,p.teams])),teamIds=new Set(teams.map(t=>t.id));
 if(!Array.isArray(weeks)||!weeks.length||weeks.length>12||normalized.reduce((s,p)=>s+p.teams,0)!==teams.length)return false;
 for(const week of weeks){if(!Array.isArray(week.assignments)||week.assignments.length!==teams.length)return false;const used=new Set(),count=new Map();
  for(const a of week.assignments){if(!teamIds.has(a.teamId)||used.has(a.teamId)||!capacities.has(a.placeId))return false;used.add(a.teamId);count.set(a.placeId,(count.get(a.placeId)||0)+1)}
  if(normalized.some(p=>count.get(p.id)!==p.teams))return false;
 }
 return true;
 }catch{return false}
}

function cleaningPlan(teams,places,{weeks=1,history=[],random=Math.random}={}){
 cleaningTeams(teams);const normalized=normalizeCleaningPlaces(places),total=normalized.reduce((s,p)=>s+p.teams,0);
 if(total!==teams.length)return {weeks:null,reason:"清掃班は"+teams.length+"班、場所の担当枠は"+total+"班分です。合計が一致するよう調整してください。"};
 if(!Number.isInteger(weeks)||weeks<1||weeks>12)throw Error("計画は1〜12週で指定してください。");
 if(history.length+weeks>100)return {weeks:null,reason:"確定履歴は最大100週です。計画週数または履歴を見直してください。"};
 const counts=cleaningCounts(teams,normalized,history),slots=normalized.flatMap(p=>Array(p.teams).fill(p)),out=[];
 for(let w=0;w<weeks;w++){
  // Balance visit counts relative to capacity. Avoid consecutive same-place assignments on equal cost.
  const costs=teams.map(t=>slots.map(place=>{const c=counts.get(t.id),visits=c.places.get(place.id)||0;return Math.round(100000*visits/place.teams)*100+(c.last===place.id?100:0)+Math.floor(Math.max(0,Math.min(.999999,random()))*10)}));
  const match=minCostMatching(costs),assignments=teams.map((t,i)=>({teamId:t.id,placeId:slots[match[i]].id}));
  out.push({assignments});
  for(const a of assignments){const c=counts.get(a.teamId);c.total++;c.places.set(a.placeId,(c.places.get(a.placeId)||0)+1);c.last=a.placeId}
 }
 if(!validateCleaningWeeks(teams,normalized,out))throw Error("清掃ローテーションの整合性を確認できませんでした。");
 return {weeks:out};
}

function cleaningRows(teams,places,weeks,start=1){
 const placeNames=new Map(places.map(p=>[p.id,p.label]));
 return [["清掃班",...weeks.map((_,i)=>"第"+(start+i)+"週")],...teams.map(t=>[t.label,...weeks.map(w=>placeNames.get(w.assignments.find(a=>a.teamId===t.id)?.placeId)||"")])];
}
if(typeof module==='object'&&module.exports)module.exports={planSizes,allocate,genderValue,rosterRows,parseDelimited,escapeHtml,csvCell,alphaNumber,activeRoster,activeRules,ruleViolations,repeatPairs,constrainedAllocate,assignRoles,groupRows,seatLayout,seatZoneAllowed,validateSeats,makeSeats,swapSeats,seatRows,normalizeDutyTasks,dutyCounts,dutyPools,allocateDuties,validateDutyAssignments,dutyRows,normalizeCleaningPlaces,cleaningTeams,cleaningCounts,minCostMatching,validateCleaningWeeks,cleaningPlan,cleaningRows};
