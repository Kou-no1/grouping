
const assert=require("node:assert/strict"),core=require("../grouping-core.js"),backup=require("../backup-core.js");
const {webcrypto}=require("node:crypto");
const fixture=()=>({schema:1,people:[{id:1,name:"架空児童",gender:null,absent:false},{id:2,name:"架空児童",gender:"f",absent:false}],group:{config:{method:"byCount",param:2,order:"seq",remainder:"distribute",min:1,balance:false,genderMode:"equal",prefix:"班",fmt:"num",avoidRepeat:true},groups:[[1],[2]],previous:[[1,2]],rules:[{a:1,b:2,kind:"apart"}],chosenRoles:["班長"],roles:[[1,"班長"],[2,"班長"]]},seat:{rows:2,cols:2,blocked:[3],fixed:[[1,0]],zones:[[1,"front"]],order:"seq",seats:[1,2,null,null]},duty:{category:"daily",scope:"class",tasks:[{label:"日直",count:1}],history:[{category:"daily",poolNames:["学級全体"],assignments:[{person:1,task:"日直",pool:0}]}],current:{category:"daily",poolNames:["学級全体"],assignments:[{person:1,task:"日直",pool:0}],tasks:[{label:"日直",count:1}]}},clean:{teams:[{id:"t1",label:"1班",members:[1]},{id:"t2",label:"2班",members:[2]}],places:[{id:"p1",label:"教室",teams:1},{id:"p2",label:"廊下",teams:1}],weeks:1,history:[{batch:1,assignments:[{teamId:"t1",placeId:"p1"},{teamId:"t2",placeId:"p2"}]}],current:{start:1,places:[{id:"p1",label:"教室",teams:1},{id:"p2",label:"廊下",teams:1}],weeks:[{assignments:[{teamId:"t1",placeId:"p1"},{teamId:"t2",placeId:"p2"}]}]}}});
function snapshotChecks(){
 let n=0;const ok=(v,m)=>{assert.ok(v,m);n++},data=fixture(),x=backup.decodeGroupingSnapshot(data,core);
 ok(x.people[0]!==x.people[1]&&x.people[0].name===x.people[1].name,"same name preserved");
 ok(x.group.groups[0][0]===x.people[0]&&x.group.rules[0].a===x.people[0]&&x.group.roles.get(x.people[0])==="班長","group identity");
 ok(x.seat.fixed.get(x.people[0])===0&&x.seat.seats[0]===x.people[0],"seat identity");
 ok(x.duty.confirmed&&x.duty.history[0].assignments[0].person===x.people[0],"duty history identity");
 ok(x.clean.confirmed&&x.clean.teams[0].members[0]===x.people[0],"clean history identity");
 const edits=[s=>s.schema=2,s=>s.people[1].id=1,s=>s.people[0].absent=true,s=>s.group.groups=[[1],[1]],s=>s.group.rules[0].b=99,s=>s.group.rules[0].kind="same",s=>s.group.roles=[[1,"未知"]],s=>s.seat.seats=[2,1,null,null],s=>s.seat.blocked=[0],s=>s.duty.current.assignments[0].person=2,s=>s.duty.history[0].assignments[0].person=99,s=>s.clean.teams[1].members=[1],s=>s.clean.history[0].assignments[0].placeId="bad",s=>s.clean.current.start=2,s=>s.clean.current.weeks[0].assignments[0].placeId="p2",s=>s.group.config.param=0];
 for(const edit of edits){const bad=fixture();edit(bad);let rejected=false;try{backup.decodeGroupingSnapshot(bad,core)}catch{rejected=true}ok(rejected,"reject invalid snapshot")}
 const blank=fixture();blank.group.groups=[];blank.group.roles=[];blank.seat.seats=null;blank.duty.current=null;blank.clean.current=null;ok(!backup.decodeGroupingSnapshot(blank,core).duty.confirmed,"no current draft");
 return n
}
async function cryptoChecks(){
 const password="test-long-password-123",data=fixture(),a=await backup.encryptGroupingBackup(data,password,webcrypto),b=await backup.encryptGroupingBackup(data,password,webcrypto);
 assert.notEqual(a,b);assert.ok(!a.includes("架空児童"));assert.deepEqual(await backup.decryptGroupingBackup(a,password,webcrypto),data);
 await assert.rejects(()=>backup.decryptGroupingBackup(a,"wrong-long-password",webcrypto));
 const e=JSON.parse(a);e.data=(e.data[0]==="A"?"B":"A")+e.data.slice(1);await assert.rejects(()=>backup.decryptGroupingBackup(JSON.stringify(e),password,webcrypto));
 e.version=999;await assert.rejects(()=>backup.decryptGroupingBackup(JSON.stringify(e),password,webcrypto));
 await assert.rejects(()=>backup.encryptGroupingBackup(data,"short",webcrypto));
 console.log("Crypto checks: 7");
}
if(require.main===module){console.log("Snapshot checks:",snapshotChecks());cryptoChecks().catch(e=>{console.error(e);process.exitCode=1})}
module.exports={fixture,snapshotChecks,cryptoChecks};
