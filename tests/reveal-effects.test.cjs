const assert=require("node:assert/strict");
const {REVEAL_MODES,revealProfile}=require("../reveal-effects.js");
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
ok(Object.keys(REVEAL_MODES).length===5,"five modes");
for(const mode of Object.keys(REVEAL_MODES)){
 const base=revealProfile(mode);ok(base.key===mode&&base.sound===null,"sound opt-in");
 ok(base.ms>=0&&base.ms<=1500&&base.confetti<=240&&base.finale<=240,"bounded effects");
 for(const flags of [{quiet:true,sound:true},{reduced:true,sound:true}]){
  const p=revealProfile(mode,flags);ok(p.still&&!p.ms&&!p.confetti&&!p.finale&&p.sound===null,"reduced motion");
 }
 const on=revealProfile(mode,{sound:true});ok(mode==="simple"?on.still&&!on.ms&&!on.sound:!!on.sound&&!on.still,"sound only expressive modes");
}
ok(revealProfile("unknown").key==="stage","unknown mode fallback");
console.log("Reveal profile checks:",checks);
