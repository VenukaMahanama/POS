/* POS · pos.js — POS screen: products, cart, checkout, cheques, returns, credit-payment and rejected-cheque modes */
/* ---- POS ---- */
function vPosSale(){
 $('#app').innerHTML='<div class="pos" id="pos" style="--cw:'+cartW()+'px"><div><div class="row">'+posModeSel()+'<input id="ps" placeholder="Search name or SKU  ( / )" autocomplete="off" aria-label="Search products" onkeydown="psKey(event)"><select id="pc" aria-label="Category" style="display:none"><option value="">All categories</option>'+catOpts()+'</select></div><div class="kbhint desk" id="kbh">'+kbHint()+'</div><div class="chips" id="chips"></div><div class="chips" id="favs" style="margin-top:6px"></div><div class="pgrid" id="pg" style="margin-top:10px"></div></div><div class="rsz" id="rsz" title="Drag to make the cart wider or narrower. Double-click to reset." onpointerdown="rszStart(event)"></div><div class="cartpane card" id="cp"></div></div><div class="cartbar" id="cb" onclick="cartOpen()"></div>';cartApply();
 $('#ps').oninput=drawGrid;$('#pc').onchange=drawGrid;
  $('#pmode').value='sale';drawChips();drawGrid();drawCart();drawFavs();shiftCheck()}
const hue=t=>{let h=0;String(t||'').split('').forEach(c=>{h=(h*31+c.charCodeAt(0))%360});return h};
function pickCat(id){$('#pc').value=id;drawChips();drawGrid()}
function drawChips(){const el=$('#chips');if(!el)return;const c=$('#pc').value;el.innerHTML='<button class="chip all'+(c?'':' on')+'" onclick="pickCat(\'\')">All</button>'+S.categories.map(k=>'<button class="chip'+(c===k.id?' on':'')+'" style="--h:'+hue(k.name)+'" onclick="pickCat(\''+esc(k.id)+'\')">'+esc(k.name)+'</button>').join('')}
function drawGrid(){
 const q=($('#ps').value||'').toLowerCase(),c=$('#pc').value;
 const L=S.products.filter(p=>(!c||p.categoryId===c)&&(!q||[p.name,p.sku].some(x=>String(x||'').toLowerCase().indexOf(q)>-1))).sort((a,b)=>soldQty(b.id)-soldQty(a.id)||String(a.name).localeCompare(String(b.name)));S.pgList=L;if(S.pgQ!==q){S.pgQ=q;S.pgSel=0}if(S.pgSel>=L.length)S.pgSel=Math.max(0,L.length-1);
 $('#pg').innerHTML=L.length?L.map(p=>{const sp=S.cprices[p.id]!==undefined&&Number(S.cprices[p.id])!==Number(p.price);const k=L.indexOf(p);return '<button class="prod'+(p.stock<=0?' out':'')+(q&&k===S.pgSel?' kbsel':'')+'" style="--h:'+hue(p.categoryName||p.categoryId)+'" onclick="addCart(\''+esc(p.id)+'\')">'+(p.imageUrl?'<img src="'+esc(p.imageUrl)+'" alt="" loading="lazy">':'')+'<div class="pn">'+esc(p.name)+'</div>'+(p.sku?'<div class="psku">'+esc(p.sku)+'</div>':'')+'<div class="ppr"><small>'+(sp?'Special price':'Selling price')+'</small><b>'+money(effPrice(p))+'</b>'+(sp?'<s>'+money(p.price)+'</s>':'')+'</div><span class="badge '+(p.stock<=0?'bad':isLowP(p)?'warn':'ok')+'">'+(p.stock<=0?'Out of stock':p.stock+' in stock')+'</span></button>'}).join(''):'<div class="empty">No products found.</div>'}
function qtyIn(id,el){const i=S.cart.find(x=>x.id===id),p=S.products.find(x=>x.id===id);if(!i||!p)return;let v=Number(el.value);if(!(v>0))return;
 if(v>Number(p.stock)){v=Number(p.stock);el.value=v;toast('Only '+p.stock+' of '+p.name+' in stock','err')}
 i.qty=v;const t=$('#lt'+id);if(t)t.textContent=money(v*effPrice(p));updTotals()}
function qtyDone(id,el){if(!(Number(el.value)>0)){const i=S.cart.find(x=>x.id===id);if(i)i.qty=1}drawCart()}
function addCart(id){
 const p=S.products.find(x=>x.id===id);if(!p)return;const i=S.cart.find(x=>x.id===id),n=(i?i.qty:0)+1;
 if(n>p.stock){toast('Not enough stock for '+p.name,'err');return}
 if(i)i.qty=n;else S.cart.push({id,qty:1});drawCart();focusQty(id)}
function focusQty(id){const e=document.querySelector('#cp .cq[data-id="'+id+'"]');if(e&&e.offsetParent!==null){e.focus();e.select()}}
function qtyKey(ev){if(ev.key==='Enter'){ev.preventDefault();ev.target.blur();const q=$('#ps');if(q){q.focus();q.select()}}}
function qty(id,d){
 const i=S.cart.find(x=>x.id===id),p=S.products.find(x=>x.id===id);if(!i||!p)return;const n=i.qty+d;
 if(n<=0)S.cart=S.cart.filter(x=>x!==i);else if(n>p.stock)toast('Not enough stock','err');else i.qty=n;drawCart()}
function calc(){
 const line=i=>{const p=S.products.find(x=>x.id===i.id);return p?i.qty*effPrice(p):0},sub=S.cart.reduce((a,i)=>a+line(i),0),es=S.cart.reduce((a,i)=>a+(i.nod?0:line(i)),0),dv=Math.max(0,Number(S.dv)||0);
 let disc=S.dt==='percent'?es*Math.min(dv,100)/100:Math.min(dv,es);disc=Math.round(disc*100)/100;
 const tax=bool(S.settings.taxEnabled)?Math.round((sub-disc)*(Number(S.settings.taxRate)||0))/100:0;
 const ded=Math.round((S.cartRet||[]).reduce((a,r)=>a+(r.res==='Cash deducted'?r.qty*r.value:0),0)*100)/100,net=Math.round((sub-disc+tax-ded)*100)/100;
 return{sub,es,disc,tax,ded,total:Math.max(0,net),refund:net<0?Math.round(-net*100)/100:0}}
