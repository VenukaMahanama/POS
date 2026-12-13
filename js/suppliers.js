/* POS · suppliers.js — Supplier invoices and returns to the supplier */
/* ---- supplier invoices (stock received from supplier invoices) ---- */
const ls={get(k,d){try{return localStorage.getItem(k)||d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const findSku=c=>S.products.find(p=>String(p.sku||'').toLowerCase()===String(c).toLowerCase());
async function updInv(){try{S.invs=await api('getSupplierInvoices',{});setBadge('invoices',S.invs.filter(x=>x.status!=='Received').length)}catch(e){}}
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',PDFW='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
async function pdfText(file){
 if(!window.pdfjsLib)await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src=PDFJS;sc.onload=ok;sc.onerror=()=>no(new Error('Could not load the PDF reader (internet needed). Paste the invoice text instead.'));document.head.appendChild(sc)});
 if(!pdfjsLib.GlobalWorkerOptions.workerSrc){const w=await fetch(PDFW).then(r=>r.text());pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}))}
 const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise,pages=[];
 for(let n=1;n<=doc.numPages;n++){
  const tc=await(await doc.getPage(n)).getTextContent(),rows=[];
  tc.items.forEach(it=>{if(!it.str||!it.str.trim())return;const y=it.transform[5],x=it.transform[4];let r=rows.find(q=>Math.abs(q.y-y)<3);if(!r){r={y:y,c:[]};rows.push(r)}r.c.push({x:x,s:it.str})});
  rows.sort((a,b)=>b.y-a.y);pages.push(rows.map(r=>r.c.sort((a,b)=>a.x-b.x).map(c=>c.s).join('   ')).join('\n'))}
 return pages.join('\f')}
function invTabs(){return '<div class="row" style="margin-bottom:10px"><button class="btn'+(S.invTab==='ret'?' alt':'')+'" onclick="S.invTab=\'inv\';vInv()">Invoices</button><button class="btn'+(S.invTab==='ret'?'':' alt')+'" onclick="S.invTab=\'ret\';vInv()">Returns</button></div>'}
function vInv(){S.invTab=S.invTab||'inv';$('#app').innerHTML=invTabs()+'<div id="ib"></div>';return S.invTab==='ret'?vRet():vInvList()}
const tmin=t=>{const m=/(\d{1,2}):(\d{2}) ([AP])M/.exec(t||'');return m?((+m[1]%12)+(m[3]==='P'?12:0))*60+ +m[2]:0};
function invFiltered(){const f=S.invF,k=norm(f.q);
 const L=S.invs.map((x,i)=>({x,i})).filter(({x})=>(!f.from||x.date>=f.from)&&(!f.to||x.date<=f.to)&&(!f.pay||x.payStatus===f.pay)&&(!f.stock||(f.stock==='Received')===(x.status==='Received'))&&(!k||norm([x.invoiceNo,x.taxInvoiceNo,x.soNo,x.poNo,x.supplier,x.customerName,x.orderNo,x.payMethod,x.place].join(' ')+' '+x.items.map(i=>i.code+' '+i.description).join(' ')).indexOf(k)>-1));
 L.sort((a,b)=>String(b.x.date).localeCompare(String(a.x.date))||tmin(b.x.postingTime)-tmin(a.x.postingTime));return L}
function vInvList(){S.invF=S.invF||{from:'',to:'',q:'',pay:'',stock:''};S.invOpen=S.invOpen||{};S.invShow=50;const f=S.invF;
 $('#ib').innerHTML='<div class="row"><button class="btn" onclick="impForm()">⬆ Import invoices (PDF / paste)</button><button class="btn alt" onclick="invClear();go(\'invnew\')">+ Add manually</button></div>'+
 '<div class="card" style="margin-top:10px"><div class="row"><div><label>Invoice date from</label><input type="date" id="vf1" value="'+esc(f.from)+'"></div><div><label>to</label><input type="date" id="vf2" value="'+esc(f.to)+'"></div><div style="flex:2"><label>Search (invoice no., SO no., customer, item code or name)</label><input id="vfq" value="'+esc(f.q)+'" placeholder="Type to search…"></div><div><label>Payment</label><select id="vfp"><option value="">All</option><option>Unpaid</option><option>Partly paid</option><option>Paid</option></select></div><div><label>Stock</label><select id="vfs"><option value="">All</option><option>Received</option><option>Not received</option></select></div></div><div class="row" style="margin-top:8px"><button class="btn alt" style="flex:none" onclick="invQuick(\'today\')">Today</button><button class="btn alt" style="flex:none" onclick="invQuick(\'week\')">Last 7 days</button><button class="btn alt" style="flex:none" onclick="invQuick(\'month\')">This month</button><button class="btn alt" style="flex:none" onclick="invQuick(\'all\')">All dates</button></div></div><div id="ivk" style="margin-top:10px"></div><div id="ivl"></div>';
 $('#vfp').value=f.pay;$('#vfs').value=f.stock;
 const sync=()=>{S.invF={from:$('#vf1').value,to:$('#vf2').value,q:$('#vfq').value,pay:$('#vfp').value,stock:$('#vfs').value};S.invShow=50;drawInvList()};
 ['vf1','vf2','vfq'].forEach(id=>$('#'+id).oninput=sync);['vfp','vfs'].forEach(id=>$('#'+id).onchange=sync);
 run(null,async()=>{S.invs=await api('getSupplierInvoices',{});setBadge('invoices',S.invs.filter(x=>x.status!=='Received').length);drawInvList()})}
function invQuick(w){const d=new Date(),t=ymd(d);let a='',b='';if(w==='today'){a=b=t}else if(w==='week'){a=ymd(new Date(d.getTime()-6*864e5));b=t}else if(w==='month'){a=ymd(new Date(d.getFullYear(),d.getMonth(),1));b=t}
 $('#vf1').value=a;$('#vf2').value=b;S.invF.from=a;S.invF.to=b;S.invShow=50;drawInvList()}
function drawInvList(){const F=invFiltered(),sum=(a,fn)=>a.reduce((t,o)=>t+(Number(fn(o.x))||0),0);
 $('#ivk').innerHTML='<div class="kpis">'+kpi('g2','🧾',F.length,'Invoices found')+kpi('g0','💼',money(sum(F,x=>x.total)),'Total value')+kpi('g5','💵',money(sum(F,x=>x.balance)),'We owe the company')+kpi('g3','⏳',F.filter(o=>o.x.status!=='Received').length,'Waiting to receive stock')+'</div>';
 const show=F.slice(0,S.invShow);
 $('#ivl').innerHTML=F.length?show.map(o=>invCard(o.x,o.i)).join('')+(F.length>show.length?'<div class="row" style="margin-top:10px"><button class="btn alt" onclick="S.invShow+=50;drawInvList()">Show more ('+(F.length-show.length)+' left)</button></div>':''):'<div class="card empty" style="margin-top:10px">No invoices match. Change the dates or the search, or tap Import.</div>';
 show.forEach(o=>{if(S.invOpen[o.x.id])invPays(o.i)})}
