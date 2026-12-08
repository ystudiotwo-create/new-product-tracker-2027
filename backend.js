/* Supabase backend: login gate, then a window.claude.use() shim (db / user / assets)
   so app.js runs unchanged. All documents live in one table: docs(collection, id, data jsonb). */
(function(){
"use strict";
const CFG=window.NP_CONFIG||{};
const $=s=>document.querySelector(s);
const gate=$('#gate'),msg=$('#gateMsg'),btnIn=$('#gateLogin'),btnOut=$('#gateLogout');
if(/\/preview\/?/.test(location.pathname)&&$('#previewFlag'))$('#previewFlag').hidden=false;
function showGate(text,{login=false,logout=false,error=false}={}){
  gate.hidden=false;msg.textContent=text;msg.classList.toggle('gate-err',error);btnIn.hidden=!login;btnOut.hidden=!logout;
}
if(!window.supabase||!CFG.url||!CFG.anonKey){showGate('網站尚未完成設定（缺少 Supabase 連線資訊）。',{error:true});return;}
const sb=window.supabase.createClient(CFG.url,CFG.anonKey,{auth:{persistSession:true,detectSessionInUrl:true,flowType:'pkce'}});
const domain=(CFG.domain||'').toLowerCase();

function signIn(){
  sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,
    queryParams:{prompt:'select_account',...(domain?{hd:domain}:{})}}});
}
btnIn.addEventListener('click',signIn);
btnOut.addEventListener('click',async()=>{await sb.auth.signOut();showGate(`請使用 @${domain} 的 Google 帳號登入。`,{login:true});});

/* ---------- document cache + listeners ---------- */
const cache={};                 // collection -> Map(id -> data)
const colL={},docL={};          // collection -> [cb], 'c/id' -> [cb]
const coll=c=>cache[c]||(cache[c]=new Map());
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const split=p=>{const i=p.indexOf('/');return [p.slice(0,i),p.slice(i+1)];};
const qsnap=c=>({docs:[...coll(c)].map(([id,d])=>({id,data:()=>clone(d)}))});
const dsnap=(c,id)=>{const d=coll(c).get(id);return {id,exists:d!==undefined,data:()=>clone(d)};};
function emit(c,id){
  (colL[c]||[]).forEach(cb=>{try{cb(qsnap(c));}catch(e){console.error(e);}});
  if(id!=null)(docL[c+'/'+id]||[]).forEach(cb=>{try{cb(dsnap(c,id));}catch(e){console.error(e);}});
}
function applyRow(row){coll(row.collection).set(row.id,row.data);emit(row.collection,row.id);}
function dropRow(c,id){coll(c).delete(id);emit(c,id);}

function fail(e){
  const m=(e&&(e.message||e.error))||'';const err=new Error(m||'request failed');
  err.code=e&&(e.code==='42501'||/row-level security/i.test(m))?'permission_denied'
    :/exceed|too large|maximum allowed size/i.test(m)?'too_large'
    :/mime|content type/i.test(m)?'unsupported_type':'unknown';
  throw err;
}
const ok=r=>{if(r.error)fail(r.error);return r.data;};

/* ---------- edit history: every successful write also stores an 'audit' doc (who, when, what changed) ---------- */
const AUDIT='audit';
const NO_AUDIT=new Set([AUDIT,'claims','reminderLog']);
const SKIP_KEYS=new Set(['by','at','reviewAt','lockedAt','lockedBy','schedBy','schedAt','order','baseStart','baseEnd','baseDue']);
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const small=v=>{const s=JSON.stringify(v??null);return s.length>6000?'(內容過長，略過)':v??null;};
function audit(op,c,id,before,after){
  if(NO_AUDIT.has(c)||!me)return;
  if(c==='notes'&&after&&after.kind==='system')return; // system notes only echo a change that is logged already
  const ref=before||after||{};const ch={};
  if(op==='update'||op==='set'){
    const keys=op==='update'?Object.keys(after||{}):[...new Set([...Object.keys(before||{}),...Object.keys(after||{})])];
    keys.forEach(k=>{if(SKIP_KEYS.has(k))return;const b=before?before[k]:undefined,a=after?after[k]:undefined;if(!same(b,a))ch[k]={b:small(b),a:small(a)};});
    if(op==='update'&&!Object.keys(ch).length)return;
  }
  const meta=me.user_metadata||{};
  const rec={at:Date.now(),op:op==='set'&&!before?'create':op,col:c,doc:id,
    name:ref.name||ref.sub||'',ty:ref.type||null,target:ref.taskId||null,
    uid:me.id,email:me.email||'',who:meta.full_name||meta.name||me.email||'',ch};
  if(op==='add')rec.data=small(after);
  sb.from('docs').insert({collection:AUDIT,id:crypto.randomUUID(),data:rec}).then(r=>{if(r.error)console.warn('audit',r.error);});
}