function nodTog(id,on){const i=S.cart.find(x=>x.id===id);if(i){i.nod=!on;updTotals()}}
function nodAll(none){S.cart.forEach(i=>{i.nod=!!none});drawCart()}
/* Clear = back to a fresh sale (items, returns, customer, discount, payment, sale date). Close hides the cart; a round "🛒 Cart" button brings it back. */
function cartReset(){S.fromQuote=null;S.saleRef=null;S.cashGiven='';S.cart=[];S.cartRet=[];S.cust='';S.custName='';S.cprices={};S.dv='';S.dt='percent';S.autoDv=false;S.pay='Cash';S.payDate='';S.chqs=[];S.saleDate='';drawCart();if($('#pg'))drawGrid()}
const wideScr=()=>window.matchMedia('(min-width:900px)').matches;
function cartApply(){const p=$('#pos'),b=$('#cb');if(!p)return;const h=!!S.cartHide&&wideScr();p.classList.toggle('nocart',h);if(b)b.classList.toggle('show',h)}
function cartClose(){if(wideScr()){S.cartHide=true;cartApply()}else{const c=$('#cp');if(c)c.classList.remove('open')}}
function cartOpen(){S.cartHide=false;cartApply();if(!wideScr()){const c=$('#cp');if(c)c.classList.add('open')}}
function drawCart(){
 const el=$('#cp');if(!el)return;const n=S.cart.reduce((a,i)=>a+i.qty,0);
 el.innerHTML='<div class="row cart-hd"><h3 style="margin:0;flex:2">Cart ('+n+(S.cartRet.length?' + '+S.cartRet.length+' return(s)':'')+')</h3><button class="btn alt" onclick="retAddForm()">↩ Return</button>'+(S.cart.length||S.cartRet.length?'<button class="btn alt" onclick="holdBill()" title="Put this bill aside and serve the next customer">Hold</button>':'')+(heldGet().length?'<button class="btn alt" onclick="heldList()" title="Bills put aside">Held ('+heldGet().length+')</button>':'')+'<button class="btn alt desk" onclick="cartWider()" title="Make the cart wider or narrower (you can also drag the bar beside it)">↔</button><button class="btn alt" onclick="cartReset()">Clear</button><button class="btn alt" onclick="cartClose()">Close ✕</button></div>'+
 (S.cart.length?'<div class="cl2"><div class="ci hd"><div>Item</div><div>Qty</div><div class="ct">Total</div><div></div></div>'+S.cart.map(i=>{const p=S.products.find(x=>x.id===i.id)||{};return '<div class="ci"><div class="cn"><b>'+esc(p.name)+'</b><small>Selling price '+money(effPrice(p))+' each</small><small><label style="display:inline-flex;align-items:center;margin:0;font-size:12px"><input type="checkbox"'+(i.nod?'':' checked')+' onchange="nodTog(\''+i.id+'\',this.checked)">gets discount</label></small></div><input class="cq" data-id="'+i.id+'" onkeydown="qtyKey(event)" onfocus="this.select()" type="number" min="0" step="any" value="'+i.qty+'" oninput="qtyIn(\''+i.id+'\',this)" onchange="qtyDone(\''+i.id+'\',this)" aria-label="Quantity"><div class="ct" id="lt'+i.id+'">'+money(i.qty*effPrice(p))+'</div><button class="btn red cx" onclick="qty(\''+i.id+'\',-999999)" aria-label="Remove">✕</button></div>'}).join('')+'</div>':(S.cartRet.length?'':'<div class="empty">Cart is empty. Tap a product to add it.</div>'))+retCartHTML()+
 (isAdmin()?'<label>Sale date <small style="color:var(--m)">(pick an earlier day to add a missed sale)</small></label><input type="date" id="sdt" max="'+ymd(new Date())+'" value="'+esc(S.saleDate||ymd(new Date()))+'" oninput="S.saleDate=this.value" onchange="drawCart()">'+((S.saleDate&&S.saleDate<ymd(new Date()))?'<div style="color:var(--wn);font-size:12.5px;margin-top:3px">⏪ Back-dated sale: it will be recorded on '+esc(S.saleDate)+'</div>':''):'')+'<label>Customer*</label><div class="combo"><input id="cin" autocomplete="off" placeholder="Type to search customer…" value="'+esc(S.custName||'')+'" oninput="custSearch(this.value)" onfocus="custSearch(this.value,1)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();pickFirst()}"><div class="cl" id="cdd" style="display:none"></div></div><div id="cok" style="font-size:12px;color:var(--ok);margin-top:3px">'+(S.cust?'✓ Customer selected':'')+'</div>'+
 '<div class="row"><div><label>Discount</label><input type="number" min="0" step="any" value="'+esc(S.dv)+'" oninput="S.dv=this.value;S.autoDv=false;updTotals()"></div><div><label>Type</label><select onchange="S.dt=this.value;updTotals()"><option value="percent"'+(S.dt==='percent'?' selected':'')+'>Percent</option><option value="amount"'+(S.dt!=='percent'?' selected':'')+'>Amount</option></select></div></div>'+(!isAdmin()&&String(S.settings.repMaxDiscount||'')!==''?'<div style="font-size:12.5px;color:var(--m);margin-top:4px">Highest discount without an admin: '+esc(S.settings.repMaxDiscount)+'%</div>':'')+(S.cart.length?'<div style="font-size:12.5px;color:var(--m);margin-top:4px">Discount applies to: <a href="#" onclick="nodAll(0);return false">all items</a> · <a href="#" onclick="nodAll(1);return false">no items</a> (then tick only the items that get it)</div>':'')+
 '<label>Payment method</label><div class="payseg">'+['Cash','Credit','Cheque'].map(m=>'<button type="button" data-m="'+m+'" class="'+(S.pay===m?'on':'')+'" onclick="setPay(\''+m+'\')">'+m+'</button>').join('')+'</div><div id="pe"></div><div id="tot"></div><button class="btn go" style="width:100%;margin-top:10px" onclick="checkout(this)"'+(S.cart.length||S.cartRet.length?'':' disabled')+'><span id="gol">Complete sale</span><span id="got"></span></button>';
 updTotals();payExtra()}
function updTotals(){
 const c=calc(),e=$('#tot');
 const gl=$('#gol'),gt=$('#got');if(gl){gl.textContent=c.refund>0?'Complete & give back':S.pay==='Credit'?'Complete credit sale':S.pay==='Cheque'?'Complete cheque sale':'Complete sale';gt.textContent=c.total>0?' · '+money(c.total):''} // the big button says what it does, with the amount
 if(e)e.innerHTML='<table><tr><td>Subtotal</td><td class="r">'+money(c.sub)+'</td></tr><tr><td>Discount'+(c.es<c.sub&&c.disc>0?' <small style="color:var(--m)">(on '+money(c.es)+' of items)</small>':'')+'</td><td class="r">-'+money(c.disc)+'</td></tr>'+(bool(S.settings.taxEnabled)?'<tr><td>Tax ('+esc(S.settings.taxRate)+'%)</td><td class="r">'+money(c.tax)+'</td></tr>':'')+(c.ded>0?'<tr><td>Returns deducted</td><td class="r">-'+money(c.ded)+'</td></tr>':'')+'<tr class="tt"><td><b>Total to pay</b></td><td class="r"><b>'+money(c.total)+'</b></td></tr>'+(c.refund>0?'<tr><td><b>Give back in cash</b></td><td class="r"><b style="color:var(--bd)">'+money(c.refund)+'</b></td></tr>':'')+'</table>'+(S.cartRet.some(r=>r.res==='Replacement given')?'<div style="font-size:12px;color:var(--m);margin-top:4px">Replacement items are given at no charge and recorded in today\'s sales.</div>':'');
 chqStat('pos');chgShow();const b=$('#cb');if(b)b.innerHTML='<span>Cart · '+S.cart.reduce((a,i)=>a+i.qty,0)+' item(s)'+(S.cartRet.length?' · '+S.cartRet.length+' return(s)':'')+'</span><span>'+money(c.total)+'</span>'}