function invCard(x,i){const open=!!S.invOpen[x.id],pb=x.payStatus==='Paid'?'':x.payStatus==='Partly paid'?'warn':'bad',refs=[x.taxInvoiceNo&&x.taxInvoiceNo!==x.invoiceNo?'Tax invoice '+x.taxInvoiceNo:'',x.soNo?'SO '+x.soNo:'',x.poNo?'PO '+x.poNo:'',x.payMethod,x.place,x.orderNo?'Order '+x.orderNo:''].filter(Boolean);
 return '<div class="card" style="margin-top:10px;padding:0" id="ic'+i+'"><div style="display:flex;gap:12px;align-items:center;padding:12px 14px;cursor:pointer" onclick="invTog('+i+')"><span style="font-size:18px;width:18px;color:var(--m)">'+(open?'▾':'▸')+'</span><div style="flex:1;min-width:0"><div><b>'+esc(x.invoiceNo)+'</b> <span style="color:var(--m)">'+esc(x.date)+(x.postingTime?' · '+esc(x.postingTime):'')+'</span></div><div style="font-size:12.5px;color:var(--m)">'+esc(x.supplier||'Supplier')+' · shipped to <b style="color:var(--t)">'+esc(x.customerName||'-')+'</b> · '+x.items.length+' item(s)</div><div style="font-size:12px;color:var(--m)">'+esc(refs.join(' · '))+'</div></div><div style="text-align:right"><b>'+money(x.total)+'</b><div style="margin-top:3px"><span class="badge '+pb+'">'+esc(x.payStatus)+'</span> <span class="badge '+(x.status==='Received'?'':'warn')+'">'+(x.status==='Received'?'Stock received':'Not received')+'</span></div></div></div>'+(open?invBody(x,i):'')+'</div>'}
function invBody(x,i){const row=(a,b,st)=>'<tr><td'+(st?' style="'+st+'"':'')+'>'+a+'</td><td class="r"'+(st?' style="'+st+'"':'')+'>'+b+'</td></tr>';
 return '<div style="border-top:1px solid var(--b);padding:12px 14px">'+table(['Code','Description','Qty','Selling price','Disc %','Net cost','Amount','Stock list'],x.items.map(it=>[esc(it.code),esc(it.description)+(it.free?' <span class="badge">FREE</span>':''),it.quantity+' '+esc(it.uom),money(it.unitPrice),it.discPct?it.discPct+'%':'-',money(it.netUnitCost),money(it.amount),findSku(it.code)?'Existing':'<span class="badge warn">New</span>']))+
 '<table style="max-width:340px;margin:12px 0 0 auto">'+row('Subtotal',money(x.subtotal))+row('Trade discount','−'+money(x.discount))+(x.vatAmount?row('VAT',money(x.vatAmount)):'')+row('<b>Total'+(x.vatAmount?' (incl. VAT)':'')+'</b>','<b>'+money(x.total)+'</b>')+(x.returnCredit?row('Return credit','−'+money(x.returnCredit)):'')+row('Paid to company',money(x.paidAmount))+row('<b>Balance</b>','<b>'+money(x.balance)+'</b>')+'</table>'+
 (x.status==='Received'&&x.receivedDate?'<div style="font-size:12.5px;color:var(--m);margin-top:6px">Stock received on '+esc(x.receivedDate)+'</div>':'')+
 '<h4 style="margin:12px 0 4px">Payments to the company</h4><div id="ivp'+i+'">'+skel('rows',2)+'</div>'+
 '<div class="row" style="margin-top:12px">'+(x.payStatus==='Paid'?'':'<button class="btn" style="flex:none" onclick="invPay('+i+')">Pay</button>')+(x.status==='Received'?'':'<button class="btn" style="flex:none" onclick="invReceive('+i+')">Receive stock</button><button class="btn alt" style="flex:none" onclick="invPrices('+i+')">'+ico('pencil')+' Edit prices</button>')+'<button class="btn alt" style="flex:none" onclick="invLink('+i+')">'+(x.orderNo?'Change order':'Link to order')+'</button><button class="btn alt" style="flex:none" onclick="invDates('+i+')">📅 Edit dates</button>'+(x.paidAmount>0||x.returnCredit>0?'':'<button class="btn red" style="flex:none" onclick="invDel('+i+')">Delete invoice</button>')+'</div></div>'}
function invTog(i){const x=S.invs[i];S.invOpen[x.id]=!S.invOpen[x.id];$('#ic'+i).outerHTML=invCard(x,i);if(S.invOpen[x.id])invPays(i)}
function invPays(i){const x=S.invs[i];api('getSupplierPayments',{invoiceId:x.id}).then(P=>{const e=$('#ivp'+i);if(e)e.innerHTML=P.length?table(['Date','Paid by','Amount','Note',''],P.map(q=>[esc(q.date),esc(q.method),money(q.amount),esc(q.note),'<button class="btn red" onclick="invUndoPay(\''+esc(q.id)+'\')">Undo</button>'])):'<div style="color:var(--m)">No payments yet.</div>'}).catch(()=>{})}
function impForm(){
 modal('<h3>Import supplier invoices</h3><label>Our name on invoices</label><input id="imn" value="'+esc(ls.get('invName','Nethmina'))+'"><div style="font-size:12px;color:var(--m)">Only invoices shipped to this name are ticked. Others are listed but left unticked.</div><label>Supplier</label><input id="ims" value="'+esc(ls.get('invSup','Kelani Cables'))+'"><label>Invoice PDF</label><input type="file" id="imf" accept="application/pdf"><label>or paste the invoice text</label><textarea id="imt" rows="5" style="width:100%;padding:10px;border:1px solid var(--b);border-radius:8px;font:inherit"></textarea><div class="row" style="margin-top:10px"><button class="btn" onclick="impRead(this)">Read invoices</button><button class="btn alt" onclick="closeModal()">Close</button></div><div id="imr" style="margin-top:12px"></div>')}
function impRead(b){run(b,async()=>{
 const f=$('#imf').files[0];let t=$('#imt').value;if(f)t=await pdfText(f);
 if(!String(t).trim())throw new Error('Choose the PDF or paste the invoice text first.');
 const L=invParse(t);if(!L.length)throw new Error('No invoices were found. Copy the whole invoice, including the table heading row (No. Location Description QTY UOM Unit Price Disc% Amount), or upload the PDF.');
 ls.set('invName',$('#imn').value);ls.set('invSup',$('#ims').value);
 if(!S.invs)S.invs=await api('getSupplierInvoices',{});
 const nm=norm($('#imn').value);
 S.imp=L.map(o=>{o.mine=!!nm&&norm(o.customer).indexOf(nm)>-1;o.dup=S.invs.some(x=>sameInv(x,o));return o});drawImp()})}
