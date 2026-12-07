const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const core=fs.readFileSync(path.join(__dirname,'../grouping-core.js'),'utf8');
const ui=fs.readFileSync(path.join(__dirname,'../duties-ui.js'),'utf8');
const pre=`
const fakeNodes=new Map();
function node(){return {textContent:"",value:"",checked:false,disabled:false,open:false,children:[],append(...args){this.children.push(...args)},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false}}}
const $=id=>{if(!fakeNodes.has(id))fakeNodes.set(id,node());return fakeNodes.get(id)};
const document={createElement:()=>node(),querySelectorAll:()=>[]};
let persons=Array.from({length:11},(_,i)=>({id:i+1,name:"架空"+i,absent:false})),groups=[persons.slice(0,5),persons.slice(5)];
const eligible=()=>activeRoster(persons),rosterLabel=p=>(persons.indexOf(p)+1)+" "+p.name,getGroupName=i=>i+1+"班",invalidateOutputs=()=>{},confirm=()=>true;
`;
const tests=`
let stateChecks=0;function check(v,m){assert.ok(v,m);stateChecks++}
renderDutyTasks();renderDuty();
makeDutyDraft();check(dutyState.current.assignments.length===2&&dutyState.history.length===0,"draft not saved");
makeDutyDraft();check(dutyState.history.length===0,"re-roll not saved");
discardDutyDraft();check(!dutyState.current&&dutyState.history.length===0,"discard");
makeDutyDraft();confirmDutyDraft();confirmDutyDraft();check(dutyState.history.length===1,"double confirm blocked");
check(!$("duty-print").disabled&&!$("duty-project").disabled,"confirmed exports");
const chosen=dutyState.history[0].assignments[0].person;chosen.absent=true;dutyRosterChanged();
check(dutyState.history.length===1&&dutyCounts(persons,dutyState.history,"daily").get(chosen).total===1,"absence history retained");
makeDutyDraft();check(dutyState.current.assignments.every(a=>!a.person.absent),"absence excluded");
check($("duty-project").disabled,"unconfirmed cannot project");
persons=persons.filter(p=>p!==chosen);dutyRosterChanged();check(dutyState.history.every(r=>r.assignments.every(a=>a.person!==chosen)),"removed history pruned");
undoDutyRound();check(dutyState.history.length===0&&!dutyState.current,"undo");
groups=[persons.slice(0,5),persons.slice(5)];setDutyPreset("duty");makeDutyDraft();check(dutyState.current.assignments.length===6,"each group 3 roles");
confirmDutyDraft();groups=[];dutyGroupsChanged();check(!dutyState.current&&dutyState.history.length===1,"group change invalidates current only");
setDutyPreset("daily");check(dutyCounts(persons,dutyState.history,"daily").get(persons[0]).total===0,"history separated");
makeDutyDraft();confirmDutyDraft();check(dutyState.history.length===2,"separate category confirmed");
dutyClearPrivate();check(!dutyState.current&&!dutyState.history.length&&dutyState.category==="daily","clear private state");
return stateChecks;
`;
console.log('Duty UI state checks:',new Function('assert',core+'\n'+pre+'\n'+ui+'\n'+tests)(assert));
