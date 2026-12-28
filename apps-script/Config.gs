// POS · Config.gs — tables (SCHEMAS), default settings and constants
// Columns are read by POSITION: never remove or reorder a column, only add new ones at the end.
// (Products.barcode is no longer used; it stays empty so the columns after it keep their place.)
const SCHEMAS = {
  Settings: ['key', 'value', 'updatedAt'],
  Products: ['id', 'sku', 'barcode', 'name', 'categoryId', 'categoryName', 'price', 'cost', 'stock', 'lowStockLimit', 'imageUrl', 'active', 'createdAt', 'updatedAt', 'noReorder'],
  Categories: ['id', 'name', 'description', 'active', 'createdAt', 'updatedAt'],
  Sales: ['id', 'invoiceId', 'customerId', 'customerName', 'subtotal', 'discount', 'tax', 'total', 'paymentMethod', 'itemCount', 'date', 'createdAt', 'returnDeduction', 'refund', 'editedAt', 'editedBy', 'clientRef'],
  SaleItems: ['id', 'saleId', 'invoiceId', 'productId', 'productName', 'sku', 'quantity', 'unitPrice', 'unitCost', 'discount', 'lineTotal', 'createdAt', 'kind'],
  Customers: ['id', 'name', 'phone', 'email', 'address', 'createdAt', 'updatedAt', 'discountPercent', 'route'],
  Expenses: ['id', 'category', 'amount', 'date', 'description', 'createdAt', 'updatedAt'],
  // Cheques & credits (date = banking date for cheques, due date for credits)
  Payments: ['id', 'type', 'invoiceId', 'saleId', 'customerId', 'customerName', 'amount', 'date', 'chequeNo', 'bank', 'status', 'paidDate', 'createdAt', 'updatedAt', 'paidAmount', 'billDate', 'source', 'note', 'rejectedDate', 'rejectNote', 'receiptId'],
  // Money received from customers against credit bills (collections)
  Receipts: ['id', 'paymentId', 'invoiceId', 'customerId', 'customerName', 'date', 'amount', 'method', 'chequeNo', 'bank', 'note', 'createdBy', 'createdAt'],
  // Purchase / restock orders
  Orders: ['id', 'orderNo', 'date', 'supplier', 'status', 'itemsJson', 'totalCost', 'expectedRevenue', 'notes', 'receivedDate', 'createdAt', 'updatedAt', 'missingNotes'],
  // Invoices received from the supplier (stock comes in when status becomes Received)
  SupplierInvoices: ['id', 'invoiceNo', 'date', 'supplier', 'customerName', 'payMethod', 'subtotal', 'discount', 'total', 'itemsJson', 'status', 'receivedDate', 'notes', 'createdAt', 'updatedAt', 'returnCredit', 'paidAmount', 'orderId', 'orderNo', 'taxInvoiceNo', 'soNo', 'poNo', 'postingTime', 'place', 'vatAmount', 'salesperson'],
  // Customer returns that we send back to the supplier for credit
  Returns: ['id', 'date', 'customerId', 'customerName', 'productId', 'sku', 'productName', 'quantity', 'unitCost', 'reason', 'replaced', 'status', 'sentDate', 'claimRef', 'creditType', 'creditAmount', 'creditInvoiceNo', 'creditNote', 'creditedDate', 'createdAt', 'updatedAt', 'saleInvoice', 'resolution', 'condition', 'value'],
  // Login, supplier payments, stock adjustments, end-of-day, customer special prices
  Users: ['id', 'username', 'salt', 'hash', 'role', 'active', 'createdAt', 'updatedAt'],
  SupplierPayments: ['id', 'invoiceId', 'invoiceNo', 'date', 'method', 'amount', 'note', 'createdBy', 'createdAt'],
  // The record of every deleted sale, with the reason
  DeletedSales: ['id', 'saleId', 'invoiceId', 'date', 'customerId', 'customerName', 'total', 'paymentMethod', 'reason', 'deletedBy', 'deletedAt', 'deletedDate', 'itemsJson'],
  StockAdjustments: ['id', 'date', 'productId', 'sku', 'productName', 'oldStock', 'newStock', 'change', 'type', 'reason', 'createdBy', 'createdAt'],
  DayClose: ['id', 'date', 'openingFloat', 'cashSales', 'cashFromSettlements', 'cashExpenses', 'expectedCash', 'countedCash', 'difference', 'note', 'closedBy', 'createdAt', 'updatedAt', 'cashRefunds'],
  CustomerPrices: ['id', 'customerId', 'productId', 'productName', 'price', 'updatedAt'],
  // Every change of a product's selling price or cost price (who, when, from what to what)
  // Shift start: the opening cash in the drawer, entered when the cashier / rep starts the day
  Shifts: ['id', 'date', 'username', 'openingFloat', 'openedAt'],
  PriceChanges: ['id', 'date', 'productId', 'sku', 'productName', 'field', 'oldValue', 'newValue', 'source', 'changedBy', 'createdAt'],
  // Orders customers send from the public site (see WebOrders.gs)
  WebOrders: ['id', 'orderNo', 'createdAt', 'name', 'shop', 'phone', 'address', 'note', 'itemsJson', 'total', 'status', 'handledBy', 'updatedAt'],
  // Quotations for customers (see Quotes.gs)
  Quotations: ['id', 'quoteNo', 'date', 'validUntil', 'customerId', 'customerName', 'phone', 'note', 'itemsJson', 'subtotal', 'lineDiscount', 'billDiscount', 'discount', 'total', 'status', 'createdBy', 'saleId', 'createdAt', 'updatedAt']
};
// Columns stored as plain text so phone numbers, SKUs and dates are never reformatted by Sheets.
const TEXT_COLS = ['id', 'key', 'value', 'sku', 'barcode', 'phone', 'date', 'invoiceId', 'saleId', 'productId', 'customerId', 'categoryId', 'createdAt', 'updatedAt', 'paidDate', 'receivedDate', 'chequeNo', 'orderNo', 'invoiceNo', 'sentDate', 'creditedDate', 'billDate', 'rejectedDate', 'deletedDate', 'deletedAt', 'paymentId', 'salt', 'hash', 'username', 'orderId', 'clientRef', 'quoteNo', 'validUntil'];
const BOOL_KEYS = ['taxEnabled', 'receiptShowAddress', 'receiptShowPhone', 'receiptShowEmail', 'receiptShowLogo'];
const PAY = ['Cash', 'Card', 'Cheque', 'Credit', 'Bank Transfer', 'Other'];
const PAY_TYPES = ['Cheque', 'Credit'];
const ORDER_STATUS = ['Ordered', 'Received', 'Cancelled', 'Closed'];
// Starting values for a NEW database only (written once into the Settings sheet; existing values are never replaced).
// Your real business details live in the Settings sheet and are changed on the POS Settings page, not here.
const DEFAULTS = {
  businessName: '', businessCategory: '', currency: 'LKR', currencySymbol: 'Rs',
  address: '', city: '', country: 'Sri Lanka', phone: '',
  email: '', website: '', businessSiteUrl: '', logo: '',
  primaryColor: '#71a5d6', taxEnabled: 'false', taxRate: '0', receiptFooter: 'Thank You !',
  receiptShowAddress: 'true', receiptShowPhone: 'true', receiptShowEmail: 'false', receiptShowLogo: 'true', repMaxDiscount: '5', whatsapp: ''
};