function sameInv(x,o){if(o.soNo&&o.postingTime&&x.soNo===o.soNo&&x.postingTime===o.postingTime)return true;return x.invoiceNo===o.invoiceNo&&(!x.soNo||!o.soNo||x.soNo===o.soNo)&&(!x.postingTime||!o.postingTime||x.postingTime===o.postingTime)}
function drawImp(){const L=S.imp;
 $('#imr').innerHTML='<table>'+L.map((o,i)=>'<tr><td><input type="checkbox" id="ck'+i+'"'+(o.mine&&!o.dup&&o.items.length?' checked':'')+(o.dup||!o.items.length?' disabled':'')+'></td><td><b>'+esc(o.invoiceNo)+'</b> <small>'+esc(o.date)+(o.postingTime?' · '+esc(o.postingTime):'')+(o.soNo&&!/^KSI/.test(o.invoiceNo)?' · SO '+esc(o.soNo):'')+'</small><br><small>'+esc(o.customer||'(customer not found)')+' · '+o.items.length+' items'+(o.items.some(x=>x.free)?' · includes free item(s)':'')+'</small>'+(o.dup?'<br><small style="color:var(--bd)">Already saved</small>':!o.mine?'<br><small style="color:var(--m)">Not ours</small>':'')+(!o.ok&&o.items.length?'<br><small style="color:var(--bd)">Items add up to '+money(o.itemsSum)+' but the invoice says '+money(o.subtotal)+'. Check it.</small>':'')+(!o.items.length?'<br><small style="color:var(--bd)">No item lines could be read</small>':'')+'</td><td class="r">'+money(o.total)+'</td></tr>').join('')+'</table><button class="btn" style="width:100%;margin-top:10px" onclick="impSave(this)">Save ticked invoices</button>'}
function impSave(b){run(b,async()=>{
 let ok=0,made=0;const bad=[];
 for(let i=0;i<S.imp.length;i++){const c=$('#ck'+i);if(!c||!c.checked)continue;const o=S.imp[i];
  try{const rs=await api('saveSupplierInvoice',{invoiceNo:o.invoiceNo,date:o.date,supplier:o.supplier||$('#ims').value,customerName:o.customer,payMethod:o.payMethod,taxInvoiceNo:o.taxInvoiceNo,soNo:o.soNo,poNo:o.poNo,postingTime:o.postingTime,place:o.place,salesperson:o.salesperson,vat:o.vat,subtotal:o.subtotal,discount:o.discount,total:o.total,items:o.items.map(x=>({code:x.code,description:x.description,qty:x.qty,uom:x.uom,unitPrice:x.unitPrice,disc:x.disc,amount:x.amount,free:!!x.free}))});ok++;made+=rs.created||0}
  catch(e){bad.push(o.invoiceNo+': '+e.message)}}
 closeModal();await loadAll();await updInv();if(ok)toast(ok+' invoice(s) saved'+(made?' and '+made+' new product(s) added to Products':'')+'. Open one and tap Receive stock to add it to stock.','ok');bad.forEach(m=>toast(m,'err'));vInv()})}
function invView(i){const x=S.invs[i];
 modal('<h3>'+esc(x.invoiceNo)+' · '+esc(x.date)+'</h3><div style="color:var(--m);font-size:13px">'+esc(x.supplier)+' · '+esc(x.payMethod)+' · shipped to '+esc(x.customerName)+'</div>'+table(['Code','Description','Qty','Selling price','Disc %','Net cost','Amount','Stock list'],x.items.map(it=>[esc(it.code),esc(it.description),it.quantity+' '+esc(it.uom),money(it.unitPrice),it.discPct,money(it.netUnitCost),money(it.amount),findSku(it.code)?'Existing':'<span class="badge warn">New</span>']))+'<p>Subtotal '+money(x.subtotal)+'<br>Discount −'+money(x.discount)+'<br><b>Total '+money(x.total)+'</b>'+(x.returnCredit?'<br>Return credit −'+money(x.returnCredit):'')+'<br>Paid '+money(x.paidAmount)+' · <b>Balance '+money(x.balance)+'</b> <span class="badge '+(x.payStatus==='Paid'?'':x.payStatus==='Partly paid'?'warn':'bad')+'">'+esc(x.payStatus)+'</span>'+(x.orderNo?'<br>Order: '+esc(x.orderNo):'')+'</p><h4 style="margin:10px 0 4px">Payments to the company</h4><div id="ivp">'+skel('rows',2)+'</div><div style="margin-top:12px"><button class="btn alt" onclick="closeModal()">Close</button></div>');
 run(null,async()=>{const P=await api('getSupplierPayments',{invoiceId:x.id});$('#ivp').innerHTML=P.length?table(['Date','Paid by','Amount','Note',''],P.map(q=>[esc(q.date),esc(q.method),money(q.amount),esc(q.note),'<button class="btn red" onclick="invUndoPay(\''+esc(q.id)+'\')">Undo</button>'])):'<div style="color:var(--m)">No payments yet.</div>'})}
async function invUndoPay(id){if(!await askOk('Remove this payment record?'))return;run(null,async()=>{await api('deleteSupplierPayment',{id});await updInv();toast('Payment removed','ok');vInv()})}
function invPay(i){const x=S.invs[i];
 modal('<h3>Pay '+esc(x.invoiceNo)+'</h3><p>Balance owed: <b>'+money(x.balance)+'</b></p><label>Paid by</label><select id="ipm"><option>Cheque</option><option>Bank Transfer</option></select><label>Amount</label><input id="ipa" type="number" min="0" step="any" value="'+x.balance+'"><label>Date</label><input id="ipd" type="date" value="'+ymd(new Date())+'"><label>Note (optional)</label><input id="ipn"><div class="row" style="margin-top:12px"><button class="btn" onclick="invDoPay(\''+esc(x.id)+'\',this)">Save payment</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')}