function custSearch(q,keep){const el=$('#cdd');if(!el)return;
 if(!keep){if(S.cust){S.cprices={};if(S.autoDv){S.dv='';S.autoDv=false}}S.cust='';S.custName=q;const o=$('#cok');if(o)o.textContent=''}
 const k=String(q||'').toLowerCase(),L=S.customers.filter(c=>!k||[c.name,c.phone,c.route].some(x=>String(x||'').toLowerCase().indexOf(k)>-1)).sort((a,b)=>custTotal(b.id)-custTotal(a.id)||String(a.name).localeCompare(String(b.name))).slice(0,80);
 const t=String(q||'').trim(),exact=t&&S.customers.some(c=>String(c.name).trim().toLowerCase()===t.toLowerCase());
 el.innerHTML=L.map(c=>'<div onclick="pickCust(\''+esc(c.id)+'\')">'+esc(c.name)+(c.route?' <small style="color:var(--ok)">'+esc(c.route)+'</small>':'')+(c.phone?' <small style="color:var(--m)">'+esc(c.phone)+'</small>':'')+'</div>').join('')+(t&&!exact?'<div class="addnew" onclick="posAddCust()">➕ Add “'+esc(t)+'” as a new customer</div>':(L.length?'':'<div style="color:var(--m);cursor:default">Type a name to search.</div>'));el.style.display='block'}
function pickCust(id){const c=S.customers.find(x=>x.id===id);if(!c)return;S.cust=id;S.custName=c.name;$('#cin').value=c.name;$('#cdd').style.display='none';$('#cok').textContent='✓ Customer selected';loadCP(c)}
/* a customer that is not in the database: add him from the POS, then he is selected for this sale */
function posAddCust(){const nm=String(($('#cin')||{}).value||S.custName||'').trim();$('#cdd').style.display='none';
 modal('<h3>Add new customer</h3><form onsubmit="posSaveCust(event)"><label>Name*</label><input name="name" required value="'+esc(nm)+'"><label>Phone</label><input name="phone" type="tel" placeholder="e.g. 0771234567"><label>Address</label><input name="address"><label>Route</label><input name="route" list="rtl2" placeholder="e.g. Matara, Galle"><datalist id="rtl2">'+routeList().map(r=>'<option value="'+esc(r)+'">').join('')+'</datalist><label>Email</label><input name="email" type="email"><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save and use this customer</button><button class="btn alt" type="button" onclick="closeModal()">Cancel</button></div></form>')}
function posSaveCust(e){e.preventDefault();run(e.submitter,async()=>{const c=await api('saveCustomer',fd(e.target));S.customers.push(c);closeModal();pickCust(c.id);toast('Customer “'+c.name+'” added and selected','ok')})}
function pickFirst(){const d=$('#cdd div[onclick]');if(d)d.click()}
document.addEventListener('click',e=>{if(!(e.target.closest&&e.target.closest('.combo')))document.querySelectorAll('.cl').forEach(x=>x.style.display='none')});
/* cheque rows: one row per cheque, so a bill can be paid with several cheques. k = 'pos' (checkout) or 'se' (edit sale) */
const newChq=()=>({amount:'',date:''}),chqArr=k=>k==='se'?S.se.chqs:S.chqs,chqTotal=k=>k==='se'?seCalc().total:calc().total;
function chqEd(k){const C=chqArr(k);if(k==='se'&&S.se.chqLock)return'<div style="color:var(--wn);font-size:13px;margin:6px 0">Some cheques of this bill were already received (or rejected), so they cannot be changed here. (Undo that in Cheques &amp; Credits first.)</div>'+table(['Amount','Banking date'],C.map(c=>[money(c.amount),esc(c.date)]));
 if(!C.length)C.push(newChq());
 return '<label>Cheque'+(C.length>1?'s':'')+' <small style="color:var(--m)">(if the customer splits the bill, add one row per cheque)</small></label>'+C.map((c,i)=>'<div class="card" style="padding:8px;margin:6px 0"><div class="row"><div><label>Amount'+(C.length>1?'*':'')+'</label><input type="number" min="0" step="any" placeholder="'+(C.length>1?'Amount':'Full bill')+'" value="'+esc(c.amount)+'" oninput="chqSet(\''+k+'\','+i+',\'amount\',this.value)"></div><div><label>Banking date*</label><input type="date" value="'+esc(c.date)+'" oninput="chqSet(\''+k+'\','+i+',\'date\',this.value)"></div>'+(C.length>1?'<button class="btn red" style="flex:none;align-self:end" onclick="chqRm(\''+k+'\','+i+')" aria-label="Remove cheque">✕</button>':'')+'</div></div>').join('')+'<div id="cqs_'+k+'" style="font-size:13px;margin:4px 0"></div><button class="btn alt" onclick="chqAdd(\''+k+'\')">+ Add another cheque</button>'}
function drawChq(k){const e=$('#cq_'+k);if(e){e.innerHTML=chqEd(k);chqStat(k)}}
function chqSet(k,i,f,v){chqArr(k)[i][f]=v;if(f==='amount')chqStat(k)}
function chqRm(k,i){chqArr(k).splice(i,1);drawChq(k)}
function chqAdd(k){const C=chqArr(k),n=newChq();if(C.length&&C.every(c=>c.amount!==''&&Number(c.amount)>0)){const left=Math.round((chqTotal(k)-C.reduce((a,c)=>a+Number(c.amount),0))*100)/100;if(left>0)n.amount=String(left)}if(C.length&&C[C.length-1].date)n.date=C[C.length-1].date;C.push(n);drawChq(k)}
function chqStat(k){const e=$('#cqs_'+k);if(!e)return;const C=chqArr(k);if(C.length<2){e.innerHTML='';return}const t=chqTotal(k),sm=Math.round(C.reduce((a,c)=>a+(Number(c.amount)||0),0)*100)/100,d=Math.round((t-sm)*100)/100;
 e.innerHTML=Math.abs(d)<=0.01?'<span style="color:var(--ok)">✓ The cheques add up to '+money(t)+'</span>':'<span style="color:var(--bd)">Cheques total '+money(sm)+' of '+money(t)+' · '+(d>0?'still to add '+money(d):'too much by '+money(-d))+'</span>'}
function chqCollect(k,total){const C=chqArr(k);if(!C.length)throw new Error('Enter the cheque details.');let sm=0;
 const out=C.map((c,i)=>{const a=(c.amount===''&&C.length===1)?total:Number(c.amount);if(!(a>0))throw new Error('Enter the amount for cheque '+(i+1)+'.');if(!c.date)throw new Error(C.length>1?'Enter the banking date for cheque '+(i+1)+'.':'Enter the banking date for the cheque.');sm+=a;return{amount:Math.round(a*100)/100,date:c.date}});
 if(Math.abs(sm-total)>0.01)throw new Error('The cheque amounts ('+money(sm)+') must add up to the bill total ('+money(total)+').');return out}