const db={
  collection(c){return {
    onSnapshot(cb,onErr){(colL[c]||(colL[c]=[])).push(cb);queueMicrotask(()=>cb(qsnap(c)));return ()=>{colL[c]=colL[c].filter(x=>x!==cb);};},
    async add(data){const id=crypto.randomUUID();const row=ok(await sb.from('docs').insert({collection:c,id,data}).select().single());applyRow(row);audit('add',c,id,null,data);return {id};}
  };},
  doc(path){const [c,id]=split(path);return {
    onSnapshot(cb,onErr){const k=c+'/'+id;(docL[k]||(docL[k]=[])).push(cb);queueMicrotask(()=>cb(dsnap(c,id)));return ()=>{docL[k]=docL[k].filter(x=>x!==cb);};},
    async set(data){const before=clone(coll(c).get(id));applyRow(ok(await sb.from('docs').upsert({collection:c,id,data}).select().single()));audit('set',c,id,before,data);},
    async update(patch){const before=clone(coll(c).get(id));applyRow(ok(await sb.rpc('doc_merge',{p_collection:c,p_id:id,p_patch:patch})));audit('update',c,id,before,patch);},
    // row level security turns a forbidden delete into "0 rows", so check something was actually removed
    async delete(){const before=clone(coll(c).get(id));const r=ok(await sb.from('docs').delete().match({collection:c,id}).select('id'));if(!r.length&&coll(c).has(id))fail({code:'42501',message:'delete not permitted'});dropRow(c,id);audit('delete',c,id,before,null);}
  };}
};
// daily reminder emails: Edge Function 'daily-reminders' (admins can trigger a test send)
const mailApi={
  async send(body){
    const r=await sb.functions.invoke('daily-reminders',{body});
    if(r.error){let m=r.error.message||'';try{const j=await r.error.context.json();m=j.error||m;}catch(e){}throw new Error(m||'寄送失敗');}
    return r.data;
  }
};
// history is fetched on demand (admins only), never kept in the shared cache
const auditApi={
  async list(limit=500){const r=ok(await sb.from('docs').select('id,data,updated_at').eq('collection',AUDIT).order('updated_at',{ascending:false}).limit(limit));return r.map(x=>({id:x.id,...x.data}));}
};

/* ---------- file storage (private bucket, signed URLs) ---------- */
const urls={},pending=new Set();let urlTimer=null;
function fetchUrls(){
  urlTimer=null;const paths=[...pending];pending.clear();if(!paths.length)return;
  sb.storage.from('files').createSignedUrls(paths,3600).then(({data,error})=>{
    if(error){console.error(error);return;}
    data.forEach(x=>{if(x.signedUrl)urls[x.path]={u:x.signedUrl,t:Date.now()};});
    dispatchEvent(new Event('np-blob-urls'));
  });
}
const assets={
  url(path){const h=urls[path];if(h&&Date.now()-h.t<50*60*1000)return h.u;pending.add(path);if(!urlTimer)urlTimer=setTimeout(fetchUrls,0);return h?h.u:'#';},
  async upload(file){
    const safe=file.name.replace(/[^A-Za-z0-9._-]/g,'_').slice(-80)||'file';
    const path=crypto.randomUUID()+'/'+safe;
    ok(await sb.storage.from('files').upload(path,file,{contentType:file.type||undefined,upsert:false}));
    return {id:path,contentType:file.type,sizeBytes:file.size};
  }
};

/* ---------- user ---------- */
let me=null,admin=false;
const isUuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const user={
  id:async()=>me.id, email:async()=>me.email||'', isOwner:async()=>admin, canEdit:async()=>admin, can:async()=>true,
  async profiles(ids){
    const out={};const q=ids.filter(isUuid);if(!q.length)return out;
    const rows=ok(await sb.from('profiles').select('id,name').in('id',q));rows.forEach(r=>out[r.id]={name:r.name||''});return out;
  }
};

/* ---------- boot ---------- */
let started=false;
async function start(session){
  if(started)return;
  const email=(session.user.email||'').toLowerCase();
  if(domain&&!email.endsWith('@'+domain)){showGate(`${email} 不是公司帳號，請改用 @${domain} 的 Google 帳號登入。`,{logout:true,error:true});return;}
  started=true;me=session.user;showGate('正在載入資料…');
  // subscribe first so nothing written during the initial load is missed
  sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{
    if(p.eventType==='DELETE'){if(p.old&&p.old.collection&&p.old.collection!==AUDIT)dropRow(p.old.collection,p.old.id);}
    else if(p.new&&p.new.collection!==AUDIT)applyRow(p.new);
  }).subscribe();
  try{
    const [rows,adm]=await Promise.all([
      (async()=>{const all=[];for(let from=0;;from+=1000){const r=ok(await sb.from('docs').select('collection,id,data').neq('collection',AUDIT).order('collection').order('id').range(from,from+999));all.push(...r);if(r.length<1000)return all;}})(),
      sb.rpc('is_admin')
    ]);
    rows.forEach(r=>coll(r.collection).set(r.id,r.data));
    admin=!!adm.data;
    // bind this login to the roster entry with the same email
    const claims=coll('claims');
    if(!claims.has(me.id)){
      const p=[...coll('people')].find(([,d])=>(d.email||'').toLowerCase()===email);
      if(p)await db.doc('claims/'+me.id).set({personId:p[0],at:Date.now()}).catch(console.error);
    }
  }catch(e){console.error(e);started=false;showGate('資料載入失敗，請重新整理頁面再試一次。',{logout:true,error:true});return;}
  window.claude={use:async n=>n==='db'?db:n==='user'?user:n==='assets'?assets:n==='audit'?auditApi:n==='mail'?mailApi:null};
  addAccount(email);
  const s=document.createElement('script');s.src='app.js';document.body.appendChild(s);
  gate.hidden=true;
}
function addAccount(email){
  const box=document.createElement('div');box.className='acct';
  box.innerHTML='<span></span><button class="btn sm" type="button">登出</button>';
  box.querySelector('span').textContent=email;
  box.querySelector('button').addEventListener('click',async()=>{await sb.auth.signOut();location.reload();});
  document.querySelector('.top .wrap').appendChild(box);
}

// defer: calling Supabase inside the auth callback can deadlock its session lock
sb.auth.onAuthStateChange((ev,session)=>{if(session)setTimeout(()=>start(session),0);});
sb.auth.getSession().then(({data})=>{
  if(data.session)start(data.session);
  else showGate(`請使用 @${domain} 的 Google 帳號登入。`,{login:true});
});
})();