function invDoPay(id,b){run(b,async()=>{await api('paySupplierInvoice',{id,method:$('#ipm').value,amount:Number($('#ipa').value),date:$('#ipd').value,note:$('#ipn').value});closeModal();await updInv();toast('Payment recorded','ok');vInv()})}
function invLink(i){run(null,async()=>{const x=S.invs[i],O=await api('getOrders',{});
 modal('<h3>Link '+esc(x.invoiceNo)+' to an order</h3><p style="color:var(--m);font-size:13px">This compares what you ordered with what arrived, so missing items can be noted.</p><label>Order</label><select id="ilo"><option value="">Not linked</option>'+O.filter(o=>o.status!=='Cancelled').map(o=>'<option value="'+esc(o.id)+'"'+(x.orderId===o.id?' selected':'')+'>'+esc(o.orderNo)+' · '+esc(o.supplier||'')+' · '+esc(o.date)+' ('+esc(o.status)+')</option>').join('')+'</select><div class="row" style="margin-top:12px"><button class="btn" onclick="invDoLink(\''+esc(x.id)+'\',this)">Save</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')})}
function invDoLink(id,b){run(b,async()=>{const oid=$('#ilo').value;await api('linkInvoiceToOrder',{invoiceId:id,orderId:oid});closeModal();await updInv();toast(oid?'Linked to order':'Unlinked','ok');vInv();if(oid)ordCheck(oid)})}
function invReceive(i){const x=S.invs[i],seen={},neu=[];
 let diff=0;x.items.forEach(it=>{const k=String(it.code).toLowerCase(),pr=findSku(it.code);if(!pr&&!seen[k]){seen[k]=1;neu.push(it)}if(pr&&Number(pr.price)!==Number(it.unitPrice))diff++});
 modal('<h3>Receive '+esc(x.invoiceNo)+'</h3><p>'+(x.items.length-neu.length)+' line(s) match products you already have. Their stock goes up and their cost is set to the invoice net cost (after discount).</p>'+(neu.length?'<p><b>'+neu.length+' new product(s)</b> will be created. The selling price is the invoice price (change it here if needed):</p><div id="rcv">'+neu.map(it=>'<label>'+esc(it.code)+' · '+esc(it.description)+' (cost '+money(it.netUnitCost)+')</label><input type="number" min="0" step="any" data-c="'+esc(it.code)+'" value="'+it.unitPrice+'" placeholder="Selling price">').join('')+'</div>':'')+(diff?'<label style="color:var(--t);font-size:14px"><input type="checkbox" id="upd">Also set the selling price of '+diff+' existing product(s) to the invoice price</label>':'')+'<label>Received date <small style="color:var(--m)">(the day the stock came in)</small></label><input id="rcd" type="date" max="'+ymd(new Date())+'" value="'+ymd(new Date())+'"><div class="row" style="margin-top:12px"><button class="btn" onclick="invDoReceive(\''+esc(x.id)+'\',this)">Receive into stock</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')}
function invDates(i){const x=S.invs[i],t=ymd(new Date());S.idx=i;
 modal('<h3>Dates · '+esc(x.invoiceNo)+'</h3><label>Invoice date*</label><input id="idd" type="date" max="'+t+'" value="'+esc(x.date)+'">'+(x.status==='Received'?'<label>Received date* <small style="color:var(--m)">(the day the stock came in)</small></label><input id="idr" type="date" max="'+t+'" value="'+esc(x.receivedDate||x.date)+'">':'<div style="color:var(--m);font-size:13px;margin-top:8px">The received date is set when you receive the stock.</div>')+'<div class="row" style="margin-top:12px"><button class="btn" onclick="invDatesSave(this)">Save</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')}
function invDatesSave(b){run(b,async()=>{const x=S.invs[S.idx];if(!$('#idd').value)throw new Error('Enter the invoice date.');if($('#idr')&&!$('#idr').value)throw new Error('Enter the received date.');await api('setInvoiceDates',{id:x.id,date:$('#idd').value,receivedDate:$('#idr')?$('#idr').value:''});closeModal();await loadAll();await updInv();toast('Dates saved','ok');vInv()})}
function invDoReceive(id,b){run(b,async()=>{const pr={};document.querySelectorAll('#rcv input[data-c]').forEach(e=>{if(e.value!=='')pr[e.dataset.c]=Number(e.value)});
 const r=await api('receiveSupplierInvoice',{id,prices:pr,receivedDate:$('#rcd')?$('#rcd').value:'',updatePrices:!!($('#upd')&&$('#upd').checked)});closeModal();await loadAll();await updInv();toast('Stock updated: '+r.updated+' existing, '+r.created+' new product(s)','ok');vInv()})}
async function invDel(i){const x=S.invs[i],rec=x.status==='Received',units=x.items.reduce((t,it)=>t+Number(it.quantity),0);
 if(!await askOk('Delete invoice '+x.invoiceNo+(x.soNo&&!/^KSI/.test(x.invoiceNo)?' (SO '+x.soNo+(x.postingTime?', '+x.postingTime:'')+')':'')+'?\n\n'+(rec?'Its stock ('+units+' units) will be taken out of your stock.\n':'')+'Product names, prices and details are NOT deleted.'))return;
 run(null,async()=>{const r=await api('deleteSupplierInvoice',{id:x.id});await loadAll();await updInv();toast(rec?'Invoice deleted. Stock reduced for '+r.deducted+' product(s).':'Invoice deleted','ok');if(r.short&&r.short.length)toast('Some stock was already sold, so these went to 0: '+r.short.join(', '),'err');vInv()})}
/* manual entry: search a product, everything fills in, you only type the quantity */
const blankRow=()=>({code:'',description:'',qty:'',uom:'Numbers',unitPrice:0,disc:0,pid:''});
function prodDisc(p){ // discount % set in Products ("cost = selling price minus X%")
 const pr=Number(p&&p.price)||0,co=Number(p&&p.cost)||0;
 return pr>0&&co>0&&co<pr?Math.round((1-co/pr)*1e4)/100:0}
function invDiscFor(p,l){ // the product's own discount wins; else the last invoice's discount; else 0
 return prodDisc(p)||Number(l&&l.discPct)||0}
function invLast(code){ // most recent supplier-invoice line for this code (price, discount, unit)
 const k=String(code||'').toLowerCase();let best=null,bd='';
 (S.invs||[]).forEach(v=>(v.items||[]).forEach(it=>{if(!it.free&&String(it.code||'').toLowerCase()===k&&(!best||String(v.date)>=bd)){best=it;bd=String(v.date)}}));
 return best}
function vInvNew(){
 S.invd=S.invd||invDraftGet()||{invoiceNo:'',date:ymd(new Date()),supplier:ls.get('invSup','Kelani Cables'),payMethod:'Cash',items:[],recvNow:false,recvDate:ymd(new Date())};
 drawInvNew();$('#app').oninput=invSaveDraft;
 if(!S.invs)run(null,async()=>{S.invs=await api('getSupplierInvoices',{})})}
