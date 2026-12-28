/* POS · quotes.js — Quotations.
   A customer sends a list (WhatsApp, SMS, email). Paste it, the POS matches each line to a product and a quantity,
   you set prices and discounts, then print / WhatsApp the quotation. When they agree, "Bill in POS" fills the cart.
   Quotations never change stock. */
const QST={Draft:'',Sent:'warn',Accepted:'ok',Lost:'bad',Billed:'ok'};
const qExpired=q=>q.validUntil&&q.status!=='Billed'&&q.status!=='Lost'&&q.validUntil<ymd(new Date());
const qMoney=v=>money(Math.round((Number(v)||0)*100)/100);

/* ---------------- list ---------------- */
async function vQuotes(){S.qf=S.qf||'open';S.quotes=await api('getQuotes');drawQuotes()}
function drawQuotes(){const f=S.qf,s=(S.qs||'').toLowerCase(),
  L=(S.quotes||[]).filter(q=>(f==='all'||(f==='open'?['Draft','Sent','Accepted'].indexOf(q.status)>-1:q.status===(f==='billed'?'Billed':'Lost')))&&(!s||[q.quoteNo,q.customerName,q.phone].some(x=>String(x||'').toLowerCase().indexOf(s)>-1))),
  n=k=>(S.quotes||[]).filter(q=>k==='all'||(k==='open'?['Draft','Sent','Accepted'].indexOf(q.status)>-1:q.status===(k==='billed'?'Billed':'Lost'))).length,
  seg=(k,l)=>'<button class="chip'+(f===k?' on':'')+'" onclick="S.qf=\''+k+'\';drawQuotes()">'+l+' <b>'+n(k)+'</b></button>';
 $('#app').innerHTML='<div class="lowbar"><div class="stabs" style="margin:0">'+seg('open','Open')+seg('billed','Billed')+seg('lost','Lost')+seg('all','All')+'</div><div class="lowact"><input placeholder="Search quotation, customer, phone" value="'+esc(S.qs||'')+'" oninput="S.qs=this.value;drawQuotes()" style="width:250px"><button class="btn" onclick="qNew()">'+ico('plus')+' New quotation</button></div></div>'+
 '<div class="card" style="margin-top:12px">'+(L.length?table(['Quotation','Date','Customer','Items','Total','Valid until','Status'],L.map(q=>['<a href="#" onclick="qOpen(\''+esc(q.id)+'\');return false"><b>'+esc(q.quoteNo)+'</b></a>',fmtD(q.date),esc(q.customerName)+(q.phone?'<div style="font-size:12px;color:var(--m)">'+esc(q.phone)+'</div>':''),(q.items||[]).length,'<b>'+qMoney(q.total)+'</b>',q.validUntil?fmtD(q.validUntil):'-',
   qExpired(q)?'<span class="badge bad">Expired</span>':'<span class="badge '+QST[q.status]+'">'+esc(q.status)+'</span>'])):'<div class="empty">'+(S.quotes&&S.quotes.length?'No quotations here.':'No quotations yet. Press “New quotation” and paste the list the customer sent.')+'</div>')+'</div>'}

/* ---------------- editor ---------------- */
function qBlank(){const d=new Date(),v=new Date(Date.now()+7*864e5);return{id:'',customerId:'',customerName:'',phone:'',date:ymd(d),validUntil:ymd(v),note:'',items:[],billDiscount:0,status:'Draft',quoteNo:''}}
function qNew(){S.qd=qBlank();S.qcp={};S.qpaste='';go('quoteedit')}
function qOpen(id){const q=(S.quotes||[]).find(x=>x.id===id);if(!q)return;S.qd=JSON.parse(JSON.stringify(q));S.qd.items=S.qd.items.map(i=>Object.assign({},i));S.qcp={};S.qpaste='';if(q.customerId)qLoadCP(q.customerId);go('quoteedit')}
async function vQuoteEdit(){if(!S.qd){S.qd=qBlank();S.qcp={}}drawQuoteEdit()}
function qLoadCP(cid){api('getCustomerPrices',{customerId:cid}).then(L=>{S.qcp={};L.forEach(x=>S.qcp[x.productId]=Number(x.price))}).catch(()=>{})}
const qPrice=p=>S.qcp&&S.qcp[p.id]!==undefined?S.qcp[p.id]:Number(p.price)||0;
function qCalc(){const d=S.qd;let sub=0,ld=0;d.items.forEach(i=>{const g=(Number(i.qty)||0)*(Number(i.price)||0),n=g*(1-(Number(i.discPct)||0)/100);i.amount=Math.round(n*100)/100;sub+=g;ld+=g-n});
 const bd=Number(d.billDiscount)||0;return{sub,ld,bd,total:sub-ld-bd}}
