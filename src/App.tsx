import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppLayout from "@/components/AppLayout";
import AuthPage from "@/pages/AuthPage";
import Dashboard from "@/pages/Dashboard";
import CustomersPage from "@/pages/sales/CustomersPage";
import InvoicesPage from "@/pages/sales/InvoicesPage";
import InvoiceDetailPage from "@/pages/sales/InvoiceDetailPage";
import InvoiceEditorPage from "@/pages/sales/InvoiceEditorPage";
import QuotationsPage from "@/pages/sales/QuotationsPage";
import QuotationDetailPage from "@/pages/sales/QuotationDetailPage";
import QuotationEditorPage from "@/pages/sales/QuotationEditorPage";
import SalesOrdersPage from "@/pages/sales/SalesOrdersPage";
import SalesOrderDetailPage from "@/pages/sales/SalesOrderDetailPage";
import SalesOrderEditorPage from "@/pages/sales/SalesOrderEditorPage";
import DeliveryChallansPage from "@/pages/sales/DeliveryChallansPage";
import PaymentsReceivedPage from "@/pages/sales/PaymentsReceivedPage";
import CreditNotesPage from "@/pages/sales/CreditNotesPage";
import RecurringInvoicesPage from "@/pages/sales/RecurringInvoicesPage";
import SalesReturnsPage from "@/pages/sales/SalesReturnsPage";
import VendorsPage from "@/pages/purchase/VendorsPage";
import PurchaseOrdersPage from "@/pages/purchase/PurchaseOrdersPage";
import PurchaseOrderDetailPage from "@/pages/purchase/PurchaseOrderDetailPage";
import PurchaseOrderEditorPage from "@/pages/purchase/PurchaseOrderEditorPage";
import BillsPage from "@/pages/purchase/BillsPage";
import BillDetailPage from "@/pages/purchase/BillDetailPage";
import BillEditorPage from "@/pages/purchase/BillEditorPage";
import PaymentsMadePage from "@/pages/purchase/PaymentsMadePage";
import VendorCreditsPage from "@/pages/purchase/VendorCreditsPage";
import RecurringBillsPage from "@/pages/purchase/RecurringBillsPage";
import PurchaseReturnsPage from "@/pages/purchase/PurchaseReturnsPage";
import ItemsPage from "@/pages/inventory/ItemsPage";
import CategoriesPage from "@/pages/inventory/CategoriesPage";
import PriceListsPage from "@/pages/inventory/PriceListsPage";
import WarehousesPage from "@/pages/inventory/WarehousesPage";
import StockTransfersPage from "@/pages/inventory/StockTransfersPage";
import AdjustmentsPage from "@/pages/inventory/AdjustmentsPage";
import StockLedgerPage from "@/pages/inventory/StockLedgerPage";
import ChartOfAccountsPage from "@/pages/accounting/ChartOfAccountsPage";
import JournalEntriesPage from "@/pages/accounting/JournalEntriesPage";
import LedgerPage from "@/pages/accounting/LedgerPage";
import TrialBalancePage from "@/pages/accounting/TrialBalancePage";
import ProfitLossPage from "@/pages/accounting/ProfitLossPage";
import BalanceSheetPage from "@/pages/accounting/BalanceSheetPage";
import CashFlowPage from "@/pages/accounting/CashFlowPage";
import DayBookPage from "@/pages/accounting/DayBookPage";
import GSTSettingsPage from "@/pages/gst/GSTSettingsPage";
import GSTR1Page from "@/pages/gst/GSTR1Page";
import GSTR3BPage from "@/pages/gst/GSTR3BPage";
import HSNSummaryPage from "@/pages/gst/HSNSummaryPage";
import EInvoicePage from "@/pages/gst/EInvoicePage";
import EWayBillPage from "@/pages/gst/EWayBillPage";
import ExpensesPage from "@/pages/ExpensesPage";
import POSPage from "@/pages/POSPage";
import POSSessionsPage from "@/pages/pos/POSSessionsPage";
import POSOrdersPage from "@/pages/pos/POSOrdersPage";
import ReportsPage from "@/pages/ReportsPage";
import WorkflowsPage from "@/pages/automation/WorkflowsPage";
import RemindersPage from "@/pages/automation/RemindersPage";
import SettingsPage from "@/pages/SettingsPage";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/" element={<Dashboard />} />
              {/* Sales */}
              <Route path="/sales/customers" element={<CustomersPage />} />
              <Route path="/sales/quotations" element={<QuotationsPage />} />
              <Route path="/sales/quotations/new" element={<QuotationEditorPage />} />
              <Route path="/sales/quotations/:id/edit" element={<QuotationEditorPage />} />
              <Route path="/sales/quotations/:id" element={<QuotationDetailPage />} />
              <Route path="/sales/orders" element={<SalesOrdersPage />} />
              <Route path="/sales/orders/new" element={<SalesOrderEditorPage />} />
              <Route path="/sales/orders/:id/edit" element={<SalesOrderEditorPage />} />
              <Route path="/sales/orders/:id" element={<SalesOrderDetailPage />} />
              <Route path="/sales/delivery-challans" element={<DeliveryChallansPage />} />
              <Route path="/sales/invoices" element={<InvoicesPage />} />
              <Route path="/sales/invoices/new" element={<InvoiceEditorPage />} />
              <Route path="/sales/invoices/:id/edit" element={<InvoiceEditorPage />} />
              <Route path="/sales/invoices/:id" element={<InvoiceDetailPage />} />
              <Route path="/sales/recurring-invoices" element={<RecurringInvoicesPage />} />
              <Route path="/sales/payments" element={<PaymentsReceivedPage />} />
              <Route path="/sales/credit-notes" element={<CreditNotesPage />} />
              <Route path="/sales/returns" element={<SalesReturnsPage />} />
              {/* Purchase */}
              <Route path="/purchase/vendors" element={<VendorsPage />} />
              <Route path="/purchase/orders" element={<PurchaseOrdersPage />} />
              <Route path="/purchase/orders/new" element={<PurchaseOrderEditorPage />} />
              <Route path="/purchase/orders/:id/edit" element={<PurchaseOrderEditorPage />} />
              <Route path="/purchase/orders/:id" element={<PurchaseOrderDetailPage />} />
              <Route path="/purchase/bills" element={<BillsPage />} />
              <Route path="/purchase/bills/new" element={<BillEditorPage />} />
              <Route path="/purchase/bills/:id/edit" element={<BillEditorPage />} />
              <Route path="/purchase/bills/:id" element={<BillDetailPage />} />
              <Route path="/purchase/recurring-bills" element={<RecurringBillsPage />} />
              <Route path="/purchase/payments" element={<PaymentsMadePage />} />
              <Route path="/purchase/vendor-credits" element={<VendorCreditsPage />} />
              <Route path="/purchase/returns" element={<PurchaseReturnsPage />} />
              {/* Inventory */}
              <Route path="/inventory/items" element={<ItemsPage />} />
              <Route path="/inventory/categories" element={<CategoriesPage />} />
              <Route path="/inventory/price-lists" element={<PriceListsPage />} />
              <Route path="/inventory/warehouses" element={<WarehousesPage />} />
              <Route path="/inventory/stock-transfers" element={<StockTransfersPage />} />
              <Route path="/inventory/adjustments" element={<AdjustmentsPage />} />
              <Route path="/inventory/stock-ledger" element={<StockLedgerPage />} />
              {/* Expenses */}
              <Route path="/expenses" element={<ExpensesPage />} />
              {/* Accounting */}
              <Route path="/accounting/chart" element={<ChartOfAccountsPage />} />
              <Route path="/accounting/journals" element={<JournalEntriesPage />} />
              <Route path="/accounting/ledger" element={<LedgerPage />} />
              <Route path="/accounting/trial-balance" element={<TrialBalancePage />} />
              <Route path="/accounting/pnl" element={<ProfitLossPage />} />
              <Route path="/accounting/balance-sheet" element={<BalanceSheetPage />} />
              <Route path="/accounting/cash-flow" element={<CashFlowPage />} />
              <Route path="/accounting/day-book" element={<DayBookPage />} />
              {/* GST */}
              <Route path="/gst/settings" element={<GSTSettingsPage />} />
              <Route path="/gst/gstr1" element={<GSTR1Page />} />
              <Route path="/gst/gstr3b" element={<GSTR3BPage />} />
              <Route path="/gst/hsn" element={<HSNSummaryPage />} />
              <Route path="/gst/einvoice" element={<EInvoicePage />} />
              <Route path="/gst/eway" element={<EWayBillPage />} />
              {/* POS */}
              <Route path="/pos" element={<POSPage />} />
              <Route path="/pos/sessions" element={<POSSessionsPage />} />
              <Route path="/pos/orders" element={<POSOrdersPage />} />
              {/* Automation */}
              <Route path="/automation/workflows" element={<WorkflowsPage />} />
              <Route path="/automation/reminders" element={<RemindersPage />} />
              {/* Reports & Settings */}
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
