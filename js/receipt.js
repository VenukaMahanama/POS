/* POS · receipt.js — receipt printing */
/* ---- the bill: a printed A4 / A5 invoice ----
   Header (logo, business details | INVOICE, number, date, payment), Bill to, items table with line no. and item code,
   totals with the amount in words, signature lines, short footer. INVCSS styles it on screen and in print. */
const INVCSS='.inv{font:13px/1.45 Lato,"Segoe UI",Arial,sans-serif;color:#111;background:#fff;max-width:760px;margin:0 auto;padding:6px 4px}'+
 '.inv *{color:#111}.inv td,.inv th{white-space:normal}.inv .it td,.inv table.to td{border-bottom:0}.inv tbody tr:hover td{background:inherit}.inv .ih{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;padding-bottom:12px;border-bottom:3px solid #283897}'+
 '.inv .ib{display:flex;gap:12px;align-items:flex-start}.inv .ib img{max-height:64px;max-width:120px;object-fit:contain}'+
 '.inv .bn{font-size:19px;font-weight:900;letter-spacing:.3px;margin:0 0 2px;color:#283897}.inv .bs{font-size:12px;color:#444}'+
 '.inv .it{text-align:right}.inv .it h1{margin:0 0 6px;font-size:24px;letter-spacing:3px;color:#283897;font-weight:900}'+
 '.inv .it table{margin-left:auto;border-collapse:collapse}.inv .it td{padding:1px 0 1px 12px;font-size:12.5px;text-align:right;white-space:nowrap}.inv .it td:first-child{color:#555}'+
 '.inv .pm{display:inline-block;border:1.5px solid #283897;color:#283897;border-radius:4px;padding:1px 8px;font-weight:900;font-size:11.5px;letter-spacing:1px;text-transform:uppercase}'+
 '.inv .bt{display:flex;justify-content:space-between;gap:18px;margin:14px 0 12px}.inv .bt .lb{font-size:10.5px;font-weight:900;letter-spacing:1px;color:#07a751;text-transform:uppercase;margin-bottom:2px}'+
 '.inv .bt b{font-size:14.5px}.inv table.li{width:100%;border-collapse:collapse;margin-top:4px}'+
 '.inv table.li th{background:#283897;color:#fff;font-size:11px;letter-spacing:.6px;text-transform:uppercase;text-align:left;padding:7px 8px;font-weight:900}'+
 '.inv table.li td{padding:7px 8px;border-bottom:1px solid #e1e4ea;vertical-align:top}.inv table.li tr:nth-child(even) td{background:#f6f7fb}'+
 '.inv .n,.inv .r{text-align:right;white-space:nowrap}.inv .c{text-align:center}.inv .sku{font-size:11.5px;color:#555;white-space:nowrap}.inv .tag{font-size:11px;font-weight:900;color:#07a751}'+
 '.inv .sec{font-weight:900;margin:14px 0 2px;font-size:12.5px;text-transform:uppercase;letter-spacing:.6px}'+
 '.inv .tw{display:flex;justify-content:space-between;gap:24px;margin-top:12px;align-items:flex-start}.inv .words{font-size:12px;color:#333;max-width:55%;padding-top:4px}.inv .words b{display:block;font-size:10.5px;letter-spacing:1px;text-transform:uppercase;color:#555}'+
 '.inv table.to{border-collapse:collapse;min-width:260px}.inv table.to td{padding:4px 8px}.inv table.to td:last-child{text-align:right;white-space:nowrap}'+
 '.inv table.to tr.g td{border-top:2px solid #283897;font-size:16px;font-weight:900;padding-top:7px;color:#283897}'+
 '.inv .sg{display:flex;justify-content:space-between;gap:40px;margin-top:56px}.inv .sg div{flex:1;border-top:1px solid #333;padding-top:5px;text-align:center;font-size:12px;color:#444}'+
 '.inv .ft{margin-top:22px;padding-top:8px;border-top:1px solid #e1e4ea;display:flex;justify-content:space-between;font-size:11.5px;color:#555}'+
 '.inv .ft span:first-child{font-weight:700;color:#111}'+
 '@media (max-width:600px){.inv{font-size:11px}.inv .bn{font-size:15px}.inv .it h1{font-size:18px;letter-spacing:2px}.inv .it td{font-size:11px}.inv .bs{font-size:10.5px}.inv .ib img{max-height:44px}.inv table.li th{font-size:9.5px;padding:5px 4px}.inv table.li td{padding:5px 4px}.inv .sku{font-size:9.5px;white-space:normal;word-break:break-all}.inv table.li th:nth-child(2){width:72px!important}.inv .words{font-size:10.5px}.inv table.to{min-width:200px}.inv table.to td{padding:3px 4px}.inv table.to tr.g td{font-size:13.5px}.inv .sg{margin-top:34px}.inv .ft{margin-top:14px;font-size:10px}.inv .bt{margin:10px 0 8px}}'+
 '@media print{.inv{max-width:none;padding:0}.inv table.li th{-webkit-print-color-adjust:exact;print-color-adjust:exact}.inv table.li tr:nth-child(even) td{-webkit-print-color-adjust:exact;print-color-adjust:exact}.inv tr{break-inside:avoid}}';