function drawInvNew(){const d=S.invd;
 $('#app').innerHTML='<div class="card"><div class="row"><div><label>Invoice no.*</label><input value="'+esc(d.invoiceNo)+'" oninput="S.invd.invoiceNo=this.value"></div><div><label>Invoice date*</label><input type="date" max="'+ymd(new Date())+'" value="'+esc(d.date)+'" oninput="S.invd.date=this.value"></div><div><label>Supplier</label><input value="'+esc(d.supplier)+'" oninput="S.invd.supplier=this.value"></div><div><label>Payment type</label><select onchange="S.invd.payMethod=this.value;drawInvRows()"><option'+(invCredit()?'':' selected')+'>Cash</option><option'+(invCredit()?' selected':'')+'>Credit</option></select></div></div><label style="display:flex;gap:8px;align-items:center;margin-top:10px;color:var(--t);font-size:14px"><input type="checkbox" style="width:auto" '+(d.recvNow?'checked ':'')+'onchange="S.invd.recvNow=this.checked;$(\'#ivrd\').style.display=this.checked?\'\':\'none\'"> The stock has already arrived: receive it into my stock when I save</label><div id="ivrd" style="max-width:220px;'+(d.recvNow?'':'display:none')+'"><label>Received date</label><input type="date" max="'+ymd(new Date())+'" value="'+esc(d.recvDate||ymd(new Date()))+'" oninput="S.invd.recvDate=this.value"></div></div>'+
 '<div class="card" style="margin-top:10px"><label>Add item: type the product name or code</label><div class="combo"><input id="ivs" autocomplete="off" placeholder="Search products…" oninput="invSearch(this.value)" onfocus="invSearch(this.value)" onkeydown="invSKey(event)"><div class="cl" id="ivd" style="display:none"></div></div>'+
 '<div id="ivrows" style="margin-top:12px"></div><div id="it" style="margin-top:12px"></div>'+
 '<div class="row" style="margin-top:12px"><button class="btn alt" onclick="invAddCustom(\'\')">+ Item not in Products</button><button class="btn" onclick="saveInvNew(this)">Save invoice</button><button class="btn alt" onclick="invCancelDraft()">Cancel</button></div></div>';
 drawInvRows()}
function invSearch(q){const k=norm(q),el=$('#ivd');if(!el)return;
 const have={};S.invd.items.forEach(it=>{have[String(it.code).toLowerCase()]=1});
 let L=S.products.filter(p=>!k||norm(p.name+' '+p.sku).indexOf(k)>-1);
 L.sort((a,b)=>{const ax=norm(a.sku)===k||norm(a.name).indexOf(k)===0?0:1,bx=norm(b.sku)===k||norm(b.name).indexOf(k)===0?0:1;return ax-bx||String(a.name).localeCompare(String(b.name))});
 S.ivRes=L.slice(0,40);S.ivHi=0;
 el.innerHTML=S.ivRes.map((p,i)=>'<div data-i="'+i+'" onclick="invPick('+i+')"><b>'+esc(p.name)+'</b> <small style="color:var(--m)">'+esc(p.sku)+' · stock '+esc(p.stock)+(have[String(p.sku).toLowerCase()]?' · already on this invoice':'')+'</small></div>').join('')+
  '<div style="color:var(--m)" onclick="invAddCustom(document.getElementById(\'ivs\').value)">'+(L.length?'Not here? ':'No products found. ')+'<b>Add “'+esc(q||'new item')+'” as a new item</b></div>';
 el.style.display='block';invHi()}
function invHi(){const el=$('#ivd');if(!el)return;[...el.children].forEach((c,i)=>{c.style.background=i===S.ivHi&&S.ivRes[i]?'#eef3f9':''})}
function invSKey(e){const n=(S.ivRes||[]).length;
 if(e.key==='ArrowDown'){e.preventDefault();S.ivHi=Math.min(n-1,(S.ivHi||0)+1);invHi();const c=$('#ivd').children[S.ivHi];if(c)c.scrollIntoView({block:'nearest'})}
 else if(e.key==='ArrowUp'){e.preventDefault();S.ivHi=Math.max(0,(S.ivHi||0)-1);invHi();const c=$('#ivd').children[S.ivHi];if(c)c.scrollIntoView({block:'nearest'})}
 else if(e.key==='Enter'){e.preventDefault();if(n)invPick(S.ivHi||0);else invAddCustom(e.target.value)}
 else if(e.key==='Escape'){$('#ivd').style.display='none'}}
function invPick(i){const p=S.ivRes[i];if(!p)return;
 const k=String(p.sku).toLowerCase(),ex=S.invd.items.findIndex(it=>String(it.code).toLowerCase()===k);
 let at=ex;
 if(ex<0){const l=invLast(p.sku);
  S.invd.items.push({code:p.sku,description:p.name,qty:'',uom:(l&&l.uom)||'Numbers',unitPrice:Number(l?l.unitPrice:p.price)||0,disc:invDiscFor(p,l),pid:p.id});at=S.invd.items.length-1}
 $('#ivd').style.display='none';$('#ivs').value='';drawInvRows();invFocusQty(at)}
function invAddCustom(txt){S.invd.items.push(Object.assign(blankRow(),{description:String(txt||'').trim()}));$('#ivd').style.display='none';$('#ivs').value='';drawInvRows();
 const i=S.invd.items.length-1,e=$('#icd'+i);if(e)e.focus()}
function invFocusQty(i){const e=$('#iq'+i);if(e){e.focus();e.select();e.scrollIntoView({block:'center',behavior:'smooth'})}}
function invQKey(e){if(e.key==='Enter'){e.preventDefault();const s=$('#ivs');s.focus();s.select()}}
/* Payment type: Cash (default) or Credit.
   - An item that is already in Products: code, name and unit are always locked (change them in Products).
   - On a CASH invoice the selling price and the discount are locked too, but they stay visible with the same values.
   - On a CREDIT invoice the selling price and the discount of those items can be changed.
   - The discount box of any row is locked on Cash (it keeps its value, nothing is reset or removed).
   The invoice being typed is also kept as a draft in the browser, so rows never vanish when you leave the page. */