function drawQuoteEdit(){const d=S.qd,locked=d.status==='Billed',c=qCalc(),ro=locked?' disabled':'';
 $('#app').innerHTML='<div class="qgrid"><div>'+
  '<div class="card"><h3 style="margin-top:0">'+(d.quoteNo?esc(d.quoteNo):'New quotation')+(d.id?' <span class="badge '+(qExpired(d)?'bad':QST[d.status])+'">'+(qExpired(d)?'Expired':esc(d.status))+'</span>':'')+'</h3>'+
   '<div class="row"><div style="flex:2;position:relative"><label>Customer</label><input id="qcu" autocomplete="off" value="'+esc(d.customerName)+'" placeholder="Pick a customer or type a new name" oninput="qCustIn(this.value)"'+ro+'><div id="qcdd" class="dd" style="display:none"></div></div><div><label>Phone</label><input id="qph" value="'+esc(d.phone)+'" oninput="S.qd.phone=this.value"'+ro+'></div></div>'+
   '<div class="row"><div><label>Date</label><input type="date" value="'+esc(d.date)+'" onchange="S.qd.date=this.value"'+ro+'></div><div><label>Valid until</label><input type="date" value="'+esc(d.validUntil)+'" onchange="S.qd.validUntil=this.value"'+ro+'></div></div>'+
   '<label>Note on the quotation</label><textarea rows="2" placeholder="e.g. Prices include delivery to Matara town" oninput="S.qd.note=this.value"'+ro+'>'+esc(d.note)+'</textarea></div>'+
  (locked?'':'<div class="card"><h3 style="margin-top:0">'+ico('clipboard')+' Customer\'s list</h3><p style="color:var(--m);font-size:13px;margin:0 0 8px">Paste the list exactly as they sent it, one item per line. The POS finds the product and quantity on each line; check the matches on the right.</p>'+
   '<textarea id="qpaste" rows="8" placeholder="9/0.30 red 5 rolls&#10;32/0.20 blk x3&#10;28/.30 yellow 30m - 2&#10;7/0.20 wht 100m 1" oninput="S.qpaste=this.value">'+esc(S.qpaste||'')+'</textarea>'+
   '<div class="row" style="margin-top:8px"><button class="btn" onclick="qMatch()">'+ico('check')+' Match items</button><button class="btn alt" onclick="S.qpaste=\'\';$(\'#qpaste\').value=\'\'">Clear</button></div>'+
   '<label style="margin-top:12px">Or add a product</label><div style="position:relative"><input id="qps" autocomplete="off" placeholder="Search name or SKU, Enter adds" oninput="qPs(this.value)" onkeydown="qPsKey(event)"><div id="qpdd" class="dd" style="display:none"></div></div></div>')+
 '</div><div><div class="card"><h3 style="margin-top:0">Items <span style="color:var(--m);font-weight:500">('+d.items.length+')</span></h3>'+
  (d.items.length?'<div class="tw"><table class="qtab"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Disc %</th><th class="r">Amount</th>'+(locked?'':'<th></th>')+'</tr></thead><tbody>'+d.items.map((i,k)=>qRow(i,k,locked)).join('')+'</tbody></table></div>':'<div class="empty">Paste the customer\'s list and press “Match items”, or add products one by one.</div>')+
  '<table class="qtot"><tr><td>Subtotal</td><td>'+qMoney(c.sub)+'</td></tr>'+(c.ld>0.004?'<tr><td>Item discounts</td><td>-'+qMoney(c.ld)+'</td></tr>':'')+
   '<tr><td>Bill discount (Rs)</td><td><input type="number" min="0" step="any" value="'+(Number(d.billDiscount)||'')+'" placeholder="0" style="width:120px;text-align:right" oninput="S.qd.billDiscount=this.value;qTot()"'+ro+'></td></tr>'+
   '<tr class="g"><td>Total</td><td id="qtotal">'+qMoney(c.total)+'</td></tr></table>'+
  '<div class="row qacts">'+(locked?'':'<button class="btn" onclick="qSave(this)">'+ico('check')+' Save</button>')+'<button class="btn alt" onclick="qPrint(this)">'+ico('print')+' Print / PDF</button><button class="btn alt" onclick="qWhats(this)">'+ico('note')+' WhatsApp</button>'+
   (locked?'':'<button class="btn alt" onclick="qBill(this)">'+ico('cart')+' Bill in POS</button>')+'</div>'+
  (d.id&&!locked?'<div class="row" style="margin-top:8px;align-items:center"><span style="color:var(--m);font-size:13px;flex:none">Mark as</span>'+['Sent','Accepted','Lost'].map(s=>'<button class="btn alt'+(d.status===s?' on':'')+'" style="flex:none" onclick="qStatus(\''+s+'\',this)">'+s+'</button>').join('')+(isAdmin()?'<button class="btn red" style="flex:none;margin-left:auto" onclick="qDel(this)">'+ico('trash')+' Delete</button>':'')+'</div>':'')+
  (locked&&d.saleId?'<p style="color:var(--m);font-size:13px">Billed as sale '+esc(d.saleId)+'.</p>':'')+
 '</div></div></div><div style="margin-top:6px"><button class="btn alt" style="flex:none" onclick="go(\'quotes\')">'+ico('undo')+' Back to quotations</button></div>'}