function setPay(m){S.pay=m;document.querySelectorAll('.payseg button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));payExtra();updTotals()}
function payExtra(){const e=$('#pe');if(!e)return;
 if(S.pay==='Cheque'){e.innerHTML='<div id="cq_pos">'+chqEd('pos')+'</div>';chqStat('pos')}
 else if(S.pay==='Credit'){if(!S.payDate)S.payDate=plusDays(30);e.innerHTML='<label>Due date* <small style="color:var(--m)">(30 days from today, change it if needed)</small></label><input type="date" value="'+esc(S.payDate)+'" oninput="S.payDate=this.value">'}
 else e.innerHTML=''}
function chgShow(){const el=$('#chg');if(!el)return;if(S.cashGiven===''||S.cashGiven==null){el.innerHTML='';return}
 const ch=Math.round(((Number(S.cashGiven)||0)-calc().total)*100)/100;
 el.innerHTML=ch>=0?'<div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--okb);color:var(--ok);font-size:18px">Change to give: <b>'+money(ch)+'</b></div>':'<div style="margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--bdb);color:var(--bd)">Short by <b>'+money(-ch)+'</b></div>'}
function checkout(btn){run(btn,async()=>{
 if(!S.cart.length&&!S.cartRet.length)throw new Error('Cart is empty.');
 if(!S.cust)throw new Error('Please select a customer: type a name and pick it from the list.');
 const c0=calc(),cr=(S.pay==='Cheque'||S.pay==='Credit')&&c0.total>0,pay=S.pay,pd=S.payDate;
 let chqs=null;if(cr&&pay==='Cheque')chqs=chqCollect('pos',c0.total);else if(cr&&!pd)throw new Error('Enter the due date for the credit.');
 const cu=S.customers.find(c=>c.id===S.cust),cgv=pay==='Cash'?(Number(S.cashGiven)||0):0;
 if(!isAdmin()&&String(S.settings.repMaxDiscount||'')!==''){const mx=Number(S.settings.repMaxDiscount);if(mx>=0&&c0.disc>Math.round(c0.es*mx)/100+0.009)throw new Error('A discount above '+mx+'% needs an admin.')}
 if(cgv>0&&cgv<c0.total)throw new Error('Cash received is less than the total ('+money(c0.total)+').');
 const payload={date:isAdmin()&&S.saleDate?S.saleDate:'',items:S.cart.map(i=>({productId:i.id,quantity:i.qty,noDiscount:!!i.nod})),returns:S.cartRet.map(r=>({productId:r.id,quantity:r.qty,resolution:r.res,condition:r.cond,value:r.res==='Cash deducted'?r.value:0,reason:r.reason})),customerId:S.cust,discountType:S.dt,discountValue:Number(S.dv)||0,paymentMethod:pay,clientRef:S.saleRef||(S.saleRef=offUid())};
 let sale,off=false;
 try{sale=await api('createSale',payload)}catch(e){if(!S.offline)throw e;sale=offSale(payload,{calc:c0,cu,cr,pay,pd,chqs});off=true} /* no internet: kept on this device and sent later (offline.js) */
 let pe='';
 if(cr&&!off){try{await api('savePayment',{type:pay,invoiceId:sale.invoiceId,saleId:sale.id||'',customerId:S.cust,customerName:cu?cu.name:S.custName,amount:sale.total,date:pay==='Cheque'?chqs[0].date:pd,cheques:pay==='Cheque'?(chqs.length===1?[Object.assign({},chqs[0],{amount:sale.total})]:chqs):undefined});updDue()}catch(e){pe=e.message}}
if(S.fromQuote&&!off){api('setQuoteStatus',{id:S.fromQuote,status:'Billed',saleId:sale.invoiceId||sale.id||''}).catch(()=>{})}S.fromQuote=null;S.saleRef=null;S.cashGiven='';S.saleDate='';S.pcache=null;S.ccache=null;S.cprices={};S.autoDv=false;S.cartRet=[];S.cart=[];S.dv='';S.dt='percent';S.cust='';S.custName='';S.payDate='';S.chqs=[];S.pay='Cash';await refreshProducts();toast(off?'No internet: sale '+sale.invoiceId+' saved on this device. It is sent when the internet is back.':'Sale '+sale.invoiceId+' completed','ok');
 if(sale.refund>0)toast('Give the customer '+money(sale.refund)+' back in cash','ok');
 if(pe)toast('Sale saved, but the '+pay.toLowerCase()+' record failed: '+pe,'err');
 if(cgv>0){sale.cashGiven=cgv;sale.change=Math.round((cgv-sale.total)*100)/100;toast('Change to give: '+money(sale.change),'ok')}
 vPos();showReceipt(sale)})}

/* ---- POS: customer returns are added to the cart and handled in the same bill ---- */
function retCartHTML(){const L=S.cartRet||[];if(!L.length)return'';
 return '<h4 style="margin:12px 0 0">↩ Returned items</h4><div class="cl2">'+L.map((r,i)=>{const p=S.products.find(x=>x.id===r.id)||{};return '<div class="ci"><div class="cn"><b>'+esc(p.name)+'</b><small>'+(r.cond==='Good'?'Good, back to stock':'Faulty, send to company')+(r.reason?' · '+esc(r.reason):'')+'</small></div><div class="cq2">× '+r.qty+'</div><div class="ct">'+(r.res==='Cash deducted'?'<span style="color:var(--ok)">−'+money(r.qty*r.value)+'</span><small style="display:block;font-weight:400;color:var(--m)">cash deducted</small>':'Item given<small style="display:block;font-weight:400;color:var(--m)">no charge</small>')+'</div><button class="btn red cx" onclick="retRm('+i+')" aria-label="Remove">✕</button></div>'}).join('')+'</div>'}
function cartW(){const v=Number(ls.get('cartW','390'));return Math.min(760,Math.max(300,v||390))}
function setCartW(w){w=Math.round(Math.min(760,Math.max(300,w)));ls.set('cartW',String(w));const q=$('#pos');if(q)q.style.setProperty('--cw',w+'px')}
function cartWider(){const w=cartW();setCartW(w<470?560:w<640?720:390)}
function rszStart(e){const now=Date.now();if(now-(S.rszT||0)<400){S.rszT=0;setCartW(390);return}S.rszT=now;const q=$('#pos'),h=$('#rsz');if(!q||!h)return;h.classList.add('on');document.body.style.userSelect='none';
 const mv=ev=>{setCartW(q.getBoundingClientRect().right-ev.clientX-4)},up=()=>{h.classList.remove('on');document.body.style.userSelect='';document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up)};
 document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up)}
function retRm(i){S.cartRet.splice(i,1);drawCart()}
function retAddForm(){S.raid='';
 modal('<h3>Customer return</h3><p style="color:var(--m);font-size:13px;margin:0">The customer does not have to have bought the item from us before. Answer the questions and the return is added to this cart.</p><label>Item returned*</label><div class="combo"><input id="rai" autocomplete="off" placeholder="Search product…" oninput="S.raid=\'\';prodCombo(this.value,\'rad\',\'retAddPick\')" onfocus="prodCombo(this.value,\'rad\',\'retAddPick\')"><div class="cl" id="rad" style="display:none"></div></div><div id="ran" style="font-size:12px;color:var(--m);margin-top:3px"></div><div class="row"><div><label>Quantity*</label><input id="raq" type="number" min="1" step="any" value="1"></div><div><label>Condition of the item*</label><select id="rac"><option value="Faulty">Faulty / damaged (send to company)</option><option value="Good">Good (put back in stock)</option></select></div></div><label>Reason / note</label><input id="rar" placeholder="e.g. not working, burnt, wrong size"><label>What do we give the customer?*</label><select id="ras" onchange="retResToggle()"><option value="Replacement given">Give our good item in place (item given)</option><option value="Cash deducted">Deduct the value from the bill (cash deducted)</option></select><div id="rav" style="display:none"><label>Value per item to deduct*</label><input id="rav1" type="number" min="0" step="any"></div><div class="row" style="margin-top:12px"><button class="btn" onclick="retAddSave()">Add to cart</button><button class="btn alt" onclick="closeModal()">Cancel</button></div>')}