const invCredit=()=>/credit/i.test((S.invd&&S.invd.payMethod)||''),invDisc=it=>Number(it.disc)||0;
const invDraftGet=()=>{try{const d=JSON.parse(ls.get('invDraft','')||'null');return d&&Array.isArray(d.items)?d:null}catch(e){return null}};
function invSaveDraft(){if(S.invd&&$('#ivrows'))ls.set('invDraft',JSON.stringify(S.invd))}
function invClear(){S.invd=null;ls.set('invDraft','')}
function invSync(it){const p=it.pid&&S.products.find(x=>x.id===it.pid);if(p){it.code=p.sku;it.description=p.name;if(!(Number(it.disc)>0))it.disc=prodDisc(p)}return !!p}
function drawInvRows(){const d=S.invd,cr=invCredit();
 $('#ivrows').innerHTML=d.items.length?'<div class="tw"><table><thead><tr><th>Code</th><th>Description</th><th>Qty*</th><th>Unit</th><th>Selling price</th><th>Disc %</th><th class="r">Amount</th><th></th></tr></thead><tbody>'+
 d.items.map((it,i)=>{const lk=invSync(it),L=lk?' readonly class="lk" title="From Products. To change it, edit the product in Products."':'',
  P=lk&&!cr?' readonly class="lk" title="Locked on a Cash invoice. Choose Credit to change it."':'',D=!cr?' readonly class="lk" title="Locked on a Cash invoice. Choose Credit to change it."':'';
  return '<tr><td><input id="icd'+i+'" style="width:120px" value="'+esc(it.code)+'"'+L+' oninput="invU('+i+',\'code\',this.value)" onchange="invCode('+i+',this.value)"></td><td><input style="width:230px" value="'+esc(it.description)+'"'+L+' oninput="invU('+i+',\'description\',this.value)"></td>'+
  '<td><input id="iq'+i+'" type="number" inputmode="decimal" min="0" step="any" style="width:80px;border:2px solid var(--p,#4a90d9)" value="'+esc(it.qty)+'" placeholder="Qty" oninput="invU('+i+',\'qty\',this.value)" onkeydown="invQKey(event)"></td>'+
  '<td><input style="width:85px" value="'+esc(it.uom)+'"'+L+' oninput="invU('+i+',\'uom\',this.value)"></td><td><input type="number" min="0" step="any" style="width:105px" value="'+it.unitPrice+'"'+P+' oninput="invU('+i+',\'unitPrice\',this.value)"></td>'+
  '<td><input type="number" min="0" max="100" step="any" style="width:70px" value="'+(Number(it.disc)||0)+'"'+D+' oninput="invU('+i+',\'disc\',this.value)"></td><td class="r" id="ia'+i+'"></td><td style="white-space:nowrap">'+(lk?'<button class="btn alt" onclick="invEditProd(\''+esc(it.pid)+'\')" title="Edit this product in Products" aria-label="Edit in Products">✎</button> ':'')+'<button class="btn red" onclick="invRm('+i+')" aria-label="Remove">✕</button></td></tr>'}).join('')+
  '</tbody></table></div><p class="lknote">🔒 Items already in Products: the code, name and unit cannot be changed here (press ✎ to edit the product in Products). '+(cr?'On a <b>Credit</b> invoice you can change their selling price and discount.':'On a <b>Cash</b> invoice their selling price and discount are locked too (they stay as they are). Choose <b>Credit</b> to change them.')+' Your invoice is saved as a draft while you type.</p>':'<div class="empty">No items yet. Search above, pick a product, then type the quantity.</div>';
 invTot()}
function invCode(i,v){const it=S.invd.items[i];if(!it||it.pid)return;const p=findSku(String(v).trim());if(!p)return;const l=invLast(p.sku);
 Object.assign(it,{pid:p.id,code:p.sku,description:p.name,uom:(l&&l.uom)||it.uom||'Numbers',unitPrice:l?Number(l.unitPrice):(Number(it.unitPrice)||Number(p.price)||0),disc:invDiscFor(p,l)||Number(it.disc)||0});drawInvRows();toast('“'+p.name+'” is already in Products, so its details were loaded from Products and locked.','ok')}
function invEditProd(id){go('products');setTimeout(()=>{try{prodForm(id)}catch(e){}},500)}
function invU(i,f,v){S.invd.items[i][f]=['qty','unitPrice','disc'].indexOf(f)>-1?(f==='qty'&&v===''?'':(Number(v)||0)):v;invTot()}
function invRm(i){S.invd.items.splice(i,1);drawInvRows()}
function invTot(){invSaveDraft();let sub=0,dis=0,u=0;S.invd.items.forEach((it,i)=>{const q=Number(it.qty)||0,a=Math.round(q*it.unitPrice*100)/100;sub+=a;dis+=a*invDisc(it)/100;u+=q;const e=$('#ia'+i);if(e)e.textContent=money(a)});
 const t=$('#it');if(t)t.innerHTML=S.invd.items.length?'<table style="max-width:340px;margin-left:auto"><tr><td>Items / units</td><td class="r">'+S.invd.items.length+' / '+u+'</td></tr><tr><td>Subtotal</td><td class="r">'+money(sub)+'</td></tr><tr><td>Trade discount</td><td class="r">-'+money(dis)+'</td></tr><tr><td><b>Total</b></td><td class="r"><b>'+money(sub-dis)+'</b></td></tr></table>':''}
function saveInvNew(b){run(b,async()=>{const d=S.invd;
 if(!d.invoiceNo.trim())throw new Error('Enter the invoice number.');if(!d.date)throw new Error('Enter the invoice date.');
 const L=d.items;if(!L.length)throw new Error('Add at least one item.');
 L.forEach((i,n)=>{if(!String(i.code).trim())throw new Error('Row '+(n+1)+' needs a code (SKU).');if(!(Number(i.qty)>0))throw new Error('Enter the quantity for '+(i.description||i.code)+'.')});
 const rs=await api('saveSupplierInvoice',{invoiceNo:d.invoiceNo,date:d.date,supplier:d.supplier,payMethod:invCredit()?'Credit':'Cash',customerName:'',items:L.map(i=>({code:i.code,description:i.description,qty:Number(i.qty),uom:i.uom,unitPrice:i.unitPrice,disc:invDisc(i),amount:Math.round(Number(i.qty)*i.unitPrice*100)/100}))});
 let rcv='';if(d.recvNow){try{await api('receiveSupplierInvoice',{id:rs.id,receivedDate:d.recvDate||ymd(new Date())});rcv=' and stock received'}catch(e){toast('Saved, but receiving the stock failed: '+e.message,'err')}}
 ls.set('invSup',d.supplier);invClear();await loadAll();await updInv();toast('Invoice saved'+rcv+(rs.created?' and '+rs.created+' new product(s) added to Products':''),'ok');go('invoices')})}


/* ---- returns: customer returns we send back to the supplier for credit ---- */
const retVal=r=>Math.round((Number(r.quantity)||0)*(Number(r.unitCost)||0)*100)/100;
function prodCombo(q,elId,fn){const k=String(q||'').toLowerCase(),L=S.products.filter(p=>!k||[p.name,p.sku].some(x=>String(x||'').toLowerCase().indexOf(k)>-1)),el=$('#'+elId);
 el.innerHTML=L.length?L.map(p=>'<div onclick="'+fn+'(\''+esc(p.id)+'\')">'+esc(p.name)+' <small style="color:var(--m)">'+esc(p.sku)+' · stock '+esc(p.stock)+'</small></div>').join(''):'<div style="color:var(--m);cursor:default">No products found.</div>';el.style.display='block'}
