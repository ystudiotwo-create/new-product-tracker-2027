(function(){
"use strict";
/* ---------- constants ---------- */
const STAGES={1:'年度方向定案',2:'內部年度新品會議',3:'設計交稿',4:'新品設計確認定稿',5:'打樣確認',6:'包裝設計',7:'商品最終確認',8:'國內通路上架',9:'國際通路上架'};
const DEPTS=['老闆','產品設計','視覺設計','營管-採購','營管-倉管','行銷','業務-電商','業務-國外','業務-顧問'];
const LABELS=['產品PM'].concat(DEPTS);
const WAIT_ON=LABELS.concat(['供應商','外部廠商']);
const DEF_SET={offsets:[7,3,0],overdueDaily:true,escalateDays:3,ccPM:true,decisionDays:3,weeklyDigest:true};
const OFFSET_CHOICES=[14,7,3,1,0];
const CELL=['','active','done','issue','skip'];const CELL_L={'':'未開始',active:'進行中',done:'完成',issue:'有問題',skip:'不需要'};
const ci=t=>t.map(x=>({t:x,done:false,by:null,at:null}));
// launch is split: one month on domestic channels as a market test, then international channels
const S8_TASK={id:'s8',order:11,stage:8,sub:'國內通路上架（市場測試 1 個月）',owners:['行銷','業務-電商','業務-顧問','營管-倉管'],start:'2027-08',end:'2027-08',checklist:ci(['上架資料與商品照','國內通路鋪貨','國內通路上架','蒐集銷售數據與通路回饋','市場測試檢討（決定國際上架調整）'])};
const S9_TASK={id:'s9',order:12,stage:9,sub:'國際通路上架',owners:['業務-國外','行銷','營管-倉管'],start:'2027-09',end:'2027-09',checklist:ci(['依市場測試結果調整','國際上架資料與商品照','國際通路鋪貨','國際通路上架'])};
const TEMPLATE=[
 {id:'s1',order:1,stage:1,sub:'年度主題、商品類型、售價價格帶；其他計畫：新色、特殊專案',owners:['產品PM','老闆'],start:'2026-06',end:'2026-08',checklist:ci(['確認年度主題','確認商品類型','訂定售價價格帶','規劃新色計畫','規劃特殊專案'])},
 {id:'s2',order:2,stage:2,sub:'新品定案、時程確認',owners:['全公司'],start:'2026-09',end:'2026-10',checklist:ci(['準備新品提案資料','召開內部年度新品會議','新品定案名單','確認全年時程'])},
 {id:'s3',order:3,stage:3,sub:'設計商品交稿',owners:['產品設計'],start:'2026-11',end:'2026-12',checklist:ci(['設計初稿','內部評圖','修正設計','設計商品交稿'])},
 {id:'s4a',order:4,stage:4,sub:'新品定稿',owners:['產品PM','老闆'],start:'2027-01',end:'2027-01',checklist:ci(['定稿審查會議','確認規格與材質','老闆核准定稿'])},
 {id:'s4b',order:5,stage:4,sub:'通知打樣（年前發打樣）',owners:['營管-採購'],start:'2027-02',end:'2027-02',due:'2027-02-05',checklist:ci(['整理打樣規格','聯繫供應商報價','農曆年前發出打樣'])},
 {id:'s5a',order:6,stage:5,sub:'一次打樣（含測試及調整）',owners:['營管-採購','產品設計','產品PM'],start:'2027-03',end:'2027-03',checklist:ci(['收到一次打樣','功能與品質測試','彙整調整意見','回覆供應商'])},
 {id:'s5b',order:7,stage:5,sub:'二次打樣（含測試及調整）',owners:['營管-採購','產品設計','產品PM'],start:'2027-04',end:'2027-04',checklist:ci(['收到二次打樣','功能與品質測試','確認可量產'])},
 {id:'s6',order:8,stage:6,sub:'包裝設計（含需求確認：條碼、外包裝所需資訊）',owners:['產品PM','視覺設計'],start:'2027-03',end:'2027-04',checklist:ci(['確認包裝需求','申請條碼','彙整外包裝資訊','包裝設計稿','包裝打樣確認'])},
 {id:'s7a',order:9,stage:7,sub:'成品及包裝最終確認',owners:['產品設計','產品PM','老闆'],start:'2027-05',end:'2027-05',checklist:ci(['成品確認','包裝確認','老闆最終核准'])},
 {id:'s7b',order:10,stage:7,sub:'大貨下單（含包裝）',owners:['營管-採購'],start:'2027-06',end:'2027-07',checklist:ci(['大貨下單','包裝下單','生產進度追蹤','到貨驗收'])},
 S8_TASK,S9_TASK
];
/* project types: internal runs on the annual stage plan; the others carry their own dated stages.
   project has several kinds, each with its own suggested stages; every stage list can be trimmed or extended per project */
const PTYPES={
 internal:{l:'內部新品開發',hint:'從市場調查、設計、打樣到量產上市，耗時最長，依年度計畫約 12–16 個月。'},
 project:{l:'內部專案',hint:'包裝更新、通路陳列、新色改款等，時程比新品開發短。建立時選專案性質會帶入建議階段，用不到的可以取消勾選，名稱與工作天數都能改，完成期限會自動算好（含 3 個工作天緩衝）。',
   kinds:{
    pack:{l:'包裝更新',stages:[['k1','需求確認',4],['k2','包裝設計',10],['k3','內部確認',2],['k4','包裝打樣',7],['k5','印製生產',15],['k6','到貨上架',2]]},
    display:{l:'通路陳列',stages:[['k1','需求與場地確認',4],['k2','陳列提案',5],['k3','道具設計',5],['k4','道具製作',10],['k5','進場佈置',2],['k6','完成回報',2]]},
    color:{l:'新色・小改款',stages:[['k1','規格與色彩確認',5],['k2','打樣確認',15],['k3','包裝調整',7],['k4','大貨生產',25],['k5','上市',4]]},
    promo:{l:'行銷活動',stages:[['k1','活動企劃',5],['k2','素材製作',7],['k3','上線執行',10],['k4','成效檢討',2]]},
    custom:{l:'其他（自訂）',stages:[['k1','規劃',4],['k2','執行',10],['k3','完成確認',2]]}
   }},
 // stage lengths are workdays
 external:{l:'外部設計案',hint:'目標明確的中長期設計案，預設約 4–5 個月。客戶交期會依階段工作天自動帶入（含 3 個工作天緩衝），也可以自己填，各階段會依比例排進交期內。',
   stages:[['e1','需求訪談與簽約',7],['e2','概念提案',15],['e3','設計發展',20],['e4','打樣與測試',20],['e5','修正定稿',10],['e6','量產與交付',25]]},
 gift:{l:'企禮客製案',hint:'時程短，視客戶需求而定，預設約 6 週。客戶交期會依階段工作天自動帶入（含 3 個工作天緩衝）；客戶有指定交期就直接填，系統會從交期倒推各階段。',
   stages:[['g1','需求確認與報價',2],['g2','設計提案',4],['g3','客戶確認',2],['g4','打樣確認',5],['g5','生產製作',15],['g6','包裝出貨',2]]}
};
const TYPE_KEYS=['internal','project','external','gift'];
const DATED_TABS=['project','external','gift'];
const TAB_KEYS=['mine','all','internal'].concat(DATED_TABS,['admin']);
const TAB_L={mine:'我的專案',all:'全部專案',admin:'設定與紀錄'};
const LAUNCH=new Date(2027,7,1); // domestic channel launch; international follows a month later
const BASE_Y=2026,BASE_M=6,NM=16;

/* ---------- state ---------- */
const clone=o=>JSON.parse(JSON.stringify(o));
const S={tasks:clone(TEMPLATE),notes:[],files:[],products:[],people:{},claims:{},settings:null,logs:[],mode:'loading',
  db:null,user:null,assets:null,me:null,isOwner:false,isAdmin:false,canWrite:null,names:{},
  view:'mine',filter:'',gProd:'',open:null,openProd:null,openProj:null,tab:'all',allType:'',showClosed:false,composeKind:'comment',drafts:{},form:null,editDates:false,setDraft:null,
  stDraft:{},pDraft:null,dueAuto:{},
  pview:'both',myClosed:false,mineAlert:0,auditApi:null,hist:null,histLoading:false,hWho:'',hType:'',hQ:''};
try{const v=localStorage.getItem('np-view');if(v)S.view=v;const pv=localStorage.getItem('np-pview');if(['both','timeline','list'].includes(pv))S.pview=pv;}catch(e){}

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5;
function today(){const d=new Date();d.setHours(0,0,0,0);return d;}
function ym(s){const [y,m]=s.split('-').map(Number);return {y,m};}
function pd(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function mIdx(s){const {y,m}=ym(s);return (y-BASE_Y)*12+(m-BASE_M);}
function som(s){const {y,m}=ym(s);return new Date(y,m-1,1);}
function eom(s){const {y,m}=ym(s);return new Date(y,m,0);}
const tStart=t=>som(t.start);
const tEnd=t=>t.due?pd(t.due):eom(t.end);
const bStart=t=>som(t.baseStart||t.start);
const bEnd=t=>t.baseDue?pd(t.baseDue):(t.baseEnd?eom(t.baseEnd):(t.baseStart?eom(t.baseStart):tEnd(t)));
const hasBase=t=>!!t.baseEnd;
function slip(t){return hasBase(t)?days(bEnd(t),tEnd(t)):0;}
function days(a,b){return Math.round((b-a)/DAY);}
function workdays(fromTs,to){let d=new Date(fromTs);d.setHours(0,0,0,0);let n=0;while(d<to){d.setDate(d.getDate()+1);const w=d.getDay();if(w!==0&&w!==6&&d<=to)n++;}return n;}
function md(d){return (d.getMonth()+1)+'/'+d.getDate();}
function ymd(d){return d.getFullYear()+'/'+md(d);}
function stamp(ts){const d=new Date(ts);return md(d)+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);const y=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y)/DAY+1)/7);}
function prog(t){if(t.locked)return 100;const n=t.checklist.length;return n?Math.round(t.checklist.filter(c=>c.done).length/n*100):0;}
function itemDue(t,i){const c=t.checklist[i];if(c.due)return {d:pd(c.due),sug:false};const s=tStart(t),e=tEnd(t),n=t.checklist.length;const d=new Date(s.getTime()+Math.round((e-s)*(i+1)/n/DAY)*DAY);d.setHours(0,0,0,0);return {d,sug:true};}
const settings=()=>({...DEF_SET,...(S.settings||{})});
function status(t){
  const td=today();
  if(t.locked)return {k:'lock',l:'已定案'};
  if(t.review){const w=t.reviewAt?workdays(t.reviewAt,td):0;const lim=settings().decisionDays;return {k:'review',l:`待決策 ${w} 個工作天`,w,late:w>=lim};}
  const e=tEnd(t);const over=td>e&&prog(t)<100;
  if(t.blocked)return {k:'blocked',l:'卡住 · 等'+t.blocked.waitingOn,over,d:over?days(e,td):0};
  if(prog(t)===100)return {k:'done',l:'已完成，待提交'};
  if(over)return {k:'over',l:'逾期 '+days(e,td)+' 天',d:days(e,td),over:true};
  if(td>=tStart(t))return {k:'active',l:'進行中'};
  return {k:'todo',l:'未開始'};
}
const lockSvg=()=>'<svg width="10" height="11" viewBox="0 0 10 11" aria-hidden="true"><rect x="1" y="5" width="8" height="6" rx="1" fill="currentColor"/><path d="M3 5V3.5a2 2 0 0 1 4 0V5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>';
function pill(st){return `<span class="pill p-${st.k}${st.late?' late':''}">${st.k==='lock'?lockSvg():''}${esc(st.l)}</span>`+(st.k==='blocked'&&st.over?` <span class="pill p-over">逾期 ${st.d} 天</span>`:'');}
const slipPill=t=>{const s=slip(t);return s>0?`<span class="pill p-slip">延後 ${s} 天</span>`:'';};
const stageColor=n=>`var(--c${n})`;
const ownersTxt=t=>t.owners.length?t.owners.join('・'):'—';
const nm=id=>id?(S.names[id]||'某位同事'):'某位同事';
function toast(msg){const el=$('#toast');el.textContent=msg;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,3200);}
const live=()=>S.mode==='live';
const person=id=>id&&S.people[id]?{id,...S.people[id]}:null;
const myM=()=>S.me?person(S.claims[S.me]):null;
const myDept=()=>myM()?.dept||null;
const matchL=(p,l)=>!!p&&(l==='全公司'||p.dept===l||(l==='產品PM'&&!!p.pm));
const isBoss=()=>myDept()==='老闆';
const isMgr=()=>isBoss()||!!myM()?.pm||S.isOwner;
const canAct=()=>live()&&S.canWrite!==false&&(!!myM()||S.isOwner);
// a dated project's schedule can be changed by managers, whoever created it, and its lead
const canEditProj=p=>canAct()&&(isMgr()||(!!S.me&&p.by===S.me)||(!!p.lead&&p.lead===S.claims[S.me]));
// deleting is permanent, so only managers and the creator may do it
const canDelProj=p=>canAct()&&(isMgr()||(!!S.me&&p.by===S.me));
const delBtn=p=>canDelProj(p)?`<div class="box plain"><b>刪除</b><div class="sub">刪除後無法復原，所有成員都看不到這個${isInternal(p)?'品項':'專案'}。只是暫停或取消的話，建議用「停止」保留紀錄。</div><button class="btn sm danger" data-act="delProj" data-id="${esc(p.id)}">刪除${isInternal(p)?'此品項':'此專案'}</button></div>`:'';
// copy what is typed in the open project drawer back into its draft
function pullDraft(){
  const D=S.pDraft;if(!D)return;const v=id=>{const el=document.getElementById(id);return el?el.value:null;};
  D.stages.forEach(x=>{const n=v('jn-'+x.k),a=v('js-'+x.k),z=v('je-'+x.k);if(n!==null)x.n=n;if(a!==null)x.start=a;if(z!==null)x.end=z;});
  const c=v('jClient'),d=v('jDue'),r=v('jReason');if(c!==null)D.client=c;if(d!==null)D.due=d;if(r!==null)D.reason=r;
}
const sorted=()=>S.tasks.slice().sort((a,b)=>a.order-b.order);
const memberList=()=>Object.entries(S.people).map(([id,m])=>({id,...m})).sort((a,b)=>(a.order||0)-(b.order||0));
const pname=id=>S.people[id]?.name||'未指定';
function inScope(t,view){
  if(view==='all')return true;
  if(view==='mine'){const p=myM();return !!p&&(t.lead===p.id||t.owners.some(l=>matchL(p,l)));}
  return t.owners.includes(view)||t.owners.includes('全公司');
}
const leadTxt=t=>t.lead?pname(t.lead):'未指定';
/* ---------- projects of every type, normalised for the overview ---------- */
const pType=p=>PTYPES[p.type]?p.type:'internal';
const isInternal=p=>pType(p)==='internal';
const internalProds=()=>S.products.filter(isInternal);
const typedProjs=ty=>S.products.filter(p=>pType(p)===ty);
const typeBadge=ty=>`<span class="tb tb-${ty}">${esc(PTYPES[ty].l)}</span>`;
function addDays(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}
const tplOf=(ty,kind)=>{const T=PTYPES[ty];return T.kinds?(T.kinds[kind]||Object.values(T.kinds)[0]).stages:T.stages;};
const kindL=p=>PTYPES[pType(p)].kinds?.[p.kind]?.l||'';
const fmtDur=d=>d+' 個工作天'+(d>=10?`（約 ${Math.round(d/5)} 週）`:'');
/* workdays: stage lengths count Monday–Friday, minus Taiwan's national holidays */
const BUF=3; // workdays of slack between the last stage and the deadline
// weekday days off from the DGPA office calendars (政府行政機關辦公日曆表), 補假 included; add each new year when it is published (usually June)
const HOLIDAYS=new Map([
 // 115 年（2026）
 ['2026-01-01','開國紀念日'],
 ['2026-02-16','春節'],['2026-02-17','春節'],['2026-02-18','春節'],['2026-02-19','春節'],['2026-02-20','春節補假'],
 ['2026-02-27','和平紀念日補假'],['2026-04-03','兒童節補假'],['2026-04-06','清明節補假'],['2026-05-01','勞動節'],
 ['2026-06-19','端午節'],['2026-09-25','中秋節'],['2026-09-28','教師節'],['2026-10-09','國慶日補假'],
 ['2026-10-26','光復節補假'],['2026-12-25','行憲紀念日'],
 // 116 年（2027）
 ['2027-01-01','開國紀念日'],
 ['2027-02-04','春節'],['2027-02-05','除夕'],['2027-02-08','春節'],['2027-02-09','春節補假'],['2027-02-10','春節補假'],
 ['2027-03-01','和平紀念日補假'],['2027-04-05','清明節'],['2027-04-06','兒童節補假'],['2027-04-30','勞動節補假'],
 ['2027-06-09','端午節'],['2027-09-15','中秋節'],['2027-09-28','教師節'],['2027-10-11','國慶日補假'],
 ['2027-10-25','光復節'],['2027-12-24','行憲紀念日補假'],['2027-12-31','開國紀念日補假']
]);
const HOLI_UNTIL='2027-12-31';
const isWork=d=>d.getDay()!==0&&d.getDay()!==6&&!HOLIDAYS.has(iso(d));
// national holidays that fall on weekdays between a and b
const holidaysIn=(a,b)=>[...HOLIDAYS].filter(([k])=>k>=iso(a)&&k<=iso(b));
function nextWork(d){let x=new Date(d);while(!isWork(x))x=addDays(x,1);return x;}
function prevWork(d){let x=new Date(d);while(!isWork(x))x=addDays(x,-1);return x;}
// move n workdays from d (d is first snapped to a workday in the direction of travel)
function addWork(d,n){let x=n<0?prevWork(d):nextWork(d);const s=n<0?-1:1;for(let i=Math.abs(n);i>0;){x=addDays(x,s);if(isWork(x))i--;}return x;}
// workdays from a to b, both included
function countWork(a,b){let n=0;for(let x=new Date(a);x<=b;x=addDays(x,1))if(isWork(x))n++;return n;}
// lay stages [[k,name,workdays]] end to end from start; with an end date, scale them to finish exactly on it
function fitStages(tpl,start,end){
  const s0=nextWork(start),total=tpl.reduce((a,x)=>a+x[2],0);
  const avail=end?countWork(s0,end):total;const at=i=>addWork(s0,i);let prev=0,cum=0;
  return tpl.map(([k,n,d],i)=>{cum+=d;let b=Math.round(cum/total*avail);b=Math.max(b,prev+1);b=Math.min(b,avail-(tpl.length-1-i));
    const st={k,n,start:iso(at(prev)),end:iso(at(b-1)),v:''};prev=b;return st;});
}
// stages marked 不需要 drop out of progress, timelines and lateness
function normProj(p){
  let st;
  if(isInternal(p)){const c=p.cells||{};st=prodCols().map(t=>({k:t.id,n:t.sub,s:pStart(p,t),e:pEnd(p,t),v:c[t.id]||''}));}
  else st=(p.stages||[]).map(x=>({k:x.k,n:x.n,s:pd(x.start),e:pd(x.end),v:x.v||''}));
  st=st.filter(x=>x.v!=='skip');
  const td=today();st.forEach(x=>x.late=!frozen(p)&&x.v!=='done'&&td>x.e);
  const done=st.filter(x=>x.v==='done').length;
  const start=st.length?new Date(Math.min(...st.map(x=>x.s))):td,end=st.length?new Date(Math.max(...st.map(x=>x.e))):td;
  const cur=st.find(x=>x.v!=='done')||null;
  const lateD=Math.max(0,...st.filter(x=>x.late).map(x=>days(x.e,td)));
  let state;
  if(p.dropped)state={k:'todo',l:'已停止'};
  else if(p.paused)state={k:'paused',l:'已暫停'};
  else if(st.length&&done===st.length)state={k:'done',l:'已完成'};
  else if(st.some(x=>x.v==='issue'))state={k:'blocked',l:'有問題'};
  else if(lateD>0)state={k:'over',l:'逾期 '+lateD+' 天'};
  else if(td<start)state={k:'todo',l:'未開始'};
  else state={k:'active',l:'進行中'};
  return {p,type:pType(p),name:p.name,stages:st,start,end,done,total:st.length,cur,state,paused:!!p.paused&&!p.dropped,
    closed:!!p.dropped||(st.length>0&&done===st.length),due:p.due?pd(p.due):end};
}
// paused = frozen for now and expected back; stopped = dropped for good. Both lock status changes and lateness.
function frozen(p){return !!(p&&(p.dropped||p.paused));}
const frozenCls=p=>p.dropped?'dropped':p.paused?'paused':'';
const pausedSince=p=>p.paused&&p.paused.at?new Date(p.paused.at):null;
// the annual stage plan is not a project of its own: internal products already carry its stages
const allProjects=()=>S.products.map(normProj);
const openAttr=P=>isInternal(P.p)?`data-prod="${esc(P.p.id)}"`:`data-proj="${esc(P.p.id)}"`;
const pcolOrder=P=>(P.state.k==='over'||P.state.k==='blocked'?0:P.paused?2:1);
const sortProj=list=>list.slice().sort((a,b)=>(a.closed-b.closed)||(pcolOrder(a)-pcolOrder(b))||(a.due-b.due));