function retResToggle(){$('#rav').style.display=$('#ras').value==='Cash deducted'?'':'none'}
function retAddPick(id){const p=S.products.find(x=>x.id===id);if(!p)return;S.raid=id;$('#rai').value=p.name;$('#rad').style.display='none';$('#ran').textContent='Selling price '+money(effPrice(p))+' · in stock '+p.stock;$('#rav1').value=effPrice(p)}
function retAddSave(){if(!S.raid){toast('Pick the item from the list.','err');return}
 const p=S.products.find(x=>x.id===S.raid),q=Number($('#raq').value),res=$('#ras').value,cond=$('#rac').value,val=Number($('#rav1').value);
 if(!(q>0)){toast('Enter the quantity.','err');return}
 if(res==='Cash deducted'&&!(val>0)){toast('Enter the value to deduct.','err');return}
 if(res==='Replacement given'){const inCart=S.cart.filter(x=>x.id===p.id).reduce((a,x)=>a+x.qty,0)+S.cartRet.filter(x=>x.id===p.id&&x.res==='Replacement given').reduce((a,x)=>a+x.qty,0);
  if(q+inCart>Number(p.stock)+(cond==='Good'?q:0)){toast('Not enough stock of '+p.name+' to give a replacement (in stock: '+p.stock+').','err');return}}
 S.cartRet.push({id:p.id,qty:q,cond,res,value:res==='Cash deducted'?val:0,reason:$('#rar').value.trim()});closeModal();if($('#rtl')){retFormReset();drawRetMode()}else{drawCart();const cp=$('#cp');if(cp)cp.classList.add('open')}}
function posRetList(){run(null,async()=>{const L=await api('getReturns',{});
 modal('<h3>Customer returns</h3><p style="color:var(--m);font-size:13px;margin:0">With us = waiting to be sent to the company. Sent = at the company. Credited = the company gave the items back or a credit note.</p>'+(L.length?table(['Date','Customer','Item','Qty','What we gave','Status'],L.slice(0,80).map(r=>[esc(r.date),esc(r.customerName||'-'),esc(r.productName),r.quantity,esc(r.resolution||(bool(r.replaced)?'Replacement given':'-'))+(r.resolution==='Cash deducted'?'<br><small>−'+money(r.quantity*r.value)+'</small>':''),'<span class="badge '+(r.status==='Credited'||r.status==='Restocked'?'':'warn')+'">'+esc(r.status)+'</span>'+(r.status==='Credited'?'<br><small>'+(r.creditType==='Free items'?'items given back':'credit note')+'</small>':'')])):'<div class="empty">No returns yet.</div>')+'<div style="margin-top:12px"><button class="btn alt" onclick="closeModal()">Close</button></div>')})}


/* ---- POS modes: Day sale (default) / Return / Credit payment ---- */
function posModeSel(){return '<select id="pmode" style="flex:none;width:auto;font-weight:600" aria-label="POS mode" onchange="posMode(this.value)"><option value="sale">Day sale</option><option value="return">Return</option><option value="credit">Credit payment</option>'+(isAdmin()?'<option value="reject">Rejected cheque</option>':'')+'</select>'}
function posMode(m){S.pmode=m;vPos()}
function vPos(){S.pmode=S.pmode||'sale';if(S.pmode==='reject'&&!isAdmin())S.pmode='sale';return S.pmode==='return'?vPosReturn():S.pmode==='credit'?vPosCredit():S.pmode==='reject'?vPosReject():vPosSale()}
/* Rejected cheque mode: pick the customer, pick the cheque the bank sent back, and it is owed again (red in Cheques & Credits) */
async function vPosReject(){S.rj=S.rj||{cid:'',name:'',cheques:[]};
 $('#app').innerHTML='<div class="row" style="align-items:end">'+posModeSel()+'<div style="flex:1;color:var(--m);font-size:13px;padding-bottom:8px">A customer\'s cheque was rejected (bounced) by the bank.</div>'+(isAdmin()?'<button class="btn alt" style="flex:none" onclick="oldBillForm(S.rj.cid)">＋ Cheque that is not in the system</button>':'')+'</div><div class="card" style="margin-top:8px"><label>Customer*</label><div class="combo"><input id="rjin" autocomplete="off" placeholder="Type customer name or route…" value="'+esc(S.rj.name)+'" oninput="rjSearch(this.value)" onfocus="rjSearch(this.value,1)"><div class="cl" id="rjdd" style="display:none"></div></div></div><div id="rjb" style="margin-top:10px"></div>';
 $('#pmode').value='reject';
 if(S.rj.cid)await loadRJ();else $('#rjb').innerHTML='<div class="card empty">Pick the customer to see their cheques.</div>'}
function rjSearch(q,keep){const c=S.rj,el=$('#rjdd');if(!keep){c.cid='';c.name=q;c.cheques=[]}
 const k=String(q||'').toLowerCase(),L=S.customers.filter(x=>!k||[x.name,x.phone,x.route].some(v=>String(v||'').toLowerCase().indexOf(k)>-1)).sort((a,b)=>custTotal(b.id)-custTotal(a.id)||String(a.name).localeCompare(String(b.name))).slice(0,80);
 el.innerHTML=L.length?L.map(x=>'<div onclick="rjPick(\''+esc(x.id)+'\')">'+esc(x.name)+(x.route?' <small style="color:var(--ok)">'+esc(x.route)+'</small>':'')+'</div>').join(''):'<div style="color:var(--m);cursor:default">No match.</div>';el.style.display='block'}
function rjPick(id){const x=S.customers.find(z=>z.id===id);if(!x)return;S.rj.cid=id;S.rj.name=x.name;$('#rjin').value=x.name;$('#rjdd').style.display='none';loadRJ()}
async function loadRJ(){try{S.rj.cheques=(await api('getPayments',{customerId:S.rj.cid})).filter(x=>x.type==='Cheque');drawRJ()}catch(e){toast(e.message,'err')}}
function drawRJ(){const c=S.rj,L=c.cheques||[],ok=L.filter(x=>!x.rejected).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,30),rj=L.filter(x=>x.status==='Rejected');S.payOpen=S.payOpen||{};
 if(!$('#rjb'))return;
 $('#rjb').innerHTML=(rj.length?'<h4 style="margin:6px 0;color:var(--bd)">🚫 Rejected cheques still owed by '+esc(c.name)+' ('+rj.length+')</h4>'+rj.map(payCard).join(''):'')+'<h4 style="margin:14px 0 6px">Which cheque was rejected?</h4>'+(ok.length?'<div class="card">'+table(['Bill','Banking date','Amount','Status',''],ok.map(x=>[esc(x.invoiceId)+(x.note?' <small style="color:var(--m)">'+esc(x.note)+'</small>':''),esc(x.date),'<b>'+money(x.amount)+'</b>',x.status==='Paid'?'<span class="badge">Banked</span>':'<span class="badge warn">Not banked yet</span>','<button class="btn red" onclick="rejModal(\''+esc(x.id)+'\')">🚫 Rejected</button>']))+'</div>':'<div class="card empty">'+esc(c.name)+' has no cheques that can be marked as rejected.</div>');
 rj.forEach(x=>{if(S.payOpen[x.id])loadRcpts(x.id,'pr')})}