function vRet(){
 $('#ib').innerHTML='<div class="row"><button class="btn" onclick="retForm()">+ New customer return</button><button class="btn alt" onclick="retSend()">Mark ticked as sent to company</button><button class="btn alt" onclick="retCredit()">Record company credit for ticked</button></div><div id="rk" style="margin-top:10px"></div><div class="card" style="margin-top:10px" id="rl"></div>';
 run(null,async()=>{if(!S.invs)S.invs=await api('getSupplierInvoices',{});const L=S.rets=await api('getReturns',{});
  const w=L.filter(r=>r.status==='With us'),sn=L.filter(r=>r.status==='Sent'),c=L.filter(r=>r.status==='Credited'),u=a=>a.reduce((t,r)=>t+Number(r.quantity),0),v=a=>a.reduce((t,r)=>t+retVal(r),0);
  $('#rk').innerHTML='<div class="kpis">'+kpi('g3','📦',u(w),'Units with us ('+money(v(w))+')')+kpi('g1','🚚',u(sn),'Sent, waiting credit ('+money(v(sn))+')')+kpi('g4','✅',money(c.reduce((t,r)=>t+(Number(r.creditAmount)||0),0)),'Cost credit received')+'</div>';
  $('#rl').innerHTML=L.length?table(['','Date','Customer','Product','Qty','Cost value','What we gave','Status','Company credit'],L.map((r,i)=>[(r.status==='Credited'||r.status==='Restocked')?'':'<input type="checkbox" id="rc'+i+'" aria-label="Select">',esc(r.date),esc(r.customerName||'-'),esc(r.productName)+(r.sku?' <small>'+esc(r.sku)+'</small>':''),r.quantity,money(retVal(r)),esc(r.resolution||(bool(r.replaced)?'Replacement given':'-'))+(r.resolution==='Cash deducted'?'<br><small>−'+money(r.quantity*r.value)+'</small>':'')+(r.condition?'<br><small>'+(r.condition==='Good'?'good item':'faulty')+'</small>':''),'<span class="badge '+(r.status==='Credited'||r.status==='Restocked'?'':'warn')+'">'+esc(r.status)+'</span>'+(r.claimRef?'<br><small>'+esc(r.claimRef)+'</small>':''),r.status==='Credited'?(r.creditType==='Free items'?esc(r.creditNote):'−'+money(r.creditAmount)+(r.creditInvoiceNo?'<br><small>'+esc(r.creditInvoiceNo)+'</small>':'')):'-'])):'<div class="empty">No returns recorded yet.</div>'})}
function retTicked(st){const out=[];(S.rets||[]).forEach((r,i)=>{const c=$('#rc'+i);if(c&&c.checked)out.push(r)});
 if(!out.length)throw new Error('Tick the returns first.');
 if(out.some(r=>r.status!==st))throw new Error(st==='With us'?'Only returns still with us can be marked as sent.':'Only returns already sent to the company can be credited.');return out}
