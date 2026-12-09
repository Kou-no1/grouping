const assert=require("node:assert/strict");
const {seatRevealProfile,seatRevealGroupValid,makeSeatRevealSequence,visibleSeatIndices}=require("../seat-reveal.js");
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
const roster=Array.from({length:7},(_,i)=>({name:i<2?"同姓同名":"児童"+i}));
const seats=[roster[4],null,roster[2],roster[0],null,roster[5],roster[1],roster[3],null,roster[6]],groups=[[roster[2],roster[3]],[roster[1],roster[0],roster[6]],[roster[4],roster[5]]],before=seats.slice();
for(const order of ["random","front","back","roster","group"]){
 const seq=makeSeatRevealSequence(seats,{order,cols:3,roster,groups,random:()=>.27});
 ok(seq.length===7&&new Set(seq).size===7&&seq.every(i=>!!seats[i]),"exactly occupied seats "+order);
 ok(seats.every((p,i)=>p===before[i]),"source not changed");
 for(let count=0;count<=seq.length;count++){const visible=visibleSeatIndices(seq,count);ok(visible.size===count&&seq.slice(0,count).every(i=>visible.has(i)),"prefix "+order)}
}
ok(makeSeatRevealSequence(seats,{order:"front",cols:3}).join(",")==="0,2,3,5,6,7,9","front row-major");
ok(makeSeatRevealSequence(seats,{order:"back",cols:3}).join(",")==="9,6,7,3,5,0,2","back rows");
ok(makeSeatRevealSequence(seats,{order:"roster",roster}).map(i=>seats[i]).every((p,i)=>p===roster[i]),"roster order");
ok(makeSeatRevealSequence(seats,{order:"group",groups}).map(i=>seats[i]).every((p,i)=>p===groups.flat()[i]),"group order");
ok(seatRevealGroupValid(seats,groups)&&!seatRevealGroupValid(seats,[[roster[0]]]),"group validity");
assert.throws(()=>makeSeatRevealSequence(seats,{order:"group",groups:[[roster[0]]]}));checks++;
assert.throws(()=>makeSeatRevealSequence([roster[0],roster[0]]));checks++;
for(const mode of ["stage","roulette","shuffle","festival","simple"]){const p=seatRevealProfile(mode);ok(!p.sound&&p.ms<=1300,"bounded and silent default");for(const flags of [{quiet:true,sound:true},{reduced:true,sound:true}]){const q=seatRevealProfile(mode,flags);ok(q.still&&q.ms===0&&!q.sound,"quiet overrides sound")}}
const {seatRevealCandidates,seatRevealDelay}=require("../seat-reveal.js");
const layout={slots:[{i:0,blocked:false},{i:1,blocked:false},{i:2,blocked:true},{i:3,blocked:false}]};
ok(JSON.stringify(seatRevealCandidates(layout,[0,3],1))==="[1,3]","scan includes vacant and unrevealed, excludes filled/blocked");
ok(JSON.stringify(seatRevealCandidates(layout,[0,3],2))==="[1]","scan never identifies next seat");
ok(seatRevealDelay(900)===900&&seatRevealDelay("2800")===2800&&seatRevealDelay(-1)===1700,"bounded autoplay delay");
console.log("Seat reveal checks:",checks);
