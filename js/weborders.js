/* POS · weborders.js — orders customers send from the public site (venukamahanama.github.io).
   New orders show a red number on "Web orders" in the menu. Staff call / WhatsApp the customer, then
   "Open in POS" puts the items (and the customer, if found) in the cart. Admin marks Contacted / Billed / Cancelled. */
const WO_ST=['New','Contacted','Billed','Cancelled'],WO_PILL={New:'pill ov',Contacted:'pill dueN',Billed:'pill pm-Cash',Cancelled:'pill'};
async function updWeb(){try{S.webo=await api('getWebOrders',{});setBadge('weborders',S.webo.filter(x=>x.status==='New').length)}catch(e){}}
async function vWeb(){S.woF=S.woF||'New';S.webo=await api('getWebOrders',{});setBadge('weborders',S.webo.filter(x=>x.status==='New').length);drawWeb()}
function woFilter(f){S.woF=f;drawWeb()}
function waLink(ph){const d=String(ph||'').replace(/\D/g,'').replace(/^0/,'94');return 'https://wa.me/'+d}
function drawWeb(){const L=(S.webo||[]).filter(o=>S.woF==='All'||o.status===S.woF),cnt=s=>(S.webo||[]).filter(o=>s==='All'||o.status===s).length;
 $('#app').innerHTML='<div class="chips" style="padding-top:0;margin-bottom:12px">'+WO_ST.concat(['All']).map(s=>'<button class="chip'+(S.woF===s?' on':'')+'" onclick="woFilter(\''+s+'\')">'+s+' ('+cnt(s)+')</button>').join('')+'</div>'+
 (L.length?L.map(woCard).join(''):'<div class="card empty">No '+(S.woF==='All'?'':S.woF.toLowerCase()+' ')+'web orders.<br><small>Orders from the customer site appear here.</small></div>')}
function woCard(o){const ad=isAdmin();
 return '<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px"><div style="flex:3;min-width:220px"><h3 style="margin:0 0 4px">'+esc(o.orderNo)+' · '+esc(o.shop||o.name)+'</h3>'+
 '<div style="color:var(--m);font-size:13.5px">'+esc(fmtDT?fmtDT(o.createdAt):o.createdAt)+(o.handledBy?' · '+esc(o.status)+' by '+esc(o.handledBy):'')+'</div></div><span class="'+(WO_PILL[o.status]||'pill')+'" style="flex:none">'+esc(o.status)+'</span></div>'+
 '<div class="row" style="margin:10px 0;gap:6px 18px;align-items:flex-start;font-size:14px"><div style="flex:2;min-width:200px"><b>'+esc(o.name)+'</b>'+(o.shop?' · '+esc(o.shop):'')+'<br><a href="tel:'+esc(o.phone)+'">'+esc(o.phone)+'</a> · <a href="'+waLink(o.phone)+'" target="_blank" rel="noopener">WhatsApp</a>'+(o.address?'<br>'+esc(o.address):'')+'</div>'+(o.note?'<div style="flex:3;min-width:200px;color:var(--m)">Note: '+esc(o.note)+'</div>':'')+'</div>'+
 '<div class="tw"><table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead><tbody>'+(o.items||[]).map(i=>'<tr><td>'+esc(i.productName)+(i.sku?' <small style="color:var(--m)">'+esc(i.sku)+'</small>':'')+'</td><td class="r">'+i.qty+'</td><td class="r">'+money(i.price)+'</td><td class="r">'+money(i.lineTotal)+'</td></tr>').join('')+
 '<tr><td colspan="3" class="r"><b>Total (site prices)</b></td><td class="r"><b>'+money(o.total)+'</b></td></tr></tbody></table></div>'+
 '<div class="row" style="margin-top:12px"><button class="btn" style="flex:none" onclick="woOpen(\''+esc(o.id)+'\')">Open in POS</button>'+
 (ad?WO_ST.filter(s=>s!==o.status&&s!=='New').map(s=>'<button class="btn '+(s==='Cancelled'?'red':'alt')+'" style="flex:none" onclick="woSet(\''+esc(o.id)+'\',\''+s+'\')">'+(s==='Cancelled'?'Cancel order':'Mark '+s.toLowerCase())+'</button>').join(''):'')+'</div></div>'}
async function woSet(id,st){if(st==='Cancelled'&&!await askOk('Cancel this web order?'))return;try{await api('setWebOrderStatus',{id,status:st});toast('Order marked '+st.toLowerCase(),'ok');await vWeb()}catch(e){toast(e.message,'err')}}
// Put the order in the POS cart (quantities limited to the stock we have) and pick the customer if the phone or name matches one.
async function woOpen(id){const o=(S.webo||[]).find(x=>x.id===id);if(!o)return;
 if((S.cart.length||S.cartRet.length)&&!await askOk('The POS cart already has items. Replace them with this web order?'))return;
 cartReset();const short=[];
 (o.items||[]).forEach(i=>{const p=S.products.find(x=>x.id===i.productId);if(!p){short.push(i.productName+' (not in products)');return}
  const q=Math.min(Number(i.qty),Math.max(0,Number(p.stock)||0));if(q<i.qty)short.push(p.name+': ordered '+i.qty+', in stock '+q);if(q>0)S.cart.push({id:p.id,qty:q})});
 const ph=String(o.phone||'').replace(/\D/g,''),c=S.customers.find(x=>ph&&String(x.phone||'').replace(/\D/g,'').slice(-9)===ph.slice(-9))||S.customers.find(x=>String(x.name||'').toLowerCase()===String(o.shop||o.name).toLowerCase());
 if(c){S.cust=c.id;S.custName=c.name}else{S.custName=o.shop||o.name}
 go('pos');if(c)setTimeout(()=>{try{loadCP(c)}catch(e){}},300);
 toast(short.length?'Not enough stock: '+short.join('; '):'Web order '+o.orderNo+' is in the cart'+(c?' for '+c.name:'. Pick or add the customer.'),short.length?'err':'ok')}
