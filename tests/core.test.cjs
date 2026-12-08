const assert=require('node:assert/strict');
const {planSizes,allocate,rosterRows,parseDelimited,csvCell,escapeHtml,alphaNumber}=require('../grouping-core.js');
let checks=0;for(let n=1;n<=50;n++)for(let p=1;p<=55;p+=3)for(const method of ['bySize','byCount'])for(const mode of ['distribute','new-group','min-size']){const sizes=planSizes(n,method,p,mode,3).sizes;assert.ok(sizes.every(x=>x>0));assert.equal(sizes.reduce((a,b)=>a+b,0),n);const people=Array.from({length:n},(_,i)=>({name:'児童'+i,gender:['m','f',null][i%3]}));for(const balance of [false,true]){const g=allocate(people,sizes,{balance,mode:'ratio'});assert.deepEqual(g.map(x=>x.length),sizes);assert.equal(new Set(g.flat()).size,n);assert.ok(g.flat().every(x=>people.includes(x)));checks++}}
assert.deepEqual(planSizes(34,'bySize',5,'new-group').sizes,[5,5,5,5,5,5,4]);
assert.deepEqual(planSizes(34,'byCount',5,'new-group').sizes,[6,6,6,6,6,4]);
assert.equal(rosterRows(parseDelimited('氏名,性別\r\n"山田,太郎",男\r\n同姓同名,女\r\n同姓同名,女')).length,3);
assert.equal(rosterRows([['先頭'],['次']],true)[0].name,'先頭');
assert.equal(csvCell(' =1+1'),'"\' =1+1"');assert.equal(escapeHtml('<img>'),'&lt;img&gt;');assert.equal(alphaNumber(26),'AA');assert.throws(()=>planSizes(10,'bySize',0,'distribute'));assert.throws(()=>parseDelimited('"未閉鎖'));
console.log('Passed '+checks+' allocation scenarios and edge assertions');

// v2.1 extension regression
const {activeRoster,activeRules,ruleViolations,repeatPairs,constrainedAllocate,assignRoles,groupRows}=require('../grouping-core.js');
function runExtensionTests(assert){
 let cases=0,success=0,rejected=0,checks=0;const ok=(v,m)=>{assert(v,m);checks++};
 const people=Array.from({length:34},(_,i)=>({name:i===1?"児童0":"児童"+i,gender:["m","f",null][i%3]})),[a,b,c,d,e,f]=people;
 const rules=[{kind:"same",a,b},{kind:"same",a:b,b:c},{kind:"apart",a:c,b:d},{kind:"apart",a:e,b:f}];
 for(const n of [6,7,11,17,34])for(const param of [2,3,4,5,7,20])for(const method of ["byCount","bySize"])for(const rem of ["distribute","new-group","min-size"])for(const balance of [false,true]){
  const p=people.slice(0,n),sizes=planSizes(n,method,param,rem).sizes,out=constrainedAllocate(p,sizes,{rules,balance,budget:1000});cases++;
  if(out.groups){success++;ok(out.groups.every((g,i)=>g.length===sizes[i]),"sizes");ok(new Set(out.groups.flat()).size===n&&out.groups.flat().every(q=>p.includes(q)),"membership");ok(ruleViolations(out.groups,rules).length===0,"hard constraints")}else{rejected++;ok(!!out.reason,"safe rejection")}
 }
 ok(!constrainedAllocate(people,[17,17],{rules:[...rules,{kind:"apart",a,b:c}]}).groups,"transitive conflict");
 const out=constrainedAllocate(people.slice(0,8),[4,4],{rules});ok(out.groups&&ruleViolations(out.groups,rules).length===0,"transitive valid");
 ok(!constrainedAllocate(people.slice(0,6),[3,3],{rules}).groups,"capacity contradiction");
 b.absent=true;const present=activeRoster(people);ok(!present.includes(b)&&activeRules(present,rules).length===2,"absence pauses");const no=constrainedAllocate(present,planSizes(present.length,"bySize",5,"distribute").sizes,{rules});ok(no.groups.flat().length===33&&!no.groups.flat().includes(b),"exclude");b.absent=false;
 const prev=[[a,b],[c,d]],newer=constrainedAllocate([a,b,c,d],[2,2],{previous:prev,avoidRepeat:true});ok(newer.groups&&repeatPairs(newer.groups,prev)===0,"repeat avoidance");
 const assigned=assignRoles([[a,b],[c]],["班長","記録","記録","発表"],()=>.5);ok(assigned.size===3&&assigned.get(a)!==assigned.get(b)&&assigned.get(c)==="班長","role uniqueness");
 ok(groupRows([[a,b],[c]],["1班","2班"],{layout:"wide",roles:assigned,includeRoles:true}).every(r=>r.length===4),"wide roles");
 ok(groupRows([[a,b],[c]],["1班","2班"],{layout:"tall",gender:false,roles:assigned,includeRoles:false}).every(r=>r.length===3),"no roles or gender");
 ok(!constrainedAllocate([a,b,c,d],[2,2],{rules:[{kind:"same",a,b:c},{kind:"apart",a,b:c}]}).groups,"direct conflict");
 ok(constrainedAllocate([a,b,c,d],[2,2],{rules:[{kind:"apart",a,b}],budget:0}).limited,"safe budget");
 return {cases,success,rejected,checks};
}
console.log('Extension:',runExtensionTests(assert.ok));