/* ---------- date timeline shared by the overview and type tabs ---------- */
/* zoom = pixels per day. Ctrl/⌘ + wheel anywhere on the chart, plain wheel over the date ruler, or the −/＋ buttons.
   The ruler has two rows: a coarse one (month or year) above a fine one (day, week, month or quarter). */
const ZOOMS=[0.8,1.2,1.8,2.6,3.8,5.5,8,12,18,26,38];
const ZUNIT=ppd=>ppd>=18?'day':ppd>=5?'week':ppd>=1.6?'month':'q';
const ZUNIT_L={day:'日',week:'週',month:'月',q:'季'};
const G={last:{},meta:{}};
try{S.zoom=JSON.parse(localStorage.getItem('np-zoom')||'{}')||{};}catch(e){S.zoom={};}
// CJK characters are about one em wide, latin about half
const textW=s=>[...s].reduce((a,c)=>a+(c.charCodeAt(0)>255?11.5:6.5),0)+10;
function dateGantt(list,labelHead,key){
  G.last[key]={list,labelHead};
  if(!list.length){G.meta[key]=null;return '<div class="empty" style="margin:12px">沒有符合的專案。</div>';}
  const td=today();
  let lo=new Date(Math.min(td,...list.map(P=>P.start))),hi=new Date(Math.max(td,...list.map(P=>P.end)));
  const auto=days(lo,hi)<=120?60/7:64/30.4;
  const ppd=S.zoom[key]||auto,unit=ZUNIT(ppd);
  lo=new Date(lo.getFullYear(),lo.getMonth(),1);hi=new Date(hi.getFullYear(),hi.getMonth()+1,1);
  if(unit==='q'){lo=new Date(lo.getFullYear(),Math.floor(lo.getMonth()/3)*3,1);hi=new Date(hi.getFullYear(),Math.ceil(hi.getMonth()/3)*3,1);}
  const span=days(lo,hi),pct=d=>days(lo,d)/span*100,tw=Math.round(span*ppd);
  G.meta[key]={lo,span,ppd,auto,unit};
  const nextM=(d,n=1)=>new Date(d.getFullYear(),d.getMonth()+n,1);
  const bot=[],top=[];
  if(unit==='day')for(let d=new Date(lo);d<hi;d=addDays(d,1))bot.push({d,l:d.getDate()===1?`<b>${md(d)}</b>`:d.getDate(),we:!isWork(d)});
  else if(unit==='week')for(let d=addDays(lo,(8-lo.getDay())%7);d<hi;d=addDays(d,7))bot.push({d,l:md(d)});
  else if(unit==='month')for(let d=new Date(lo);d<hi;d=nextM(d))bot.push({d,l:(d.getMonth()+1)+'月'});
  else for(let d=new Date(lo);d<hi;d=nextM(d,3))bot.push({d,l:'Q'+(d.getMonth()/3+1)});
  if(unit==='day'||unit==='week')for(let d=new Date(lo);d<hi;d=nextM(d))top.push({d,l:`${d.getFullYear()} 年 ${d.getMonth()+1} 月`});
  else for(let y=lo.getFullYear();y<hi.getFullYear()||(y===hi.getFullYear()&&hi.getMonth()>0);y++){const d=new Date(Math.max(lo,new Date(y,0,1)));if(d<hi)top.push({d,l:y+' 年'});}
  const pos=(a,i)=>{const x=pct(a[i].d),y=i+1<a.length?pct(a[i+1].d):100;return `left:${x}%;width:${y-x}%`;};
  const lines=bot.map((c,i)=>c.we?`<i class="we" style="${pos(bot,i)}"></i>`:`<i style="left:${pct(c.d)}%"></i>`).join('')+(td>=lo&&td<hi?`<i class="today" style="left:${pct(td)}%" title="今天 ${md(td)}"></i>`:'');
  let h=`<div class="dgw" style="--label:260px;--tw:${tw}px"><div class="dg" style="--tw:${tw}px"><div class="dg-hl">${esc(labelHead)}</div>
    <div class="dg-hd" title="在日期列上滾動滑鼠滾輪可放大縮小"><div class="top">${top.map((c,i)=>`<span style="${pos(top,i)}">${c.l}</span>`).join('')}</div><div class="bot ${unit}">${bot.map((c,i)=>`<span class="${c.we?'we':''}" style="${pos(bot,i)}">${c.l}</span>`).join('')}</div></div>`;
  list.forEach(P=>{
    const oa=openAttr(P),fz=frozen(P.p);
    h+=`<div class="dg-lab ${frozenCls(P.p)}"><div class="row" style="gap:6px;flex-wrap:nowrap;min-width:0">${typeBadge(P.type)}<button class="linkbtn" ${oa} style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(P.name)}</button></div><div class="sub">${P.p.client?esc(P.p.client)+' · ':''}${P.cur&&!fz?'目前：'+esc(P.cur.n):esc(P.state.l)} · ${md(P.end)} 完成</div></div><div class="dg-tr ${frozenCls(P.p)}">`+
      P.stages.map((x,i)=>{const a=pct(x.s),b=pct(addDays(x.e,1));const cls=x.late?'s-late':x.v?'s-'+x.v:'';
        // too narrow for the name: show the stage number; the tooltip always has the full text
        const w=(days(x.s,x.e)+1)*ppd,txt=w>=textW(x.n)?esc(x.n):w>=16?String(i+1):'';
        const tip=`${esc(P.name)}|${i+1}. ${esc(x.n)}|${ymd(x.s)} – ${ymd(x.e)}（${countWork(x.s,x.e)} 個工作天）|${P.paused?'暫停中':x.late?'逾期 '+days(x.e,td)+' 天':CELL_L[x.v]}`;
        return `<button class="dg-seg ${cls}" ${oa} style="left:${a}%;width:calc(${b-a}% - 1px)" data-tip="${tip}" aria-label="${esc(P.name)} ${esc(x.n)} ${ymd(x.s)}–${ymd(x.e)}">${txt}</button>`;}).join('')+'</div>';
  });
  return h+`</div><div class="dg-lines" style="--label:260px">${lines}</div></div>`;
}
const dgLegend=()=>[['','未開始'],['s-active','進行中'],['s-done','完成'],['s-issue','有問題'],['s-late','逾期']].map(([c,l])=>`<span class="lg-seg"><i class="dg-seg ${c}"></i>${l}</span>`).join('')+'<span class="lg-seg"><i class="dg-seg" style="background:repeating-linear-gradient(135deg,var(--surface) 0 3px,var(--line) 3px 5px)"></i>暫停</span><span class="lg-seg"><i style="width:2px;background:var(--danger)"></i>今天</span>';
function zoomBar(key){
  const el=document.querySelector(`.zoom[data-zkey="${key}"]`);const m=G.meta[key];if(!el)return;if(!m){el.innerHTML='';return;}
  el.innerHTML=`<span class="vsw" role="group" aria-label="時程圖縮放"><button data-zoom="-1" aria-label="縮小（看更長的時間）" ${m.ppd<=ZOOMS[0]?'disabled':''}>−</button><span class="lv" aria-live="polite">${ZUNIT_L[m.unit]}</span><button data-zoom="1" aria-label="放大（看更細的日期）" ${m.ppd>=ZOOMS[ZOOMS.length-1]?'disabled':''}>＋</button></span>${S.zoom[key]?'<button class="linkbtn sub" data-zoom="0">還原</button>':''}<span class="sub">Ctrl＋滾輪縮放</span>`;
}
const GANTT_EL={all:'allGantt',ty:'tyGantt'};
// step the zoom and keep the date under the pointer (or the middle of the view) in place
function zoomGantt(key,dir,clientX){
  const m=G.meta[key],g=$('#'+GANTT_EL[key]),last=G.last[key];if(!m||!g||!last)return;
  let next=null;
  if(dir){const i=ZOOMS.reduce((b,z,j)=>Math.abs(z-m.ppd)<Math.abs(ZOOMS[b]-m.ppd)?j:b,0);const j=Math.max(0,Math.min(ZOOMS.length-1,i+dir));if(j===i)return;next=ZOOMS[j];}
  const hd=g.querySelector('.dg-hd');const r=hd.getBoundingClientRect(),gr=g.getBoundingClientRect();
  const x=clientX!=null?clientX:gr.left+260+(gr.width-260)/2;
  const at=m.lo.getTime()+Math.max(0,Math.min(1,(x-r.left)/r.width))*m.span*DAY;
  if(next)S.zoom[key]=next;else delete S.zoom[key];
  try{localStorage.setItem('np-zoom',JSON.stringify(S.zoom));}catch(e){}
  g.innerHTML=dateGantt(last.list,last.labelHead,key);zoomBar(key);
  const m2=G.meta[key],hd2=g.querySelector('.dg-hd');if(!m2||!hd2)return;
  const r2=hd2.getBoundingClientRect();g.scrollLeft+=r2.left+(at-m2.lo.getTime())/(m2.span*DAY)*r2.width-x;
}
let zAcc=0,zKey=null;
document.addEventListener('wheel',e=>{
  const g=e.target.closest('.gscroll[data-zkey]');if(!g||!G.meta[g.dataset.zkey])return;
  if(!(e.ctrlKey||e.metaKey||e.target.closest('.dg-hd')))return;
  if(Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
  e.preventDefault();
  if(zKey!==g.dataset.zkey){zKey=g.dataset.zkey;zAcc=0;}
  zAcc+=e.deltaMode===1?e.deltaY*33:e.deltaY;
  if(Math.abs(zAcc)<50)return;
  const dir=zAcc<0?1:-1;zAcc=0;zoomGantt(zKey,dir,e.clientX);
},{passive:false});
// fast tooltip for timeline bars
const tipEl=document.createElement('div');tipEl.className='dgtip';tipEl.hidden=true;document.body.appendChild(tipEl);
document.addEventListener('mouseover',e=>{const s=e.target.closest('.dg-seg[data-tip]');if(!s){tipEl.hidden=true;return;}
  const [a,...rest]=s.dataset.tip.split('|');tipEl.innerHTML=`<b>${esc(a)}</b>${rest.map(esc).join('<br>')}`;tipEl.hidden=false;});
document.addEventListener('mousemove',e=>{if(tipEl.hidden)return;const w=tipEl.offsetWidth,h=tipEl.offsetHeight;
  tipEl.style.left=Math.min(e.clientX+14,innerWidth-w-8)+'px';tipEl.style.top=(e.clientY+h+24>innerHeight?e.clientY-h-12:e.clientY+16)+'px';});
addEventListener('scroll',()=>{tipEl.hidden=true;},{passive:true});

/* per-product schedule: p.sched[taskId]={start,end} overrides the annual stage dates */
const prodCols=()=>sorted().filter(t=>t.stage>=3);
function pSched(p,t){const s=p.sched&&p.sched[t.id];return s&&s.start&&s.end?{start:s.start,end:s.end,custom:true}:{start:t.start,end:t.end,custom:false};}
const pStart=(p,t)=>som(pSched(p,t).start);
const pEnd=(p,t)=>{const s=pSched(p,t);return s.custom?eom(s.end):tEnd(t);};
const pLate=(p,t)=>{const v=(p.cells||{})[t.id];return !frozen(p)&&v!=='done'&&v!=='skip'&&today()>pEnd(p,t);};
function mRange(a,b){const A=ym(a),B=ym(b);if(a===b)return A.y+'/'+A.m;return A.y===B.y?`${A.y}/${A.m}–${B.m}`:`${A.y}/${A.m}–${B.y}/${B.m}`;}
function addMonths(s,n){const {y,m}=ym(s);const d=new Date(y,m-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}

/* ---------- reminder engine: remind.js, the same file the daily email function runs ---------- */
function reminders(){
  if(!window.NP_REMIND)return [];
  try{return NP_REMIND.build({tasks:S.tasks,products:S.products,people:S.people,claims:S.claims,settings:S.settings},iso(today()));}catch(e){console.error(e);return [];}
}

/* ---------- render: hero ---------- */
function renderHero(){
  const td=today();
  const ws=new Date(td);ws.setDate(td.getDate()-((td.getDay()+6)%7));const we=new Date(ws);we.setDate(ws.getDate()+6);
  $('#weekLabel').textContent=`${td.getFullYear()} 年第 ${isoWeek(td)} 週 · ${md(ws)}–${md(we)}`;
  const ts=sorted();
  const cur=ts.filter(t=>!t.locked&&td>=tStart(t)).sort((a,b)=>tEnd(a)-tEnd(b))[0]||ts.find(t=>!t.locked);
  $('#heroTitle').textContent=cur?`現在進行：${STAGES[cur.stage]}`:(ts.length?'全部階段已定案':'尚未建立年度專案');
  const all=ts.flatMap(t=>t.locked?t.checklist.map(()=>({done:true})):t.checklist);
  const overall=all.length?Math.round(all.filter(c=>c.done).length/all.length*100):0;
  const over=ts.filter(t=>status(t).over).length,blk=ts.filter(t=>t.blocked&&!t.locked).length,rv=ts.filter(t=>t.review).length;
  const left=cur?days(td,tEnd(cur)):0;
  $('#stats').innerHTML=`
   <div class="stat hot"><div class="k">距離國內通路上架</div><div class="v num">${days(td,LAUNCH)}<small>天</small></div><div class="s">2027/8 國內上架 · 9 月國際上架</div></div>
   <div class="stat"><div class="k">本階段剩餘</div><div class="v num">${cur?Math.max(left,0):'—'}<small>天</small></div><div class="s">${cur?esc(cur.sub)+' · 截止 '+md(tEnd(cur)):'—'}</div></div>
   <div class="stat"><div class="k">整體完成</div><div class="v num">${overall}<small>%</small></div><div class="bar" style="margin-top:8px"><i style="width:${overall}%"></i></div></div>
   <div class="stat"><div class="k">需要處理</div><div class="v num" style="color:${over?'var(--danger)':'inherit'}">${over}<small>逾期</small></div><div class="s">${blk} 項卡住 · ${rv} 項待決策</div></div>`;
  let b='';
  if(S.mode==='loading')b='<div class="banner">正在連線同步資料，目前顯示年度範本。</div>';
  else if(S.mode==='offline')b='<div class="banner warn">此檢視無法連線到共用資料，以下為年度範本預覽，勾選與留言不會儲存。</div>';
  else if(!S.tasks.length)b=`<div class="banner"><span>這份專案還沒有任務。匯入 2026/6–2027/9 年度範本後就能開始使用。</span>${S.isOwner?'<button class="btn primary sm" data-act="import">匯入年度範本</button>':''}</div>`;
  else if(S.canWrite===false)b='<div class="banner warn">你目前是檢視權限，可以看進度，但無法勾選或留言。請向擁有者申請「協作者」權限。</div>';
  else if(S.me&&!myM()&&memberList().length){const free=memberList().filter(p=>!Object.values(S.claims).includes(p.id));
    b=`<div class="banner"><span><b>第一次使用：請選擇你是誰。</b>綁定後才能勾選、留言，並看到自己的待辦。</span><span class="row"><label for="claimSel" class="vh">選擇你的名字</label><select id="claimSel"><option value="">選擇你的名字</option>${free.map(p=>`<option value="${p.id}">${esc(p.name)}（${esc(p.dept)}${p.pm?'・產品PM':''}）</option>`).join('')}</select><button class="btn primary sm" data-act="claim">確認</button></span></div>`;}
  $('#banner').innerHTML=b;
}

/* ---------- render: workbench ---------- */
/* ---------- who is involved in what ---------- */
const myPid=()=>S.claims[S.me]||null;
// dated projects: lead, listed member or creator; internal products follow the annual tasks instead
function myRole(p){const pid=myPid();if(pid&&p.lead===pid)return '主責';if(pid&&(p.members||[]).includes(pid))return '參與';if(S.me&&p.by===S.me)return '建立者';return '';}
const myProjects=()=>S.products.filter(p=>!isInternal(p)&&myRole(p)).map(normProj);
const weekEnd=()=>{const td=today();const we=new Date(td);we.setDate(td.getDate()+(7-((td.getDay()+6)%7))-1);return we;};
// stages of my dated projects that run this week or are already late
function myStageTodos(){
  const we=weekEnd();const out=[];
  myProjects().filter(P=>!P.closed&&!P.paused).forEach(P=>P.stages.forEach(x=>{if(x.v==='done')return;if(x.s<=we&&(x.late||x.e>=today()))out.push({P,x});}));
  return out.sort((a,b)=>(b.x.late-a.x.late)||(a.x.e-b.x.e));
}
// things waiting on me: boss decisions, blocks aimed at my department, finished checklists, my projects with a problem
function needsMe(){
  const m=myM(),ts=sorted(),mine=ts.filter(t=>inScope(t,m?'mine':'all'));let dec=[];
  if(isBoss()){
    dec=dec.concat(ts.filter(t=>t.review).sort((a,b)=>(a.reviewAt||0)-(b.reviewAt||0)).map(t=>({t,txt:`提交審核，${status(t).l}`,late:status(t).late})));
    dec=dec.concat(ts.filter(t=>t.changeRequest).map(t=>({t,txt:'變更申請：'+t.changeRequest.reason})));
  }
  if(m)dec=dec.concat(ts.filter(t=>t.blocked&&!t.locked&&matchL(m,t.blocked.waitingOn)).map(t=>({t,txt:`${nm(t.blocked.by)} 在等你：${t.blocked.reason}`,blk:true})));
  if(m)dec=dec.concat(mine.filter(t=>status(t).k==='done').map(t=>({t,txt:'檢查清單已全部完成，可以提交審核'})));
  if(m&&!isBoss())dec=dec.concat(mine.filter(t=>t.review).map(t=>({t,txt:`已提交，${status(t).l}`})));
  myProjects().filter(P=>!P.closed&&!P.paused&&myRole(P.p)==='主責').forEach(P=>P.stages.filter(x=>x.v==='issue').forEach(x=>dec.push({P,x,txt:`階段「${x.n}」標記為有問題`,blk:true})));
  return dec;
}
function renderBench(){
  const m=myM();
  // before the account is bound, 我的 falls back to 全部 without forgetting the choice
  const view=!m&&S.view==='mine'?'all':S.view;
  const views=[['mine','我的'],['all','全部']].concat(LABELS.map(d=>[d,d])).filter(v=>v[0]!=='mine'||m);
  const vs=$('#viewSel');const want=views.map(v=>v[0]).join('|');
  if(vs.dataset.k!==want){vs.dataset.k=want;vs.innerHTML=views.map(([k,l])=>`<option value="${esc(k)}">${esc(l)}</option>`).join('');}
  vs.value=view;
  const td=today();const ts=sorted();const mine=ts.filter(t=>inScope(t,view));
  // week
  const we=weekEnd();
  const act=mine.filter(t=>!t.locked&&!t.review&&td>=tStart(t)&&prog(t)<100).sort((a,b)=>{const ra=status(a).over?0:1,rb=status(b).over?0:1;return ra-rb||tEnd(a)-tEnd(b);});
  const ptodo=myStageTodos();
  let n=ptodo.length;
  const ed=canAct();
  const projTodo=ptodo.map(({P,x})=>`<div class="todo ${x.late?'over':x.v==='issue'?'blocked':''}">
      <div class="meta"><span>${typeBadge(P.type)} ${esc(P.name)}</span>${x.late?`<span class="pill p-over">逾期 ${days(x.e,td)} 天</span>`:`<span class="num">截止 ${md(x.e)}</span>`}</div>
      <button class="ttl" ${openAttr(P)}>${esc(x.n)}</button>
      <div class="row"><button class="cell ${x.v}" style="width:auto" data-pcell="${esc(P.p.id)}" data-k="${esc(x.k)}" ${ed&&!frozen(P.p)?'':'disabled'} aria-label="${esc(x.n)} 狀態：${CELL_L[x.v]}，點擊切換">${CELL_L[x.v]}</button><span class="sub">${md(x.s)}–${md(x.e)} · 點狀態可切換</span></div>
    </div>`).join('');
  $('#wk').innerHTML=(act.length||ptodo.length)?projTodo+act.map(t=>{
    const st=status(t);const left=days(td,tEnd(t));
    let open=t.checklist.map((c,i)=>({c,i,due:itemDue(t,i)})).filter(x=>!x.c.done);
    let due=open.filter(x=>x.due.d<=we);const nextOnly=!due.length;if(nextOnly)due=open.slice(0,1);n+=due.length;
    return `<div class="todo ${st.k==='blocked'?'blocked':st.over?'over':''}">
      <div class="meta"><span>${esc(STAGES[t.stage])} · 主責 ${esc(leadTxt(t))}</span>${st.k==='active'?`<span class="num">剩 ${left} 天 · 截止 ${md(tEnd(t))}</span>`:pill(st)}</div>
      <button class="ttl" data-open="${t.id}">${esc(t.sub)}</button>
      ${t.blocked?`<div class="sub">卡住：${esc(t.blocked.reason)}</div>`:''}
      ${due.map(x=>checkItem(t,x.i,nextOnly?'下一步':'')).join('')}
    </div>`;}).join(''):'<div class="empty">這週沒有進行中的任務。看看右邊「下個月開始」先做準備。</div>';
  $('#wkCount').textContent=n?n+' 項':'';
  // needs me
  const dec=needsMe();
  $('#decTitle').textContent=isBoss()?'待我決策':'等我處理';
  $('#dec').innerHTML=dec.length?dec.map(x=>x.t?`<div class="todo ${x.late?'over':x.blk?'blocked':''}"><div class="meta"><span>${esc(STAGES[x.t.stage])}</span>${pill(status(x.t))}</div><button class="ttl" data-open="${x.t.id}">${esc(x.t.sub)}</button><div class="sub">${esc(x.txt)}</div></div>`
    :`<div class="todo blocked"><div class="meta"><span>${typeBadge(x.P.type)}</span>${pill(x.P.state)}</div><button class="ttl" ${openAttr(x.P)}>${esc(x.P.name)}</button><div class="sub">${esc(x.txt)}</div></div>`).join(''):`<div class="empty">${isBoss()?'目前沒有等你核准的項目。':'目前沒有等你處理的事。'}</div>`;
  const mStart=new Date(td.getFullYear(),td.getMonth(),1),mEnd=new Date(td.getFullYear(),td.getMonth()+1,0);
  const mo=mine.filter(t=>tStart(t)<=mEnd&&tEnd(t)>=mStart);
  $('#moCount').textContent=mo.length?mo.length+' 項':'';
  $('#mo').innerHTML=mo.length?mo.map(taskRow).join(''):'<div class="empty">本月沒有任務。</div>';
  const nStart=new Date(td.getFullYear(),td.getMonth()+1,1),nEnd=new Date(td.getFullYear(),td.getMonth()+2,0);
  const nx=mine.filter(t=>tStart(t)>=nStart&&tStart(t)<=nEnd);
  $('#next').innerHTML=nx.length?nx.map(taskRow).join(''):'<div class="empty">下個月沒有新開始的任務。</div>';
}
function taskRow(t){const p=prog(t);return `<div class="row-task"><div class="top-line"><button class="linkbtn" data-open="${t.id}">${esc(t.sub)}</button>${pill(status(t))}</div><div class="sub">${esc(STAGES[t.stage])} · 主責 ${esc(leadTxt(t))} · ${t.start.replace('-','/')} – ${t.end.replace('-','/')}</div><div class="bar"><i style="width:${p}%"></i></div></div>`;}
/* ---------- render: my projects (home) ---------- */
function projCard(P){
  const cls=P.paused?'paused':P.state.k==='over'?'over':P.state.k==='blocked'?'blocked':'';const pc=P.total?Math.round(P.done/P.total*100):0;
  const role=myRole(P.p),cur=P.cur&&!frozen(P.p)?P.cur:null;
  return `<button class="pcard ${cls}" ${openAttr(P)}>
    <div class="hd">${typeBadge(P.type)}${pill(P.state)}</div>
    <div class="nm">${esc(P.name)}</div>
    <div class="now">${cur?`目前：<b>${esc(cur.n)}</b>`:P.paused?`暫停中${pausedSince(P.p)?'，自 '+md(pausedSince(P.p)):''}${P.p.paused.reason?'：'+esc(P.p.paused.reason):''}`:esc(P.state.l)}${P.p.client?' · '+esc(P.p.client):''}</div>
    <div class="bar"><i style="width:${pc}%"></i></div>
    <div class="ft"><span>${role?esc(role)+' · ':''}${P.done}/${P.total} 階段</span>${cur?`<span>階段截止 <span class="due ${cur.late?'late':''}">${md(cur.e)}</span></span>`:P.p.due?`<span>期限 <span class="due">${md(pd(P.p.due))}</span></span>`:''}</div>
  </button>`;
}
function taskCard(t){
  const st=status(t),p=prog(t);const cls=st.k==='blocked'?'blocked':st.over?'over':'';
  return `<button class="pcard ${cls}" data-open="${t.id}">
    <div class="hd"><span class="tb tb-internal">${t.stage}. ${esc(STAGES[t.stage])}</span>${pill(st)}</div>
    <div class="nm">${esc(t.sub)}</div>
    <div class="now">主責 <b>${esc(leadTxt(t))}</b> · ${esc(ownersTxt(t))}</div>
    <div class="bar"><i style="width:${p}%;background:${stageColor(t.stage)}"></i></div>
    <div class="ft"><span>完成 ${p}%</span><span>截止 <span class="due ${st.over?'late':''}">${md(tEnd(t))}</span></span></div>
  </button>`;
}
function renderMine(){
  const m=myM(),td=today(),h=new Date().getHours();
  const ws=new Date(td);ws.setDate(td.getDate()-((td.getDay()+6)%7));const we=weekEnd();
  $('#mWeek').textContent=`${td.getFullYear()} 年第 ${isoWeek(td)} 週 · ${md(ws)}–${md(we)}`;
  $('#mHello').textContent=(h<11?'早安':h<18?'午安':'晚安')+(m?'，'+m.name:'');
  $('#whoami').innerHTML=m?`<b>${esc(m.dept)}</b>${m.pm?' · 產品PM':''}${isBoss()?' · 可核准定案':''}${S.isAdmin?' · 管理者':''} · 以下是你負責或參與的專案`:(live()?'尚未選擇你是誰，先在上方選擇你的名字，這頁才會只顯示你的專案。':'');
  const all=myProjects(),open=all.filter(P=>!P.closed);
  const tasks=m?sorted().filter(t=>!t.locked&&inScope(t,'mine')):[];
  const curTasks=tasks.filter(t=>td>=tStart(t)||days(td,tStart(t))<=31);
  const risk=open.filter(P=>P.state.k==='over'||P.state.k==='blocked').length+tasks.filter(t=>status(t).over||t.blocked).length;
  const soon=open.filter(P=>!P.paused).reduce((a,P)=>a+P.stages.filter(x=>x.v!=='done'&&x.e>=td&&days(td,x.e)<=7).length,0)+tasks.filter(t=>prog(t)<100&&tEnd(t)>=td&&days(td,tEnd(t))<=7).length;
  const dec=needsMe().length;
  S.mineAlert=risk+dec;
  $('#mStats').innerHTML=`
   <div class="stat hot"><div class="k">我參與的專案</div><div class="v num">${open.length}<small>案進行中</small></div><div class="s">另有 ${curTasks.length} 項年度新品任務</div></div>
   <div class="stat ${risk?'alert':'calm'}"><div class="k">逾期或有問題</div><div class="v num">${risk}<small>項</small></div><div class="s">${risk?'請優先處理':'目前都在進度內'}</div></div>
   <div class="stat"><div class="k">7 天內到期</div><div class="v num">${soon}<small>個階段</small></div><div class="s">截至 ${md(addDays(td,7))}</div></div>
   <div class="stat ${dec?'alert':''}"><div class="k">${isBoss()?'待我決策':'等我處理'}</div><div class="v num">${dec}<small>項</small></div><div class="s"><a href="#bench" style="color:inherit">看待辦 →</a></div></div>`;
  $('#myClosed').checked=S.myClosed;
  const shown=sortProj(all.filter(P=>S.myClosed||!P.closed));
  let html='';
  if(shown.length)html+=`<div class="grp">專案 <span class="num">${shown.length}</span></div><div class="pgrid">${shown.map(projCard).join('')}</div>`;
  if(curTasks.length)html+=`<div class="grp">${typeBadge('internal')} 年度新品任務（我的部門，進行中與一個月內開始）<span class="num">${curTasks.length}</span></div><div class="pgrid">${curTasks.map(taskCard).join('')}</div>`;
  if(!html)html=`<div class="empty">${m?'目前沒有你負責或參與的專案。請專案主責人在專案詳情的「參與成員」把你加進去，或到「全部專案」看公司所有專案。':'選擇你的名字後，這裡會列出你負責或參與的專案。'}</div>`;
  $('#myList').innerHTML=html;
  // managers also see company-wide trouble
  const mgr=isMgr()||S.isAdmin;$('#teamRisk').hidden=!mgr;
  if(mgr){const bad=sortProj(allProjects().filter(P=>!P.closed&&(P.state.k==='over'||P.state.k==='blocked')));
    $('#riskList').innerHTML=bad.length?`<div class="plist">${projTable(bad)}</div>`:'<div class="empty">全公司目前沒有逾期或有問題的專案。</div>';}
}
function checkItem(t,i,tag){
  const c=t.checklist[i];const done=t.locked||c.done;const dis=t.locked||!canAct();
  const due=itemDue(t,i);const late=!done&&due.d<today();
  const dueTxt=`${tag?tag+' · ':''}${due.sug?'建議 ':''}${md(due.d)}${late?' · 逾期 '+days(due.d,today())+' 天':''}`;
  const edit=S.editDates&&S.open===t.id&&isMgr()&&!t.locked;
  return `<label class="check ${done?'done':''}"><input type="checkbox" id="ck-${t.id}-${i}" data-task="${t.id}" data-i="${i}" ${done?'checked':''} ${dis?'disabled':''}><span class="ct"><span>${esc(c.t)}</span>
    ${done&&c.at?`<small>${esc(nm(c.by))} · ${stamp(c.at)}</small>`:edit?`<small><input type="date" class="due-in" id="due-${t.id}-${i}" data-due-task="${t.id}" data-i="${i}" value="${c.due||''}" aria-label="${esc(c.t)} 到期日"> ${c.due?'':'（目前為建議 '+md(due.d)+'）'}</small>`:`<small class="${late?'late':''}">${esc(dueTxt)}</small>`}</span></label>`;
}

/* ---------- render: gantt ---------- */
function renderGantt(){
  const sel=$('#fDept');if(sel.options.length===1)LABELS.forEach(d=>sel.add(new Option(d,d)));
  sel.value=S.filter;
  $('#legend').innerHTML=[['lock','已定案'],['active','進行中'],['over','逾期'],['blocked','卡住']].map(([k,l])=>`<span class="pill p-${k}">${k==='lock'?lockSvg():''}${l}</span>`).join('')+'<span class="lg-base"><i></i>原訂時程</span>';
  const ps=internalProds().sort((a,b)=>(a.order||0)-(b.order||0));
  const ps_=$('#fProd');ps_.innerHTML='<option value="">年度階段</option>'+ps.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.dropped?'（停止開發）':''}</option>`).join('');
  const gp=ps.find(p=>p.id===S.gProd)||null;if(!gp)S.gProd='';ps_.value=S.gProd;
  const td=today();
  const curIdx=(td.getFullYear()-BASE_Y)*12+(td.getMonth()+1-BASE_M);
  const dim=new Date(td.getFullYear(),td.getMonth()+1,0).getDate();
  const todayPct=((curIdx+(td.getDate()-1)/dim)/NM)*100;
  const showToday=curIdx>=0&&curIdx<NM;
  const clampI=i=>Math.max(0,Math.min(NM,i));
  let h=`<div class="g-h left" style="grid-column:1/3"></div><div class="g-h years"><div>2026</div><div>2027</div></div>
   <div class="g-cellh" style="position:sticky;left:0;z-index:3;border-right:1px solid var(--line)">項目 / 次項目 / 主責</div><div class="g-cellh">負責單位</div>
   <div class="months">${Array.from({length:NM},(_,i)=>`<div class="${i===curIdx?'now':''}">${((BASE_M-1+i)%12)+1}月</div>`).join('')}</div>`;
  const ts=(gp?prodCols():sorted()).filter(t=>!S.filter||t.owners.includes(S.filter)||t.owners.includes('全公司'));
  const todayHtml=ri=>showToday?`<div class="today" style="left:${todayPct}%"></div>${ri===0?`<div class="today-tag" style="left:${todayPct}%">今天 ${md(td)}</div>`:''}`:'';
  let prev=0;
  if(gp){
    const cells=gp.cells||{};
    ts.forEach((t,ri)=>{
      const sc=pSched(gp,t),v=cells[t.id]||'',late=pLate(gp,t);
      const a=clampI(mIdx(sc.start)),b=clampI(mIdx(sc.end)+1);
      const first=t.stage!==prev;prev=t.stage;
      let base='';
      if(sc.custom&&(sc.start!==t.start||sc.end!==t.end)){const ba=clampI(mIdx(t.start)),bb=clampI(mIdx(t.end)+1);base=`<div class="g-base" style="left:calc(${ba/NM*100}% + 1px);width:calc(${(bb-ba)/NM*100}% - 2px)"></div>`;}
      const lbl=late?'逾期 '+days(pEnd(gp,t),td)+' 天':CELL_L[v];
      h+=`<div class="g-lab">${first?`<div class="stg"><b>${t.stage}</b>${esc(STAGES[t.stage])}</div>`:''}<div class="s">${esc(t.sub)}</div><div class="s">${esc(mRange(sc.start,sc.end))}${sc.custom?' · <em>自訂</em>':' · 同年度時程'}</div></div>
       <div class="g-own">${esc(ownersTxt(t))}</div>
       <div class="g-track ${ri===0?'first':''}">
         ${base}${todayHtml(ri)}
         <button class="g-bar ${v==='issue'?'blocked':late?'over':''}" style="--stage:${stageColor(t.stage)};left:calc(${a/NM*100}% + 3px);width:calc(${(b-a)/NM*100}% - 6px)" data-prod="${gp.id}" aria-label="${esc(gp.name)} ${esc(t.sub)}，${esc(lbl)}">
           <i style="width:${v==='done'?100:v==='active'?50:0}%"></i><span>${esc(lbl)}</span>
         </button>
       </div>`;
    });
    if(!ts.length)h+=`<div class="g-lab" style="grid-column:1/-1;position:static"><div class="s">沒有符合篩選的任務。</div></div>`;
    $('#ganttGrid').innerHTML=h;return;
  }
  ts.forEach((t,ri)=>{
    const st=status(t),p=prog(t);
    const a=clampI(mIdx(t.start)),b=clampI(mIdx(t.end)+1);
    const first=t.stage!==prev;prev=t.stage;
    const s=slip(t);
    let base='';
    if(hasBase(t)&&(t.baseStart!==t.start||t.baseEnd!==t.end)){const ba=clampI(mIdx(t.baseStart)),bb=clampI(mIdx(t.baseEnd)+1);base=`<div class="g-base" style="left:calc(${ba/NM*100}% + 1px);width:calc(${(bb-ba)/NM*100}% - 2px)"></div>`;}
    h+=`<div class="g-lab">${first?`<div class="stg"><b>${t.stage}</b>${esc(STAGES[t.stage])}</div>`:''}<div class="s">${esc(t.sub)}</div><div class="s">主責 <em>${esc(leadTxt(t))}</em>${s>0?` · <span style="color:var(--danger)">延後 ${s} 天</span>`:''}</div></div>
     <div class="g-own">${esc(ownersTxt(t))}</div>
     <div class="g-track ${ri===0?'first':''}">
       ${base}
       ${todayHtml(ri)}
       <button class="g-bar ${st.k==='blocked'?'blocked':st.over?'over':''} ${t.locked?'lock':''}" style="--stage:${stageColor(t.stage)};left:calc(${a/NM*100}% + 3px);width:calc(${(b-a)/NM*100}% - 6px)" data-open="${t.id}" aria-label="${esc(t.sub)}，${esc(st.l)}，完成 ${p}%">
         <i style="width:${p}%"></i><span>${t.locked?lockSvg():''}${p}%</span>
       </button>
     </div>`;
  });
  if(!ts.length)h+=`<div class="g-lab" style="grid-column:1/-1;position:static"><div class="s">沒有符合篩選的任務。</div></div>`;
  $('#ganttGrid').innerHTML=h;
}

/* ---------- render: products ---------- */
function renderProducts(){
  const cols=prodCols();
  const ps=internalProds().sort((a,b)=>(a.order||0)-(b.order||0));
  const activeN=ps.filter(p=>!p.dropped).length,dropN=ps.length-activeN;
  const lateN=ps.filter(p=>cols.some(t=>pLate(p,t))).length;
  $('#prodSummary').innerHTML=ps.length?`<div class="stat" style="min-width:200px"><div class="k">今年新品</div><div class="v num">${activeN}<small>款開發中</small></div><div class="s">${dropN?dropN+' 款停止開發':'沒有停止開發的品項'}${lateN?` · <span style="color:var(--danger)">${lateN} 款有階段逾期</span>`:''}</div></div>`:'';
  const mg=isMgr()&&canAct(),ed=canAct();
  let h='';
  if(!ps.length){h=`<div class="empty">還沒有新品名單。第 2 階段「新品定案名單」完成後，${ed?'在下方輸入品名逐款加入。':'登入並綁定人員名冊後即可加入品項。'}</div>`;}
  else{
    h=`<div class="pscroll"><table class="pm"><thead><tr><th scope="col">品項</th>${cols.map(t=>`<th scope="col">${esc(t.sub.replace(/（.*?）/g,''))}</th>`).join('')}</tr></thead><tbody>`+
    ps.map(p=>{const cells=p.cells||{};const done=cols.filter(t=>cells[t.id]==='done').length,need=cols.filter(t=>cells[t.id]!=='skip').length;
      return `<tr class="${frozenCls(p)}"><td><button class="linkbtn" data-prod="${p.id}" aria-label="${esc(p.name)} 時程">${esc(p.name)}</button><div class="sub">${p.dropped?'停止開發':p.paused?'<span class="pill p-paused">已暫停</span>':`完成 ${done}/${need}`}${mg&&!p.paused?` · <button class="linkbtn sub" style="font-weight:500" data-drop="${p.id}">${p.dropped?'恢復開發':'停止開發'}</button>`:''}</div></td>`+
      cols.map(t=>{const v=cells[t.id]||'';const sc=pSched(p,t),late=pLate(p,t);return `<td><button class="cell ${v}" data-cell="${p.id}" data-t="${t.id}" ${ed&&!frozen(p)?'':'disabled'} aria-label="${esc(p.name)} ${esc(t.sub)}：${CELL_L[v]}">${CELL_L[v]}</button><div class="cd${sc.custom?' custom':''}${late?' late':''}">${esc(mRange(sc.start,sc.end))}${late?' · 逾期':''}</div></td>`;}).join('')+'</tr>';}).join('')+
    '</tbody></table></div>';
  }
  if(ed)h+=`<div class="addrow"><label for="newProd" class="vh">新品名稱</label><input type="text" id="newProd" placeholder="新品名稱，例如：六角黃銅鋼筆 新色"><button class="btn primary sm" data-act="addProd">加入新品</button></div>`;
  $('#prodWrap').innerHTML=h;
}

/* ---------- render: all-projects tab ---------- */
function projRow(P){
  const pc=P.total?Math.round(P.done/P.total*100):0;
  return `<tr class="${frozenCls(P.p)}"><td><button class="linkbtn" ${openAttr(P)}>${esc(P.name)}</button>${P.p.client?`<div class="sub">${esc(P.p.client)}</div>`:''}</td>
    <td>${typeBadge(P.type)}</td><td>${esc(P.p.lead?pname(P.p.lead):'未指定')}</td>
    <td>${P.cur&&!frozen(P.p)?esc(P.cur.n)+`<div class="sub">${md(P.cur.s)}–${md(P.cur.e)}</div>`:'—'}</td>
    <td><div class="row" style="flex-wrap:nowrap"><div class="bar"><i style="width:${pc}%"></i></div><span class="num sub">${P.done}/${P.total}</span></div></td>
    <td class="num">${ymd(P.start)} – ${ymd(P.end)}</td><td>${pill(P.state)}</td></tr>`;
}
const projTable=list=>list.length?`<table class="pl"><thead><tr><th scope="col">專案</th><th scope="col">類型</th><th scope="col">主責</th><th scope="col">目前階段</th><th scope="col">進度</th><th scope="col">期間</th><th scope="col">狀態</th></tr></thead><tbody>${list.map(projRow).join('')}</tbody></table>`:'<div class="empty" style="margin:12px">沒有符合的專案。</div>';
function fillLead(sel){if(!sel)return;const mem=memberList();const want=mem.map(m=>m.id).join(',');if(sel.dataset.ids===want)return;const v=sel.value;sel.dataset.ids=want;sel.innerHTML='<option value="">未指定</option>'+mem.map(m=>`<option value="${m.id}">${esc(m.name)}（${esc(m.dept)}）</option>`).join('');sel.value=v;}
function syncForm(f,ty){
  const box=$('#'+f+'Form');if(!box)return;box.hidden=!canAct();
  fillLead($('#'+f+'Lead'));const st=$('#'+f+'Start');if(st&&!st.value)st.value=iso(today());
  box.querySelectorAll('[data-ext]').forEach(el=>el.hidden=ty==='internal');
  const T=PTYPES[ty],ks=$('#'+f+'Kind');
  if(ks){ks.closest('label').hidden=!T.kinds;if(T.kinds&&!ks.options.length)ks.innerHTML=Object.entries(T.kinds).map(([k,x])=>`<option value="${k}">${esc(x.l)}</option>`).join('');}
  const lab=(id,txt)=>{const l=$('#'+f+id)?.closest('label');if(l)l.firstChild.textContent=txt;};
  const dueAuto=S.dueAuto[f]!==false;
  lab('Client',ty==='project'?'通路／對象（選填）':'客戶');lab('Due',(ty==='project'?'完成期限':'客戶交期')+(dueAuto?'（自動）':'（自訂）'));
  const hint=$('#'+f+'Hint');
  if(ty==='internal'){hint.textContent='內部新品會加入「內部新品開發」分頁，沿用年度階段時程，之後可在產品表個別調整，用不到的階段可設為「不需要」。';return;}
  const key=ty+'/'+(T.kinds?ks.value:'');let D=S.stDraft[f];
  if(!D||D.key!==key){D=S.stDraft[f]={key,list:tplOf(ty,T.kinds?ks.value:'').map(([k,n,d])=>({k,n,d,on:true}))};drawStages(f);}
  const on=D.list.filter(x=>x.on),tot=on.reduce((a,x)=>a+x.d,0);
  if(!on.length){hint.textContent='請至少勾選一個階段。';return;}
  const s0=nextWork(st.value?pd(st.value):today()),dueEl=$('#'+f+'Due');
  const workEnd=addWork(s0,tot-1);
  // automatic deadline: last stage + buffer; a typed deadline wins until reset
  if(dueAuto)dueEl.value=iso(addWork(workEnd,BUF));
  const reset=dueAuto?'':` <button class="linkbtn sub" data-act="dueAuto" data-f="${f}">改回自動計算</button>`;
  const flow=`${on.length} 個階段：${on.map(x=>esc(x.n)).join(' → ')}。`;
  const hs=holidaysIn(s0,dueEl.value?pd(dueEl.value):workEnd),names=[...new Set(hs.map(h=>h[1].replace('補假','')))];
  const holTxt=(hs.length?`期間避開 ${hs.length} 天國定假日（${names.join('、')}）。`:'')+(iso(dueEl.value?pd(dueEl.value):workEnd)>HOLI_UNTIL?`<span style="color:var(--warn)">${HOLI_UNTIL.slice(0,4)} 年以後的國定假日尚未公布，只扣除週末。</span>`:'');
  if(dueAuto)hint.innerHTML=`${flow}共 ${fmtDur(tot)}，週末與國定假日不計；${ymd(s0)} 開始、預計 ${ymd(workEnd)} 完成；期限自動設為再加 ${BUF} 個工作天緩衝：<b>${ymd(pd(dueEl.value))}</b>。${holTxt}`;
  else if(!dueEl.value)hint.innerHTML=`${flow}請填期限，或${reset}`;
  else{const last=addWork(pd(dueEl.value),-BUF),av=countWork(s0,last);
    hint.innerHTML=av<on.length?`<span style="color:var(--danger)">期限太近：扣掉 ${BUF} 個工作天緩衝後只剩 ${Math.max(av,0)} 個工作天，排不下 ${on.length} 個階段。</span>${reset}`
      :`${flow}依你填的期限排程：扣掉 ${BUF} 個工作天緩衝，各階段等比例排進 ${ymd(s0)}–${ymd(last)}（${av} 個工作天，範本需要 ${tot} 個）${av<tot?'，<span style="color:var(--danger)">比範本緊</span>':''}。${holTxt}${reset}`;}
}
// editable stage list in the create form: untick what this project skips, rename, change days, add more
function drawStages(f){
  const el=$('#'+f+'Stages'),D=S.stDraft[f];if(!el||!D)return;
  el.innerHTML='<div class="sub">階段：取消勾選代表這個專案不需要；天數是工作天（不含週末與國定假日），可以改。</div>'+D.list.map((x,i)=>`<div class="stg-row">
    <input type="checkbox" id="${f}-so-${i}" data-sf="${f}" data-si="${i}" data-sp="on" ${x.on?'checked':''} aria-label="包含 ${esc(x.n)}">
    <label for="${f}-sn-${i}" class="vh">階段名稱</label><input type="text" id="${f}-sn-${i}" data-sf="${f}" data-si="${i}" data-sp="n" value="${esc(x.n)}">
    <label for="${f}-sd-${i}" class="vh">${esc(x.n)} 天數</label><input type="number" id="${f}-sd-${i}" data-sf="${f}" data-si="${i}" data-sp="d" min="1" max="365" value="${x.d}"><span class="sub">天</span></div>`).join('')+
    `<button class="btn sm" data-act="addFormStage" data-f="${f}" style="justify-self:start">＋ 新增階段</button>`;
}
function setFormStage(el){
  const f=el.dataset.sf,D=S.stDraft[f],x=D&&D.list[+el.dataset.si];if(!x)return;const k=el.dataset.sp;
  if(k==='on')x.on=el.checked;else if(k==='d'){x.d=Math.min(365,Math.max(1,Math.round(+el.value||1)));if(el.type==='number'&&document.activeElement!==el)el.value=x.d;}else x.n=el.value;
  syncForm(f,f==='af'?$('#afType').value:S.tab);
}
function renderAll(){
  const list=allProjects();const open=list.filter(P=>!P.closed);
  $('#allStats').innerHTML=TYPE_KEYS.map(ty=>{const l=open.filter(P=>P.type===ty);const o=l.filter(P=>P.state.k==='over'||P.state.k==='blocked').length;
    const nx=l.filter(P=>P.due>=today()).sort((a,b)=>a.due-b.due)[0];
    return `<button class="stat" data-tab="${ty}"><div class="k">${typeBadge(ty)}</div><div class="v num">${l.length}<small>${ty==='internal'?'款開發中':'案進行中'}</small></div><div class="s">${o?`<span style="color:var(--danger)">${o} 項落後或有問題</span>`:'沒有落後'}${nx?` · 最近交期 ${md(nx.due)}`:''}</div></button>`;}).join('')+
    `<div class="stat hot"><div class="k">全公司</div><div class="v num">${open.length}<small>個專案進行中</small></div><div class="s">${open.filter(P=>P.state.k==='over').length} 項逾期</div></div>`;
  $('#allFilter').innerHTML='<span>類型</span>'+[['','全部']].concat(TYPE_KEYS.map(k=>[k,PTYPES[k].l])).map(([k,l])=>`<button class="chip" aria-pressed="${S.allType===k}" data-tfilter="${k}">${l}</button>`).join('');
  $('#allClosed').checked=S.showClosed;$('#allLegend').innerHTML=dgLegend();applyPview('all');
  const shown=sortProj(list.filter(P=>(!S.allType||P.type===S.allType)&&(S.showClosed||!P.closed)));
  $('#allGantt').innerHTML=dateGantt(shown,'專案','all');zoomBar('all');
  $('#allList').innerHTML=projTable(shown);
  $('#allBanner').innerHTML=list.length?'':'<div class="banner">還沒有任何專案。用下方表單新增第一個專案。</div>';
  syncForm('af',$('#afType').value);
}
function renderType(ty){
  const T=PTYPES[ty];
  $('#tyEyebrow').textContent=T.l;$('#tyTitle').textContent=T.l+'時程';
  $('#tyDesc').textContent=T.hint+' 點專案名稱可調整各階段日期、切換狀態與留言。';
  const list=typedProjs(ty).map(normProj);const open=list.filter(P=>!P.closed);
  const over=open.filter(P=>P.state.k==='over').length;
  $('#tySummary').innerHTML=`<div class="stat" style="min-width:200px"><div class="k">進行中</div><div class="v num">${open.length}<small>案</small></div><div class="s">${over?`<span style="color:var(--danger)">${over} 案逾期</span>`:'沒有逾期'}</div></div>`;
  $('#tyClosed').checked=S.showClosed;$('#tyLegend').innerHTML=dgLegend();applyPview('ty');
  const shown=sortProj(list.filter(P=>S.showClosed||!P.closed));
  $('#tyBanner').innerHTML=list.length?'':`<div class="banner">還沒有${T.l}。${canAct()?'用下方表單建立，時程會依範本自動排好。':'登入並綁定人員名冊後即可建立專案。'}</div>`;
  $('#tyGantt').innerHTML=dateGantt(shown,'專案 / 客戶','ty');zoomBar('ty');
  // stage list per project: each project keeps its own stages, so they flow in a row instead of fixed columns
  const ed=canAct();
  $('#tyList').innerHTML=shown.length?`<table class="pm"><thead><tr><th scope="col">專案</th><th scope="col" style="text-align:left">階段</th><th scope="col">狀態</th></tr></thead><tbody>`+shown.map(P=>{const p=P.p,kl=kindL(p);
    return `<tr class="${frozenCls(p)}"><td><button class="linkbtn" data-proj="${esc(p.id)}">${esc(p.name)}</button><div class="sub">${kl?esc(kl)+' · ':''}${esc(p.client||'')}${p.client?' · ':''}主責 ${esc(p.lead?pname(p.lead):'未指定')}${p.due?' · 期限 '+md(pd(p.due)):''}</div></td>
      <td style="text-align:left"><div class="stg-flow">${(p.stages||[]).map(x=>{const v=x.v||'',N=P.stages.find(y=>y.k===x.k),late=!!N&&N.late;
        return `<div><button class="cell ${v}" data-pcell="${esc(p.id)}" data-k="${esc(x.k)}" ${ed&&!frozen(p)?'':'disabled'} aria-label="${esc(p.name)} ${esc(x.n)}：${CELL_L[v]}">${esc(x.n)}</button><div class="cd${late?' late':''}">${CELL_L[v]}${v==='skip'?'':' · '+md(pd(x.start))+'–'+md(pd(x.end))}${late?' · 逾期':''}</div></div>`;}).join('')}</div></td>
      <td>${pill(P.state)}</td></tr>`;}).join('')+'</tbody></table>':'';
  $('#tyList').hidden=!shown.length;
  syncForm('tf',ty);
}
// 時程圖 / 清單 / 兩者 — one choice shared by the overview and the type tabs
function applyPview(f){
  $('#'+f+'View').innerHTML=[['both','全部顯示'],['timeline','只看時程圖'],['list','只看清單']].map(([k,l])=>`<button aria-pressed="${S.pview===k}" data-pview="${k}">${l}</button>`).join('');
  $('#'+f+'Timeline').hidden=S.pview==='list';
  document.querySelectorAll(`#${f}Table [data-v=list]`).forEach(el=>el.hidden=S.pview==='timeline');
}
function renderTabs(){
  const n=ty=>S.products.filter(p=>pType(p)===ty&&!normProj(p).closed).length;
  document.querySelectorAll('.tab').forEach(b=>{const k=b.dataset.tab;b.setAttribute('aria-selected',String(k===S.tab));b.tabIndex=k===S.tab?0:-1;
    const c=TAB_L[k]?'':n(k);b.innerHTML=esc(TAB_L[k]||PTYPES[k].l)+(c?`<span class="num">${c}</span>`:'')+(k==='mine'&&S.mineAlert?`<span class="dot" title="逾期、有問題或等你處理">${S.mineAlert}</span>`:'');});
  ['mine','all','internal','admin'].forEach(k=>$('#pane-'+k).hidden=S.tab!==k);
  const tyOn=DATED_TABS.includes(S.tab);$('#pane-type').hidden=!tyOn;if(tyOn)$('#pane-type').setAttribute('aria-labelledby','tab-'+S.tab);
  if(S.tab==='all')renderAll();else if(tyOn)renderType(S.tab);
  buildNav();
}
function setTab(t,scroll){
  if(!TAB_KEYS.includes(t))t='mine';
  S.tab=t;
  const h='#'+(t==='internal'?'overview':t);if(location.hash!==h)history.replaceState(null,'',h);
  if(t==='admin'&&S.isAdmin&&!S.hist&&!S.histLoading)loadHist();
  renderTabs();if(scroll)scrollTo({top:0});onScroll();
}

/* ---------- render: edit history (admins) ---------- */
const COL_L={tasks:'年度階段任務',products:'專案',notes:'留言',files:'檔案',people:'人員名冊',settings:'提醒規則'};
const FIELD_L={start:'開始',end:'結束',due:'期限',client:'客戶／對象',lead:'主責人',members:'參與成員',dropped:'停止',locked:'定案鎖定',review:'提交審核',blocked:'卡住',changeRequest:'變更申請',name:'名稱',dept:'部門',email:'Email',pm:'產品PM',sched:'個別時程',kind:'專案性質',type:'類型',owners:'負責單位',sub:'名稱',stage:'階段',offsets:'截止前提醒',ccPM:'副本給產品PM',overdueDaily:'逾期每日提醒',escalateDays:'逾期升級天數',decisionDays:'決策時限',weeklyDigest:'每週摘要',paused:'暫停',emailMode:'Email 寄送模式',testTo:'測試信箱'};
async function loadHist(){
  if(!S.auditApi||!S.isAdmin)return;S.histLoading=true;renderHistory();
  try{S.hist=await S.auditApi.list(500);}catch(e){console.error(e);S.hist=S.hist||[];toast('讀取編輯紀錄失敗，請稍後再試。');}
  S.histLoading=false;renderHistory();
}
function fv(k,v){
  if(k==='paused'&&!v)return '進行中';
  if(v==null||v==='')return '空白';
  if(k==='lead')return pname(v);
  if(k==='members')return (v||[]).map(pname).join('、')||'無';
  if(typeof v==='boolean')return v?'是':'否';
  if(k==='blocked')return `等${v.waitingOn}：${v.reason}`;
  if(k==='changeRequest')return v.reason||'有';
  if(k==='paused')return '暫停中'+(v.reason?'（'+v.reason+'）':'');
  if(k==='emailMode')return MAIL_L[v]||v;
  if(k==='sched')return Object.keys(v).length+' 個階段自訂';
  if(k==='due'||k==='start'||k==='end')return String(v).replace(/-/g,'/');
  if(Array.isArray(v))return v.join('、');
  if(typeof v==='object')return JSON.stringify(v).slice(0,80);
  return String(v);
}
function chLines(r){
  const out=[];
  for(const [k,{b,a}] of Object.entries(r.ch||{})){
    if(k==='checklist'&&Array.isArray(a)){const B=Array.isArray(b)?b:[];
      a.forEach((x,i)=>{const y=B[i];if(!y){out.push(`新增檢查項目「${x.t}」`);return;}
        if(!!x.done!==!!y.done)out.push(`${x.done?'勾選完成':'取消勾選'}「${x.t}」`);
        if((x.due||'')!==(y.due||''))out.push(`「${x.t}」到期日 ${fv('due',y.due||'')} → ${fv('due',x.due||'')}`);});
      continue;}
    if(k==='stages'&&Array.isArray(a)){const B=Array.isArray(b)?b:[];
      a.forEach(x=>{const y=B.find(z=>z.k===x.k);if(!y){out.push(`新增階段「${x.n}」`);return;}
        if((x.v||'')!==(y.v||''))out.push(`階段「${x.n}」：${CELL_L[y.v||'']} → ${CELL_L[x.v||'']}`);
        if(x.start!==y.start||x.end!==y.end)out.push(`階段「${x.n}」時程 ${fv('due',y.start)}–${fv('due',y.end)} → ${fv('due',x.start)}–${fv('due',x.end)}`);
        if(x.n!==y.n)out.push(`階段改名「${y.n}」→「${x.n}」`);});
      B.forEach(y=>{if(!a.some(x=>x.k===y.k))out.push(`移除階段「${y.n}」`);});continue;}
    if(k==='cells'){const B=b||{},A=a||{};
      new Set([...Object.keys(A),...Object.keys(B)]).forEach(t=>{if((A[t]||'')!==(B[t]||'')){const tk=S.tasks.find(x=>x.id===t);out.push(`「${tk?tk.sub.replace(/（.*?）/g,''):t}」：${CELL_L[B[t]||'']} → ${CELL_L[A[t]||'']}`);}});continue;}
    out.push(`${FIELD_L[k]||k}：${fv(k,b)} → ${fv(k,a)}`);
  }
  return out;
}
const docName=(col,id)=>{if(col==='tasks'){const t=S.tasks.find(x=>x.id===id);return t?t.sub:'';}if(col==='products'){const p=S.products.find(x=>x.id===id);return p?p.name:'';}if(col==='people')return S.people[id]?.name||'';return '';};
const targetName=id=>docName('tasks',id)||docName('products',id)||'（已刪除的項目）';
function histItem(r){
  const lab=r.col==='products'?(PTYPES[r.ty]?.l||'專案'):(COL_L[r.col]||r.col);
  const name=r.name||docName(r.col,r.doc)||r.doc;
  let op='修改',cls='',title='',lines=[];
  if(r.op==='add'&&r.col==='notes'){op='留言';title=`在「${targetName(r.target)}」${r.data?.kind==='decision'?'記錄決策':'留言'}`;lines=[String(r.data?.text||'').slice(0,200)];}
  else if(r.op==='add'&&r.col==='files'){op='上傳';cls='new';title=`上傳檔案「${r.data?.name||''}」到「${targetName(r.target)}」`;}
  else if(r.op==='create'){op='新增';cls='new';title=`建立${lab}「${name}」`;}
  else if(r.op==='delete'){op='刪除';cls='del';title=`刪除${lab}「${name}」`;}
  else{title=`${lab}「${name}」`;lines=chLines(r);}
  // jump to what was changed, when it still exists
  const oid=r.col==='notes'||r.col==='files'?r.target:r.doc;
  const p=S.products.find(x=>x.id===oid),t=S.tasks.find(x=>x.id===oid);
  const attr=p?(isInternal(p)?`data-prod="${esc(p.id)}"`:`data-proj="${esc(p.id)}"`):t?`data-open="${esc(t.id)}"`:'';
  return {op,cls,title,lines,attr,lab};
}
const histWho=r=>S.claims[r.uid]&&S.people[S.claims[r.uid]]?pname(S.claims[r.uid]):(r.who||r.email||'某位同事');
function renderHistory(){
  const sec=$('#history');sec.hidden=!S.isAdmin;if(!S.isAdmin)return;
  if(S.histLoading&&!S.hist){$('#histList').innerHTML='<div class="empty">讀取中…</div>';return;}
  if(!S.hist){$('#histList').innerHTML='<div class="empty">打開這個分頁時會讀取最近 500 筆紀錄。</div>';return;}
  const whoSel=$('#hWho');const names=[...new Set(S.hist.map(histWho))].sort();const want=names.join('|');
  if(whoSel.dataset.k!==want){whoSel.dataset.k=want;whoSel.innerHTML='<option value="">全部</option>'+names.map(n=>`<option>${esc(n)}</option>`).join('');}
  whoSel.value=S.hWho;$('#hType').value=S.hType;
  const q=S.hQ.trim().toLowerCase();
  const rows=S.hist.map(r=>({r,w:histWho(r),d:histItem(r)})).filter(({r,w,d})=>(!S.hWho||w===S.hWho)&&(!S.hType||r.col===S.hType)&&(!q||(d.title+' '+d.lines.join(' ')).toLowerCase().includes(q)));
  if(!S.hist.length){$('#histList').innerHTML='<div class="empty">還沒有編輯紀錄。從這個版本上線後，每一次修改都會記錄在這裡。</div>';return;}
  if(!rows.length){$('#histList').innerHTML='<div class="empty">沒有符合篩選的紀錄。</div>';return;}
  let h='<div class="hist">',day='';
  rows.forEach(({r,w,d})=>{const dt=new Date(r.at);const k=ymd(dt);
    if(k!==day){day=k;h+=`<div class="hday">${k}（${'日一二三四五六'[dt.getDay()]}）</div>`;}
    h+=`<div class="hrow"><span class="t">${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}</span><span class="u" title="${esc(r.email||'')}">${esc(w)}</span>
      <div class="w"><span class="op ${d.cls}">${esc(d.op)}</span>${d.attr?`<button class="linkbtn" ${d.attr}>${esc(d.title)}</button>`:`<b>${esc(d.title)}</b>`}${d.lines.length?`<ul>${d.lines.slice(0,12).map(l=>`<li>${esc(l)}</li>`).join('')}${d.lines.length>12?`<li>…另有 ${d.lines.length-12} 項</li>`:''}</ul>`:''}</div></div>`;});
  $('#histList').innerHTML=h+'</div>'+(S.hist.length>=500?'<p class="sub">只顯示最近 500 筆。</p>':'');
}

/* ---------- section nav for whichever tab is open ---------- */
let navSecs=[];
function buildNav(){
  const pane=[...document.querySelectorAll('main [role=tabpanel]')].find(p=>!p.hidden);
  navSecs=pane?[...pane.querySelectorAll('[data-nav]')].filter(el=>!el.closest('[hidden]')):[];
  const nav=$('#secNav');const want=S.tab+':'+navSecs.map(el=>el.id).join('|');
  if(nav.dataset.k!==want){nav.dataset.k=want;nav.innerHTML=navSecs.map(el=>`<a href="#${el.id}">${esc(el.dataset.nav)}</a>`).join('');}
}

/* ---------- render: dashboard ---------- */
function renderDash(){
  const ts=sorted();const td=today();
  const rateOf=list=>{const it=list.flatMap(t=>t.locked?t.checklist.map(()=>({done:true})):t.checklist);return it.length?Math.round(it.filter(c=>c.done).length/it.length*100):0;};
  $('#stageRates').innerHTML=Object.keys(STAGES).map(k=>{const l=ts.filter(t=>t.stage==k);if(!l.length)return '';const r=rateOf(l);return `<div class="mrow"><span>${k}. ${STAGES[k]}</span><div class="bar"><i style="width:${r}%;background:${stageColor(k)}"></i></div><span class="num">${r}%</span></div>`;}).join('')||'<div class="empty">尚無任務。</div>';
  $('#deptRates').innerHTML=LABELS.filter(d=>ts.some(t=>t.owners.includes(d))).map(d=>{const l=ts.filter(t=>t.owners.includes(d));const r=rateOf(l);const o=l.filter(t=>status(t).over).length;return `<div class="mrow"><span>${d}${o?` <span class="pill p-over">逾期 ${o}</span>`:''}</span><div class="bar"><i style="width:${r}%"></i></div><span class="num">${r}%</span></div>`;}).join('');
  const al=ts.filter(t=>!t.locked&&(status(t).over||t.blocked||t.review)||t.changeRequest);
  $('#alerts').innerHTML=al.length?al.map(t=>`<div class="ms"><span class="d">${md(tEnd(t))}</span><button class="linkbtn" data-open="${t.id}">${esc(t.sub)}</button><span class="r">${t.changeRequest?'<span class="pill p-review">變更申請</span>':pill(status(t))}</span></div>`).join(''):'<div class="empty">沒有逾期、卡住或待決策的項目。</div>';
  const sl=ts.filter(t=>slip(t)>0);
  const tot=sl.reduce((a,t)=>a+slip(t),0);
  $('#slips').innerHTML=sl.length?`<div class="sub" style="margin-bottom:6px">共 ${sl.length} 項延後，累計 ${tot} 天</div>`+sl.map(t=>`<div class="ms"><span class="d">${md(bEnd(t))}→</span><button class="linkbtn" data-open="${t.id}">${esc(t.sub)}</button><span class="r">${slipPill(t)}</span></div>`).join(''):'<div class="empty">所有任務都維持原訂時程。調整時程時，原訂日期會保留在這裡。</div>';
  const ev=[];ts.forEach(t=>{if(t.locked)return;ev.push({d:tStart(t),t,txt:'開始'});ev.push({d:tEnd(t),t,txt:'截止'});});
  const up=ev.filter(e=>e.d>=td).sort((a,b)=>a.d-b.d).slice(0,6);
  $('#miles').innerHTML=up.length?up.map(e=>`<div class="ms"><span class="d">${e.d.getFullYear()!==td.getFullYear()?e.d.getFullYear()+'/':''}${md(e.d)}</span><button class="linkbtn" data-open="${e.t.id}">${esc(e.t.sub)} ${e.txt}</button><span class="num sub r">${days(td,e.d)} 天後 · 主責 ${esc(leadTxt(e.t))}</span></div>`).join(''):'<div class="empty">沒有即將到來的里程碑。</div>';
}

/* ---------- render: reminders ---------- */
function renderRemind(){
  const set=S.setDraft||settings();const mg=isMgr()&&canAct();const dis=mg?'':'disabled';
  $('#remSettings').innerHTML=`<div class="form">
    <div class="field"><span>截止前提醒主責人</span><div class="opts">${OFFSET_CHOICES.map(o=>`<label><input type="checkbox" id="off-${o}" data-off="${o}" ${set.offsets.includes(o)?'checked':''} ${dis}>${o===0?'當天':'前 '+o+' 天'}</label>`).join('')}</div></div>
    <div class="field"><span>升級通知</span>
      <label class="inline"><input type="checkbox" id="s-ccPM" ${set.ccPM?'checked':''} ${dis}>截止前 3 天內副本給產品PM</label>
      <label class="inline"><input type="checkbox" id="s-over" ${set.overdueDaily?'checked':''} ${dis}>逾期後每天提醒</label>
      <label class="inline">逾期 <input type="number" id="s-esc" min="1" max="30" value="${set.escalateDays}" ${dis}> 天起副本給老闆</label></div>
    <div class="field"><span>決策時限</span><label class="inline">提交審核後 <input type="number" id="s-dec" min="1" max="15" value="${set.decisionDays}" ${dis}> 個工作天未核准，提醒老闆</label></div>
    <div class="field"><span>每週摘要</span><label class="inline"><input type="checkbox" id="s-week" ${set.weeklyDigest?'checked':''} ${dis}>每週一寄本週重點給全體成員</label></div>
    ${mg?'<button class="btn primary sm" data-act="saveSet" style="justify-self:start">儲存規則</button>':'<small class="sub">由產品PM 或老闆調整規則。</small>'}
  </div>`;
  const rs=reminders();
  $('#previewTitle').textContent=`今天（${md(today())}）會寄出的提醒`;
  if(!memberList().length)$('#remPreview').innerHTML='<div class="empty">還沒有人員名冊，提醒不會寄給任何人。</div>';
  else $('#remPreview').innerHTML=rs.length?rs.map(r=>`<div class="mail"><div class="to"><b>${esc(r.m.name)}（${esc(r.m.dept)}${r.m.pm?'・產品PM':''}）</b><span class="sub">${r.m.email?esc(r.m.email):'<span style="color:var(--danger)">未填 Email，無法寄送</span>'}</span></div><ul>${r.items.map(i=>`<li class="${i.kind==='over'?'over':''}">${esc(i.label)}：${esc(i.txt)}</li>`).join('')}</ul></div>`).join(''):'<div class="empty">依目前規則，今天沒有需要寄出的提醒。</div>';
  renderMailMode();
  // people roster
  const mem=memberList();
  const adm=S.isAdmin&&live();
  const boundBy=pid=>Object.keys(S.claims).filter(u=>S.claims[u]===pid);
  let h='';
  if(!mem.length)h+='<div class="empty" style="margin-bottom:12px">還沒有人員。</div>';
  h+='<div class="members">'+mem.map(m=>{const bb=boundBy(m.id);const bind=bb.length?`<span class="sub">已綁定${bb.length>1?`<span style="color:var(--danger)">（${bb.length} 個帳號）</span>`:''}${adm?bb.map(u=>` · ${esc(nm(u))} <button class="linkbtn sub" style="font-weight:500" data-unbind="${u}">解除</button>`).join(''):''}</span>`:'<span class="sub">尚未綁定帳號</span>';
    return adm?`<div class="mem"><div><b>${esc(m.name)}</b><div>${bind}</div></div>
     <div style="display:grid;gap:4px"><select id="md-${m.id}" data-pdept="${m.id}" aria-label="${esc(m.name)} 部門">${DEPTS.map(d=>`<option ${d===m.dept?'selected':''}>${d}</option>`).join('')}</select><label class="inline sub"><input type="checkbox" id="pm-${m.id}" data-ppm="${m.id}" ${m.pm?'checked':''}>兼產品PM</label></div>
     <input type="email" id="me-${m.id}" data-pemail="${m.id}" value="${esc(m.email||'')}" placeholder="name@ystudiostyle.com" aria-label="${esc(m.name)} Email">
     <button class="btn sm" data-rmp="${m.id}">移除</button></div>`
    :`<div class="mem"><div><b>${esc(m.name)}</b><div>${bind}</div></div><span>${esc(m.dept)}${m.pm?'・產品PM':''}</span><span class="sub">${esc(m.email||'未填 Email')}</span><span></span></div>`;}).join('')+'</div>';
  if(adm)h+=`<div class="addrow" style="margin-top:16px"><label for="npName" class="vh">姓名</label><input type="text" id="npName" placeholder="姓名" style="max-width:160px"><label for="npDept" class="vh">部門</label><select id="npDept">${DEPTS.map(d=>`<option>${d}</option>`).join('')}</select><label for="npEmail" class="vh">Email</label><input type="text" id="npEmail" placeholder="Email" style="max-width:260px"><button class="btn primary sm" data-act="addPerson">加入人員</button></div>`;
  else if(live())h+='<p class="sub" style="margin-top:12px">名冊由網站擁有者或編輯者維護。</p>';
  $('#memberPanel').innerHTML=h;
  const lg=S.logs.slice().sort((a,b)=>b.id.localeCompare(a.id)).slice(0,7);
  $('#remLog').innerHTML=lg.length?lg.map(l=>`<div class="ms"><span class="d">${esc(l.id.slice(5).replace('-','/'))}</span><span>${esc(l.summary||'')}</span><span class="sub r">${l.sent||0} 封</span></div>`).join(''):'<div class="empty">還沒有寄出紀錄。排程開始後，每天的寄送摘要會出現在這裡。</div>';
}

/* ---------- email sending switch (admins): off → test (everything to one inbox) → live ---------- */
const MAIL_L={off:'關閉',test:'測試',live:'正式寄送'};
function renderMailMode(){
  const el=$('#mailMode');if(!el)return;
  const set=settings(),mode=set.emailMode||'off',adm=S.isAdmin&&live(),to=set.testTo||S.myEmail||'管理者信箱';
  const desc={off:'目前不寄任何 Email。',test:`每天早上 8:45 把所有人的提醒合併成一封，只寄到 ${to}，其他同事不會收到。確認內容沒問題後再改成「正式寄送」。`,live:'每天早上 8:45 寄給每一位收件人自己的提醒。'}[mode];
  const lastLog=S.logs.slice().sort((a,b)=>String(b.id).localeCompare(String(a.id)))[0];
  el.innerHTML=`<h3>寄送狀態 <span class="pill ${mode==='live'?'p-done':mode==='test'?'p-review':'p-todo'}">${MAIL_L[mode]}</span></h3>
    <p class="sub" style="margin:4px 0 0">${esc(desc)}${lastLog?` 最近一次：${esc(String(lastLog.id).slice(5).replace('-','/'))} ${esc(lastLog.summary||'')}`:''}</p>
    ${adm?`<div class="row" style="margin-top:12px;gap:12px;align-items:center">
      <span class="vsw" role="group" aria-label="寄送模式">${['off','test','live'].map(k=>`<button data-mailmode="${k}" aria-pressed="${mode===k}">${MAIL_L[k]}</button>`).join('')}</span>
      <label class="inline" for="testTo">測試信寄到 <input type="email" id="testTo" value="${esc(set.testTo||'')}" placeholder="${esc(S.myEmail||'name@ystudiostyle.com')}" style="width:250px"></label>
      <button class="btn sm primary" data-act="mailTest" ${S.mailBusy?'disabled':''}>${S.mailBusy?'寄送中…':'現在寄一封測試信'}</button></div>
      <p class="sub" style="margin:6px 0 0">${S.mailMsg?esc(S.mailMsg):'測試信會把今天所有人的提醒合併寄到上面的信箱，不會寄給其他同事。'}</p>`
    :'<p class="sub" style="margin:6px 0 0">由管理者切換寄送模式。</p>'}`;
}
function saveMailSet(patch){const d={...settings(),...patch};S.settings=d;if(S.setDraft)Object.assign(S.setDraft,patch);render();queue('set',()=>S.db.doc('settings/reminders').set(d));}
function setMailMode(b){
  if(!S.isAdmin||!live())return;const k=b.dataset.mailmode;if(k===(settings().emailMode||'off'))return;
  if(k==='live'&&b.dataset.confirm!=='1'){b.dataset.confirm='1';b.textContent='確定寄給所有人？再按一次';return;}
  saveMailSet({emailMode:k});S.mailMsg='';toast(k==='live'?'已開始正式寄送，明天 8:45 起寄給每位收件人':k==='test'?'已切到測試模式，明天 8:45 起只寄到測試信箱':'已關閉 Email 提醒');
}
async function mailTest(){
  if(!S.mail){toast('寄信功能尚未設定');return;}
  S.mailBusy=true;S.mailMsg='';renderMailMode();
  try{const r=await S.mail.send({test:true,to:settings().testTo||''});
    S.mailMsg=`已寄出測試信到 ${r.to}：今天共有 ${r.people} 位收件人、${r.items} 則提醒${r.noEmail?`（${r.noEmail} 位沒有填 Email）`:''}。請到信箱查看，若沒看到請檢查垃圾郵件。`;}
  catch(e){console.error(e);S.mailMsg='寄送失敗：'+(e.message||e)+(/not found|404|Failed to send a request/i.test(e.message||'')?'（後台的寄信功能可能還沒部署完成）':'');}
  S.mailBusy=false;renderMailMode();
}

/* ---------- render: drawer ---------- */
// workdays a paused project has been on hold: from the pause day up to yesterday
function pausedWork(p){const ps=pausedSince(p);if(!ps)return 0;ps.setHours(0,0,0,0);return Math.max(0,countWork(ps,addDays(today(),-1)));}
function pauseBox(p){
  if(p.dropped)return '';const ed=canEditProj(p);
  if(p.paused){
    const ps=pausedSince(p),w=pausedWork(p);
    const btns=!ed?'':!isInternal(p)&&w>0
      ?`<div class="row"><button class="btn primary sm" data-act="resumeProj" data-shift="${w}">恢復，未完成階段與期限順延 ${w} 個工作天</button><button class="btn sm" data-act="resumeProj" data-shift="0">恢復，時程不變</button></div>`
      :`<div class="row"><button class="btn primary sm" data-act="resumeProj" data-shift="0">恢復${isInternal(p)?'此品項':'專案'}</button></div>`;
    return `<div class="box paused"><div><b>⏸ ${isInternal(p)?'此品項':'專案'}暫停中</b>${ps?` · 自 ${ymd(ps)} 起`:''}${w?`，已暫停 ${w} 個工作天`:''}${p.paused.by?` · ${esc(nm(p.paused.by))}`:''}</div>
      ${p.paused.reason?`<div>原因：${esc(p.paused.reason)}</div>`:''}<div class="sub">暫停期間不能切換狀態，也不算逾期、不寄提醒。</div>${btns}</div>`;
  }
  if(!ed||S.form!=='pause')return '';
  return `<div class="box plain"><b>暫停${isInternal(p)?'此品項':'專案'}</b><label for="pzReason" class="vh">暫停原因</label><input type="text" id="pzReason" placeholder="暫停原因（選填），例如：客戶延後決定">
    <div class="sub">暫停後會變成灰色凍結：不能切換狀態、不算逾期、不寄提醒。恢復時可以選擇把剩下的時程往後順延。</div>
    <div class="row"><button class="btn primary sm" data-act="pauseProj">確定暫停</button><button class="btn sm" data-act="form" data-f="">取消</button></div></div>`;
}
function renderProdDrawer(){
  const p=S.products.find(x=>x.id===S.openProd);const dw=$('#dw');
  if(!p){dw.innerHTML='';return;}
  const cols=prodCols(),cells=p.cells||{},mg=isMgr()&&canAct()&&!frozen(p);
  const nCustom=cols.filter(t=>pSched(p,t).custom).length;
  const rows=cols.map(t=>{const sc=pSched(p,t),v=cells[t.id]||'',late=pLate(p,t);
    return `<tr><th scope="row"><div>${esc(t.sub)}</div><div class="sub">${t.stage}. ${esc(STAGES[t.stage])} · 年度 ${esc(mRange(t.start,t.end))}</div></th>
      <td><span class="cell ${v}" style="display:inline-block;width:auto">${CELL_L[v]}</span>${late?' <span class="pill p-over">逾期</span>':''}</td>
      ${mg?`<td><input type="month" id="ps-${t.id}" data-ps="${t.id}" value="${sc.start}" aria-label="${esc(t.sub)} 開始月份"></td><td><input type="month" id="pe-${t.id}" data-pe="${t.id}" value="${sc.end}" aria-label="${esc(t.sub)} 結束月份"></td>`
      :`<td class="num">${esc(mRange(sc.start,sc.end))}${sc.custom?' <span class="sub">自訂</span>':''}</td>`}</tr>`;}).join('');
  dw.innerHTML=`
   <div class="dw-head">
     <button class="x" data-act="close" aria-label="關閉">×</button>
     <div class="eyebrow">產品時程</div>
     <h3 id="dwTitle">${esc(p.name)}</h3>
     <div class="row"><span class="sub">${nCustom?`${nCustom} 個階段使用自訂時程，其餘沿用年度時程。`:'全部階段沿用年度時程。'}</span></div>
   </div>
   <div class="dw-body">
     ${pauseBox(p)}
     <table class="ptab"><thead><tr><th scope="col">階段</th><th scope="col">狀態</th>${mg?'<th scope="col">開始</th><th scope="col">結束</th>':'<th scope="col">時程</th>'}</tr></thead><tbody>${rows}</tbody></table>
     ${mg?`<div class="box plain"><b>整批調整</b><div class="row"><label class="inline" for="pShift">未完成的階段全部移動</label><input type="number" id="pShift" value="1" min="-12" max="12" style="width:64px"><span>個月</span><button class="btn sm" data-act="shiftProd">套用到上方</button><button class="btn sm" data-act="resetProd">全部改回年度時程</button></div><div class="sub">調整後按「儲存時程」才會生效。和年度時程相同的階段不會另外儲存，之後年度時程改動時會一起跟著動。</div></div>
     <div class="row"><button class="btn primary" data-act="saveProd">儲存時程</button><button class="btn" data-act="close">取消</button></div>`
     :p.dropped?'<div class="sub">此品項已停止開發。</div>':p.paused?'':'<div class="sub">由產品PM 或老闆調整各品項時程。</div>'}
     ${p.schedAt?`<div class="sub">最後調整：${esc(nm(p.schedBy))} · ${stamp(p.schedAt)}</div>`:''}
     ${canEditProj(p)&&!frozen(p)&&S.form!=='pause'?'<div class="row"><button class="btn sm" data-act="form" data-f="pause">暫停此品項</button></div>':''}
     ${delBtn(p)}
   </div>`;
}
function renderProjDrawer(){
  const p=S.products.find(x=>x.id===S.openProj);const dw=$('#dw');
  if(!p){dw.innerHTML='';return;}
  const P=normProj(p),a=canAct(),mg=canEditProj(p)&&!frozen(p),mem=memberList(),ip=pType(p)==='project';
  const notes=S.notes.filter(n=>n.taskId===p.id).sort((x,y)=>x.at-y.at);
  // editors work on a draft so stages can be added, removed and renamed before saving
  if(mg){if(S.pDraft&&S.pDraft.id===p.id){if(S.pDraft.fresh)delete S.pDraft.fresh;else pullDraft();}else S.pDraft={id:p.id,stages:clone(p.stages||[]),client:p.client||'',due:p.due||'',reason:''};}
  const D=mg?S.pDraft:null;
  const rows=(mg?D.stages:p.stages||[]).map(x=>{const real=(p.stages||[]).find(y=>y.k===x.k),v=real?real.v||'':'',N=P.stages.find(y=>y.k===x.k),late=!!N&&N.late;
    const cell=real?`<button class="cell ${v}" data-pcell="${esc(p.id)}" data-k="${esc(x.k)}" ${a&&!frozen(p)?'':'disabled'} style="width:auto">${CELL_L[v]}</button>${late?' <span class="pill p-over">逾期</span>':''}`:'<span class="sub">儲存後生效</span>';
    return mg?`<tr><td><label for="jn-${esc(x.k)}" class="vh">階段名稱</label><input type="text" id="jn-${esc(x.k)}" value="${esc(x.n)}" style="padding:6px 8px"></td><td>${cell}</td>
      <td><input type="date" id="js-${esc(x.k)}" value="${esc(x.start)}" aria-label="${esc(x.n)} 開始"></td><td><input type="date" id="je-${esc(x.k)}" value="${esc(x.end)}" aria-label="${esc(x.n)} 結束"></td>
      <td><button class="btn sm" data-rmst="${esc(x.k)}" aria-label="移除 ${esc(x.n)}" title="移除這個階段">×</button></td></tr>`
     :`<tr><th scope="row">${esc(x.n)}</th><td>${cell}</td><td class="num">${v==='skip'?'—':ymd(pd(x.start))+' – '+ymd(pd(x.end))}</td></tr>`;}).join('');
  dw.innerHTML=`
   <div class="dw-head">
     <button class="x" data-act="close" aria-label="關閉">×</button>
     <div class="eyebrow">${esc(PTYPES[pType(p)].l)}${kindL(p)?' · '+esc(kindL(p)):''}</div>
     <h3 id="dwTitle">${esc(p.name)}</h3>
     <div class="row">${pill(P.state)}<span class="sub num">${P.done}/${P.total} 階段完成</span></div>
     <div class="bar"><i style="width:${P.total?Math.round(P.done/P.total*100):0}%"></i></div>
   </div>
   <div class="dw-body">
     ${pauseBox(p)}
     <dl class="kv">
       <dt>${ip?'通路／對象':'客戶'}</dt><dd>${mg?`<input type="text" id="jClient" value="${esc(D.client)}" aria-label="${ip?'通路／對象':'客戶'}">`:esc(p.client||'—')}</dd>
       <dt>主責人</dt><dd>${mg?`<select id="jLead" data-plead="${esc(p.id)}" aria-label="主責人"><option value="">未指定</option>${mem.map(m=>`<option value="${m.id}" ${m.id===p.lead?'selected':''}>${esc(m.name)}（${esc(m.dept)}）</option>`).join('')}</select>`:esc(p.lead?pname(p.lead):'未指定')}</dd>
       <dt>參與成員</dt><dd>${mg?`<div class="mchips" role="group" aria-label="參與成員">${mem.filter(m=>m.id!==p.lead).map(m=>`<label><input type="checkbox" data-pmem="${esc(p.id)}" value="${m.id}" ${(p.members||[]).includes(m.id)?'checked':''}>${esc(m.name)}</label>`).join('')||'<span class="sub">名冊沒有其他成員</span>'}</div>`
         :esc((p.members||[]).map(pname).join('、')||'無')}</dd>
       <dt>${ip?'完成期限':'客戶交期'}</dt><dd>${mg?`<input type="date" id="jDue" value="${esc(D.due)}" aria-label="${ip?'完成期限':'客戶交期'}">`:p.due?ymd(pd(p.due)):'未設定'}</dd>
       <dt>目前時程</dt><dd class="num">${ymd(P.start)} – ${ymd(P.end)}${p.due&&P.end>pd(p.due)?' <span class="pill p-over">超過期限 '+days(pd(p.due),P.end)+' 天</span>':''}</dd>
     </dl>
     <div class="blk"><h4>階段時程${mg?'<button class="btn sm" data-act="addStage">＋ 新增階段</button>':''}</h4>
       <table class="ptab"><thead><tr><th scope="col">階段</th><th scope="col">狀態</th>${mg?'<th scope="col">開始</th><th scope="col">結束</th><th scope="col"><span class="vh">移除</span></th>':'<th scope="col">時程</th>'}</tr></thead><tbody>${rows}</tbody></table>
       <div class="sub" style="margin-top:6px">點狀態可切換：未開始 → 進行中 → 完成 → 有問題 → 不需要。「不需要」的階段不計入進度與逾期。${mg?'改名稱、日期，新增或移除階段後，按下方「儲存」才會生效。':''}</div></div>
     ${mg?`<div class="box plain"><b>整批調整</b>
       <div class="row"><label class="inline" for="jShift">未完成的階段全部移動</label><input type="number" id="jShift" value="5" min="-130" max="130" style="width:72px"><span>個工作天</span><button class="btn sm" data-act="shiftProj">套用到上方</button></div>
       <div class="row"><button class="btn sm" data-act="refitProj">依期限重新排程</button><span class="sub">從第一個階段開始日到${ip?'完成期限':'客戶交期'}前 ${BUF} 個工作天（緩衝），依目前各階段工作天數等比例重排，週末與國定假日不排。</span></div>
       <label for="jReason" class="vh">調整原因</label><input type="text" id="jReason" value="${esc(D.reason)}" placeholder="調整原因（選填，會留存紀錄）">
       <div class="row"><button class="btn primary" data-act="saveProj">儲存</button><button class="btn" data-act="resetDraft">放棄修改</button></div></div>`
     :frozen(p)?'':'<div class="sub">由產品PM、老闆、專案建立者或主責人調整時程。</div>'}
     ${canEditProj(p)?`<div class="row">${!frozen(p)&&S.form!=='pause'?'<button class="btn sm" data-act="form" data-f="pause">暫停專案</button>':''}<button class="btn sm" data-act="dropProj">${p.dropped?'恢復此專案':'停止此專案'}</button></div><div class="sub">暫停：之後還會繼續，先凍結（變灰、不算逾期、不寄提醒）。停止：確定不做了，保留紀錄。</div>`:''}
     ${delBtn(p)}
     <div class="blk"><h4>討論與紀錄</h4>
       <div class="notes">${notes.map(noteHtml).join('')||'<div class="empty">還沒有留言。</div>'}</div>
       ${a?`<div class="compose" style="margin-top:12px"><label for="noteIn" class="vh">內容</label><textarea id="noteIn" rows="3" placeholder="留言給同事，例如客戶回覆、規格變更…">${esc(S.drafts[p.id]||'')}</textarea><button class="btn primary sm" data-act="postProj" style="justify-self:end">送出留言</button></div>`:''}
     </div>
   </div>`;
}
function renderDrawer(){
  if(S.openProj){renderProjDrawer();return;}
  if(S.openProd){renderProdDrawer();return;}
  const t=S.tasks.find(x=>x.id===S.open);const dw=$('#dw');
  if(!t){dw.innerHTML='';return;}
  const st=status(t),p=prog(t),td=today(),set=settings();
  const notes=S.notes.filter(n=>n.taskId===t.id).sort((a,b)=>a.at-b.at);
  const decs=notes.filter(n=>n.kind==='decision');
  const files=S.files.filter(f=>f.taskId===t.id).sort((a,b)=>b.at-a.at);
  const a=canAct(),mg=isMgr()&&a,boss=isBoss()&&a;
  const left=days(td,tEnd(t));const f=S.form;
  const mem=memberList();
  const leadSel=mg&&!t.locked?`<select id="leadSel" data-lead="${t.id}" aria-label="主責人"><option value="">未指定</option>${mem.map(m=>`<option value="${m.id}" ${m.id===t.lead?'selected':''}>${esc(m.name)}（${esc(m.dept)}${m.pm?'・PM':''}）</option>`).join('')}</select>${!mem.length?' <span class="sub">先加入成員</span>':''}`:esc(leadTxt(t));
  const diff=hasBase(t)&&(t.baseStart!==t.start||t.baseEnd!==t.end||(t.baseDue||'')!==(t.due||''));
  let lock='';
  if(t.locked){
    lock=`<div class="box lock"><div>${lockSvg()} 已定案鎖定${t.lockedAt?' · '+stamp(t.lockedAt):''}${t.lockedBy?' · 核准人 '+esc(nm(t.lockedBy)):''}。內容、檔案與時程都不可修改。</div>
     ${t.changeRequest?`<div><b>變更申請中</b>：${esc(t.changeRequest.reason)}<br><span style="opacity:.8">影響：${esc(t.changeRequest.impact||'未填')}</span> · ${esc(nm(t.changeRequest.by))}</div>
       ${boss?`<div class="row"><button class="btn primary sm" data-act="approveChange">核准變更並解鎖</button><button class="btn sm" data-act="rejectChange">駁回</button></div>`:'<div style="opacity:.8">等待老闆核准。</div>'}`
     :(a&&f!=='change'?`<button class="btn sm" data-act="form" data-f="change">提出變更申請</button>`:'')}
     ${f==='change'?`<div class="compose"><label for="crReason" class="vh">變更原因</label><input type="text" id="crReason" placeholder="變更原因（必填）"><label for="crImpact" class="vh">影響</label><input type="text" id="crImpact" placeholder="對時程、成本的影響"><div class="row"><button class="btn primary sm" data-act="submitChange">送出申請</button><button class="btn sm" data-act="form" data-f="">取消</button></div></div>`:''}</div>`;
  }
  let block='';
  if(!t.locked){
    if(t.blocked){const since=days(new Date(t.blocked.at).setHours(0,0,0,0),td);
      block=`<div class="box block"><div><b>卡住 ${since} 天</b> · 等 ${esc(t.blocked.waitingOn)}<br>${esc(t.blocked.reason)}<div class="sub">${esc(nm(t.blocked.by))} 回報於 ${stamp(t.blocked.at)}</div></div>${a?'<button class="btn sm" data-act="unblock">已解決，解除卡住</button>':''}</div>`;}
    else if(f==='block')block=`<div class="box plain"><b>回報卡住</b><label for="blReason" class="vh">原因</label><input type="text" id="blReason" placeholder="卡在哪裡？例如：供應商報價還沒回"><label for="blWait" class="sub">在等誰</label><select id="blWait">${WAIT_ON.map(w=>`<option>${w}</option>`).join('')}</select><div class="row"><button class="btn primary sm" data-act="block">送出</button><button class="btn sm" data-act="form" data-f="">取消</button></div><div class="sub">對方部門會在工作台看到「有人在等你」，並收到每日 Email。</div></div>`;
  }
  let sched='';
  if(f==='dates'&&mg&&!t.locked)sched=`<div class="box plain"><b>調整時程</b><div class="grid2"><label>開始月份<input type="month" id="dStart" value="${t.start}"></label><label>結束月份<input type="month" id="dEnd" value="${t.end}"></label></div><label class="sub" for="dDue">指定截止日（選填，空白則為結束月份月底）</label><input type="date" id="dDue" value="${t.due||''}"><label for="dReason" class="vh">原因</label><input type="text" id="dReason" placeholder="調整原因（必填，會留存紀錄）"><div class="row"><button class="btn primary sm" data-act="saveDates">儲存</button><button class="btn sm" data-act="form" data-f="">取消</button></div><div class="sub">原訂時程會保留，延後天數會顯示在甘特圖與儀表。</div></div>`;
  let stageBtn='';
  if(!t.locked&&a){
    if(t.review)stageBtn=boss?`<button class="btn primary" data-act="approve">核准定案並鎖定</button><button class="btn" data-act="sendBack">退回修改</button>`:`<span class="sub">已提交審核，${esc(st.l)}（時限 ${set.decisionDays} 個工作天）。</span>`;
    else stageBtn=`<button class="btn primary" data-act="submit" ${p<100?'disabled':''}>提交審核</button>${p<100?'<span class="sub">檢查清單全部完成後才能提交</span>':''}`;
  }
  const tools=!t.locked&&a?[!t.blocked&&f!=='block'?'<button class="btn sm warnb" data-act="form" data-f="block">回報卡住</button>':'',mg&&f!=='dates'?'<button class="btn sm" data-act="form" data-f="dates">調整時程</button>':'',mg?`<button class="btn sm" data-act="editDates">${S.editDates?'完成日期編輯':'設定項目日期'}</button>`:'',mg&&t.stage===5?'<button class="btn sm" data-act="addRound">加開下一輪打樣</button>':''].join(''):'';
  dw.innerHTML=`
   <div class="dw-head">
     <button class="x" data-act="close" aria-label="關閉">×</button>
     <div class="eyebrow">${t.stage}. ${esc(STAGES[t.stage])}</div>
     <h3 id="dwTitle">${esc(t.sub)}</h3>
     <div class="row">${pill(st)}${slipPill(t)}<span class="sub num">${t.locked||t.review?'':left>=0?`剩 ${left} 天`:''}</span></div>
     <div class="bar"><i style="width:${p}%;background:${stageColor(t.stage)}"></i></div>
   </div>
   <div class="dw-body">
     <dl class="kv"><dt>主責人</dt><dd>${leadSel}</dd><dt>負責單位</dt><dd>${esc(ownersTxt(t))}</dd>
       <dt>目前時程</dt><dd class="num">${t.start.replace('-','/')} – ${t.end.replace('-','/')} · 截止 ${ymd(tEnd(t))}</dd>
       ${diff?`<dt>原訂時程</dt><dd class="num">${t.baseStart.replace('-','/')} – ${t.baseEnd.replace('-','/')} · 截止 ${ymd(bEnd(t))}</dd>`:''}
       <dt>完成</dt><dd class="num">${p}%</dd></dl>
     ${tools?`<div class="row">${tools}</div>`:''}
     ${lock}${block}${sched}
     <div class="blk"><h4>檢查清單 <span class="sub num">${t.checklist.filter(c=>c.done).length}/${t.checklist.length}</span></h4><div style="display:grid;gap:10px">${t.checklist.map((c,i)=>checkItem(t,i,'')).join('')}</div></div>
     ${stageBtn?`<div class="row">${stageBtn}</div>`:''}
     <div class="blk"><h4>進度檔案 ${!t.locked&&a&&S.assets?`<button class="btn sm" data-act="upload">上傳檔案</button>`:''}</h4>
       ${files.length?`<div class="files">${files.map(x=>{const u=S.assets?S.assets.url(x.assetId):'#';const img=(x.contentType||'').startsWith('image/');return `<a class="file" href="${u}" target="_blank" rel="noopener"><div class="th">${img?`<img src="${u}" alt="${esc(x.name)}">`:'PDF'}</div><div class="fn">${esc(x.name)}<small>${esc(nm(x.by))} · ${stamp(x.at)}</small></div></a>`;}).join('')}</div>`:`<div class="empty">還沒有檔案。${!t.locked&&a&&S.assets?'上傳設計草稿、打樣照片或包裝稿（圖片或 PDF）。':!S.assets&&live()?'需要編輯者權限才能上傳。':''}</div>`}
     </div>
     <div class="blk"><h4>決策紀錄 <span class="sub">${decs.length} 則</span></h4>
       ${decs.length?`<div class="notes">${decs.map(noteHtml).join('')}</div>`:'<div class="empty">尚無決策。決策一經記錄即為定案依據，不得推翻。</div>'}
     </div>
     <div class="blk"><h4>討論與紀錄</h4>
       <div class="notes">${notes.filter(n=>n.kind!=='decision').map(noteHtml).join('')||'<div class="empty">還沒有留言。</div>'}</div>
       ${a?`<div class="compose" style="margin-top:12px">
         <div class="seg" role="group" aria-label="類型"><button aria-pressed="${S.composeKind==='comment'}" data-kind="comment">留言</button><button aria-pressed="${S.composeKind==='decision'}" data-kind="decision">記錄決策</button></div>
         <label for="noteIn" class="vh">內容</label><textarea id="noteIn" rows="3" placeholder="${S.composeKind==='decision'?'寫下決策內容與決策人':'留言給同事…'}">${esc(S.drafts[t.id]||'')}</textarea>
         <button class="btn primary sm" data-act="post" style="justify-self:end">${S.composeKind==='decision'?'記錄決策':'送出留言'}</button></div>`:''}
     </div>
   </div>`;
}
function noteHtml(n){return `<div class="note ${n.kind}"><div class="who"><b>${n.kind==='system'?'系統':esc(nm(n.by))}</b><span>${stamp(n.at)}</span>${n.kind==='decision'?'<span class="pill p-review">決策</span>':''}</div><p>${esc(n.text)}</p></div>`;}

function render(){renderHero();renderBench();renderMine();renderGantt();renderProducts();renderDash();renderRemind();renderHistory();renderTabs();if(S.open||S.openProd||S.openProj)renderDrawer();}

/* ---------- writes ---------- */
const queues={};
function queue(key,fn){queues[key]=(queues[key]||Promise.resolve()).then(fn).catch(err);return queues[key];}
function err(e){console.error(e);const c=e&&e.code;
  if(c==='invalid_argument'&&S.canWrite==null){S.canWrite=false;render();toast('你沒有寫入權限，已切換為唯讀。');return;}
  toast(c==='quota_exceeded'?'儲存空間已滿，請刪除舊資料後再試。':c==='unsupported_type'?'這個格式無法上傳，請轉成 PDF 或圖片。':c==='too_large'?'檔案太大，請小於 20MB。':'儲存失敗，請稍後再試。');}
function patchTask(t,patch){Object.assign(t,patch);render();if(!live())return;queue('t:'+t.id,()=>S.db.doc('tasks/'+t.id).update(patch));}
function addNote(taskId,kind,text){const n={taskId,kind,text,by:S.me,at:Date.now()};if(!live()){S.notes.push(n);render();return;}queue('notes',()=>S.db.collection('notes').add(n));}
function toggle(id,i,checked){
  const t=S.tasks.find(x=>x.id===id);if(!t||t.locked||!canAct())return;
  const cl=clone(t.checklist);cl[i]={...cl[i],done:checked,by:checked?S.me:null,at:checked?Date.now():null};
  const patch={checklist:cl};if(!checked&&t.review)patch.review=false;
  patchTask(t,patch);
}

/* ---------- events ---------- */
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.matches('input[type=checkbox][data-task]'))toggle(el.dataset.task,+el.dataset.i,el.checked);
  else if(el.id==='fDept'){S.filter=el.value;renderGantt();}
  else if(el.id==='fProd'){S.gProd=el.value;renderGantt();}
  else if(el.id==='allClosed'||el.id==='tyClosed'){S.showClosed=el.checked;renderTabs();}
  else if(el.dataset.sf)setFormStage(el);
  else if(el.id==='afDue'||el.id==='tfDue'){const f=el.id.slice(0,2);S.dueAuto[f]=!el.value;syncForm(f,f==='af'?$('#afType').value:S.tab);}
  else if(['afType','afKind','afStart'].includes(el.id))syncForm('af',$('#afType').value);
  else if(['tfKind','tfStart'].includes(el.id))syncForm('tf',S.tab);
  else if(el.dataset.pmem){const p=S.products.find(x=>x.id===el.dataset.pmem);if(!p)return;
    const members=[...document.querySelectorAll(`input[data-pmem="${CSS.escape(p.id)}"]:checked`)].map(x=>x.value);
    updProj(p,{members});addNote(p.id,'system',`${el.checked?'加入':'移除'}參與成員：${pname(el.value)}`);}
  else if(el.id==='viewSel'){S.view=el.value;try{localStorage.setItem('np-view',S.view);}catch(x){}renderBench();}
  else if(el.id==='myClosed'){S.myClosed=el.checked;renderMine();}
  else if(el.id==='hWho'){S.hWho=el.value;renderHistory();}
  else if(el.id==='hType'){S.hType=el.value;renderHistory();}
  else if(el.dataset.plead){const p=S.products.find(x=>x.id===el.dataset.plead);const v=el.value||null;updProj(p,{lead:v});addNote(p.id,'system',v?`主責人設為 ${pname(v)}`:'取消主責人');}
  else if(el.id==='fileIn'&&el.files[0])upload(el.files[0]);
  else if(el.dataset.lead!==undefined){const t=S.tasks.find(x=>x.id===el.dataset.lead);const v=el.value||null;patchTask(t,{lead:v});addNote(t.id,'system',v?`主責人設為 ${pname(v)}`:'取消主責人');}
  else if(el.dataset.dueTask){const t=S.tasks.find(x=>x.id===el.dataset.dueTask);const cl=clone(t.checklist);const i=+el.dataset.i;cl[i].due=el.value||null;if(!el.value)delete cl[i].due;patchTask(t,{checklist:cl});}
  else if(el.dataset.pdept)updPerson(el.dataset.pdept,{dept:el.value});
  else if(el.dataset.ppm)updPerson(el.dataset.ppm,{pm:el.checked});
  else if(el.id==='testTo'){const v=el.value.trim();if(v&&!/@ystudiostyle\.com$/i.test(v)){toast('測試信只能寄到 @ystudiostyle.com 信箱');el.value=settings().testTo||'';return;}saveMailSet({testTo:v});toast('測試信箱已儲存');}
  else if(el.dataset.pemail){updPerson(el.dataset.pemail,{email:el.value.trim()});toast('Email 已儲存');}
  else if(el.dataset.off!==undefined||['s-ccPM','s-over','s-esc','s-dec','s-week'].includes(el.id)){
    const d={...(S.setDraft||settings())};
    d.offsets=OFFSET_CHOICES.filter(o=>$('#off-'+o)?.checked);
    d.ccPM=$('#s-ccPM').checked;d.overdueDaily=$('#s-over').checked;d.escalateDays=Math.max(1,+$('#s-esc').value||3);d.decisionDays=Math.max(1,+$('#s-dec').value||3);d.weeklyDigest=$('#s-week').checked;
    S.setDraft=d;
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='hQ'){S.hQ=e.target.value;renderHistory();}
  else if(e.target.id==='noteIn'&&(S.open||S.openProj))S.drafts[S.open||S.openProj]=e.target.value;
  else if(e.target.dataset.sf&&e.target.dataset.sp!=='on')setFormStage(e.target);
});
function updPerson(id,patch){S.people[id]={...S.people[id],...patch};render();queue('pp:'+id,()=>S.db.doc('people/'+id).update(patch));}
document.addEventListener('click',e=>{
  const nl=e.target.closest('#secNav a');if(nl){const el=document.querySelector(nl.getAttribute('href'));if(el&&el.tagName==='DETAILS')el.open=true;return;}
  const zb=e.target.closest('[data-zoom]');if(zb){zoomGantt(zb.closest('.zoom').dataset.zkey,+zb.dataset.zoom);return;}
  const mm=e.target.closest('[data-mailmode]');if(mm){setMailMode(mm);return;}
  const b=e.target.closest('[data-open],[data-prod],[data-proj],[data-tab],[data-tfilter],[data-pcell],[data-view],[data-act],[data-kind],[data-cell],[data-drop],[data-rmp],[data-unbind],[data-rmst],[data-pview]');if(!b)return;
  if(b.dataset.pview){S.pview=b.dataset.pview;try{localStorage.setItem('np-pview',S.pview);}catch(x){}renderTabs();onScroll();return;}
  if(b.dataset.act==='histReload'){loadHist();return;}
  if(b.dataset.rmst){const D=S.pDraft;if(!D)return;pullDraft();if(D.stages.length<2){toast('至少要保留一個階段；用不到的階段也可以設為「不需要」');return;}
    D.stages=D.stages.filter(x=>x.k!==b.dataset.rmst);renderDrawer();toast('已移除，按「儲存」後生效');return;}
  if(b.dataset.open){openTask(b.dataset.open);return;}
  if(b.dataset.prod){openProduct(b.dataset.prod);return;}
  if(b.dataset.proj){openProj(b.dataset.proj);return;}
  if(b.dataset.tab){if($('#drawer').open)$('#drawer').close();setTab(b.dataset.tab,true);return;}
  if(b.dataset.tfilter!==undefined){S.allType=b.dataset.tfilter;renderTabs();return;}
  if(b.dataset.pcell){cycleStage(b.dataset.pcell,b.dataset.k);return;}
  if(b.dataset.view){S.view=b.dataset.view;try{localStorage.setItem('np-view',S.view);}catch(x){}renderBench();return;}
  if(b.dataset.kind){S.composeKind=b.dataset.kind;renderDrawer();$('#noteIn')?.focus();return;}
  if(b.dataset.cell){cycleCell(b.dataset.cell,b.dataset.t);return;}
  if(b.dataset.drop){const p=S.products.find(x=>x.id===b.dataset.drop);p.dropped=!p.dropped;render();queue('p:'+p.id,()=>S.db.doc('products/'+p.id).update({dropped:p.dropped}));toast(p.dropped?`${p.name} 已停止開發`:`${p.name} 恢復開發`);return;}
  if(b.dataset.rmp){const id=b.dataset.rmp;if(b.dataset.confirm!=='1'){b.dataset.confirm='1';b.textContent='確定移除？';return;}delete S.people[id];render();queue('pp:'+id,()=>S.db.doc('people/'+id).delete());return;}
  if(b.dataset.unbind){const u=b.dataset.unbind;delete S.claims[u];render();queue('c:'+u,()=>S.db.doc('claims/'+u).delete());return;}
  const t=S.tasks.find(x=>x.id===S.open);
  switch(b.dataset.act){
    case 'close':$('#drawer').close();break;
    case 'import':importTemplate(b);break;
    case 'upload':$('#fileIn').click();break;
    case 'form':S.form=b.dataset.f||null;renderDrawer();(document.querySelector('#blReason,#crReason,#dReason,#pzReason'))?.focus();break;
    case 'pauseProj':{const p=S.products.find(x=>x.id===(S.openProj||S.openProd));if(!p||!canEditProj(p))return;const r=($('#pzReason')?.value||'').trim();
      S.form=null;S.pDraft=null;updProj(p,{paused:{at:Date.now(),by:S.me,reason:r}});addNote(p.id,'system','暫停'+(r?'，原因：'+r:'')+'。');toast(`已暫停「${p.name}」`);break;}
    case 'resumeProj':{const p=S.products.find(x=>x.id===(S.openProj||S.openProd));if(!p||!canEditProj(p))return;const n=+b.dataset.shift||0,w=pausedWork(p);
      const patch={paused:null};let msg=`恢復進行（暫停 ${w} 個工作天），時程不變。`;
      if(n>0&&!isInternal(p)){
        patch.stages=clone(p.stages||[]).map(x=>x.v==='done'||x.v==='skip'?x:{...x,start:iso(addWork(pd(x.start),n)),end:iso(addWork(pd(x.end),n))});
        patch.start=patch.stages.map(x=>x.start).sort()[0]||p.start||null;
        if(p.due)patch.due=iso(addWork(pd(p.due),n));
        msg=`恢復進行（暫停 ${w} 個工作天）。未完成階段順延 ${n} 個工作天${p.due?`，期限 ${ymd(pd(p.due))} → ${ymd(pd(patch.due))}`:''}。`;}
      S.pDraft=null;updProj(p,patch);addNote(p.id,'system',msg);toast(`「${p.name}」已恢復`);break;}
    case 'editDates':S.editDates=!S.editDates;renderDrawer();break;
    case 'post':{const v=($('#noteIn').value||'').trim();if(!v)return;addNote(t.id,S.composeKind,v);S.drafts[t.id]='';renderDrawer();toast(S.composeKind==='decision'?'決策已記錄':'留言已送出');break;}
    case 'submit':patchTask(t,{review:true,reviewAt:Date.now()});addNote(t.id,'system',`提交審核，等待老闆核准定案（時限 ${settings().decisionDays} 個工作天）。`);toast('已提交審核');break;
    case 'sendBack':patchTask(t,{review:false,reviewAt:null});addNote(t.id,'system','老闆退回修改。');break;
    case 'approve':patchTask(t,{review:false,reviewAt:null,locked:true,lockedAt:Date.now(),lockedBy:S.me,blocked:null});addNote(t.id,'system','已核准定案並鎖定。嚴禁回頭。');toast('已定案鎖定');break;
    case 'block':{const r=$('#blReason').value.trim();if(!r){toast('請寫明卡在哪裡');$('#blReason').focus();return;}const w=$('#blWait').value;S.form=null;patchTask(t,{blocked:{reason:r,waitingOn:w,by:S.me,at:Date.now()}});addNote(t.id,'system',`回報卡住，等待${w}：${r}`);toast('已通知'+w);break;}
    case 'unblock':{const bl=t.blocked;patchTask(t,{blocked:null});addNote(t.id,'system',`解除卡住（原因：${bl.reason}，卡了 ${days(new Date(bl.at).setHours(0,0,0,0),today())} 天）`);break;}
    case 'saveDates':{const s=$('#dStart').value,en=$('#dEnd').value,du=$('#dDue').value,r=$('#dReason').value.trim();
      if(!s||!en||en<s){toast('結束月份不能早於開始月份');return;}if(!r){toast('請填寫調整原因');$('#dReason').focus();return;}
      const before=`${t.start}~${t.end}${t.due?'（'+t.due+'）':''}`;const patch={start:s,end:en,due:du||null};
      if(!hasBase(t)){patch.baseStart=t.start;patch.baseEnd=t.end;patch.baseDue=t.due||null;}
      S.form=null;patchTask(t,patch);addNote(t.id,'system',`時程調整：${before} → ${s}~${en}${du?'（'+du+'）':''}。原因：${r}`);toast('時程已更新');break;}
    case 'addRound':addRound(t);break;
    case 'submitChange':{const r=$('#crReason').value.trim();if(!r){toast('請填寫變更原因');$('#crReason').focus();return;}const im=$('#crImpact').value.trim();S.form=null;patchTask(t,{changeRequest:{reason:r,impact:im,by:S.me,at:Date.now()}});addNote(t.id,'system','提出變更申請：'+r+(im?'（影響：'+im+'）':''));toast('變更申請已送出');break;}
    case 'approveChange':addNote(t.id,'system','老闆核准變更申請：'+t.changeRequest.reason+'，階段解鎖。');patchTask(t,{locked:false,changeRequest:null,lockedAt:null,lockedBy:null});toast('已解鎖');break;
    case 'rejectChange':addNote(t.id,'system','老闆駁回變更申請：'+t.changeRequest.reason);patchTask(t,{changeRequest:null});break;
    case 'addProd':addProduct();break;
    case 'shiftProd':{const p=S.products.find(x=>x.id===S.openProd);const n=Math.round(+$('#pShift').value||0);if(!p||!n)return;
      prodCols().forEach(c=>{if((p.cells||{})[c.id]==='done')return;const a=$('#ps-'+c.id),z=$('#pe-'+c.id);if(a&&a.value)a.value=addMonths(a.value,n);if(z&&z.value)z.value=addMonths(z.value,n);});
      toast(`未完成階段已${n>0?'往後':'往前'}移 ${Math.abs(n)} 個月，記得儲存`);break;}
    case 'resetProd':prodCols().forEach(c=>{const a=$('#ps-'+c.id),z=$('#pe-'+c.id);if(a)a.value=c.start;if(z)z.value=c.end;});toast('已改回年度時程，記得儲存');break;
    case 'saveProd':saveProdSched();break;
    case 'createProj':createProj(b.dataset.f);break;
    case 'dueAuto':{const f=b.dataset.f;S.dueAuto[f]=true;syncForm(f,f==='af'?$('#afType').value:S.tab);break;}
    case 'addFormStage':{const f=b.dataset.f,D=S.stDraft[f];if(!D)return;D.list.push({k:'x'+Date.now().toString(36),n:'新階段',d:7,on:true});drawStages(f);syncForm(f,f==='af'?$('#afType').value:S.tab);
      const el=$('#'+f+'-sn-'+(D.list.length-1));if(el){el.focus();el.select();}break;}
    case 'addStage':{const D=S.pDraft;if(!D)return;pullDraft();const ends=D.stages.map(x=>x.end).filter(Boolean).sort();const s0=ends.length?addWork(pd(ends[ends.length-1]),1):nextWork(today());
      const k='x'+Date.now().toString(36);D.stages.push({k,n:'新階段',start:iso(s0),end:iso(addWork(s0,4)),v:''});D.fresh=true;renderDrawer();const el=$('#jn-'+k);if(el){el.focus();el.select();}break;}
    case 'resetDraft':S.pDraft=null;renderDrawer();toast('已放棄未儲存的修改');break;
    case 'delProj':{if(b.dataset.confirm!=='1'){b.dataset.confirm='1';b.textContent='確定永久刪除？再按一次';return;}delProj(b.dataset.id);break;}
    case 'shiftProj':{const D=S.pDraft,p=S.products.find(x=>x.id===S.openProj);const n=Math.round(+$('#jShift').value||0);if(!D||!p||!n)return;pullDraft();
      D.stages.forEach(x=>{const real=p.stages.find(y=>y.k===x.k);if(real&&(real.v==='done'||real.v==='skip'))return;if(x.start)x.start=iso(addWork(pd(x.start),n));if(x.end)x.end=iso(addWork(pd(x.end),n));});
      D.fresh=true;renderDrawer();toast(`未完成階段已${n>0?'往後':'往前'}移 ${Math.abs(n)} 個工作天，記得儲存`);break;}
    case 'refitProj':{const D=S.pDraft;if(!D)return;pullDraft();if(!D.due){toast('請先填期限');$('#jDue').focus();return;}
      if(D.stages.some(x=>!x.start||!x.end||x.end<x.start)){toast('請先把每個階段的開始與結束日期填好');return;}
      const s0=nextWork(pd(D.stages.map(x=>x.start).sort()[0])),last=addWork(pd(D.due),-BUF);
      if(countWork(s0,last)<D.stages.length){toast(`期限太近：扣掉 ${BUF} 個工作天緩衝後排不下所有階段`);return;}
      const fit=fitStages(D.stages.map(x=>[x.k,x.n,Math.max(1,countWork(pd(x.start),pd(x.end)))]),s0,last);
      D.stages.forEach((x,i)=>{x.start=fit[i].start;x.end=fit[i].end;});D.fresh=true;renderDrawer();toast('已依期限重排，記得儲存');break;}
    case 'saveProj':saveProj();break;
    case 'dropProj':{const p=S.products.find(x=>x.id===S.openProj);if(!p)return;const d=!p.dropped;updProj(p,{dropped:d});addNote(p.id,'system',d?'專案停止。':'專案恢復進行。');toast(d?'已停止專案':'已恢復專案');break;}
    case 'postProj':{const v=($('#noteIn').value||'').trim();if(!v)return;addNote(S.openProj,'comment',v);S.drafts[S.openProj]='';renderDrawer();toast('留言已送出');break;}
    case 'claim':{const v=$('#claimSel').value;if(!v){toast('請先選擇你的名字');return;}S.claims[S.me]=v;render();queue('c:'+S.me,()=>S.db.doc('claims/'+S.me).set({personId:v,at:Date.now()}));toast(`歡迎，${pname(v)}`);break;}
    case 'addPerson':{const n=$('#npName').value.trim(),d=$('#npDept').value,em=$('#npEmail').value.trim();if(!n){toast('請填寫姓名');return;}const id=(em.split('@')[0]||'').replace(/[^A-Za-z0-9_.~-]/g,'')||'p'+Date.now().toString(36);const doc={name:n,dept:d,email:em,pm:false,order:Date.now()};S.people[id]=doc;render();queue('pp:'+id,()=>S.db.doc('people/'+id).set(doc));toast('已加入 '+n);break;}
    case 'mailTest':mailTest();break;
    case 'saveSet':{const cur=settings();const d={...(S.setDraft||cur),emailMode:cur.emailMode,testTo:cur.testTo};S.settings=d;S.setDraft=null;render();queue('set',()=>S.db.doc('settings/reminders').set(d));toast('提醒規則已儲存');break;}
  }
});
function openTask(id){S.open=id;S.openProd=null;S.openProj=null;S.form=null;S.editDates=false;renderDrawer();const d=$('#drawer');if(!d.open)d.showModal();}
function openProduct(id){S.openProd=id;S.open=null;S.openProj=null;S.form=null;renderDrawer();const d=$('#drawer');if(!d.open)d.showModal();}
function openProj(id){S.openProj=id;S.open=null;S.openProd=null;S.form=null;S.pDraft=null;renderDrawer();const d=$('#drawer');if(!d.open)d.showModal();}
$('#drawer').addEventListener('close',()=>{S.open=null;S.openProd=null;S.openProj=null;S.form=null;S.editDates=false;S.pDraft=null;});
$('#drawer').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='newProd'){e.preventDefault();addProduct();}});
addEventListener('np-blob-urls',()=>{if(S.open)renderDrawer();});

