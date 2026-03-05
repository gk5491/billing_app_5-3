import { api } from "./api-client";

// ===== CUSTOMERS =====
export const customersApi = {
  list: () => api.get<any[]>("/customers"),
  get: (id: string) => api.get<any>(`/customers/${id}`),
  create: (customer: any) => api.post<any>("/customers", customer),
  update: (id: string, updates: any) => api.put<any>(`/customers/${id}`, updates),
  delete: (id: string) => api.delete(`/customers/${id}`),
  getLedger: (id: string) => api.get<any>(`/customers/${id}/ledger`),
};

// ===== VENDORS =====
export const vendorsApi = {
  list: () => api.get<any[]>("/vendors"),
  get: (id: string) => api.get<any>(`/vendors/${id}`),
  create: (vendor: any) => api.post<any>("/vendors", vendor),
  update: (id: string, updates: any) => api.put<any>(`/vendors/${id}`, updates),
  delete: (id: string) => api.delete(`/vendors/${id}`),
  getLedger: (id: string) => api.get<any>(`/vendors/${id}/ledger`),
};

// ===== ITEMS =====
export const itemsApi = {
  list: () => api.get<any[]>("/items"),
  get: (id: string) => api.get<any>(`/items/${id}`),
  create: (item: any) => api.post<any>("/items", item),
  update: (id: string, updates: any) => api.put<any>(`/items/${id}`, updates),
  delete: (id: string) => api.delete(`/items/${id}`),
  getStock: (id: string) => api.get<any[]>(`/items/${id}/stock`),
};

// ===== INVOICES =====
export const invoicesApi = {
  list: () => api.get<any[]>("/invoices"),
  get: (id: string) => api.get<any>(`/invoices/${id}`),
  create: (invoice: any, items: any[]) => api.post<any>("/invoices", { ...invoice, items }),
  update: (id: string, updates: any) => api.put<any>(`/invoices/${id}`, updates),
  updateWithItems: (id: string, invoice: any, items: any[]) => api.put<any>(`/invoices/${id}`, { ...invoice, items }),
  updateStatus: (id: string, status: string) => api.patch<any>(`/invoices/${id}/status`, { status }),
  clone: async (id: string) => {
    const original = await invoicesApi.get(id);
    if (!original) throw new Error("Invoice not found");
    const items = (original.invoiceItems || original.invoice_items || []).map((i: any) => ({
      item_id: i.item_id || i.itemId, description: i.description, quantity: i.quantity,
      rate: i.rate, tax_amount: i.tax_amount || i.taxAmount, amount: i.amount,
    }));
    return invoicesApi.create({
      customer_id: original.customer_id || original.customerId,
      date: new Date().toISOString().split("T")[0],
      status: "draft", subtotal: original.subtotal, tax_amount: original.tax_amount || original.taxAmount,
      total: original.total, notes: original.notes, terms: original.terms,
    }, items);
  },
  delete: (id: string) => api.delete(`/invoices/${id}`),
};

