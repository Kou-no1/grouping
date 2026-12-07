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
if(typeof module==='object'&&module.exports)module.exports={planSizes,allocate,genderValue,rosterRows,parseDelimited,escapeHtml,csvCell,alphaNumber};
