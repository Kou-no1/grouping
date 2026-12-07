const assert=require('node:assert/strict');
const {planSizes,allocate,rosterRows,parseDelimited,csvCell,escapeHtml,alphaNumber}=require('../grouping-core.js');
let checks=0;for(let n=1;n<=50;n++)for(let p=1;p<=55;p+=3)for(const method of ['bySize','byCount'])for(const mode of ['distribute','new-group','min-size']){const sizes=planSizes(n,method,p,mode,3).sizes;assert.ok(sizes.every(x=>x>0));assert.equal(sizes.reduce((a,b)=>a+b,0),n);const people=Array.from({length:n},(_,i)=>({name:'児童'+i,gender:['m','f',null][i%3]}));for(const balance of [false,true]){const g=allocate(people,sizes,{balance,mode:'ratio'});assert.deepEqual(g.map(x=>x.length),sizes);assert.equal(new Set(g.flat()).size,n);assert.ok(g.flat().every(x=>people.includes(x)));checks++}}
assert.deepEqual(planSizes(34,'bySize',5,'new-group').sizes,[5,5,5,5,5,5,4]);
assert.deepEqual(planSizes(34,'byCount',5,'new-group').sizes,[6,6,6,6,6,4]);
assert.equal(rosterRows(parseDelimited('氏名,性別\r\n"山田,太郎",男\r\n同姓同名,女\r\n同姓同名,女')).length,3);
assert.equal(rosterRows([['先頭'],['次']],true)[0].name,'先頭');
assert.equal(csvCell(' =1+1'),'"\' =1+1"');assert.equal(escapeHtml('<img>'),'&lt;img&gt;');assert.equal(alphaNumber(26),'AA');assert.throws(()=>planSizes(10,'bySize',0,'distribute'));assert.throws(()=>parseDelimited('"未閉鎖'));
console.log('Passed '+checks+' allocation scenarios and edge assertions');
