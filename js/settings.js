/* POS · settings.js — Settings, users and backups */
/* ---- settings: users and backups ---- */
function drawUsers(){run(null,async()=>{const L=S.users=await api('getUsers',{});
 $('#uc').innerHTML='<h3>Users</h3><p style="color:var(--m);font-size:13px">Admin can do everything. Cashier can sell, add customers, see stock and sales, and close the day, but never sees costs or profit.</p>'+table(['Username','Role','Status',''],L.map((u,i)=>[esc(u.username),esc(u.role),u.active?'Active':'<span class="badge bad">Off</span>','<button class="btn alt" onclick="userForm('+i+')">Edit</button>']))+'<button class="btn" style="margin-top:10px" onclick="userForm(-1)">+ Add user</button>'})}
function userForm(i){const u=i>=0?S.users[i]:{role:'Cashier',active:true};
 modal('<h3>'+(i>=0?'Edit':'Add')+' user</h3><form onsubmit="saveUserF(event,\''+esc(u.id||'')+'\')"><label>Username</label><input name="username" required'+(i>=0?' disabled':'')+' value="'+esc(u.username)+'"><label>'+(i>=0?'New password (leave empty to keep the old one)':'Password (6+ characters)')+'</label><input name="password" type="password" autocomplete="new-password"'+(i>=0?'':' required minlength="6"')+'><label>Role</label><select name="role"><option'+(u.role==='Cashier'?' selected':'')+'>Cashier</option><option'+(u.role==='Admin'?' selected':'')+'>Admin</option></select><label style="color:var(--t);font-size:14px"><input type="checkbox" name="active"'+(u.active?' checked':'')+'>Active (can log in)</label>'+btns()+'</form>')}
function saveUserF(e,id){e.preventDefault();run(e.submitter,async()=>{const f=e.target.elements;await api('saveUser',{id,username:f.username.value,password:f.password.value,role:f.role.value,active:f.active.checked});closeModal();toast('User saved','ok');drawUsers()})}
function drawBackup(){run(null,async()=>{const b=await api('getBackupInfo',{});
 $('#bk').innerHTML='<h3>Backups</h3><p style="color:var(--m);font-size:13px">A full copy of this spreadsheet is saved to a "POS Backups" folder in your Google Drive. The newest 30 copies are kept.</p><p>Last backup: <b>'+(b.last?esc(fmtDT(b.last)):'never')+'</b><br>Daily backup (about 2 AM): <b>'+(b.enabled?'ON':'OFF')+'</b></p><div class="row"><button class="btn" onclick="bkNow(this)">Back up now</button><button class="btn alt" onclick="bkTog('+(b.enabled?0:1)+',this)">'+(b.enabled?'Turn off daily backup':'Turn on daily backup')+'</button></div>'})}
function drawArchive(){run(null,async()=>{const a=await api('getArchiveInfo',{}),el=$('#arc');if(!el)return;
 el.innerHTML='<h3>Yearly archive</h3><p style="color:var(--m);font-size:13px">Moves old sales to a separate “Archive” Google Sheet so the POS stays fast. This year and last year stay here. A sale is never moved while anything on it is still owed (credit, cheque not yet banked, rejected cheque). A full backup is made first. After archiving, reports and product history only include sales from <b>'+esc(a.cutoff)+'</b> onwards; older sales stay readable in the archive sheet.</p>'+
 '<p>Ready to move: <b>'+a.salesToMove+'</b> sale(s) dated before '+esc(a.cutoff)+(a.deletedToMove?' and '+a.deletedToMove+' deleted-sale record(s)':'')+(a.keptOwed?'<br><span style="color:var(--wn)">Kept here because money is still owed: '+a.keptOwed+' bill(s)'+(a.keptOwedBills.length?' ('+a.keptOwedBills.map(esc).join(', ')+(a.keptOwed>a.keptOwedBills.length?', …':'')+')':'')+'</span>':'')+'</p>'+
 (a.lastRun?'<p style="font-size:13px">Last archived: '+esc(fmtDT(a.lastRun))+' ('+a.lastMoved+' sales)</p>':'')+
 '<div class="row">'+(a.salesToMove||a.deletedToMove?'<button class="btn" onclick="arcRun(this,'+a.salesToMove+',\''+esc(a.cutoff)+'\')">Archive '+a.salesToMove+' old sale(s)</button>':'<span style="color:var(--m)">Nothing to archive yet.</span>')+(a.archiveUrl?'<a class="btn alt" href="'+esc(a.archiveUrl)+'" target="_blank" rel="noopener">Open archive sheet</a>':'')+'</div>'})}