// v2.2 seat assignment regression
const {seatLayout,seatZoneAllowed,validateSeats,makeSeats,swapSeats,seatRows}=require('../grouping-core.js');
function seatRegression(assert){
 let cases=0,passed=0,rejected=0,checks=0;function ok(v,m){assert(v,m);checks++}
 const people=Array.from({length:42},(_,i)=>({name:i===1?"同姓同名":i===0?"同姓同名":"児童"+i}));
 for(const rows of [1,2,3,4,5,6,8,12])for(const cols of [1,3,6,9])for(const n of [1,5,15,32,42]){
  const blocked=rows*cols>1?[rows*cols-1]:[],layout=seatLayout(rows,cols,blocked),p=people.slice(0,n);
  for(const order of ["seq","random","group"]){const fixed=new Map(n>1?[[p[0],0]]:[]),zones=new Map(n>2?[[p[1],"front"],[p[2],"back"]]:[]),groups=[p.slice(0,Math.ceil(p.length/2)),p.slice(Math.ceil(p.length/2))];const result=makeSeats(p,layout,{fixed,zones,order,groups,random:()=>.37});cases++;if(result.seats){passed++;ok(validateSeats(p,layout,result.seats,{fixed,zones}),"validate");ok(new Set(result.seats.filter(Boolean)).size===n,"once");ok(blocked.every(i=>!result.seats[i]),"blocked");ok(seatRows(layout,result.seats).every(r=>r.length===cols+1),"export shape")}else{rejected++;ok(!!result.reason,"reason")}}
 }
 const p=people.slice(0,5),l=seatLayout(3,3,[8]),fixed=new Map([[p[0],0]]),zones=new Map([[p[1],"front"],[p[2],"back"]]),opts={fixed,zones,order:"seq"},s=makeSeats(p,l,opts).seats;ok(!!s,"specific success");ok(swapSeats(p,l,s,0,1,opts)===null,"fixed swap");ok(swapSeats(p,l,s,0,8,opts)===null,"blocked swap");ok(swapSeats(p,l,s,s.indexOf(p[1]),s.indexOf(p[2]),opts)===null,"zone swap");ok(!!swapSeats(p,l,s,s.indexOf(p[3]),s.indexOf(p[4]),opts),"valid swap");ok(!makeSeats(p,l,{fixed:new Map([[p[0],0],[p[1],0]])}).seats,"fixed conflict");ok(!makeSeats(p,l,{fixed:new Map([[p[0],8]])}).seats,"blocked fixed");ok(!makeSeats(p,l,{fixed:new Map([[p[0],0]]),zones:new Map([[p[0],"back"]])}).seats,"zone fixed conflict");ok(!!makeSeats(p.slice(1),l,{fixed:new Map([[p[0],8]])}).seats,"absent fixed ignored");ok(!makeSeats(p,l,{order:"group",groups:[]}).seats,"stale groups");
 const impossible=makeSeats(p,seatLayout(3,2),{zones:new Map(p.map(q=>[q,"front"]))});ok(!impossible.seats,"front capacity");ok(!validateSeats(p,l,s.map((v,i)=>i===0?p[1]:v),opts),"duplicate");
 return {cases,passed,rejected,checks};
}
console.log('Seats:',seatRegression(assert.ok));

