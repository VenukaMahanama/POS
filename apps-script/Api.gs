// POS · Api.gs — the doGet / doPost entry points and the list of actions
/* ---------- API dispatcher ---------- */
let ACTIONS_ = null;
function actions_() { // built on first use, so the order of the .gs files does not matter
  if (ACTIONS_) return ACTIONS_;
  ACTIONS_ = {
  openShift: openShift_, getShift: getShift_, exportAll: exportAll_,
  importSfaInvoices: importSfaInvoices_, setRobotKey: setRobotKey_,
  getBoot: getBoot_, getSettings: getSettings_, saveSettings: saveSettings_,
  getProducts: getProducts_, saveProduct: saveProduct_, updateProduct: updateProduct_, deleteProduct: deleteProduct_,
  getCategories: getCategories_, saveCategory: saveCategory_,
  getCustomers: getCustomers_, saveCustomer: saveCustomer_, deleteCustomer: deleteCustomer_,
  getSales: getSales_, createSale: createSale_,
  getExpenses: getExpenses_, saveExpense: saveExpense_, updateExpense: updateExpense_, deleteExpense: deleteExpense_,
  getDashboardData: dashboard_, getReports: reports_,
  getPayments: getPayments_, rejectCheque: rejectCheque_, getDeletedSales: getDeletedSales_, getStockReport: getStockReport_, savePayment: savePayment_, markPayment: markPayment_,
  getOrders: getOrders_, saveOrder: saveOrder_, updateOrderStatus: updateOrderStatus_,
  getSupplierInvoices: getSupplierInvoices_, saveSupplierInvoice: saveSupplierInvoice_, receiveSupplierInvoice: receiveSupplierInvoice_, setInvoiceDates: setInvoiceDates_, updateInvoiceLines: updateInvoiceLines_, deleteSupplierInvoice: deleteSupplierInvoice_,
  deleteSale: deleteSale_, updateSale: updateSale_, receiveCollection: receiveCollection_, getReceipts: getReceipts_, deleteReceipt: deleteReceipt_, addOldBill: addOldBill_, deletePayment: deletePayment_, getReturns: getReturns_, saveReturn: saveReturn_, markReturnsSent: markReturnsSent_, creditReturns: creditReturns_,
  authStatus: authStatus_, login: login_, setupAdmin: setupAdmin_, logout: logout_, changePassword: changePassword_, getUsers: getUsers_, saveUser: saveUser_,
  paySupplierInvoice: paySupplierInvoice_, getSupplierPayments: getSupplierPayments_, deleteSupplierPayment: deleteSupplierPayment_,
  getOrderCheck: getOrderCheck_, saveOrderNote: saveOrderNote_, closeOrder: closeOrder_, linkInvoiceToOrder: linkInvoiceToOrder_,
  adjustStock: adjustStock_, getStockAdjustments: getStockAdjustments_,
  getDayClose: getDayClose_, saveDayClose: saveDayClose_, getDayCloses: getDayCloses_,
  getProfitReport: getProfitReport_, getProductSales: getProductSales_, getProductHistory: getProductHistory_, getCustomerSales: getCustomerSales_,
  getCustomerPrices: getCustomerPrices_, saveCustomerPrice: saveCustomerPrice_, deleteCustomerPrice: deleteCustomerPrice_,
  backupNow: backupNow_, getBackupInfo: getBackupInfo_, setBackupTrigger: setBackupTrigger_,
  getArchiveInfo: getArchiveInfo_, archiveOldSales: archiveOldSales_,
  getPublicCatalog: getPublicCatalog_, publicOrder: publicOrder_, getWebOrders: getWebOrders_, setWebOrderStatus: setWebOrderStatus_,
  getQuotes: getQuotes_, saveQuote: saveQuote_, setQuoteStatus: setQuoteStatus_, deleteQuote: deleteQuote_,
  mirrorApply: mirrorApply_, mirrorReplace: mirrorReplace_, mirrorBackup: mirrorBackup_, mirrorBackupInfo: mirrorBackupInfo_, mirrorBackupTrigger: mirrorBackupTrigger_, mirrorSetMode: mirrorSetMode_
  };
  return ACTIONS_;
}
const NO_CACHE_BUMP_ = ['authStatus', 'login', 'logout', 'changePassword']; // these never change the cached sheets
function handle_(action, payload) {
  action = String(action || '');
  const isRead = action.indexOf('get') === 0; // only read-only actions may use the read cache (see Core.gs)
  let mayWrite = false;
  try {
    if (!Object.prototype.hasOwnProperty.call(actions_(), action)) throw UErr('Unknown action.');
    ensureDb_();
    payload = payload && typeof payload === 'object' ? payload : {};
    CUR_ = null;
    // After the move to Supabase these sheets are a read-only copy: send every browser to the new database (see Mirror.gs).
    if (mirrorOn_() && MIRROR_ALLOWED_.indexOf(action) < 0) return { success: false, error: 'MOVED', data: { to: 'supabase' } };
    if (ROBOT_ACTIONS.indexOf(action) > -1 || MIRROR_ACTIONS.indexOf(action) > -1) { // the shop-Mac robot and the Supabase copy job: a long secret key instead of a login, and only these actions
      const key = PropertiesService.getScriptProperties().getProperty('ROBOT_KEY') || '';
      if (key.length < 24 || String(payload.robotKey || '') !== key) throw UErr('The robot key is wrong or not set up in Apps Script (Project Settings > Script properties > ROBOT_KEY).');
      CUR_ = { id: 'robot', username: 'sfa-robot', role: 'Robot' };
    } else if (OPEN_ACTIONS.indexOf(action) < 0) {
      CUR_ = authUser_(payload.token);
      if (!CUR_) throw UErr('LOGIN_REQUIRED');
      if (CUR_.role !== 'Admin' && CASHIER_ACTIONS.indexOf(action) < 0) throw UErr('You do not have permission to do that.');
    }
    READ_CACHE_ON_ = isRead;
    mayWrite = !isRead && NO_CACHE_BUMP_.indexOf(action) < 0;
    return { success: true, data: actions_()[action](payload) };
  } catch (e) {
    if (e && e.user) return { success: false, error: e.message };
    console.error(e && e.stack || e);
    // backups: show Google's own reason (e.g. Drive permission missing), so it can be fixed
    if (/^(backupNow|mirrorBackup|mirrorBackupTrigger|setBackupTrigger)$/.test(action)) return { success: false, error: 'Backup failed: ' + String(e && e.message || e).slice(0, 300) };
    return { success: false, error: 'Something went wrong. Please try again.' };
  } finally {
    READ_CACHE_ON_ = false;
    if (mayWrite) bumpDbVer_(); // something may have been saved: throw away every cached copy
  }
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
// GET: connection check only. Every request (reads and changes) is sent with POST,
// so the login token never appears in a web address.
function doGet() {
  return out_({ success: true, data: 'POS backend is running.' });
}
// POST: body is JSON text {action, payload}.
function doPost(e) {
  let r;
  try { r = JSON.parse(e.postData.contents); } catch (x) { return out_({ success: false, error: 'Bad request.' }); }
  return out_(handle_(String(r.action || ''), r.payload));
}