function qRow(i,k,locked){const p=i.productId&&S.products.find(x=>x.id===i.productId),inp=(f,v,w)=>'<input type="number" min="0" step="any" inputmode="decimal" style="width:'+w+'px;padding:0 8px;text-align:right" value="'+(v===''?'':Math.round(Number(v)*10000)/10000)+'" oninput="qSet('+k+',\''+f+'\',this.value)"'+(locked?' disabled':'')+'>';
 const warn=!i.productId?'<span class="badge warn">Not in stock list</span>':(i.conf==='low'?'<span class="badge warn">Check match</span>':''),st=p?(Number(p.stock)<Number(i.qty)?'<span style="color:var(--bd)">'+Number(p.stock)+' in stock</span>':Number(p.stock)+' in stock'):'';
 return '<tr><td><div class="qitem"><button class="qpick" onclick="qPickOpen('+k+')"'+(locked?' disabled':'')+' title="Change product"><b>'+esc(i.name||'Pick a product')+'</b></button> '+warn+'</div>'+
  '<div style="font-size:12px;color:var(--m)">'+(i.code?esc(i.code)+' · ':'')+st+(i.asked?' · asked: “'+esc(i.asked)+'”':'')+'</div></td>'+
  '<td class="r">'+inp('qty',i.qty,62)+'</td><td class="r">'+inp('price',i.price,92)+'</td><td class="r">'+inp('discPct',i.discPct||0,56)+'</td><td class="r" id="qa'+k+'"><b>'+qMoney(i.amount)+'</b></td>'+(locked?'':'<td><button class="btn red ibtn" onclick="qDelRow('+k+')" title="Remove" aria-label="Remove">'+ico('trash')+'</button></td>')+'</tr>'}
function qSet(k,f,v){const i=S.qd.items[k];i[f]=v===''?'':Number(v);qCalc();const a=$('#qa'+k);if(a)a.innerHTML='<b>'+qMoney(i.amount)+'</b>';qTot()}
function qTot(){const c=qCalc(),t=$('#qtotal');if(t)t.textContent=qMoney(c.total)}
function qDelRow(k){S.qd.items.splice(k,1);drawQuoteEdit()}
function qAdd(p,qty,asked,conf){const ex=!asked&&S.qd.items.find(i=>i.productId===p.id);if(ex){ex.qty=(Number(ex.qty)||0)+(qty||1);return}
 S.qd.items.push({productId:p.id,code:String(p.sku||''),name:p.name,asked:asked||'',qty:qty||1,price:qPrice(p),discPct:0,conf:conf||''})}

/* customer box */
function qCustIn(v){S.qd.customerName=v;S.qd.customerId='';const dd=$('#qcdd'),s=v.trim().toLowerCase();if(!s){dd.style.display='none';return}
 const L=(S.customers||[]).filter(c=>[c.name,c.phone].some(x=>String(x||'').toLowerCase().indexOf(s)>-1)).slice(0,8);
 dd.innerHTML=L.map(c=>'<button type="button" onclick="qCustPick(\''+esc(c.id)+'\')"><b>'+esc(c.name)+'</b> <small>'+esc(c.phone||'')+'</small></button>').join('')||'<div style="padding:8px 10px;color:var(--m)">New customer: the name is kept on this quotation only.</div>';dd.style.display=''}