// v2.3 duty rotation
const {normalizeDutyTasks,dutyCounts,dutyPools,allocateDuties,validateDutyAssignments,dutyRows}=require('../grouping-core.js');
function dutyRegression(assert){
 let cases=0,success=0,rejected=0,checks=0;const ok=(v,m)=>{assert(v,m);checks++};
 const all=Array.from({length:50},(_,i)=>({name:i<2?"同姓同名":"児童"+i,absent:false}));
 for(const n of [1,2,3,5,7,11,20,34,50])for(const slots of [1,2,3,5])for(const scope of ["class","groups"])for(const absent of [false,true]){
  const p=all.slice(0,n);if(absent)p[0].absent=true;
  const people=activeRoster(p),groups=people.length>1?[people.slice(0,Math.ceil(people.length/2)),people.slice(Math.ceil(people.length/2))]:people.length?[people]:[];
  const tasks=[{label:"日直",count:slots}],opts={groups,scope,random:()=>.31};cases++;
  try{const result=allocateDuties(people,tasks,opts);if(result.assignments){success++;ok(validateDutyAssignments(people,tasks,result.assignments,opts),"valid allocation");ok(result.assignments.every(a=>!a.person.absent),"absent excluded");ok(new Set(result.assignments.map(a=>a.person)).size===result.assignments.length,"once per round");ok(dutyRows(result.assignments,["全体","2班"]).length===result.assignments.length+1,"export length")}else{rejected++;ok(!!result.reason,"capacity rejection")}}
  catch(e){if(people.length)throw e;rejected++;ok(!!e.message,"empty rejected")}
  p[0].absent=false;
 }
 const people=all.slice(0,11),tasks=[{label:"日直",count:2},{label:"配布",count:1}],history=[];
 for(let i=0;i<30;i++){const out=allocateDuties(people,tasks,{history,category:"daily",random:()=>.4});ok(validateDutyAssignments(people,tasks,out.assignments),"cycle valid");history.push({category:"daily",assignments:out.assignments});const counts=[...dutyCounts(people,history,"daily").values()].map(c=>c.total);ok(Math.max(...counts)-Math.min(...counts)<=1,"whole-class balanced total")}
 const unrelated=[...dutyCounts(people,history,"clean").values()];ok(unrelated.every(c=>c.total===0),"category independent");
 const p=people.slice(0,3);ok(!validateDutyAssignments(p,[{label:"日直",count:2}],[{person:p[0],task:"日直",pool:0},{person:p[0],task:"日直",pool:0}]),"reject duplicate");
 ok(!validateDutyAssignments(p,[{label:"日直",count:2}],[{person:p[0],task:"日直",pool:0},{person:people[4],task:"日直",pool:0}]),"reject removed");
 let errors=0;for(const t of [[],[{label:"",count:1}],[{label:"日直",count:0}],[{label:"日直",count:1},{label:"日直",count:2}]])try{normalizeDutyTasks(t)}catch{errors++}ok(errors===4,"reject bad tasks");
 try{dutyPools(p,[[p[0],p[0],p[2]]],"groups");throw Error("accepted bad groups")}catch(e){ok(e.message!=="accepted bad groups","reject stale groups")}
 return {cases,success,rejected,checks};
}
console.log('Duties:',dutyRegression(assert.ok));