// ===== QUOTATIONS =====
export const quotationsApi = {
  list: () => api.get<any[]>("/quotations"),
  get: (id: string) => api.get<any>(`/quotations/${id}`),
  create: (quotation: any, items: any[]) => api.post<any>("/quotations", { ...quotation, items }),
  update: (id: string, updates: any) => api.put<any>(`/quotations/${id}`, updates),
  updateWithItems: (id: string, quotation: any, items: any[]) => api.put<any>(`/quotations/${id}`, { ...quotation, items }),
  updateStatus: (id: string, status: string) => api.patch<any>(`/quotations/${id}/status`, { status }),
  clone: async (id: string) => {
    const original = await quotationsApi.get(id);
    if (!original) throw new Error("Quotation not found");
    const items = (original.quotationItems || original.quotation_items || []).map((i: any) => ({
      item_id: i.item_id || i.itemId, description: i.description, quantity: i.quantity,
      rate: i.rate, tax_amount: i.tax_amount || i.taxAmount, amount: i.amount,
    }));
    return quotationsApi.create({
      customer_id: original.customer_id || original.customerId,
      subtotal: original.subtotal, tax_amount: original.tax_amount || original.taxAmount,
      total: original.total, notes: original.notes, terms: original.terms,
    }, items);
  },
  convertToSalesOrder: async (id: string) => {
    const quote = await quotationsApi.get(id);
    if (!quote) throw new Error("Quotation not found");
    if (quote.status === "converted") throw new Error("Already converted");
    const items = (quote.quotationItems || quote.quotation_items || []).map((qi: any) => ({
      item_id: qi.item_id || qi.itemId, description: qi.description, quantity: qi.quantity,
      rate: qi.rate, tax_amount: qi.tax_amount || qi.taxAmount, amount: qi.amount,
    }));
    const so = await salesOrdersApi.create({
      customer_id: quote.customer_id || quote.customerId, subtotal: quote.subtotal,
      tax_amount: quote.tax_amount || quote.taxAmount, total: quote.total,
      reference_id: quote.id, reference_type: "quotation", quotation_id: quote.id,
    }, items);
    await quotationsApi.updateStatus(id, "converted");
    return so;
  },
  convertToInvoice: async (id: string) => {
    const quote = await quotationsApi.get(id);
    if (!quote) throw new Error("Quotation not found");
    if (quote.status === "converted") throw new Error("Already converted");
    const items = (quote.quotationItems || quote.quotation_items || []).map((qi: any) => ({
      item_id: qi.item_id || qi.itemId, description: qi.description, quantity: qi.quantity,
      rate: qi.rate, tax_amount: qi.tax_amount || qi.taxAmount, amount: qi.amount,
    }));
    const inv = await invoicesApi.create({
      customer_id: quote.customer_id || quote.customerId, date: new Date().toISOString().split("T")[0],
      due_date: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      status: "sent", subtotal: quote.subtotal, tax_amount: quote.tax_amount || quote.taxAmount,
      total: quote.total, reference_id: quote.id, reference_type: "quotation",
    }, items);
    await quotationsApi.updateStatus(id, "converted");
    return inv;
  },
  delete: (id: string) => api.delete(`/quotations/${id}`),
};

// ===== SALES ORDERS =====
export const salesOrdersApi = {
  list: () => api.get<any[]>("/sales-orders"),
  get: (id: string) => api.get<any>(`/sales-orders/${id}`),
  create: (order: any, items: any[]) => api.post<any>("/sales-orders", { ...order, items }),
  update: (id: string, updates: any) => api.put<any>(`/sales-orders/${id}`, updates),
  updateWithItems: (id: string, order: any, items: any[]) => api.put<any>(`/sales-orders/${id}`, { ...order, items }),
  updateStatus: (id: string, status: string) => api.patch<any>(`/sales-orders/${id}/status`, { status }),
  clone: async (id: string) => {
    const original = await salesOrdersApi.get(id);
    if (!original) throw new Error("Sales order not found");
    const items = (original.salesOrderItems || original.sales_order_items || []).map((i: any) => ({
      item_id: i.item_id || i.itemId, description: i.description, quantity: i.quantity,
      rate: i.rate, tax_amount: i.tax_amount || i.taxAmount, amount: i.amount,
    }));
    return salesOrdersApi.create({
      customer_id: original.customer_id || original.customerId, subtotal: original.subtotal,
      tax_amount: original.tax_amount || original.taxAmount, total: original.total, notes: original.notes,
    }, items);
  },
  convertToInvoice: async (id: string) => {
    const so = await salesOrdersApi.get(id);
    if (!so) throw new Error("Sales order not found");
    if (so.status === "converted") throw new Error("Already converted");
    const items = (so.salesOrderItems || so.sales_order_items || []).map((si: any) => ({
      item_id: si.item_id || si.itemId, description: si.description, quantity: si.quantity,
      rate: si.rate, tax_amount: si.tax_amount || si.taxAmount, amount: si.amount,
    }));
    const inv = await invoicesApi.create({
      customer_id: so.customer_id || so.customerId, date: new Date().toISOString().split("T")[0],
      due_date: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      status: "sent", subtotal: so.subtotal, tax_amount: so.tax_amount || so.taxAmount,
      total: so.total, reference_id: so.id, reference_type: "sales_order", sales_order_id: so.id,
    }, items);
    await salesOrdersApi.updateStatus(id, "converted");
    return inv;
  },
  convertToDeliveryChallan: async (id: string) => {
    const so = await salesOrdersApi.get(id);
    if (!so) throw new Error("Sales order not found");
    const items = (so.salesOrderItems || so.sales_order_items || []).map((si: any) => ({
      item_id: si.item_id || si.itemId, description: si.description, quantity: si.quantity,
    }));
    return deliveryChallansApi.create({
      customer_id: so.customer_id || so.customerId, sales_order_id: so.id,
      reference_id: so.id, reference_type: "sales_order",
    }, items);
  },
  delete: (id: string) => api.delete(`/sales-orders/${id}`),
};