/* Return mode */
function retPayload(){return S.cartRet.map(r=>({productId:r.id,quantity:r.qty,resolution:r.res,condition:r.cond,value:r.res==='Cash deducted'?r.value:0,reason:r.reason}))}
function retFormHTML(){return '<label>Item returned*</label><div class="combo"><input id="rai" autocomplete="off" placeholder="Search product…" oninput="S.raid=\'\';prodCombo(this.value,\'rad\',\'retAddPick\')" onfocus="prodCombo(this.value,\'rad\',\'retAddPick\')"><div class="cl" id="rad" style="display:none"></div></div><div id="ran" style="font-size:12px;color:var(--m);margin-top:3px"></div><div class="row"><div><label>Quantity*</label><input id="raq" type="number" min="1" step="any" value="1"></div><div><label>Condition of the item*</label><select id="rac"><option value="Faulty">Faulty / damaged (send to company)</option><option value="Good">Good (put back in stock)</option></select></div></div><label>Reason / note</label><input id="rar" placeholder="e.g. not working, burnt, wrong size"><label>What do we give the customer?*</label><select id="ras" onchange="retResToggle()"><option value="Replacement given">Give our good item in place (item given)</option><option value="Cash deducted">Deduct the value from the bill (cash deducted)</option></select><div id="rav" style="display:none"><label>Value per item to deduct*</label><input id="rav1" type="number" min="0" step="any"></div>'}
function retFormReset(){S.raid='';['rai','rar'].forEach(i=>{const e=$('#'+i);if(e)e.value=''});if($('#raq'))$('#raq').value=1;if($('#ras'))$('#ras').value='Replacement given';if($('#rac'))$('#rac').value='Faulty';if($('#rav1'))$('#rav1').value='';if($('#ran'))$('#ran').textContent='';retResToggle()}
function vPosReturn(){const ad=isAdmin();
 $('#app').innerHTML='<div class="row" style="align-items:end">'+posModeSel()+'<div style="flex:1;color:var(--m);font-size:13px;padding-bottom:8px">Customer returns. The customer does not need to have bought the item from us.</div></div>'+
 '<div class="card" style="margin-top:8px"><label>Customer*</label><div class="combo"><input id="cin" autocomplete="off" placeholder="Type to search customer…" value="'+esc(S.custName||'')+'" oninput="custSearch(this.value)" onfocus="custSearch(this.value,1)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();pickFirst()}"><div class="cl" id="cdd" style="display:none"></div></div><div id="cok" style="font-size:12px;color:var(--ok);margin-top:3px">'+(S.cust?'✓ Customer selected':'')+'</div>'+(ad?'<label>Date <small style="color:var(--m)">(pick an earlier day for a missed return)</small></label><input type="date" max="'+ymd(new Date())+'" value="'+esc(S.saleDate||ymd(new Date()))+'" oninput="S.saleDate=this.value">':'')+'</div>'+
 '<div class="card" style="margin-top:10px"><h3 style="margin:0 0 6px">Item returned</h3>'+retFormHTML()+'<div class="row" style="margin-top:10px"><button class="btn" onclick="retAddSave()">Add this return</button></div></div>'+
 '<div class="card" style="margin-top:10px"><h3 style="margin:0">Returns in this bill</h3><div id="rtl"></div><div id="rtt" style="margin-top:8px"></div><div class="row" style="margin-top:10px"><button class="btn" id="rtb" onclick="retDone(this)">Complete return</button><button class="btn alt" onclick="S.cartRet=[];drawRetMode()">Clear</button></div></div>'+
 '<div class="card" style="margin-top:10px"><h3 style="margin:0">Recent returns</h3><p style="color:var(--m);font-size:12.5px;margin:2px 0 6px">With us = waiting to be sent to the company. Sent = at the company. Credited = the company gave the items back or a credit note.</p><div id="rrl">'+skel('rows',3)+'</div></div>';
 $('#pmode').value='return';drawRetMode();loadRecentReturns()}
function drawRetMode(){const L=S.cartRet||[];if(!$('#rtl'))return;
 $('#rtl').innerHTML=L.length?retCartHTML():'<div class="empty">No returned items yet. Add the first one above.</div>';
 const ded=Math.round(L.reduce((a,r)=>a+(r.res==='Cash deducted'?r.qty*r.value:0),0)*100)/100,rp=L.filter(r=>r.res==='Replacement given').reduce((a,r)=>a+r.qty,0);
 $('#rtt').innerHTML=L.length?'<table style="max-width:340px;margin-left:auto">'+(rp?'<tr><td>Replacement items to give</td><td class="r"><b>'+rp+'</b></td></tr>':'')+(ded?'<tr><td><b>Cash to give back</b></td><td class="r"><b style="color:var(--bd)">'+money(ded)+'</b></td></tr>':'')+'</table>':'';
 const b=$('#rtb');if(b)b.disabled=!L.length}
function retDone(b){run(b,async()=>{if(!S.cust)throw new Error('Pick the customer first.');if(!S.cartRet.length)throw new Error('Add at least one returned item.');
 if(S.cart.length)throw new Error('Your Day sale cart still has items. Finish or clear that sale first, or complete both together in Day sale.');
 const sale=await api('createSale',{date:isAdmin()&&S.saleDate?S.saleDate:'',items:[],returns:retPayload(),customerId:S.cust,paymentMethod:'Cash',discountType:'amount',discountValue:0});
 S.cartRet=[];S.saleDate='';S.pcache=null;S.ccache=null;await refreshProducts();toast('Return recorded'+(sale.refund>0?'. Give the customer '+money(sale.refund)+' in cash':''),'ok');vPosReturn();showReceipt(sale)})}