// "Rupees Twelve Thousand Five Hundred and Cents Fifty Only"
function amtWords(n){n=Math.round(Math.abs(Number(n)||0)*100);const r=Math.floor(n/100),c=n%100;
 const A=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'],T=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
 const h=x=>{let o='';if(x>=100){o+=A[Math.floor(x/100)]+' Hundred';x%=100;if(x)o+=' and '}if(x>=20){o+=T[Math.floor(x/10)];if(x%10)o+='-'+A[x%10]}else if(x)o+=A[x];return o};
 const w=x=>{if(!x)return 'Zero';const P=[[1e9,'Billion'],[1e6,'Million'],[1e3,'Thousand']];let o=[];P.forEach(([v,nm])=>{if(x>=v){o.push(h(Math.floor(x/v))+' '+nm);x%=v}});if(x)o.push(h(x));return o.join(' ')};
 return 'Rupees '+w(r)+(c?' and Cents '+w(c):'')+' Only'}
function invHead(title,rows,pm){const c=S.settings||{};
 return '<div class="ih"><div class="ib">'+(bool(c.receiptShowLogo)&&c.logo?'<img src="'+esc(c.logo)+'" alt="">':'')+'<div><div class="bn">'+esc(c.businessName||'')+'</div>'+
 (c.businessCategory?'<div class="bs">'+esc(c.businessCategory)+'</div>':'')+(bool(c.receiptShowAddress)&&c.address?'<div class="bs">'+esc(c.address)+'</div>':'')+
 (bool(c.receiptShowPhone)&&c.phone?'<div class="bs">Tel: '+esc(c.phone)+'</div>':'')+(bool(c.receiptShowEmail)&&c.email?'<div class="bs">'+esc(c.email)+'</div>':'')+'</div></div>'+
 '<div class="it"><h1>'+esc(title)+'</h1><table>'+rows.map(r=>'<tr><td>'+r[0]+'</td><td><b>'+r[1]+'</b></td></tr>').join('')+'</table>'+(pm?'<div style="margin-top:6px"><span class="pm">'+esc(pm)+'</span></div>':'')+'</div></div>'}
