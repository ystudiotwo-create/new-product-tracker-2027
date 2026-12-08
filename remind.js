/* Reminder rules, shared by the site (「今天會寄出的提醒」 preview) and the daily email function,
   which downloads this file at send time — so changing a rule here changes both.
   Pure: data in, one group of items per person out. No DOM, no network. */
(function(root){
"use strict";
const DAY=864e5;
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
const som=s=>{const [y,m]=s.split('-').map(Number);return new Date(y,m-1,1);};
const eom=s=>{const [y,m]=s.split('-').map(Number);return new Date(y,m,0);};
const days=(a,b)=>Math.round((b-a)/DAY);
const md=d=>(d.getMonth()+1)+'/'+d.getDate();
const tStart=t=>som(t.start);
const tEnd=t=>t.due?pd(t.due):eom(t.end);
const prog=t=>{if(t.locked)return 100;const c=t.checklist||[];return c.length?Math.round(c.filter(x=>x.done).length/c.length*100):0;};
function workdays(fromTs,to){let d=new Date(fromTs);d.setHours(0,0,0,0);let n=0;while(d<to){d.setDate(d.getDate()+1);const w=d.getDay();if(w!==0&&w!==6&&d<=to)n++;}return n;}
const DEF={offsets:[7,3,0],overdueDaily:true,escalateDays:3,ccPM:true,decisionDays:3,weeklyDigest:true};
const KIND_ORDER={over:0,block:1,due:2,cc:3,week:4};

/* D = {tasks:[{id,...}], products:[{id,...}], people:{id:{name,dept,email,pm,order}}, claims:{uid:personId}, settings:{...}}
   todayIso = 'YYYY-MM-DD' (Taiwan date) */
function build(D,todayIso){
  const set={...DEF,...(D.settings||{})};const td=pd(todayIso);
  const mem=Object.entries(D.people||{}).map(([id,m])=>({id,...m})).sort((a,b)=>(a.order||0)-(b.order||0));
  const matchL=(p,l)=>l==='全公司'||p.dept===l||(l==='產品PM'&&!!p.pm);
  const byDept=l=>mem.filter(m=>matchL(m,l));
  const person=id=>mem.find(m=>m.id===id)||null;
  const pname=id=>person(id)?.name||'未指定';
  const pms=byDept('產品PM'),boss=byDept('老闆');
  const not=(list,ex)=>list.filter(x=>!ex.some(y=>y.id===x.id));
  const out={};
  const add=(list,label,txt,kind,ref)=>list.forEach(m=>{if(!m)return;(out[m.id]=out[m.id]||{m,items:[]}).items.push({label,txt,kind,ref});});

  /* annual new-product plan: tasks */
  const tasks=(D.tasks||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0));
  for(const t of tasks){
    if(t.locked)continue;const label=t.sub,ref={task:t.id};
    if(t.review){const w=t.reviewAt?workdays(t.reviewAt,td):0;if(w>=set.decisionDays)add(boss,label,`已等待你決策 ${w} 個工作天（時限 ${set.decisionDays} 天）`,'over',ref);continue;}
    const r=t.lead&&person(t.lead)?[person(t.lead)]:mem.filter(m=>(t.owners||[]).some(l=>matchL(m,l)));
    if(t.blocked)add(byDept(t.blocked.waitingOn),label,`有人在等你：${t.blocked.reason}`,'block',ref);
    if(prog(t)===100)continue;
    const d=days(td,tEnd(t));
    if(d>=0&&set.offsets.includes(d)){add(r,label,d===0?'今天截止':`${d} 天後截止（${md(tEnd(t))}）`,'due',ref);if(set.ccPM&&d<=3)add(not(pms,r),label,`副本：${d===0?'今天':d+' 天後'}截止，主責 ${pname(t.lead)}`,'cc',ref);}
    if(d<0&&set.overdueDaily){add(r,label,`已逾期 ${-d} 天`,'over',ref);if(-d>=set.escalateDays)add(not(boss,r),label,`逾期 ${-d} 天，主責 ${pname(t.lead)}`,'over',ref);}
    if(td>=tStart(t))(t.checklist||[]).forEach(c=>{if(c.done||!c.due)return;const dd=days(td,pd(c.due));if(dd<0)add(r,label,`檢查項目「${c.t}」已逾期 ${-dd} 天`,'over',ref);else if(set.offsets.includes(dd))add(r,label,`檢查項目「${c.t}」${dd===0?'今天':dd+' 天後'}到期`,'due',ref);});
  }

  /* dated projects (內部專案 / 外部設計案 / 企禮): lead + members; paused and stopped projects stay quiet */
  const live=p=>p.type&&p.type!=='internal'&&!p.dropped&&!p.paused;
  const stagesOf=p=>(p.stages||[]).filter(x=>x.v!=='skip'&&x.start&&x.end);
  const who=p=>{const ids=[p.lead,...(p.members||[])].filter(Boolean);let l=ids.map(person).filter(Boolean);
    if(!l.length&&p.by&&D.claims&&D.claims[p.by])l=[person(D.claims[p.by])].filter(Boolean);return l.filter((m,i)=>l.indexOf(m)===i);};
  for(const p of (D.products||[]).filter(live)){
    const st=stagesOf(p);if(!st.length||st.every(x=>x.v==='done'))continue;
    const r=who(p),label=p.name,ref={proj:p.id};
    for(const x of st){
      if(x.v==='done')continue;const e=pd(x.end),d=days(td,e);
      if(d>=0&&set.offsets.includes(d))add(r,label,`階段「${x.n}」${d===0?'今天截止':d+' 天後截止（'+md(e)+'）'}`,'due',ref);
      if(d<0&&set.overdueDaily){add(r,label,`階段「${x.n}」已逾期 ${-d} 天`,'over',ref);if(-d>=set.escalateDays)add(not(boss,r),label,`階段「${x.n}」逾期 ${-d} 天，主責 ${pname(p.lead)}`,'over',ref);}
    }
  }

  /* Monday: what is running this week, for everyone */
  if(set.weeklyDigest&&td.getDay()===1){
    const we=new Date(td);we.setDate(td.getDate()+6);
    for(const m of mem){
      tasks.forEach(t=>{if(t.locked||prog(t)===100)return;const mine=t.lead?t.lead===m.id:(t.owners||[]).some(l=>matchL(m,l));
        if(mine&&tStart(t)<=we&&tEnd(t)>=td)add([m],t.sub,`本週進行中，截止 ${md(tEnd(t))}（完成 ${prog(t)}%）`,'week',{task:t.id});});
      (D.products||[]).filter(live).forEach(p=>{if(!who(p).some(x=>x.id===m.id))return;
        stagesOf(p).forEach(x=>{if(x.v==='done')return;const s=pd(x.start),e=pd(x.end);if(s<=we&&e>=td)add([m],p.name,`本週：階段「${x.n}」${md(s)}–${md(e)}`,'week',{proj:p.id});});});
    }
  }
  return Object.values(out).map(g=>(g.items.sort((a,b)=>KIND_ORDER[a.kind]-KIND_ORDER[b.kind]),g)).sort((a,b)=>(a.m.order||0)-(b.m.order||0));
}
root.NP_REMIND={build,version:1};
})(typeof window!=='undefined'?window:globalThis);