function loadRecentReturns(){api('getReturns',{}).then(L=>{const e=$('#rrl');if(!e)return;e.innerHTML=L.length?table(['Date','Customer','Item','Qty','What we gave','Status'],L.slice(0,15).map(r=>[esc(r.date),esc(r.customerName||'-'),esc(r.productName),r.quantity,esc(r.resolution||(bool(r.replaced)?'Replacement given':'-'))+(r.resolution==='Cash deducted'?'<br><small>−'+money(r.quantity*r.value)+'</small>':''),'<span class="badge '+(r.status==='Credited'||r.status==='Restocked'?'':'warn')+'">'+esc(r.status)+'</span>'+(r.status==='Credited'?'<br><small>'+(r.creditType==='Free items'?'items given back':'credit note')+'</small>':'')])):'<div class="empty">No returns yet.</div>'}).catch(()=>{})}
/* Credit payment mode (collections) */
async function vPosCredit(){const ad=isAdmin();S.cc=S.cc||{cid:'',name:'',bills:[],sel:''};
 $('#app').innerHTML='<div class="row" style="align-items:end">'+posModeSel()+'<div style="flex:1;color:var(--m);font-size:13px;padding-bottom:8px">Customer paying a past credit bill.</div>'+(ad?'<button class="btn alt" style="flex:none" onclick="oldBillForm(S.cc.cid)">＋ Add missed credit bill / cheque</button>':'')+'</div><div class="card" style="margin-top:8px"><label>Customer*</label><div class="combo"><input id="ccin" autocomplete="off" placeholder="Type customer name or route…" value="'+esc(S.cc.name)+'" oninput="ccSearch(this.value)" onfocus="ccSearch(this.value,1)"><div class="cl" id="ccdd" style="display:none"></div></div></div><div id="ccb" style="margin-top:10px"></div><div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">Received today</h3><div id="cct">'+skel('rows',2)+'</div></div>';
 $('#pmode').value='credit';
 if(S.cc.cid)await loadCC();else $('#ccb').innerHTML='<div class="card empty">Pick a customer to see the credit bills they owe.</div>';
 loadToday()}
function ccSearch(q,keep){const c=S.cc,el=$('#ccdd');if(!keep){c.cid='';c.name=q;c.bills=[];c.sel=''}
 const k=String(q||'').toLowerCase(),L=S.customers.filter(x=>!k||[x.name,x.phone,x.route].some(v=>String(v||'').toLowerCase().indexOf(k)>-1)).sort((a,b)=>custTotal(b.id)-custTotal(a.id)||String(a.name).localeCompare(String(b.name))).slice(0,80);
 el.innerHTML=L.length?L.map(x=>'<div onclick="ccPick(\''+esc(x.id)+'\')">'+esc(x.name)+(x.route?' <small style="color:var(--ok)">'+esc(x.route)+'</small>':'')+'</div>').join(''):'<div style="color:var(--m);cursor:default">No match.</div>';el.style.display='block'}
function ccPick(id){const x=S.customers.find(z=>z.id===id);if(!x)return;S.cc.cid=id;S.cc.name=x.name;S.cc.sel='';$('#ccin').value=x.name;$('#ccdd').style.display='none';loadCC()}
async function loadCC(){try{S.cc.bills=await api('getPayments',{customerId:S.cc.cid});drawCC()}catch(e){toast(e.message,'err')}}
function drawCC(){const c=S.cc,t=ymd(new Date()),all=c.bills||[],out=all.filter(x=>x.status!=='Paid').sort((a,b)=>String(a.billDate).localeCompare(String(b.billDate))||String(a.date).localeCompare(String(b.date)));
 const cred=out.filter(x=>x.type==='Credit'||x.status==='Rejected').sort((a,b)=>(a.status==='Rejected'?0:1)-(b.status==='Rejected'?0:1)),chq=out.filter(x=>x.type==='Cheque'&&x.status!=='Rejected'),sum=a=>Math.round(a.reduce((q,x)=>q+x.remaining,0)*100)/100,owed=sum(cred),over=sum(cred.filter(x=>x.date<t)),paid=all.filter(x=>x.status==='Paid').sort((a,b)=>String(b.paidDate).localeCompare(String(a.paidDate))).slice(0,10);
 if(c.sel&&!cred.find(x=>x.id===c.sel))c.sel='';S.payOpen=S.payOpen||{};
 if(!$('#ccb'))return;
 $('#ccb').innerHTML='<div class="kpis">'+kpi('g3','📒',money(owed),'Owed: credit bills + rejected cheques ('+cred.length+')')+kpi('g5','🚨',money(over),'Overdue')+kpi('g1','🧾',money(sum(chq)),'Cheques not yet banked ('+chq.length+')')+'</div>'+
 (cred.length?'<div class="card" style="margin-top:10px"><h3 style="margin:0 0 6px">Receive payment</h3><label>Pay which bill?</label><select id="ccs" onchange="ccSel(this.value)"><option value="">Oldest bills first (automatic)</option>'+cred.map(x=>'<option value="'+esc(x.id)+'"'+(c.sel===x.id?' selected':'')+'>'+(x.status==='Rejected'?'🚫 REJECTED CHEQUE · ':'')+esc(x.invoiceId)+' · bill '+esc(x.billDate)+' · owes '+money(x.remaining)+'</option>').join('')+'</select><div class="row"><div><label>Amount*</label><input id="cca" type="number" min="0" step="any" value="'+(c.sel?cred.find(x=>x.id===c.sel).remaining:owed)+'"></div><div><label>Paid by</label><select id="ccm" onchange="ccMeth()"><option>Cash</option><option>Cheque</option><option>Bank Transfer</option></select></div>'+(isAdmin()?'<div><label>Date</label><input id="ccd" type="date" max="'+t+'" value="'+t+'"></div>':'')+'</div><div id="ccx"></div><label>Note</label><input id="ccn" placeholder="optional"><div class="row" style="margin-top:12px"><button class="btn" onclick="ccReceive(this)">Receive payment</button></div></div>':'<div class="card empty" style="margin-top:10px">This customer owes nothing on credit bills.</div>')+
 (cred.length?'<h4 style="margin:14px 0 0">Still owed (rejected cheques first, then credit bills oldest first)</h4>'+cred.map(payCard).join(''):'')+(chq.length?'<h4 style="margin:14px 0 0">Cheques not yet banked</h4>'+chq.map(payCard).join(''):'')+(paid.length?'<h4 style="margin:14px 0 0">Paid bills</h4>'+paid.map(payCard).join(''):'');
 cred.concat(chq,paid).forEach(x=>{if(S.payOpen[x.id])loadRcpts(x.id,'pr')})}
function ccSel(id){S.cc.sel=id;const c=S.cc,cred=c.bills.filter(x=>x.status!=='Paid'&&(x.type==='Credit'||x.status==='Rejected')),b=cred.find(x=>x.id===id),a=b?b.remaining:Math.round(cred.reduce((q,x)=>q+x.remaining,0)*100)/100;if($('#cca'))$('#cca').value=a}
function ccMeth(){$('#ccx').innerHTML=$('#ccm').value==='Cheque'?chqDateBox('ccqd'):''} // not 'ccb': that is the id of the whole credit-payment area
function ccReceive(b){run(b,async()=>{const c=S.cc,a=Number($('#cca').value);if(!(a>0))throw new Error('Enter the amount.');
 const owed=Math.round(c.bills.filter(x=>x.status!=='Paid'&&(x.type==='Credit'||x.status==='Rejected')).reduce((q,x)=>q+x.remaining,0)*100)/100;
 const r=await api('receiveCollection',{paymentId:c.sel,customerId:c.cid,amount:a,method:$('#ccm').value,chequeDate:$('#ccqd')?$('#ccqd').value:'',date:$('#ccd')?$('#ccd').value:'',note:$('#ccn').value});
 c.sel='';updDue();await loadCC();loadToday();payReceipt(r,Math.round((owed-a)*100)/100,'Total still owed by this customer')})}