async function arcRun(b,n,cut){if(!await askOk('Move '+n+' sale(s) dated before '+cut+' to the archive sheet?\n\nA full backup is saved first. After this, reports start from '+cut+'.'))return;
 run(b,async()=>{const r=await api('archiveOldSales',{});await loadAll();toast(r.moved?'Archived '+r.moved+' sale(s). Backup saved first.':'Nothing to archive.','ok');drawArchive()})}
/* ---- moving to the new, faster database (Supabase) ---- */
// Database card: on Google Sheets → "Move the shop to the new database"; on Supabase → how up to date the Google Sheets copy is, and "Go back".
function drawNewDb(){const el=$('#nsb');if(!el)return;const sb=BACKEND==='supabase';
 if(!sb){el.innerHTML='<h3>⚡ Move to the new, faster database (Supabase)</h3><p style="color:var(--m);font-size:13.5px">The shop runs on <b>Google Sheets</b>. Moving takes about a minute: Google Sheets is locked, a final copy goes to the new database, then <b>every computer and phone switches by itself</b> (everyone logs in again).</p>'+
  '<p style="font-size:13.5px">After the move, <b>every change is also copied to these Google Sheets</b> within seconds, the whole database again every night, and Backup keeps saving to Google Drive. You can move back at any time.</p>'+
  '<div class="row"><button class="btn" style="flex:none" onclick="goLive(this)">Move the shop to the new database</button></div><div id="nsbr" style="margin-top:8px;font-size:13.5px"></div>';return}
 el.innerHTML='<h3>⚡ Database: Supabase (live)</h3><div id="nsbr" style="font-size:13.5px;color:var(--m)">Checking the Google Sheets copy…</div><div class="row" style="margin-top:10px"><button class="btn alt" style="flex:none" onclick="drawNewDb()">Refresh</button><button class="btn alt" style="flex:none" onclick="goBack(this)">Go back to Google Sheets</button></div>';
 run(null,async()=>{const m=await api('mirrorStatus',{}),e=$('#nsbr');if(!e)return;
  e.innerHTML='Live since <b>'+esc(fmtDT(m.liveSince))+'</b>.<br>Google Sheets copy: '+(m.waiting?'<b style="color:var(--wn)">'+m.waiting+' change(s) waiting</b>'+(m.error?' (last try: '+esc(m.error)+')':'')+' — they are sent automatically.':'<b style="color:var(--ok)">up to date</b>')+
  (m.lastSent?' · last change copied '+esc(fmtDT(m.lastSent)):'')+'<br>Last full nightly copy: '+(m.lastFull?esc(fmtDT(m.lastFull)):'not yet (runs every night)')})}
async function goLive(b){if(!await askOk('Move the whole shop to the new database now?\n\n• Google Sheets becomes a read-only copy (every change is still copied there).\n• All computers and phones switch by themselves; everyone logs in again.\n• Make sure no one is in the middle of a sale.'))return;
 run(b,async()=>{$('#nsbr').textContent='Moving… about a minute. Do not close this page.';
  const r=await fetch(SUPABASE_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'goLive',payload:{token:S.token}})}).then(x=>x.json());
  if(!r.success)throw new Error(r.error);const c=r.data.counts,t=r.data.totals||{};
  $('#nsbr').innerHTML='✅ Moved: '+Object.keys(c).filter(k=>c[k]).map(k=>esc(k)+' '+c[k]).join(' · ')+(t.Sales?'<br>Sales total checked: '+money(t.Sales.total):'')+'<br>Opening the new database… log in again.';
  toast('The shop now runs on the new database','ok');setTimeout(()=>{try{localStorage.setItem('pos_backend','supabase')}catch(e){}ss.del('tok');ss.del('usr');location.reload()},2500)})}
async function goBack(b){if(!await askOk('Move the shop back to Google Sheets?\n\nGoogle Sheets is brought fully up to date first, then every device switches back by itself.'))return;
 run(b,async()=>{$('#nsbr').textContent='Copying everything to Google Sheets… about a minute.';await api('goBackToSheets',{});toast('The shop runs on Google Sheets again','ok');
  setTimeout(()=>{try{localStorage.setItem('pos_backend','google')}catch(e){}ss.del('tok');ss.del('usr');location.reload()},1500)})}