// ===== PURCHASE ORDERS =====
export const purchaseOrdersApi = {
  list: () => api.get<any[]>("/purchase-orders"),
  get: (id: string) => api.get<any>(`/purchase-orders/${id}`),
  create: (po: any, items: any[]) => api.post<any>("/purchase-orders", { ...po, items }),
  update: (id: string, updates: any) => api.put<any>(`/purchase-orders/${id}`, updates),
  updateWithItems: (id: string, po: any, items: any[]) => api.put<any>(`/purchase-orders/${id}`, { ...po, items }),
  updateStatus: (id: string, status: string) => api.patch<any>(`/purchase-orders/${id}/status`, { status }),
  clone: async (id: string) => {
    const original = await purchaseOrdersApi.get(id);
    if (!original) throw new Error("PO not found");
    const items = (original.purchaseOrderItems || original.purchase_order_items || []).map((i: any) => ({
      item_id: i.item_id || i.itemId, description: i.description, quantity: i.quantity,
      rate: i.rate, tax_amount: i.tax_amount || i.taxAmount, amount: i.amount,
    }));
    return purchaseOrdersApi.create({
      vendor_id: original.vendor_id || original.vendorId, subtotal: original.subtotal,
      tax_amount: original.tax_amount || original.taxAmount, total: original.total, notes: original.notes,
    }, items);
  },
  convertToBill: async (id: string) => {
    const po = await purchaseOrdersApi.get(id);
    if (!po) throw new Error("Purchase order not found");
    if (po.status === "converted") throw new Error("Already converted");
    const items = (po.purchaseOrderItems || po.purchase_order_items || []).map((pi: any) => ({
      item_id: pi.item_id || pi.itemId, description: pi.description, quantity: pi.quantity,
      rate: pi.rate, tax_amount: pi.tax_amount || pi.taxAmount, amount: pi.amount,
    }));
    const bill = await billsApi.create({
      vendor_id: po.vendor_id || po.vendorId, subtotal: po.subtotal,
      tax_amount: po.tax_amount || po.taxAmount, total: po.total,
      purchase_order_id: po.id, reference_id: po.id, reference_type: "purchase_order",
    }, items);
    await purchaseOrdersApi.updateStatus(id, "converted");
    return bill;
  },
  delete: (id: string) => api.delete(`/purchase-orders/${id}`),
};

// ===== BILLS =====
export const billsApi = {
  list: () => api.get<any[]>("/bills"),
  get: (id: string) => api.get<any>(`/bills/${id}`),
  create: (bill: any, items: any[]) => api.post<any>("/bills", { ...bill, items }),
  update: (id: string, updates: any) => api.put<any>(`/bills/${id}`, updates),
  updateWithItems: (id: string, bill: any, items: any[]) => api.put<any>(`/bills/${id}`, { ...bill, items }),
  updateStatus: (id: string, status: string) => api.patch<any>(`/bills/${id}/status`, { status }),
  clone: async (id: string) => {
    const original = await billsApi.get(id);
    if (!original) throw new Error("Bill not found");
    const items = (original.billItems || original.bill_items || []).map((i: any) => ({
      item_id: i.item_id || i.itemId, description: i.description, quantity: i.quantity,
      rate: i.rate, tax_amount: i.tax_amount || i.taxAmount, amount: i.amount,
    }));
    return billsApi.create({
      vendor_id: original.vendor_id || original.vendorId, subtotal: original.subtotal,
      tax_amount: original.tax_amount || original.taxAmount, total: original.total, notes: original.notes,
    }, items);
  },
  delete: (id: string) => api.delete(`/bills/${id}`),
};

// ===== PAYMENTS RECEIVED =====
export const paymentsReceivedApi = {
  list: () => api.get<any[]>("/payments-received"),
  get: (id: string) => api.get<any>(`/payments-received/${id}`),
  create: (payment: any) => api.post<any>("/payments-received", payment),
  delete: (id: string) => api.delete(`/payments-received/${id}`),
};