function invFoot(){const c=S.settings||{};return '<div class="sg"><div>Customer signature</div><div>Authorised by</div></div><div class="ft"><span>'+esc(c.receiptFooter||'Thank you!')+'</span><span>Printed '+esc(fmtDT(new Date().toISOString()))+'</span></div>'}
function receiptHTML(s){
 const cu=(S.customers||[]).find(x=>x.id===s.customerId)||{},sku=i=>i.sku||((S.products||[]).find(p=>p.id===i.productId)||{}).sku||'';
 const pct=s.subtotal>0&&s.discount>0?Math.round(s.discount/s.subtotal*1000)/10:0;
 let n=0;const lines=(s.items||[]).map(i=>{n++;const rep=i.kind==='Replacement';
  return '<tr><td class="c">'+n+'</td><td class="sku">'+esc(sku(i))+'</td><td>'+esc(i.productName)+(rep?' <span class="tag">REPLACEMENT</span>':'')+'</td><td class="n">'+i.quantity+'</td><td class="n">'+(rep?'—':money(i.unitPrice))+'</td><td class="n">'+(rep?'FREE':money(i.lineTotal))+'</td></tr>'}).join('');
 const ret=(s.returns&&s.returns.length)?'<div class="sec">Returned items</div><table class="li"><thead><tr><th>Item</th><th class="n">Qty</th><th>Settled by</th><th class="n">Amount</th></tr></thead><tbody>'+s.returns.map(r=>'<tr><td>'+esc(r.productName)+'</td><td class="n">'+r.quantity+'</td><td>'+(r.resolution==='Cash deducted'?'Deducted from this bill':'Replacement given')+'</td><td class="n">'+(r.resolution==='Cash deducted'?'-'+money(r.quantity*r.value):'')+'</td></tr>').join('')+'</tbody></table>':'';
 const tot='<table class="to"><tr><td>Subtotal</td><td>'+money(s.subtotal)+'</td></tr>'+(s.discount>0?'<tr><td>Discount'+(pct?' ('+pct+'%)':'')+'</td><td>-'+money(s.discount)+'</td></tr>':'')+(s.tax>0?'<tr><td>Tax</td><td>'+money(s.tax)+'</td></tr>':'')+(s.returnDeduction>0?'<tr><td>Returns deducted</td><td>-'+money(s.returnDeduction)+'</td></tr>':'')+
  '<tr class="g"><td>TOTAL</td><td>'+money(s.total)+'</td></tr>'+(s.refund>0?'<tr><td>Cash given back</td><td>'+money(s.refund)+'</td></tr>':'')+(s.cashGiven>0?'<tr><td>Cash received</td><td>'+money(s.cashGiven)+'</td></tr><tr><td>Change</td><td>'+money(s.change)+'</td></tr>':'')+'</table>';
 return '<div class="inv">'+invHead('INVOICE',[['Invoice no.',esc(s.invoiceId)],['Date',esc(fmtDT(s.createdAt))],['Items',String(n)]],s.paymentMethod)+
  '<div class="bt"><div><div class="lb">Bill to</div><b>'+esc(s.customerName||'Cash customer')+'</b>'+(cu.phone?'<div class="bs">Tel: '+esc(cu.phone)+'</div>':'')+(cu.address?'<div class="bs">'+esc(cu.address)+'</div>':'')+'</div></div>'+
  '<table class="li"><thead><tr><th class="c" style="width:28px">#</th><th style="width:110px">Item code</th><th>Description</th><th class="n">Qty</th><th class="n">Unit price</th><th class="n">Amount</th></tr></thead><tbody>'+lines+'</tbody></table>'+ret+
  '<div class="tw"><div class="words"><b>Amount in words</b>'+esc(amtWords(s.total))+'</div>'+tot+'</div>'+invFoot()+'</div>'}
function showReceipt(s){S.last=receiptHTML(s);modal('<div class="invwrap">'+S.last+'</div>'+'<div class="row" style="margin-top:14px"><button class="btn" onclick="printReceipt(S.last)">Print invoice</button><button class="btn alt" onclick="closeModal()">Close</button></div>')}
function printReceipt(html){
 const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';document.body.appendChild(f);
 const d=f.contentWindow.document;d.open();d.write('<!DOCTYPE html><html><head><title>Receipt</title><style>@page{margin:10mm}body{margin:0}'+RCSS+INVCSS+'</style></head><body>'+html+'</body></html>');d.close();
 setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),2000)},400)}