function retForm(){S.rpid='';
 modal('<h3>Customer return</h3><label>Product returned*</label><div class="combo"><input id="rpi" autocomplete="off" placeholder="Search product…" oninput="S.rpid=\'\';prodCombo(this.value,\'rpd\',\'retPick\')" onfocus="prodCombo(this.value,\'rpd\',\'retPick\')"><div class="cl" id="rpd" style="display:none"></div></div><div id="rpn" style="font-size:12px;color:var(--m);margin-top:3px"></div><div class="row"><div><label>Quantity*</label><input id="rpq" type="number" min="1" step="any" value="1"></div><div><label>Customer</label><select id="rpc"><option value="">Not recorded</option>'+S.customers.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></div></div><label>Reason</label><input id="rpr" placeholder="e.g. faulty, damaged"><label style="color:var(--t);font-size:14px"><input type="checkbox" id="rpg" checked>We gave the customer a replacement from our stock (reduces our stock)</label><div class="row" style="margin-top:12px"><button class="btn" onclick="saveRet(this)">Save return</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')}
function retPick(id){const p=S.products.find(x=>x.id===id);if(!p)return;S.rpid=id;$('#rpi').value=p.name;$('#rpd').style.display='none';$('#rpn').textContent='Cost '+money(p.cost)+' · in stock '+p.stock}
function saveRet(b){run(b,async()=>{if(!S.rpid)throw new Error('Pick the product from the list.');const q=Number($('#rpq').value);if(!(q>0))throw new Error('Enter the quantity.');
 await api('saveReturn',{productId:S.rpid,quantity:q,customerId:$('#rpc').value,reason:$('#rpr').value,replaced:$('#rpg').checked});closeModal();await loadAll();toast('Return recorded','ok');vInv()})}
function retSend(){run(null,async()=>{const L=retTicked('With us');S.sel=L.map(r=>r.id);
 modal('<h3>Sent to company</h3><p>'+L.length+' return(s), cost value '+money(L.reduce((t,r)=>t+retVal(r),0))+'</p><label>Claim / reference no. (optional)</label><input id="rcr"><div class="row" style="margin-top:12px"><button class="btn" onclick="retDoSend(this)">Mark as sent</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')})}
function retDoSend(b){run(b,async()=>{await api('markReturnsSent',{ids:S.sel,claimRef:$('#rcr').value});closeModal();toast('Marked as sent to company','ok');vInv()})}
function retCredit(){run(null,async()=>{const L=retTicked('Sent');S.sel=L.map(r=>r.id);S.free=Object.values(L.reduce((m,r)=>{(m[r.productId]=m[r.productId]||{id:r.productId,qty:0}).qty+=Number(r.quantity);return m},{}));const v=L.reduce((t,r)=>t+retVal(r),0);
 modal('<h3>Company credit</h3><p>'+L.length+' return(s), cost value '+money(v)+'</p><label>How did the company compensate?</label><select id="crt" onchange="crToggle()"><option value="Deduction">Credit note: cost deducted from our invoice</option><option value="Free items">Company gave the items back (replacement)</option></select><div id="crd"><label>Credit amount*</label><input id="cra" type="number" min="0" step="any" value="'+v+'"><label>Deduct from invoice</label><select id="cri"><option value="">Not linked to an invoice</option>'+(S.invs||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.invoiceNo)+(x.soNo&&!/^KSI/.test(x.invoiceNo)?' · SO '+esc(x.soNo)+(x.postingTime?' '+esc(x.postingTime):''):'')+' · '+money(x.total)+' ('+esc(x.payStatus)+')</option>').join('')+'</select></div><div id="crf" style="display:none"><label>Items the company gave back (added to your stock)</label><div class="combo"><input id="fpi" autocomplete="off" placeholder="Search product…" oninput="prodCombo(this.value,\'fpd\',\'freePick\')" onfocus="prodCombo(this.value,\'fpd\',\'freePick\')"><div class="cl" id="fpd" style="display:none"></div></div><div id="fl"></div></div><label>Credit note no. / note</label><input id="crn"><div class="row" style="margin-top:12px"><button class="btn" onclick="retDoCredit(this)">Save credit</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')})}
function crToggle(){const f=$('#crt').value==='Free items';$('#crd').style.display=f?'none':'';$('#crf').style.display=f?'':'none';if(f)drawFree()}
function freePick(id){if(!S.free.find(x=>x.id===id))S.free.push({id,qty:1});$('#fpd').style.display='none';$('#fpi').value='';drawFree()}
function drawFree(){$('#fl').innerHTML=S.free.length?table(['Product','Qty',''],S.free.map((f,i)=>{const p=S.products.find(x=>x.id===f.id)||{};return[esc(p.name),'<input type="number" min="1" step="any" style="width:80px" value="'+f.qty+'" oninput="S.free['+i+'].qty=Number(this.value)||0">','<button class="btn red" onclick="S.free.splice('+i+',1);drawFree()" aria-label="Remove">✕</button>']})):''}
function retDoCredit(b){run(b,async()=>{const t=$('#crt').value;
 if(t==='Free items'&&!S.free.length)throw new Error('Add the free items you received.');
 if(t==='Deduction'&&!(Number($('#cra').value)>0))throw new Error('Enter the credit amount.');
 await api('creditReturns',{ids:S.sel,type:t,amount:Number($('#cra').value)||0,invoiceId:$('#cri').value,note:$('#crn').value,freeItems:S.free.map(f=>({productId:f.id,quantity:f.qty}))});
 closeModal();await loadAll();await updInv();toast('Credit recorded','ok');vInv()})}


const effPrice=p=>S.cprices[p.id]!==undefined?S.cprices[p.id]:p.price;
function loadCP(c){
 S.cprices={};
 run(null,async()=>{const L=await api('getCustomerPrices',{customerId:c.id});L.forEach(x=>{S.cprices[x.productId]=Number(x.price)});if(S.cust===c.id){if($('#pg'))drawGrid();if($('#cp'))drawCart()}})}

// Cancel button on a new invoice: ask before throwing away items already typed in
async function invCancelDraft(){if(S.invd.items.length&&!await askOk('Discard this invoice draft?'))return;invClear();go('invoices')}

/* ---- Edit prices on an invoice (before its stock is received) ----
   Selling price, Disc % and Net cost are linked: net cost = selling price × (1 − disc %).
   Change the price or the discount and the net cost follows; type a net cost and the discount is worked out.
   New products are created from these values when the stock is received. */
function invPrices(i){const x=S.invs[i];S.idx=i;S.ipL=x.items.map(it=>({p:Number(it.unitPrice)||0,d:Number(it.discPct)||0,q:Number(it.quantity)||0}));
 const nf2=v=>String(Math.round(v*100)/100),inp=(k,f,v,lbl)=>'<input type="number" min="0" step="any" inputmode="decimal" style="width:110px;text-align:right" aria-label="'+lbl+'" id="ip'+f+k+'" value="'+nf2(v)+'" oninput="ipEdit('+k+',\''+f+'\',this.value)">';
 modal('<h3>Edit prices · '+esc(x.invoiceNo)+'</h3><p style="color:var(--m);font-size:13px;margin-top:0">Net cost = selling price − discount. Change any of the three; the others follow. <b>New</b> items are added to your stock list with this selling price and net cost when you receive the stock.</p><div class="tw"><table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Selling price</th><th class="r">Disc %</th><th class="r">Net cost</th><th class="r">Amount</th></tr></thead><tbody>'+
  x.items.map((it,k)=>{const L=S.ipL[k],nw=!findSku(it.code);return '<tr><td><b>'+esc(it.code)+'</b>'+(nw?' <span class="badge warn">New</span>':'')+'<div style="font-size:12px;color:var(--m)">'+esc(it.description)+'</div></td><td class="r">'+it.quantity+' '+esc(it.uom||'')+'</td><td class="r">'+inp(k,'p',L.p,'Selling price')+'</td><td class="r">'+inp(k,'d',L.d,'Discount percent')+'</td><td class="r">'+inp(k,'n',L.p*(1-L.d/100),'Net cost')+'</td><td class="r" id="ipa'+k+'">'+money(L.q*L.p*(1-L.d/100))+'</td></tr>'}).join('')+
  '</tbody></table></div><div id="iptot" style="text-align:right;margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" onclick="ipSave(this)">Save prices</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>',true);ipTot()}
function ipEdit(k,f,v){const L=S.ipL[k],n=Number(v);if(v===''||!isFinite(n)||n<0)return;const r2=x=>Math.round(x*100)/100;
 if(f==='p'){L.p=n;$('#ipn'+k).value=r2(L.p*(1-L.d/100))}
 else if(f==='d'){L.d=Math.min(100,n);$('#ipn'+k).value=r2(L.p*(1-L.d/100))}
 else{if(L.p>0){L.d=Math.min(100,Math.max(0,(1-n/L.p)*100));$('#ipd'+k).value=Math.round(L.d*100)/100}else{L.p=n;L.d=0;$('#ipp'+k).value=r2(n);$('#ipd'+k).value=0}}
 $('#ipa'+k).textContent=money(L.q*L.p*(1-L.d/100));ipTot()}
function ipTot(){const x=S.invs[S.idx],net=it=>Number(it.amount)*(1-(Number(it.discPct)||0)/100),was=x.items.reduce((a,it)=>a+net(it),0),now=S.ipL.reduce((a,L)=>a+L.q*L.p*(1-L.d/100),0),t=Number(x.total)+now-was;
 $('#iptot').innerHTML='Invoice total: '+(Math.abs(now-was)>0.004?'<s style="color:var(--m)">'+money(x.total)+'</s> → ':'')+'<b>'+money(t)+'</b>'}
function ipSave(b){run(b,async()=>{const x=S.invs[S.idx],lines=[];S.ipL.forEach((L,k)=>{const it=x.items[k];if(Math.abs(L.p-Number(it.unitPrice))>0.004||Math.abs(L.d-(Number(it.discPct)||0))>0.00005)lines.push({index:k,unitPrice:L.p,discPct:Math.round(L.d*10000)/10000})});
 if(!lines.length){closeModal();return}await api('updateInvoiceLines',{id:x.id,lines});closeModal();await loadAll();await updInv();toast(lines.length+' line(s) updated','ok');vInv()})}