// ===== PAYMENTS MADE =====
export const paymentsMadeApi = {
  list: () => api.get<any[]>("/payments-made"),
  get: (id: string) => api.get<any>(`/payments-made/${id}`),
  create: (payment: any) => api.post<any>("/payments-made", payment),
  delete: (id: string) => api.delete(`/payments-made/${id}`),
};

// ===== EXPENSES =====
export const expensesApi = {
  list: () => api.get<any[]>("/expenses"),
  get: (id: string) => api.get<any>(`/expenses/${id}`),
  create: (expense: any) => api.post<any>("/expenses", expense),
  update: (id: string, updates: any) => api.put<any>(`/expenses/${id}`, updates),
  delete: (id: string) => api.delete(`/expenses/${id}`),
};

// ===== CREDIT NOTES =====
export const creditNotesApi = {
  list: () => api.get<any[]>("/credit-notes"),
  get: (id: string) => api.get<any>(`/credit-notes/${id}`),
  create: (cn: any, items: any[]) => api.post<any>("/credit-notes", { ...cn, items }),
  delete: (id: string) => api.delete(`/credit-notes/${id}`),
};

// ===== VENDOR CREDITS =====
export const vendorCreditsApi = {
  list: () => api.get<any[]>("/vendor-credits"),
  get: (id: string) => api.get<any>(`/vendor-credits/${id}`),
  create: (vc: any, items: any[]) => api.post<any>("/vendor-credits", { ...vc, items }),
  delete: (id: string) => api.delete(`/vendor-credits/${id}`),
};

// ===== DELIVERY CHALLANS =====
export const deliveryChallansApi = {
  list: () => api.get<any[]>("/delivery-challans"),
  get: (id: string) => api.get<any>(`/delivery-challans/${id}`),
  create: (dc: any, items: any[]) => api.post<any>("/delivery-challans", { ...dc, items }),
  update: (id: string, updates: any) => api.put<any>(`/delivery-challans/${id}`, updates),
  updateStatus: (id: string, status: string) => api.patch<any>(`/delivery-challans/${id}/status`, { status }),
  delete: (id: string) => api.delete(`/delivery-challans/${id}`),
};

// ===== ACCOUNTS =====
export const accountsApi = {
  list: () => api.get<any[]>("/accounts"),
  get: (id: string) => api.get<any>(`/accounts/${id}`),
  create: (account: any) => api.post<any>("/accounts", account),
  update: (id: string, updates: any) => api.put<any>(`/accounts/${id}`, updates),
  delete: (id: string) => api.delete(`/accounts/${id}`),
};

// ===== TAX RATES =====
export const taxRatesApi = {
  list: () => api.get<any[]>("/tax-rates"),
  create: (tax: any) => api.post<any>("/tax-rates", tax),
  update: (id: string, updates: any) => api.put<any>(`/tax-rates/${id}`, updates),
  delete: (id: string) => api.delete(`/tax-rates/${id}`),
};

// ===== STOCK MOVEMENTS =====
export const stockMovementsApi = {
  list: () => api.get<any[]>("/stock-movements"),
};

// ===== JOURNAL ENTRIES =====
export const journalEntriesApi = {
  list: () => api.get<any[]>("/journal-entries"),
  get: (id: string) => api.get<any>(`/journal-entries/${id}`),
  create: (entry: any, lines: any[]) => api.post<any>("/journal-entries", { ...entry, lines }),
  delete: (id: string) => api.delete(`/journal-entries/${id}`),
};

// ===== GST SETTINGS =====
export const gstSettingsApi = {
  get: () => api.get<any>("/gst-settings"),
  upsert: (settings: any) => api.post<any>("/gst-settings", settings),
};

// ===== DOCUMENT SEQUENCES =====
export const documentSequencesApi = {
  list: () => api.get<any[]>("/document-sequences"),
  update: (id: string, updates: any) => api.put<any>(`/document-sequences/${id}`, updates),
};

// ===== PROFILES =====
export const profilesApi = {
  getCurrent: () => api.get<any>("/profile"),
  update: (updates: any) => api.put<any>("/profile", updates),
};

// ===== USER ROLES =====
export const userRolesApi = {
  list: () => api.get<any[]>("/user-roles"),
  update: (id: string, role: string) => api.put<any>(`/user-roles/${id}`, { role }),
};

// ===== COMPANY =====
export const companyApi = {
  get: () => api.get<any>("/company"),
  upsert: (company: any) => api.post<any>("/company", company),
};

