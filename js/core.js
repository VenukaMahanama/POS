/* POS · core.js — shared helpers, state (S), the API call, start-up, login, menu */
const $=s=>document.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bool=v=>v===true||v==='true'||v==='TRUE';
const fd=f=>Object.fromEntries(new FormData(f));
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plusDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
// One date style everywhere: "9 Dec 2026" or "9 Dec 2026, 4:12 pm" (date-only values never shift by the time zone).
const fmtDT=s=>{if(s==null||s==='')return '';const t=String(s),only=/^\d{4}-\d{2}-\d{2}$/.test(t),d=new Date(only?t+'T00:00:00':t.replace(/^(\d{4}-\d{2}-\d{2}) /,'$1T'));if(isNaN(d))return t;
 const D=d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});return only?D:D+', '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).toLowerCase()};
const fmtD=s=>fmtDT(String(s||'').slice(0,10));
const S={token:'',user:null,cprices:{},autoDv:false,cartRet:[],saleDate:'',settings:{},products:[],categories:[],customers:[],cart:[],cust:'',dt:'percent',dv:'',pay:'Cash',custName:'',payDate:'',chqs:[],dueCount:0,ord:null,view:'dashboard'};
const ss={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch(e){}},del(k){try{sessionStorage.removeItem(k)}catch(e){}}};
const isAdmin=()=>!!(S.user&&S.user.role==='Admin');
const CASH_NAV=['dashboard','pos','weborders','quotes','products','lowstock','sales','customers','payments'],CASH_VIEWS=CASH_NAV.concat(['custprofile','dayclose','quoteedit']);
const RCSS='.rc{font:13px/1.4 monospace;max-width:300px;margin:auto;color:#000}.rc h2{text-align:center;margin:4px 0;font-size:16px}.ctr{text-align:center}.rc table{width:100%;border-collapse:collapse}.rc td{white-space:normal;border:0;padding:2px 0}.rc hr{border:0;border-top:1px dashed #000;margin:8px 0}.rc .r{text-align:right}';
const SF=[['businessName','Business name','text'],['businessCategory','Business category','text'],['currency','Currency code (e.g. LKR)','text'],['currencySymbol','Currency symbol (e.g. Rs)','text'],['address','Address','text'],['city','City','text'],['country','Country','text'],['phone','Phone','text'],['whatsapp','WhatsApp number for the customer site (e.g. 0718182732)','text'],['email','Email','email'],['website','Website','text'],['businessSiteUrl','Business site link (opens in a new tab)','text'],['logo','Logo URL','text'],['primaryColor','Primary color','color'],['taxEnabled','Tax enabled','bool'],['taxRate','Tax rate (%)','number'],['repMaxDiscount','Cashier / rep: highest bill discount (%) without an admin','number'],['receiptFooter','Message at the bottom (e.g. Thank you!)','text'],['receiptShowAddress','Show address on invoices','bool'],['receiptShowPhone','Show phone on invoices','bool'],['receiptShowEmail','Show email on invoices','bool'],['receiptShowLogo','Show logo on invoices','bool']];
// THEME: 'light', 'dark' or 'system' (follows the device). Saved on this device only. index.html sets it before the page draws (no white flash).
const THEMES={light:['Light','M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],dark:['Dark','M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'],system:['System (follows this device)','M3 5h18v11H3zM8 20h8M12 16v4']};
function themeGet(){try{const t=localStorage.getItem('pos_theme');return THEMES[t]?t:'system'}catch(e){return 'system'}}
function themeApply(){const t=themeGet(),d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';const m=document.querySelector('meta[name=theme-color]');if(m)m.content=d?'#28292d':'#ffffff';document.querySelectorAll('.thmseg button').forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});document.querySelectorAll('[data-thm]').forEach(b=>b.classList.toggle('alt',b.dataset.thm!==t))}
function themeIc(t){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+THEMES[t][1]+'"/></svg>'}
// The 3-way switch in the top-right corner: Light / Dark / System.
function themeSwitch(){return '<div class="thmseg" role="group" aria-label="Theme">'+['light','dark','system'].map(k=>'<button type="button" data-t="'+k+'" title="'+THEMES[k][0]+'" aria-label="'+THEMES[k][0]+' theme" onclick="themeSet(\''+k+'\',this)">'+themeIc(k)+'</button>').join('')+'</div>'}
// Change theme with an animation: the new colours grow in a circle from the button that was clicked
// (browsers that support it), otherwise colours fade over 0.4 s. No animation if the device asks for reduced motion.
function themeSet(t,el){if(t===themeGet())return;try{localStorage.setItem('pos_theme',t)}catch(e){}
 const R=document.documentElement,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(calm){themeApply();return}
 if(document.startViewTransition&&el){const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,rad=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  const vt=document.startViewTransition(()=>themeApply());
  vt.ready.then(()=>R.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+rad+'px at '+x+'px '+y+'px)']},{duration:550,easing:'cubic-bezier(.4,0,.2,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});return}
 R.classList.add('thm-anim');themeApply();setTimeout(()=>R.classList.remove('thm-anim'),450)}
function themeNext(){const o=['light','dark','system'];themeSet(o[(o.indexOf(themeGet())+1)%3],$('.thmseg .on'))}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(themeGet()==='system')themeApply()})}catch(e){}
// Menu icons: simple line drawings (SVG path), one per page. The emoji in NAV is only a fallback.
const NAV_IC={"quotes": "M9 4h6l1 2h3v14H5V6h3zM9 11h6M9 15h6M9 4v3h6V4", "dashboard": "M3 12l9-8 9 8M5 10v10h14V10", "pos": "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5", "orders": "M9 4h6l1 2h3v14H5V6h3zM9 12h6M9 16h4", "weborders": "M3 9h18l-1.5 11h-15zM8 9V7a4 4 0 0 1 8 0v2", "invoices": "M12 3v12m0 0-4-4m4 4 4-4M4 19h16", "products": "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8", "lowstock": "M12 4 2 20h20zM12 10v4M12 17v.5", "categories": "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", "sales": "M4 20V10M10 20V4M16 20v-7M22 20H2", "customers": "M16 20v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "payments": "M3 6h18v12H3zM3 10h18M7 15h4", "expenses": "M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6", "reports": "M5 3h10l4 4v14H5zM9 17v-4M12 17v-7M15 17v-2", "settings": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"};
const navIc=k=>NAV_IC[k]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+NAV_IC[k]+'"/></svg>':'';
const NAV=[['dashboard','Dashboard','🏠'],['pos','POS','🧾'],['weborders','Web orders','🛍️'],['quotes','Quotations','📋'],['orders','Orders','📝'],['invoices','Invoices','📥'],['products','Products','📦'],['lowstock','Low Stock','⚠️'],['categories','Categories','🗂️'],['sales','Sales','📈'],['customers','Customers','👤'],['payments','Cheques & Credits','💳'],['expenses','Expenses','💲'],['reports','Reports','📊'],['settings','Settings','⚙️']];

/* ---- api ---- */
async function api(action,payload={}){
 if(!GOOGLE_SCRIPT_URL||GOOGLE_SCRIPT_URL.indexOf('PASTE_')===0)throw new Error('Set GOOGLE_SCRIPT_URL at the top of index.html to your Web App /exec URL.');
 payload=Object.assign({},payload,{token:S.token||''});
 let r;
 try{const res=await fetch(GOOGLE_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,payload})});r=await res.json()}
 catch(e){throw new Error(action.indexOf('get')===0?'Could not reach the server. Check your internet and try again.':'Could not reach the server. Check your internet, then check whether the change was saved before retrying.')}
 if(r&&r.error==='MOVED'&&r.data&&r.data.to){dbMoved(r.data.to);throw new Error('The shop has moved to '+(r.data.to==='supabase'?'the new database':'Google Sheets')+'. Opening it now…')}
 if(r&&r.error==='LOGIN_REQUIRED'){if(S.token){S.token='';ss.del('tok');ss.del('usr');showLogin()}throw new Error('Please log in again.')}
 if(!r||!r.success)throw new Error((r&&r.error)||'Request failed.');
 return r.data}