// v2.4 cleaning team rotation
const {normalizeCleaningPlaces,cleaningTeams,cleaningCounts,minCostMatching,validateCleaningWeeks,cleaningPlan,cleaningRows}=require('../grouping-core.js');
function cleaningRegression(assert){
 let cases=0,success=0,rejected=0,checks=0;const ok=(v,m)=>{assert(v,m);checks++};
 const teamsFor=n=>Array.from({length:n},(_,i)=>({id:"t"+i,label:(i+1)+"班",members:[{name:"架空"+i}]}));
 for(const n of [1,2,3,4,5,6,7,8,10,12,20,60])for(const count of [1,2,3,4,6,12])for(const weeks of [1,3,6,12]){
  const teams=teamsFor(n),places=Array.from({length:count},(_,i)=>({id:"p"+i,label:"場所"+i,teams:Math.max(1,Math.floor(n/count)+(i<n%count?1:0))}));
  const result=cleaningPlan(teams,places,{weeks,random:()=>.37});cases++;
  if(result.weeks){success++;ok(result.weeks.length===weeks,"week count");ok(validateCleaningWeeks(teams,places,result.weeks),"all capacity");ok(cleaningRows(teams,places,result.weeks).every(r=>r.length===weeks+1),"export shape");ok(cleaningRows(teams,places,result.weeks).length===teams.length+1,"export teams")}
  else {rejected++;ok(!!result.reason,"safe rejection")}
 }
 for(const n of [2,3,4,5,6,8,12]){
  const teams=teamsFor(n),places=Array.from({length:n},(_,i)=>({id:"p"+i,label:"場所"+i,teams:1})),result=cleaningPlan(teams,places,{weeks:n,random:()=>.2});
  const counts=cleaningCounts(teams,places,result.weeks);ok([...counts.values()].every(c=>[...c.places.values()].every(v=>v===1)),"each team visits all locations");
  const second=cleaningPlan(teams,places,{weeks:n,history:result.weeks,random:()=>.4});ok([...cleaningCounts(teams,places,[...result.weeks,...second.weeks]).values()].every(c=>[...c.places.values()].every(v=>v===2)),"continue second cycle");
 }
 const teams=teamsFor(4),places=[{id:"a",label:"教室",teams:2},{id:"b",label:"廊下",teams:2}];const result=cleaningPlan(teams,places,{weeks:4,random:()=>.1});ok([...cleaningCounts(teams,places,result.weeks).values()].every(c=>c.places.get("a")===2&&c.places.get("b")===2),"multiple teams per place");
 ok(!validateCleaningWeeks(teams,places,[{assignments:result.weeks[0].assignments.map(a=>({...a,placeId:"a"}))}]),"reject capacity violation");
 ok(!validateCleaningWeeks(teams,places,[{assignments:result.weeks[0].assignments.map(a=>({...a,teamId:"t0"}))}]),"reject duplicate team");
 ok(!cleaningPlan(teams,places,{weeks:2,history:Array(99).fill(result.weeks[0])}).weeks,"history limit");
 let errors=0;for(const p of [[],[{id:"x",label:"",teams:1}],[{id:"x",label:"A",teams:1},{id:"y",label:"A",teams:1}],[{id:"x",label:"A",teams:0}]])try{normalizeCleaningPlaces(p)}catch{errors++}ok(errors===4,"invalid places");
 ok(JSON.stringify(minCostMatching([[10,1,4],[2,9,6],[5,3,0]]))==="[1,0,2]","minimum cost");
 return {cases,success,rejected,checks};
}
console.log('Cleaning:',cleaningRegression(assert.ok));