// ===== INVOICE SETTINGS =====
export const invoiceSettingsApi = {
  get: () => api.get<any>("/invoice-settings"),
  upsert: (settings: any) => api.post<any>("/invoice-settings", settings),
};

// ===== ACTIVITY LOGS =====
export const activityLogsApi = {
  list: (module?: string, recordId?: string) => api.get<any[]>("/activity-logs"),
  log: (module: string, recordId: string, action: string, details?: string) =>
    api.post("/activity-logs", { module, record_id: recordId, action, details }).catch(() => {}),
};

// ===== DASHBOARD =====
export const dashboardApi = {
  getStats: () => api.get<any>("/dashboard/stats"),
  getRecentInvoices: () => api.get<any[]>("/dashboard/recent-invoices"),
  getLowStockItems: () => api.get<any[]>("/dashboard/low-stock"),
};

// ===== ITEM CATEGORIES =====
export const itemCategoriesApi = {
  list: () => api.get<any[]>("/item-categories"),
  create: (cat: any) => api.post<any>("/item-categories", cat),
  update: (id: string, updates: any) => api.put<any>(`/item-categories/${id}`, updates),
  delete: (id: string) => api.delete(`/item-categories/${id}`),
};

// ===== PRICE LISTS =====
export const priceListsApi = {
  list: () => api.get<any[]>("/price-lists"),
  create: (pl: any, items: any[]) => api.post<any>("/price-lists", { ...pl, items }),
  delete: (id: string) => api.delete(`/price-lists/${id}`),
};

// ===== WAREHOUSES =====
export const warehousesApi = {
  list: () => api.get<any[]>("/warehouses"),
  create: (w: any) => api.post<any>("/warehouses", w),
  update: (id: string, updates: any) => api.put<any>(`/warehouses/${id}`, updates),
  delete: (id: string) => api.delete(`/warehouses/${id}`),
};

// ===== INVENTORY ADJUSTMENTS =====
export const inventoryAdjustmentsApi = {
  list: () => api.get<any[]>("/inventory-adjustments"),
  create: (adj: any, items: any[]) => api.post<any>("/inventory-adjustments", { ...adj, items }),
};

// ===== STOCK TRANSFERS =====
export const stockTransfersApi = {
  list: () => api.get<any[]>("/stock-transfers"),
  create: (transfer: any, items: any[]) => api.post<any>("/stock-transfers", { ...transfer, items }),
};

// ===== RECURRING INVOICES =====
export const recurringInvoicesApi = {
  list: () => api.get<any[]>("/recurring-invoices"),
  create: (ri: any) => api.post<any>("/recurring-invoices", ri),
  delete: (id: string) => api.delete(`/recurring-invoices/${id}`),
};

// ===== RECURRING BILLS =====
export const recurringBillsApi = {
  list: () => api.get<any[]>("/recurring-bills"),
  create: (rb: any) => api.post<any>("/recurring-bills", rb),
  delete: (id: string) => api.delete(`/recurring-bills/${id}`),
};

// ===== SALES RETURNS =====
export const salesReturnsApi = {
  list: () => api.get<any[]>("/sales-returns"),
  create: (sr: any) => api.post<any>("/sales-returns", sr),
};

// ===== PURCHASE RETURNS =====
export const purchaseReturnsApi = {
  list: () => api.get<any[]>("/purchase-returns"),
  create: (pr: any) => api.post<any>("/purchase-returns", pr),
};

// ===== GST RETURNS =====
export const gstReturnsApi = {
  list: () => api.get<any[]>("/gst-returns"),
};

// ===== WORKFLOWS =====
export const workflowsApi = {
  list: () => api.get<any[]>("/workflows"),
  create: (w: any) => api.post<any>("/workflows", w),
  delete: (id: string) => api.delete(`/workflows/${id}`),
};

// ===== BANK ACCOUNTS =====
export const bankAccountsApi = {
  list: () => api.get<any[]>("/bank-accounts"),
  create: (ba: any) => api.post<any>("/bank-accounts", ba),
};

// ===== POS =====
export const posSessionsApi = {
  list: () => api.get<any[]>("/pos-sessions"),
  create: (s: any) => api.post<any>("/pos-sessions", s),
  update: (id: string, updates: any) => api.put<any>(`/pos-sessions/${id}`, updates),
};

export const posOrdersApi = {
  list: () => api.get<any[]>("/pos-orders"),
  create: (o: any) => api.post<any>("/pos-orders", o),
};