function bkNow(b){run(b,async()=>{await api('backupNow',{});toast('Backup saved to Google Drive','ok');drawBackup()})}
function bkTog(on,b){run(b,async()=>{await api('setBackupTrigger',{enable:!!on});toast(on?'Daily backup is ON':'Daily backup is OFF','ok');drawBackup()})}

/* ---- settings ---- */
function vSet(){
 const s=S.settings;
 $('#app').innerHTML=setTabs()+themeCard()+'<form class="card setform" onsubmit="saveSet(event)">'+SGROUPS.map(g=>'<div class="sgrp" data-tab="'+g[0]+'"><h3>'+g[1]+'</h3><div class="sgrid">'+g[2].map(k=>sfField(SF.find(f=>f[0]===k),s)).join('')+'</div></div>').join('')+
 '<button class="btn" type="submit" style="margin-top:16px">Save settings</button></form><div class="card" data-tab="users" id="uc"></div><div class="card" data-tab="data" id="bk"></div><div class="card" data-tab="data" id="arc"></div><div class="card" data-tab="data" id="nsb"></div>';
 drawUsers();drawBackup();drawArchive();drawNewDb();setTab(S.setTab||'business')}
// Settings in sections (tabs). The business fields are one form, split into groups; Save stores all of them.
const SGROUPS=[['business','Business details',['businessName','businessCategory','phone','whatsapp','email','address','city','country','website','businessSiteUrl','logo']],
 ['sales','Sales & tax',['currency','currencySymbol','repMaxDiscount','taxEnabled','taxRate']],
 ['invoice','Invoice',['receiptFooter','receiptShowLogo','receiptShowAddress','receiptShowPhone','receiptShowEmail']],
 ['look','Brand colour',['primaryColor']]];
const STABS=[['business','Business','briefcase'],['sales','Sales & tax','tag'],['invoice','Invoice','receipt'],['look','Look','sun'],['users','Users','users'],['data','Backups & data','folder']];
function sfField(f,s){if(!f)return '';return f[2]==='bool'?'<label class="sbool"><input type="checkbox" name="'+f[0]+'"'+(bool(s[f[0]])?' checked':'')+'>'+f[1]+'</label>':
 '<div><label>'+f[1]+'</label><input name="'+f[0]+'" type="'+f[2]+'"'+(f[0]==='businessName'?' required':'')+(f[2]==='number'?' min="0" max="100" step="any"':'')+' value="'+esc(s[f[0]]||(f[2]==='color'?'#283897':''))+'"></div>'}
function setTabs(){return '<div class="chips stabs" role="tablist">'+STABS.map(t=>'<button type="button" role="tab" class="chip" data-st="'+t[0]+'" onclick="setTab(\''+t[0]+'\')">'+ico(t[2])+' '+t[1]+'</button>').join('')+'</div>'}
function setTab(t){S.setTab=t;document.querySelectorAll('.stabs .chip').forEach(c=>{const on=c.dataset.st===t;c.classList.toggle('on',on);c.setAttribute('aria-selected',on)});
 document.querySelectorAll('#app [data-tab]').forEach(el=>{el.hidden=el.dataset.tab!==t});const f=$('.setform');if(f)f.hidden=!f.querySelector('.sgrp:not([hidden])')}
function saveSet(e){e.preventDefault();run(e.submitter,async()=>{
 const o={};SF.forEach(f=>{const el=e.target.elements[f[0]];o[f[0]]=f[2]==='bool'?el.checked:el.value});
 S.settings=await api('saveSettings',{settings:o});applyBrand();await loadAll();toast('Settings saved','ok');go('dashboard')})}

// Theme for THIS device (each computer / phone keeps its own choice).
function themeCard(){const t=themeGet();return '<div class="card" data-tab="look"><h3>Theme</h3><p style="margin:0 0 10px;color:var(--m);font-size:13.5px">Saved on this device only. System follows this computer\'s or phone\'s own light / dark setting.</p><div class="row" style="max-width:520px">'+['light','dark','system'].map(k=>'<button type="button" data-thm="'+k+'" class="btn'+(t===k?'':' alt')+'" onclick="themeSet(\''+k+'\',this)">'+THEMES[k][0].replace(' (follows this device)','')+'</button>').join('')+'</div></div>'}