async function loadToday(){try{const t=ymd(new Date()),L=await api('getReceipts',{from:t,to:t}),e=$('#cct');if(!e)return;const by={};L.forEach(r=>{by[r.method]=(by[r.method]||0)+r.amount});
 e.innerHTML=L.length?table(['Customer','Bill','Paid by','Amount'],L.map(r=>[esc(r.customerName),esc(r.invoiceId),esc(r.method),'<b>'+money(r.amount)+'</b>']))+'<div style="margin-top:6px;font-size:13px;color:var(--m)">'+Object.keys(by).map(k=>esc(k)+': <b>'+money(by[k])+'</b>').join(' · ')+'</div>':'<div style="color:var(--m)">Nothing received yet today.</div>'}catch(e){}}

/* ---- hold / park a bill on this device, serve the next customer, come back to it ---- */
const heldGet=()=>(typeof lsJ!=='undefined'?lsJ.get('pos_held',[]):[]);
const heldSet=L=>{if(typeof lsJ!=='undefined')lsJ.set('pos_held',L)};
function holdBill(){if(!S.cart.length&&!S.cartRet.length)return toast('The cart is empty.','err');
 const L=heldGet();L.push({id:offUid(),at:new Date().toISOString(),by:S.user&&S.user.username,cust:S.cust,custName:S.custName,cart:S.cart,cartRet:S.cartRet,dv:S.dv,dt:S.dt,nod:null,pay:S.pay,payDate:S.payDate,cprices:S.cprices,total:calc().total});heldSet(L);
 cartReset();toast('Bill put aside. Open it again from 📋 Held.','ok')}
function heldList(){const L=heldGet();
 modal('<h3>📋 Bills put aside</h3>'+(L.length?table(['Time','Customer','Items','Total','By',''],L.map(h=>[esc(fmtDT(h.at)),esc(h.custName||'(no customer yet)'),h.cart.reduce((a,i)=>a+i.qty,0),money(h.total),esc(h.by||''),'<button class="btn" onclick="heldResume(\''+h.id+'\')">Open</button> <button class="btn red" onclick="heldDrop(\''+h.id+'\')">✕</button>'])):'<div class="empty">No bills put aside.</div>')+'<div class="row" style="margin-top:10px"><button class="btn alt" onclick="closeModal()">Close</button></div>')}
async function heldResume(id){const L=heldGet(),h=L.find(x=>x.id===id);if(!h)return;
 if(S.cart.length||S.cartRet.length){if(!await askOk('The current bill will be put aside first. Continue?'))return;holdBill()}
 const R=heldGet().filter(x=>x.id!==id);heldSet(R);
 Object.assign(S,{saleRef:null,cashGiven:'',cust:h.cust,custName:h.custName,cart:h.cart||[],cartRet:h.cartRet||[],dv:h.dv,dt:h.dt,pay:h.pay||'Cash',payDate:h.payDate||'',cprices:h.cprices||{},chqs:[]});
 closeModal();drawCart();if($('#pg'))drawGrid();toast('Bill opened again.','ok')}
async function heldDrop(id){if(!await askOk('Delete this bill that was put aside?'))return;heldSet(heldGet().filter(x=>x.id!==id));closeModal();drawCart();heldList()}

/* ---- favourite items: one-tap buttons for the 12 best sellers of the last 30 days ---- */
async function drawFavs(){const el=$('#favs');if(!el)return;let d={};try{d=await lowSales()}catch(e){}
 const T=S.products.filter(p=>d[p.id]&&d[p.id].qty>0).sort((a,b)=>d[b.id].qty-d[a.id].qty).slice(0,12);
 if(!$('#favs'))return;el.innerHTML=T.length?'<span style="font-size:12.5px;color:var(--m);align-self:center;margin-right:4px">Best sellers:</span>'+T.map(p=>'<button class="chip" style="--h:45" onclick="addCart(\''+esc(p.id)+'\');drawGrid()" title="Add 1 to the cart">'+esc(p.name)+'</button>').join(''):''}

/* ---- shift start: the cashier / rep enters the opening cash once a day ---- */
async function shiftCheck(){if(isAdmin())return;const t=ymd(new Date());if(S.shiftDate===t)return;
 const r=await api('getShift',{}).catch(()=>null);if(!r)return;if(r.mine){S.shiftDate=t;return}
 if(document.getElementById('modal'))return;
 modal('<h3>☀️ Start your shift</h3><p>Count the cash in the drawer before the first sale. The end-of-day closing starts from this amount.</p><label>Opening cash in the drawer*</label><input id="sof" type="number" min="0" step="any" placeholder="e.g. 2000" onkeydown="if(event.key===\'Enter\')shiftOpen()"><div class="row" style="margin-top:12px"><button class="btn" onclick="shiftOpen(this)">Start shift</button></div>');
 setTimeout(()=>{const i=$('#sof');if(i)i.focus()},50)}
function shiftOpen(b){run(b,async()=>{const v=$('#sof').value;if(v==='')throw new Error('Enter the opening cash (0 if the drawer is empty).');
 await api('openShift',{openingFloat:Number(v)});S.shiftDate=ymd(new Date());closeModal();toast('Shift started with '+money(Number(v))+' in the drawer.','ok')})}

/* ---- faster billing: keyboard ----
   /  or F2  search products     ↑ ↓  pick a product     Enter  add it (exact SKU wins)
   F4  customer     F8  hold bill     F9 or Ctrl+Enter  complete sale     Esc  clear search */
const KB=[['/','Search'],['↑↓','Pick'],['Enter','Add'],['F4','Customer'],['F8','Hold'],['F9','Complete sale']];
function kbHint(){return KB.map(k=>'<span><kbd>'+k[0]+'</kbd> '+k[1]+'</span>').join('')}
function psKey(e){const el=e.target,q=el.value.trim().toLowerCase(),L=S.pgList||[];
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!q||!L.length)return;e.preventDefault();S.pgSel=Math.min(L.length-1,Math.max(0,(S.pgSel||0)+(e.key==='ArrowDown'?1:-1)));drawGrid();const c=document.querySelector('#pg .prod.kbsel');if(c)c.scrollIntoView({block:'nearest'});return}
 if(e.key==='Escape'){if(el.value){e.preventDefault();el.value='';drawGrid()}return}
 if(e.key!=='Enter')return;e.preventDefault();if(!q)return;
 const p=S.products.find(p=>p.sku&&String(p.sku).toLowerCase()===q)||L[S.pgSel||0];
 if(p){addCart(p.id);el.value='';drawGrid()}}
function posBusy(){return document.querySelector('.modal,.askov')}
document.addEventListener('keydown',e=>{
 if(S.view!=='pos'||!$('#ps')||posBusy())return;const a=document.activeElement,typing=a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);
 if((e.key==='/'&&!typing)||e.key==='F2'){e.preventDefault();const s=$('#ps');s.focus();s.select();return}
 if(e.key==='F4'){e.preventDefault();cartOpen();const c=$('#cin');if(c){c.focus();c.select()}return}
 if(e.key==='F8'){e.preventDefault();if(S.cart.length||S.cartRet.length)holdBill();return}
 if(e.key==='F9'||(e.key==='Enter'&&(e.ctrlKey||e.metaKey))){e.preventDefault();const b=document.querySelector('#cp .btn.go');if(b&&!b.disabled)b.click()}});