function qCustPick(id){const c=S.customers.find(x=>x.id===id);if(!c)return;Object.assign(S.qd,{customerId:c.id,customerName:c.name,phone:c.phone||S.qd.phone});$('#qcu').value=c.name;$('#qph').value=S.qd.phone;$('#qcdd').style.display='none';qLoadCP(c.id)}

/* product search box */
function qFind(s){s=s.trim().toLowerCase();if(!s)return[];return S.products.filter(p=>[p.name,p.sku].some(x=>String(x||'').toLowerCase().indexOf(s)>-1)).slice(0,10)}
function qPs(v){const dd=$('#qpdd'),L=qFind(v);S.qpsL=L;if(!L.length){dd.style.display='none';return}
 dd.innerHTML=L.map(p=>'<button type="button" onclick="qPsAdd(\''+esc(p.id)+'\')"><b>'+esc(p.name)+'</b> <small>'+esc(p.sku||'')+' · '+qMoney(qPrice(p))+' · '+p.stock+' in stock</small></button>').join('');dd.style.display=''}
function qPsKey(e){if(e.key==='Enter'){e.preventDefault();const v=e.target.value.trim().toLowerCase(),p=S.products.find(x=>String(x.sku||'').toLowerCase()===v)||(S.qpsL||[])[0];if(p)qPsAdd(p.id)}if(e.key==='Escape')$('#qpdd').style.display='none'}
function qPsAdd(id){const p=S.products.find(x=>x.id===id);if(!p)return;qAdd(p,1);drawQuoteEdit();const s=$('#qps');if(s)s.focus()}
/* change the product on a line */
function qPickOpen(k){const i=S.qd.items[k];S.qpk=k;modal('<h3>Pick a product</h3>'+(i.asked?'<p style="margin-top:0;color:var(--m)">The customer wrote: “'+esc(i.asked)+'”</p>':'')+'<input id="qpk" placeholder="Search name or SKU" autocomplete="off" value="'+esc(qGuessText(i.asked||i.name||''))+'" oninput="qPickList(this.value)"><div id="qpkl" class="qpkl"></div>'+
 '<div class="row" style="margin-top:10px"><button class="btn alt" onclick="qPickFree()">Keep as typed (not in stock list)</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>');qPickList($('#qpk').value);setTimeout(()=>{const x=$('#qpk');if(x){x.focus();x.select()}},50)}
function qPickList(v){const L=(qScoreAll(v).slice(0,12).map(x=>x.p));const l=$('#qpkl');if(l)l.innerHTML=L.map(p=>'<button type="button" onclick="qPickSet(\''+esc(p.id)+'\')"><b>'+esc(p.name)+'</b><small>'+esc(p.sku||'')+' · '+qMoney(qPrice(p))+' · '+p.stock+' in stock</small></button>').join('')||'<div class="empty">No product matches.</div>'}
function qPickSet(id){const p=S.products.find(x=>x.id===id),i=S.qd.items[S.qpk];if(!p||!i)return;Object.assign(i,{productId:p.id,code:String(p.sku||''),name:p.name,price:qPrice(p),conf:''});closeModal();drawQuoteEdit()}
function qPickFree(){const i=S.qd.items[S.qpk],t=($('#qpk').value||i.asked||'').trim();if(!t)return;Object.assign(i,{productId:'',code:'',name:t,conf:''});closeModal();drawQuoteEdit()}

/* ---------------- reading the customer's list ---------------- */
// Colours and words customers write in many ways; all mapped to how your product names write them.
const QWORD={red:'red',rd:'red',black:'blk',blk:'blk',bk:'blk',blue:'blu',blu:'blu',bl:'blu',yellow:'ylw',yel:'ylw',ylw:'ylw',yl:'ylw',white:'wht',wht:'wht',wh:'wht',green:'grn',grn:'grn',gn:'grn',
 orange:'ong',ong:'ong',org:'ong',or:'ong',brown:'brn',brn:'brn',br:'brn',grey:'gry',gray:'gry',gry:'gry',ash:'gry',purple:'pur',pur:'pur',violet:'pur',earth:'earth',bobbin:'bob',bob:'bob',bobbins:'bob',coil:'bob'};