function cycleCell(pid,tid){
  const p=S.products.find(x=>x.id===pid);if(!p||frozen(p)||!canAct())return;
  const cells={...(p.cells||{})};const v=cells[tid]||'';cells[tid]=CELL[(CELL.indexOf(v)+1)%CELL.length];
  p.cells=cells;render();queue('p:'+pid,()=>S.db.doc('products/'+pid).update({cells}));
}
function updProj(p,patch){Object.assign(p,patch);render();if(live())queue('p:'+p.id,()=>S.db.doc('products/'+p.id).update(patch));}
function cycleStage(pid,k){
  const p=S.products.find(x=>x.id===pid);if(!p||frozen(p)||!canAct())return;
  const st=clone(p.stages||[]);const x=st.find(y=>y.k===k);if(!x)return;
  x.v=CELL[(CELL.indexOf(x.v||'')+1)%CELL.length];x.by=S.me;x.at=Date.now();updProj(p,{stages:st});
}
function createProj(f){
  if(!canAct())return;
  const ty=f==='af'?$('#afType').value:S.tab;const name=$('#'+f+'Name').value.trim();
  if(!name){toast('請填寫專案名稱');$('#'+f+'Name').focus();return;}
  const id='p'+Date.now().toString(36);let doc;
  if(ty==='internal')doc={type:'internal',name,order:Date.now(),cells:{},dropped:false,by:S.me,at:Date.now()};
  else{
    const sv=$('#'+f+'Start').value,dv=$('#'+f+'Due').value;
    if(!sv){toast('請填開始日');$('#'+f+'Start').focus();return;}
    const tpl=(S.stDraft[f]?.list||[]).filter(x=>x.on).map(x=>[x.k,x.n.trim(),x.d]);
    if(!tpl.length){toast('請至少勾選一個階段');return;}
    if(tpl.some(x=>!x[1])){toast('有階段沒有名稱');return;}
    // automatic deadline: stages run at their own length; typed deadline: stages squeeze into it, keeping the buffer
    const s0=nextWork(pd(sv)),auto=S.dueAuto[f]!==false;
    if(!auto&&!dv){toast('請填期限，或改回自動計算');$('#'+f+'Due').focus();return;}
    const last=auto?null:addWork(pd(dv),-BUF);
    if(last&&countWork(s0,last)<tpl.length){toast(`期限太近：扣掉 ${BUF} 個工作天緩衝後排不下 ${tpl.length} 個階段`);$('#'+f+'Due').focus();return;}
    const stages=fitStages(tpl,s0,last);
    const due=auto?iso(addWork(pd(stages[stages.length-1].end),BUF)):dv;
    doc={type:ty,name,client:$('#'+f+'Client').value.trim(),lead:$('#'+f+'Lead').value||null,start:stages[0].start,due,
      stages,dropped:false,order:Date.now(),by:S.me,at:Date.now()};
    if(PTYPES[ty].kinds)doc.kind=$('#'+f+'Kind').value;
    delete S.stDraft[f];S.dueAuto[f]=true;
  }
  S.products.push({id,...doc});['Name','Client','Due'].forEach(k=>{const el=$('#'+f+k);if(el)el.value='';});
  render();if(live())queue('p:'+id,()=>S.db.doc('products/'+id).set(doc));
  toast(`已建立${PTYPES[ty].l}：${name}`);
  if(ty==='internal')setTab('internal');else{if(f==='af')setTab(ty);openProj(id);}
}
// remove at once, put it back if the server refuses
function delProj(id){
  const i=S.products.findIndex(x=>x.id===id);const p=S.products[i];if(!p||!canDelProj(p))return;
  S.products.splice(i,1);if($('#drawer').open)$('#drawer').close();render();
  if(!live()){toast(`已刪除「${p.name}」`);return;}
  queue('p:'+id,()=>S.db.doc('products/'+id).delete().then(()=>toast(`已刪除「${p.name}」`),e=>{
    console.error(e);if(!S.products.some(x=>x.id===id))S.products.splice(Math.min(i,S.products.length),0,p);render();
    toast(e&&e.code==='permission_denied'?'沒有刪除權限，專案已保留。請聯絡網站管理者。':'刪除失敗，請稍後再試。');}));
}
function saveProj(){
  const p=S.products.find(x=>x.id===S.openProj);const D=S.pDraft;if(!p||!D||D.id!==p.id||!canEditProj(p))return;
  pullDraft();
  for(const x of D.stages){const n=x.n.trim();
    if(!n){toast('有階段沒有名稱');$('#jn-'+x.k)?.focus();return;}
    if(!x.start||!x.end){toast(`「${n}」的開始與結束日期都要填`);return;}
    if(x.end<x.start){toast(`「${n}」結束日不能早於開始日`);$('#je-'+x.k)?.focus();return;}}
  // keep each stage's status and history; order by start date so the timeline reads left to right
  const old=p.stages||[];
  const st=D.stages.map(x=>{const real=old.find(y=>y.k===x.k);return {...(real||{v:''}),k:x.k,n:x.n.trim(),start:x.start,end:x.end};})
    .sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end));
  const span=l=>l.length?`${l.map(x=>x.start).sort()[0]}~${l.map(x=>x.end).sort().pop()}`:'—';
  const added=st.filter(x=>!old.some(y=>y.k===x.k)).map(x=>x.n),removed=old.filter(y=>!st.some(x=>x.k===y.k)).map(y=>y.n);
  const renamed=st.filter(x=>{const y=old.find(o=>o.k===x.k);return y&&y.n!==x.n;}).length;
  const moved=st.filter(x=>{const y=old.find(o=>o.k===x.k);return y&&(y.start!==x.start||y.end!==x.end);}).length;
  const patch={stages:st,client:D.client.trim(),due:D.due||null,start:st[0].start};
  const r=D.reason.trim(),log=[];
  if(moved)log.push(`時程調整 ${moved} 個階段：${span(old)} → ${span(st)}`);
  if(added.length)log.push('新增階段：'+added.join('、'));
  if(removed.length)log.push('移除階段：'+removed.join('、'));
  if(renamed)log.push(`改名 ${renamed} 個階段`);
  S.pDraft=null;updProj(p,patch);
  if(log.length)addNote(p.id,'system',log.join('；')+(r?'。原因：'+r:''));
  toast('已儲存');
}
function saveProdSched(){
  const p=S.products.find(x=>x.id===S.openProd);if(!p||!isMgr()||!canAct())return;
  const sched={};
  for(const t of prodCols()){
    const a=$('#ps-'+t.id)?.value,z=$('#pe-'+t.id)?.value;
    if(!a||!z){toast(`「${t.sub}」的開始與結束月份都要填`);return;}
    if(z<a){toast(`「${t.sub}」結束月份不能早於開始月份`);$('#pe-'+t.id).focus();return;}
    if(a!==t.start||z!==t.end)sched[t.id]={start:a,end:z};
  }
  const patch={sched,schedBy:S.me,schedAt:Date.now()};
  Object.assign(p,patch);$('#drawer').close();render();
  if(live())queue('p:'+p.id,()=>S.db.doc('products/'+p.id).update(patch));
  toast(`${p.name} 的時程已儲存`);
}
function addProduct(){
  const el=$('#newProd');const v=(el?.value||'').trim();if(!v)return;
  const id='p'+Date.now().toString(36);const doc={type:'internal',name:v,order:Date.now(),cells:{},dropped:false,by:S.me,at:Date.now()};
  S.products.push({id,...doc});render();$('#newProd')?.focus();
  queue('p:'+id,()=>S.db.doc('products/'+id).set(doc));
}
function addRound(t){
  const r5=sorted().filter(x=>x.stage===5);const last=r5.reduce((a,x)=>x.end>a.end?x:a,r5[0]);
  const n=r5.length+1;const {y,m}=ym(last.end);const nd=new Date(y,m,1);const mo=nd.getFullYear()+'-'+String(nd.getMonth()+1).padStart(2,'0');
  const id='s5r'+Date.now().toString(36);const zh=['','一','二','三','四','五','六','七','八','九','十'][n]||n;
  const doc={order:r5[r5.length-1].order+0.01*(n),stage:5,sub:`${zh}次打樣（含測試及調整）`,owners:[...last.owners],start:mo,end:mo,baseStart:mo,baseEnd:mo,baseDue:null,lead:last.lead||null,
    checklist:ci([`收到${zh}次打樣`,'功能與品質測試','彙整調整意見']),review:false,locked:false,changeRequest:null,blocked:null};
  S.tasks.push({id,...doc});addNote(id,'system',`加開${zh}次打樣，排在 ${mo.replace('-','/')}。後續階段的時程請一併檢查。`);
  render();if(live())queue('t:'+id,()=>S.db.doc('tasks/'+id).set(doc));openTask(id);toast(`已加開${zh}次打樣`);
}
async function upload(file){
  const t=S.tasks.find(x=>x.id===S.open);$('#fileIn').value='';
  if(!t||!S.assets)return;
  toast('上傳中…');
  try{const r=await S.assets.upload(file);
    await S.db.collection('files').add({taskId:t.id,assetId:r.id,name:file.name,contentType:r.contentType,size:r.sizeBytes,by:S.me,at:Date.now()});
    toast('已上傳 '+file.name);
  }catch(e){err(e);}
}
async function importTemplate(btn){
  if(!live())return;btn.disabled=true;
  try{for(const t of TEMPLATE){const d=clone(t);delete d.id;Object.assign(d,{baseStart:t.start,baseEnd:t.end,baseDue:t.due||null,review:false,locked:false,changeRequest:null,blocked:null,lead:null});await S.db.doc('tasks/'+t.id).set(d);}toast('已匯入年度範本');}
  catch(e){btn.disabled=false;err(e);}
}
/* one-time upgrade of a live plan made before the launch was split into domestic (8) and international (9) channels */
let splitTried=false;
async function migrateLaunchSplit(){
  if(splitTried||!live()||!canAct())return;
  const s8=S.tasks.find(t=>t.id==='s8');if(!s8||S.tasks.some(t=>t.id==='s9'))return;
  splitTried=true;
  try{
    const s7b=S.tasks.find(t=>t.id==='s7b');
    if(s7b&&!s7b.locked&&s7b.end==='2027-08'){const p={end:'2027-07'};if(s7b.baseEnd==='2027-08')p.baseEnd='2027-07';await S.db.doc('tasks/s7b').update(p);}
    if(!s8.locked){const d=clone(S8_TASK);delete d.id;Object.assign(d,{baseStart:d.start,baseEnd:d.end,baseDue:null});await S.db.doc('tasks/s8').update(d);}
    const d9=clone(S9_TASK);delete d9.id;Object.assign(d9,{baseStart:d9.start,baseEnd:d9.end,baseDue:null,review:false,locked:false,changeRequest:null,blocked:null,lead:s8.lead||null});
    await S.db.doc('tasks/s9').set(d9);
    addNote('s8','system','新品上市拆成兩個節點：2027/8 國內通路上架（市場測試 1 個月），2027/9 國際通路上架。大貨下單改為 2027/6–7。');
  }catch(e){console.error(e);}
}