// The live database answered 'MOVED': this browser follows it (Supabase <-> Google Sheets), logs in again there.
// Each server only answers MOVED when the OTHER one is the live database, so every device ends up on the same one.
function dbMoved(to){if(to!=='supabase'&&to!=='google')return;try{const t=Number(sessionStorage.getItem('pos_moved_at')||0);if(Date.now()-t<20000)return;sessionStorage.setItem('pos_moved_at',String(Date.now()));localStorage.setItem('pos_backend',to);
 Object.keys(localStorage).filter(k=>k.indexOf('swr:')===0).forEach(k=>localStorage.removeItem(k))}catch(e){}ss.del('tok');ss.del('usr');setTimeout(()=>location.reload(),600)}
async function run(b,f){if(b)b.disabled=true;try{await f()}catch(e){toast(e.message||'Something went wrong.','err')}finally{if(b)b.disabled=false}}

/* ---- ui helpers ---- */
function toast(m,k=''){const e=document.createElement('div');e.className='t '+k;e.textContent=m;$('#toast').appendChild(e);setTimeout(()=>e.remove(),3500)}
function modal(h){closeModal();const m=document.createElement('div');m.className='modal';m.id='modal';m.innerHTML='<div class="mbox" role="dialog">'+h+'</div>';m.addEventListener('click',e=>{if(e.target===m)closeModal()});document.body.appendChild(m)}
function closeModal(){const m=$('#modal');if(m)m.remove()}
function btns(){return '<div class="row" style="margin-top:12px"><button class="btn" type="submit">Save</button><button class="btn alt" type="button" onclick="closeModal()">Cancel</button></div>'}
function table(h,rows){return '<div class="tw"><table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
function money(n){n=Number(n)||0;const s=S.settings,cur=s.currency||'',sym=s.currencySymbol||cur;const z=['LKR','JPY','KRW','VND','IDR'].indexOf(cur)>-1;const d=(z&&Number.isInteger(n))?0:2;return sym+(sym.length>1?' ':'')+n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:2})}
function catOpts(sel){return S.categories.map(c=>'<option value="'+esc(c.id)+'"'+(sel===c.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')}
const stat=(l,v)=>'<div class="card stat"><b>'+v+'</b><span>'+l+'</span></div>';

/* ---- startup ---- */
async function init(){
 document.head.insertAdjacentHTML('beforeend','<style>'+RCSS+INVCSS+'</style>');
 S.token=ss.get('tok')||'';try{S.user=JSON.parse(ss.get('usr')||'null')}catch(e){S.user=null}
 if(!S.token||!S.user){showLogin();return}
 await start()}
async function showLogin(){
 const el=$('#login');el.style.display='flex';el.innerHTML='<div class="lbox">'+skel('rows',3)+'</div>';
 let has=true;
 try{has=(await api('authStatus')).hasUsers}catch(e){el.innerHTML='<div class="lbox"><h3>Cannot connect to the backend</h3><p>'+esc(e.message)+'</p></div>';return}
 el.innerHTML=lbrand()+'<div class="lbox"><h2>'+(has?'Sign in':'Create the Admin account')+'</h2>'+(has?'':'<p style="color:var(--m);font-size:13px">First-time setup. This account can manage everything. You can add cashiers later in Settings.</p>')+'<form onsubmit="doLogin(event,'+(has?0:1)+')"><label>Username</label><input name="u" autocomplete="username" required><label>Password</label><input name="p" type="password" autocomplete="'+(has?'current-password':'new-password')+'" required'+(has?'':' minlength="6"')+'>'+(has?'':'<label>Repeat password</label><input name="p2" type="password" required>')+'<button class="btn" type="submit" style="width:100%;margin-top:18px">'+(has?'Sign in':'Create account')+'</button></form></div>'}
function doLogin(e,setup){e.preventDefault();const f=e.target;run(f.querySelector('button'),async()=>{
 if(setup&&f.p.value!==f.p2.value)throw new Error('The two passwords do not match.');
 const r=await api(setup?'setupAdmin':'login',{username:f.u.value,password:f.p.value});
 S.token=r.token;S.user=r.user;ss.set('tok',r.token);ss.set('usr',JSON.stringify(r.user));$('#login').style.display='none';await start()})}
async function logout(){try{await api('logout')}catch(e){}ss.del('tok');ss.del('usr');location.reload()}
const BIZ_DEFAULT='http://kclsfa.acl.lk:8796/Reports/ReportPrint.aspx';
const bizHref=()=>{const u=String((S.settings&&S.settings.businessSiteUrl)||BIZ_DEFAULT).trim();return /^https?:\/\//i.test(u)?u:''};
function renderUsr(){const e=$('#usr');if(!S.user)return;if(e)e.innerHTML='👤 '+esc(S.user.username)+' · '+esc(S.user.role);
 const t=$('#tu');if(t)t.innerHTML=(isAdmin()&&bizHref()?'<a class="btn alt" href="'+esc(bizHref())+'" target="_blank" rel="noopener noreferrer" title="Open our business site in a new tab">🌐 <span class="tl">Business site</span></a>':'')+'<span class="who" title="Logged in as">👤 '+esc(S.user.username)+'</span><span class="role '+esc(S.user.role)+'" title="Running role">'+esc(S.user.role)+'</span>'+themeSwitch()+'<button class="btn red" onclick="doLogout()">⎋ <span class="tl">Logout</span></button>';themeApply()}
async function doLogout(){if(S.cart&&S.cart.length&&!await askOk('The cart still has items. Log out anyway?'))return;logout()}
function acctForm(){if(!S.user)return;modal('<h3>My account</h3><p>'+esc(S.user.username)+' · '+esc(S.user.role)+'</p><form onsubmit="chgPw(event)"><label>Current password</label><input name="o" type="password" required><label>New password (6+ characters)</label><input name="n" type="password" required minlength="6"><div class="row" style="margin-top:12px"><button class="btn" type="submit">Change password</button><button class="btn red" type="button" onclick="logout()">Log out</button><button class="btn alt" type="button" onclick="closeModal()">Close</button></div></form>')}
function chgPw(e){e.preventDefault();run(e.submitter,async()=>{await api('changePassword',{oldPassword:e.target.o.value,newPassword:e.target.n.value});closeModal();toast('Password changed','ok')})}
async function start(){
 S.view=isAdmin()?'dashboard':'pos'; /* the cashier / rep starts on the till */renderNav();renderUsr();
 /* SPEED: the screen opens at once from the copy saved on this device (if any), then ONE request (getBoot) brings
    settings, products, categories, customers and special prices; the screen is refreshed if anything changed. */
 const snap=typeof bootSnap==='function'?bootSnap():null;
 if(snap){bootApply(snap);if(!bootWelcome())render();
  bootFetch().then(b=>{const ch=bootSig(b)!==bootSig(snap);bootApply(b);if(ch&&typeof swrChanged==='function')swrChanged()}).catch(e=>{if(e.message!=='Please log in again.')toast(e.message,'err')})}
 else{let b;try{b=await bootFetch()}catch(e){if(e.message!=='Please log in again.')$('#app').innerHTML='<div class="card"><h3>Cannot connect to the backend</h3><p>'+esc(e.message)+'</p></div>';return}
  bootApply(b);if(bootWelcome())return;render()}
 loadPSales();loadCSales();updDue();updWeb();if(isAdmin())updInv();clearInterval(S.webT);S.webT=setInterval(()=>{if(!document.hidden&&navigator.onLine)updWeb()},180000)}
/* one request; falls back to the four old ones if the backend was not updated yet */
function bootFetch(){return api('getBoot').catch(e=>{if(e.message!=='Unknown action.')throw e;return Promise.all([api('getSettings'),api('getProducts'),api('getCategories'),api('getCustomers'),api('getCustomerPrices',{}).catch(()=>[])]).then(r=>({settings:r[0],products:r[1],categories:r[2],customers:r[3],prices:r[4]}))})}
function bootApply(b){S.settings=b.settings||{};S.products=b.products||[];S.categories=b.categories||[];S.customers=b.customers||[];S.allPrices=b.prices||[];S.phist={};applyBrand();lowBadge()}
const bootSig=b=>JSON.stringify([b.settings,b.products,b.categories,b.customers,b.prices]);
function bootWelcome(){if(!S.settings.businessName&&isAdmin()){S.view='settings';render();toast('Welcome! Enter your business details and save to begin.');return true}return false}
async function loadLists(){const r=await Promise.all([api('getProducts'),api('getCategories'),api('getCustomers')]);S.products=r[0];S.categories=r[1];S.customers=r[2];S.phist={};lowBadge()}
/* loadAll reloads the three lists only. Sales figures (best sellers, customer totals) are loaded when a screen needs them. */
async function loadAll(){await loadLists()}
/* After a sale, a return or a sale edit only the stock changed, so one call is enough. */
async function refreshProducts(){S.products=await api('getProducts');S.phist={};lowBadge()}
// Blue panel on the left of the login page (wide screens). The name is remembered from the last login.
function lbrand(){let n='';try{n=localStorage.getItem('pos_bn')||''}catch(e){}return '<div class="lbrand"><b>'+esc(n||'POS')+'</b><h3>Bills, stock and payments in one place.</h3><small>Works without internet too.</small></div>'}
function applyBrand(){
 const s=S.settings,pc=String(s.primaryColor||'').toLowerCase(),col=/^#[0-9a-f]{6}$/.test(pc)&&pc!=='#71a5d6'?pc:'#283897',/* #71a5d6 was the old default colour: show the new blue */h=col.slice(1),R=document.documentElement.style;
 R.setProperty('--p',col);R.setProperty('--pt',(parseInt(h.slice(0,2),16)*.299+parseInt(h.slice(2,4),16)*.587+parseInt(h.slice(4,6),16)*.114)>150?'#10202e':'#fff');
 $('#bn').textContent=(s.businessName||'My Business')+' POS';try{localStorage.setItem('pos_bn',s.businessName||'')}catch(e){}$('#bc').textContent=s.businessCategory?s.businessCategory+' Store':'';document.title=(s.businessName||'')+' POS';
 const l=$('#logo');if(s.logo){l.src=s.logo;l.style.display=''}else l.style.display='none';renderUsr()}
function renderNav(){$('nav').innerHTML=NAV.filter(n=>isAdmin()||CASH_NAV.indexOf(n[0])>-1).map(n=>'<button data-v="'+n[0]+'" onclick="go(\''+n[0]+'\')"><span class="ic">'+(navIc(n[0])||n[2])+'</span><span class="lb">'+n[1]+'</span><span class="nb" id="nb-'+n[0]+'" style="display:none"></span>'+(n[0]==='dashboard'?'':'<span class="ch">›</span>')+'</button>').join('');if(typeof bnavRender==='function')bnavRender()}
const PARENT={quoteedit:'quotes',ordernew:'orders',invnew:'invoices',stocktake:'products',profit:'reports',dayclose:'sales',custprofile:'customers',saleedit:'sales'},TITLES={quoteedit:'Quotation',ordernew:'New Order',invnew:'New Invoice',stocktake:'Stock count / adjust',profit:'Profit by product / customer',dayclose:'End-of-day closing',custprofile:'Customer profile',saleedit:'Edit sale'};
function render(){const pv=PARENT[S.view]||S.view;document.querySelectorAll('.side nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===pv));if(typeof bnavSync==='function')bnavSync();const nv=NAV.find(n=>n[0]===S.view);$('#pt').textContent=S.view==='dashboard'?(matchMedia('(max-width:899px)').matches?'Dashboard':'Dashboard Overview'):(nv?nv[1]:(TITLES[S.view]||''));$('#app').innerHTML='<div class="card">'+skel(S.view==='dashboard'?'cards':'rows')+'</div>';Promise.resolve(V[S.view]()).catch(e=>{$('#app').innerHTML='<div class="card">'+esc(e.message)+'</div>'})}
function go(v){if(!isAdmin()&&CASH_VIEWS.indexOf(v)<0)return;S.view=v;render()}