const QSTOP=['a/c','ac','auto','cable','cables','wire','wires','pls','please','need','want','and','the','of','for','nos','no','pcs','pc','rolls','roll','qty','x','each'];
function qNorm(t){t=String(t||'').toLowerCase().replace(/[“”"',;:()]/g,' ');
 t=t.replace(/(\d+)\s*\/\s*0?\.?\s*(\d{2,3})\b/g,(m,a,b)=>' '+a+'/0.'+b+' ');               // 9/.30, 9/030, 9 / 0.30 -> 9/0.30
 t=t.replace(/(\d+(?:\.\d+)?)\s*(mm|sqmm|sq)\b/g,' $1mm ').replace(/(\d+)\s*(m|mtr|mtrs|meter|meters|metre)\b/g,' $1m ');
 return t.split(/[\s\-–—_*•]+/).filter(Boolean).map(w=>QWORD[w]||w)}
function qTokens(p){if(!p._qt)p._qt=qNorm(p.name+' '+(p.sku||''));return p._qt}
function qScore(words,p){const T=qTokens(p),sku=String(p.sku||'').toLowerCase();let s=0,need=0;
 words.forEach(w=>{if(QSTOP.indexOf(w)>-1)return;const size=/\d+\/0\.\d+/.test(w)||/^\d+(\.\d+)?mm$/.test(w),col=Object.values(QWORD).indexOf(w)>-1,len=/^\d+m$/.test(w);need+=size?4:col?2:len?1.5:1;
  if(w===sku)s+=10;else if(T.indexOf(w)>-1)s+=size?4:col?2:len?1.5:1;else if(!size&&!len&&w.length>2&&T.some(t=>t.indexOf(w)===0))s+=.6;else if(size)s-=3});
 if(T.indexOf('30m')>-1&&words.indexOf('bob')>-1)s-=1.2;if(T.indexOf('bob')>-1&&words.indexOf('30m')>-1)s-=1.2;
 let r=need?s/need:0;
 // no bobbin / 100m written: the customer means the usual 30m roll
 if(words.indexOf('bob')<0&&words.indexOf('100m')<0&&(T.indexOf('bob')>-1||T.indexOf('100m')>-1)&&T.some(t=>/\d+\/0\.\d+/.test(t)))r-=.12;
 return r}
function qScoreAll(text){const w=qNorm(text);if(!w.length)return S.products.slice(0,12).map(p=>({p,s:0}));return S.products.map(p=>({p,s:qScore(w,p)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||Number(b.p.stock)-Number(a.p.stock))}
function qStripQty(l){const q=qQty(l);return qGuessText(String(l).replace(new RegExp('(^|\\s|x|-|=)\\s*'+String(q).replace('.','\\.')+'\\s*(rolls?|nos?|pcs?)?\\s*$','i'),' ')).replace(/\s+/g,' ').trim()}
function qGuessText(t){return String(t||'').replace(/\b(x\s*\d+|\d+\s*(rolls?|nos?|pcs?|qty|bobbins?|coils?))\b/gi,'').trim()}
// The quantity: a number written with rolls / nos / pcs / x / = / qty, or a lone number that is not a size or a length.
function qQty(line){let t=' '+line.toLowerCase()+' ';
 t=t.replace(/(\d+)\s*\/\s*0?\.?\s*\d{2,3}/g,' ').replace(/\d+(\.\d+)?\s*(mm|sqmm|sq|m|mtr|mtrs|meters?|metres?)\b/g,' ');
 let m=t.match(/(?:x|qty|=|-|:)\s*(\d+(?:\.\d+)?)\b/)||t.match(/\b(\d+(?:\.\d+)?)\s*(?:rolls?|nos?|pcs?|pieces?|bobbins?|coils?|units?|r)\b/);if(m)return Number(m[1]);
 const n=t.match(/\b\d+(?:\.\d+)?\b/g);return n&&n.length?Number(n[n.length-1]):1}
function qMatch(){const raw=($('#qpaste')||{}).value||'';S.qpaste=raw;const lines=raw.split(/\r?\n/).map(l=>l.replace(/^\s*(\d+[.)]\s+|[-*•]\s*)/,'').trim()).filter(l=>l&&/[a-z0-9]/i.test(l));
 if(!lines.length){toast('Paste the customer\'s list first','err');return}
 let ok=0,check=0,miss=0;
 lines.forEach(l=>{const qty=qQty(l),best=qScoreAll(l),b=best[0],b2=best[1];
  if(b&&b.s>=0.55){const conf=b.s<0.8||(b2&&b2.s>=b.s-0.05)?'low':'';qAdd(b.p,qty,l,conf);conf?check++:ok++}
  else{S.qd.items.push({productId:'',code:'',name:qStripQty(l)||l,asked:l,qty:qty,price:0,discPct:0,conf:'low'});miss++}});
 drawQuoteEdit();toast(ok+' matched'+(check?', '+check+' to check':'')+(miss?', '+miss+' not found':''),miss||check?'':'ok')}

/* ---------------- save, status, delete ---------------- */
function qPayload(){const d=S.qd;return{id:d.id||'',customerId:d.customerId||'',customerName:(d.customerName||'').trim(),phone:d.phone||'',date:d.date,validUntil:d.validUntil||'',note:d.note||'',billDiscount:Number(d.billDiscount)||0,
 items:d.items.map(i=>({productId:i.productId||'',code:i.code||'',name:i.name||'',asked:i.asked||'',qty:Number(i.qty)||0,price:Number(i.price)||0,discPct:Number(i.discPct)||0}))}}
async function qSaveNow(){const d=S.qd;if(!(d.customerName||'').trim())throw new Error('Enter the customer\'s name.');if(!d.items.length)throw new Error('Add at least one item.');
 const bad=d.items.findIndex(i=>!(Number(i.qty)>0));if(bad>-1)throw new Error('Line '+(bad+1)+': enter a quantity.');
 const r=await api('saveQuote',qPayload());S.qd=Object.assign(r,{items:r.items.map(i=>Object.assign({},i))});S.quotes=null;return r}
function qSave(b){run(b,async()=>{const was=S.qd.id;await qSaveNow();toast((was?'Saved ':'Quotation ')+S.qd.quoteNo+(was?'':' saved'),'ok');drawQuoteEdit()})}
function qStatus(s,b){run(b,async()=>{await qSaveNow();await api('setQuoteStatus',{id:S.qd.id,status:s});S.qd.status=s;toast(S.qd.quoteNo+' marked '+s,'ok');drawQuoteEdit()})}
async function qDel(b){if(!await askOk('Delete quotation '+S.qd.quoteNo+'?'))return;run(b,async()=>{await api('deleteQuote',{id:S.qd.id});toast('Quotation deleted','ok');S.qd=null;go('quotes')})}

/* ---------------- print / PDF, WhatsApp ---------------- */
function quoteHTML(q){const cu=(S.customers||[]).find(x=>x.id===q.customerId)||{},c=qCalc();let n=0;const anyDisc=q.items.some(i=>Number(i.discPct)>0);
 const lines=q.items.map(i=>{n++;return '<tr><td class="c">'+n+'</td><td class="sku">'+esc(i.code||'')+'</td><td>'+esc(i.name)+'</td><td class="n">'+i.qty+'</td><td class="n">'+money(i.price)+'</td>'+(anyDisc?'<td class="n">'+(Number(i.discPct)?Math.round(i.discPct*100)/100+'%':'')+'</td>':'')+'<td class="n">'+money(i.amount)+'</td></tr>'}).join('');
 const tot='<table class="to"><tr><td>Subtotal</td><td>'+money(c.sub)+'</td></tr>'+(c.ld>0.004?'<tr><td>Item discounts</td><td>-'+money(c.ld)+'</td></tr>':'')+(c.bd>0?'<tr><td>Discount</td><td>-'+money(c.bd)+'</td></tr>':'')+'<tr class="g"><td>TOTAL</td><td>'+money(c.total)+'</td></tr></table>';
 return '<div class="inv">'+invHead('QUOTATION',[['Quotation no.',esc(q.quoteNo||'Draft')],['Date',esc(fmtD(q.date))],['Valid until',esc(q.validUntil?fmtD(q.validUntil):'-')]])+
  '<div class="bt"><div><div class="lb">Quotation for</div><b>'+esc(q.customerName||'')+'</b>'+(q.phone||cu.phone?'<div class="bs">Tel: '+esc(q.phone||cu.phone)+'</div>':'')+(cu.address?'<div class="bs">'+esc(cu.address)+'</div>':'')+'</div></div>'+
  '<table class="li"><thead><tr><th class="c" style="width:28px">#</th><th style="width:110px">Item code</th><th>Description</th><th class="n">Qty</th><th class="n">Unit price</th>'+(anyDisc?'<th class="n">Disc</th>':'')+'<th class="n">Amount</th></tr></thead><tbody>'+lines+'</tbody></table>'+
  '<div class="tw"><div class="words"><b>Amount in words</b>'+esc(amtWords(c.total))+(q.note?'<div style="margin-top:10px"><b>Note</b>'+esc(q.note)+'</div>':'')+'<div style="margin-top:10px;color:#555">Prices are valid until '+esc(q.validUntil?fmtD(q.validUntil):'further notice')+' and subject to stock availability. This is not a tax invoice.</div></div>'+tot+'</div>'+invFoot()+'</div>'}
function qPrint(b){run(b,async()=>{if(S.qd.status!=='Billed')await qSaveNow();drawQuoteEdit();S.last=quoteHTML(S.qd);
 modal('<div class="invwrap">'+S.last+'</div><div class="row" style="margin-top:14px"><button class="btn" onclick="printReceipt(S.last)">'+ico('print')+' Print / Save as PDF</button><button class="btn alt" onclick="closeModal()">Close</button></div>')})}
function qWaText(q){const c=qCalc(),B=(S.settings||{}).businessName||'';let t='*'+B+'*\n*Quotation '+(q.quoteNo||'')+'*  ·  '+fmtD(q.date)+'\nFor: '+q.customerName+'\n\n';
 q.items.forEach((i,k)=>{t+=(k+1)+'. '+i.name+'\n    '+i.qty+' × Rs '+Number(i.price).toLocaleString('en-LK')+(Number(i.discPct)?' − '+Math.round(i.discPct*100)/100+'%':'')+' = *Rs '+Number(i.amount).toLocaleString('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2})+'*\n'});
 if(c.ld>0.004||c.bd>0)t+='\nSubtotal: Rs '+c.sub.toLocaleString('en-LK',{minimumFractionDigits:2})+'\nDiscount: −Rs '+(c.ld+c.bd).toLocaleString('en-LK',{minimumFractionDigits:2});
 t+='\n*Total: Rs '+c.total.toLocaleString('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2})+'*\n'+(q.validUntil?'Valid until '+fmtD(q.validUntil)+'.\n':'')+(q.note?q.note+'\n':'')+'Thank you!';return t}
function qWhats(b){run(b,async()=>{if(S.qd.status!=='Billed')await qSaveNow();if(S.qd.status==='Draft'){await api('setQuoteStatus',{id:S.qd.id,status:'Sent'});S.qd.status='Sent'}drawQuoteEdit();
 let ph=String(S.qd.phone||'').replace(/\D/g,'');if(ph.length===10&&ph[0]==='0')ph='94'+ph.slice(1);
 const u='https://wa.me/'+(ph||'')+'?text='+encodeURIComponent(qWaText(S.qd));window.open(u,'_blank','noopener')})}

/* ---------------- bill in POS ---------------- */
// Fills the POS cart with the quoted items and customer. If the quoted prices are lower than the POS prices,
// the difference goes in as the bill discount, so the bill matches the quotation.
function qBill(b){run(b,async()=>{await qSaveNow();const d=S.qd,inStock=d.items.filter(i=>i.productId),free=d.items.length-inStock.length;
 if(!inStock.length)throw new Error('None of these items are in your stock list.');
 if((S.cart||[]).length&&!await askOk('Replace what is in the POS cart now?'))return;
 S.cart=inStock.map(i=>({id:i.productId,qty:Number(i.qty)}));S.cartRet=[];
 const cu=d.customerId&&S.customers.find(x=>x.id===d.customerId);if(cu){S.cust=cu.id;S.custName=cu.name;loadCP(cu)}else{S.cust='';S.custName=''}
 const posSub=inStock.reduce((a,i)=>{const p=S.products.find(x=>x.id===i.productId);return a+(p?qPrice(p)*Number(i.qty):0)},0),
   qSub=inStock.reduce((a,i)=>a+Number(i.amount),0)-(Number(d.billDiscount)||0);
 const diff=Math.round((posSub-qSub)*100)/100;S.dt='amount';S.dv=diff>0?String(diff):'';S.autoDv=false;S.fromQuote=d.id;
 go('pos');toast('Quotation '+d.quoteNo+' is in the cart'+(cu?'':': pick the customer')+(free?'. '+free+' item(s) not in your stock list were left out':''),free?'err':'ok')})}