/* ---------- scroll progress + section nav ---------- */
const bar=$('#prog');
let ticking=false;
function onScroll(){ticking=false;const h=document.documentElement;const max=h.scrollHeight-h.clientHeight;bar.style.transform=`scaleX(${max>0?Math.min(h.scrollTop/max,1):0})`;
  const links=[...document.querySelectorAll('#secNav a')];let cur=0;navSecs.forEach((s,i)=>{if(s.getBoundingClientRect().top<170)cur=i;});
  if(max>0&&h.scrollTop>=max-4)cur=navSecs.length-1;links.forEach((a,i)=>a.classList.toggle('on',i===cur));}
addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(onScroll);}},{passive:true});
addEventListener('resize',onScroll);

/* ---------- names ---------- */
async function resolveNames(force){
  if(!S.user)return;const ids=new Set(Object.keys(S.claims));S.me&&ids.add(S.me);
  S.tasks.forEach(t=>{t.checklist.forEach(c=>c.by&&ids.add(c.by));[t.lead,t.lockedBy,t.changeRequest?.by,t.blocked?.by].forEach(x=>x&&ids.add(x));});
  S.notes.forEach(n=>n.by&&ids.add(n.by));S.products.forEach(p=>(p.stages||[]).forEach(x=>x.by&&ids.add(x.by)));S.files.forEach(f=>f.by&&ids.add(f.by));
  const need=[...ids].filter(i=>force||!(i in S.names));if(!need.length)return;
  try{const ps=await S.user.profiles(need);need.forEach(i=>{S.names[i]=(ps[i]&&ps[i].name)||'';});render();}catch(e){}
}

/* ---------- boot ---------- */
// a hash names a tab or a section inside one; the home tab is 我的專案
function tabFromHash(){
  const h=decodeURIComponent(location.hash.slice(1));if(TAB_KEYS.includes(h))return h;
  const pane=h&&document.getElementById(h)?.closest('[role=tabpanel]');if(!pane)return null;
  if(pane.id==='pane-type')return DATED_TABS.includes(S.tab)?S.tab:null;
  return pane.id.replace('pane-','');
}
S.tab=tabFromHash()||'mine';
addEventListener('hashchange',()=>{const t=tabFromHash();if(t&&t!==S.tab){const h=location.hash;setTab(t);if(!TAB_KEYS.includes(h.slice(1)))requestAnimationFrame(()=>document.querySelector(h)?.scrollIntoView());}});
document.getElementById('tabs').addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const ts=[...document.querySelectorAll('.tab')];const i=ts.findIndex(x=>x.dataset.tab===S.tab);const n=ts[(i+(e.key==='ArrowRight'?1:ts.length-1))%ts.length];setTab(n.dataset.tab);n.focus();});
render();onScroll();
{const h=location.hash.slice(1);if(h&&!TAB_KEYS.includes(h)&&h!=='overview')requestAnimationFrame(()=>document.getElementById(decodeURIComponent(h))?.scrollIntoView());}
(async()=>{
  if(!window.claude||!window.claude.use){S.mode='offline';render();return;}
  const [db,user,assets,auditApi,mail]=await Promise.all([claude.use('db'),claude.use('user'),claude.use('assets').catch(()=>null),claude.use('audit').catch(()=>null),claude.use('mail').catch(()=>null)]);
  if(!db){S.mode='offline';render();return;}
  S.db=db;S.user=user;S.assets=assets;S.auditApi=auditApi;S.mail=mail;
  if(user){try{S.me=await user.id();}catch(e){}try{S.myEmail=user.email?await user.email():'';}catch(e){}try{S.isOwner=await user.isOwner();}catch(e){}try{S.isAdmin=await user.canEdit();}catch(e){}try{S.canWrite=await user.can('data.write');}catch(e){}}
  if(S.tab==='admin'&&S.isAdmin)loadHist();
  const doc=d=>({id:d.id,...clone(d.data())});
  db.collection('tasks').onSnapshot(s=>{S.tasks=s.docs.map(d=>{const x=doc(d);x.checklist=x.checklist||[];x.owners=x.owners||[];return x;});S.mode='live';render();resolveNames();migrateLaunchSplit();},e=>console.error(e));
  db.collection('notes').onSnapshot(s=>{S.notes=s.docs.map(doc);if(live())render();resolveNames();},e=>console.error(e));
  db.collection('files').onSnapshot(s=>{S.files=s.docs.map(doc);if(live())render();resolveNames();},e=>console.error(e));
  db.collection('products').onSnapshot(s=>{S.products=s.docs.map(doc);if(live())render();},e=>console.error(e));
  db.collection('people').onSnapshot(s=>{const m={};s.docs.forEach(d=>m[d.id]=clone(d.data()));S.people=m;if(live())render();},e=>console.error(e));
  db.collection('claims').onSnapshot(s=>{const m={};s.docs.forEach(d=>{const x=d.data();if(x&&x.personId)m[d.id]=x.personId;});S.claims=m;if(live())render();resolveNames();migrateLaunchSplit();},e=>console.error(e));
  db.collection('reminderLog').onSnapshot(s=>{S.logs=s.docs.map(doc);if(live())render();},e=>console.error(e));
  db.doc('settings/reminders').onSnapshot(s=>{S.settings=s.exists?clone(s.data()):null;if(live())render();},e=>console.error(e));
})();
})();
