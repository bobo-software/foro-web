import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider } from './components/auth/AuthProvider';
import { ProtectedRoute } from './components/elements/ProtectedRoute';
import { RequireSuperAdmin } from './components/elements/RequireSuperAdmin';
import { SubscriptionGate } from './components/elements/SubscriptionGate';
import { BronzeTierGate } from './components/elements/BronzeTierGate';
import { ErrorBoundary } from './components/error/ErrorBoundary';
import { ScrollToTop } from './components/ScrollToTop';
import { RouteLoadingFallback } from './components/error/RouteLoadingFallback';
import { useAuthSync } from './hooks/useAuthSync';
import { useTokenRefresh } from './hooks/useTokenRefresh';
import { usePrintLightMode } from './hooks/usePrintLightMode';
import { webSocketService } from './backend/services/WebSocketService';
import useAuthStore from './stores/data/AuthStore';
import useThemeStore from './stores/state/ThemeStore';
import './App.css';

// ── Eager-loaded (above the fold / small) ──────────────────────────
import { Landing } from './pages/Landing';
import { Login } from '@pages/auth/Login';
import { Register } from '@pages/auth/Register';

// ── Lazy-loaded (below login gate) ─────────────────────────────────
const VerifyOtp = lazy(() => import('@pages/auth/VerifyOtp').then((m) => ({ default: m.VerifyOtp })));
const SetupPassword = lazy(() =>
  import('@pages/auth/SetupPassword').then((m) => ({ default: m.SetupPassword }))
);
const ForgotPassword = lazy(() => import('@pages/auth/ForgotPassword').then((m) => ({ default: m.ForgotPassword })));
const VerifyForgotPasswordOtp = lazy(() => import('@pages/auth/VerifyForgotPasswordOtp').then((m) => ({ default: m.VerifyForgotPasswordOtp })));
const ResetPassword = lazy(() => import('@pages/auth/ResetPassword').then((m) => ({ default: m.ResetPassword })));
const PrivacyPolicy = lazy(() => import('@pages/legal/PrivacyPolicy').then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('@pages/legal/TermsOfService').then((m) => ({ default: m.TermsOfService })));
const AccountDeletion = lazy(() => import('@pages/legal/AccountDeletion').then((m) => ({ default: m.AccountDeletion })));
const Support = lazy(() => import('@pages/legal/Support').then((m) => ({ default: m.Support })));
const VatCalculatorPage = lazy(() =>
  import('@pages/public/VatCalculatorPage').then((m) => ({ default: m.VatCalculatorPage }))
);
const InvoiceGeneratorPage = lazy(() =>
  import('@pages/public/InvoiceGeneratorPage').then((m) => ({ default: m.InvoiceGeneratorPage }))
);
const ComparePage = lazy(() => import('@pages/public/ComparePage').then((m) => ({ default: m.ComparePage })));
const GuideInvoiceSouthAfricaPage = lazy(() =>
  import('@pages/public/GuideInvoiceSouthAfricaPage').then((m) => ({
    default: m.GuideInvoiceSouthAfricaPage,
  }))
);
const Onboard = lazy(() => import('@pages/admin/Onboard').then((m) => ({ default: m.Onboard })));
const AppLayout = lazy(() => import('./layouts/AppLayout').then((m) => ({ default: m.AppLayout })));
const DashboardPage = lazy(() => import('@pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const InvoiceDetailPage = lazy(() => import('@pages/admin/InvoiceDetailPage').then((m) => ({ default: m.InvoiceDetailPage })));
const InvoiceFormPage = lazy(() => import('@pages/admin/InvoiceFormPage').then((m) => ({ default: m.InvoiceFormPage })));
const CompaniesPage = lazy(() => import('@/pages/admin/companies/CompaniesPage').then((m) => ({ default: m.CompaniesPage })));
const CompanyDetailPage = lazy(() => import('@/pages/admin/companies/companyPage/CompanyDetailPage').then((m) => ({ default: m.CompanyDetailPage })));
const CompanyProjectsPage = lazy(() => import('@/pages/admin/companies/CompanyProjectsPage').then((m) => ({ default: m.CompanyProjectsPage })));
const ProjectDetailPage = lazy(() => import('@/pages/admin/companies/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })));
const MyTasksPage = lazy(() => import('@/pages/admin/tasks/MyTasksPage').then((m) => ({ default: m.MyTasksPage })));
const ProjectsOverviewPage = lazy(() =>
  import('@/pages/admin/projects/ProjectsOverviewPage').then((m) => ({ default: m.ProjectsOverviewPage }))
);
const CompanyInvitePage = lazy(() => import('@/pages/companyInvite/CompanyInvitePage').then((m) => ({ default: m.CompanyInvitePage })));
const CompanyInvitePostAuth = lazy(() => import('@/pages/companyInvite/CompanyInvitePostAuth').then((m) => ({ default: m.CompanyInvitePostAuth })));
const ReceivedDocumentPage = lazy(() => import('@/pages/admin/companies/ReceivedDocumentPage').then((m) => ({ default: m.ReceivedDocumentPage })));
const CompanyFormPage = lazy(() => import('@/pages/admin/companies/CompanyFormPage').then((m) => ({ default: m.CompanyFormPage })));
const ItemsPage = lazy(() => import('@pages/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })));
const ItemDetailPage = lazy(() => import('@pages/admin/ItemDetailPage').then((m) => ({ default: m.ItemDetailPage })));
const ItemFormPage = lazy(() => import('@pages/admin/ItemFormPage').then((m) => ({ default: m.ItemFormPage })));
const DocumentsPage = lazy(() => import('@pages/admin/DocumentsPage').then((m) => ({ default: m.DocumentsPage })));
const InvoiceList = lazy(() => import('@/components/elements/InvoiceList').then((m) => ({ default: m.InvoiceList })));
const QuotationList = lazy(() => import('@/components/elements/QuotationList').then((m) => ({ default: m.QuotationList })));
const ReceivedDocumentsTab = lazy(() => import('@pages/admin/documents/ReceivedDocumentsTab').then((m) => ({ default: m.ReceivedDocumentsTab })));
const DocumentsTrashPage = lazy(() => import('@pages/admin/DocumentsTrashPage').then((m) => ({ default: m.DocumentsTrashPage })));
const SigningDocumentList = lazy(() => import('@pages/admin/signing/SigningDocumentList').then((m) => ({ default: m.SigningDocumentList })));
const SigningDocumentFormPage = lazy(() => import('@pages/admin/signing/SigningDocumentFormPage').then((m) => ({ default: m.SigningDocumentFormPage })));
const SigningDocumentDetailPage = lazy(() => import('@pages/admin/signing/SigningDocumentDetailPage').then((m) => ({ default: m.SigningDocumentDetailPage })));
const PaymentsSummaryPage = lazy(() => import('@pages/admin/purchasing/PaymentsSummaryPage').then((m) => ({ default: m.PaymentsSummaryPage })));
const PurchaseOrderListPage = lazy(() => import('@pages/admin/purchasing/PurchaseOrderListPage').then((m) => ({ default: m.PurchaseOrderListPage })));
const PurchaseOrderFormPage = lazy(() => import('@pages/admin/purchasing/PurchaseOrderFormPage').then((m) => ({ default: m.PurchaseOrderFormPage })));
const PurchaseOrderDetailPage = lazy(() => import('@pages/admin/purchasing/PurchaseOrderDetailPage').then((m) => ({ default: m.PurchaseOrderDetailPage })));
const RecordExpensePage = lazy(() => import('@pages/admin/purchasing/RecordExpensePage').then((m) => ({ default: m.RecordExpensePage })));
const ExpensesPage = lazy(() => import('@pages/admin/purchasing/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const ExpenseFormPage = lazy(() => import('@pages/admin/purchasing/ExpenseFormPage').then((m) => ({ default: m.ExpenseFormPage })));
const ExpenseCreatePage = lazy(() => import('@pages/admin/purchasing/ExpenseCreatePage').then((m) => ({ default: m.ExpenseCreatePage })));
const PayrollPage = lazy(() => import('@pages/admin/payroll/PayrollPage').then((m) => ({ default: m.PayrollPage })));
const TaxPage = lazy(() => import('@pages/admin/tax/TaxPage').then((m) => ({ default: m.TaxPage })));
const TaxOverviewPage = lazy(() => import('@pages/admin/tax/TaxOverviewPage').then((m) => ({ default: m.TaxOverviewPage })));
const TaxProfilePage = lazy(() => import('@pages/admin/tax/TaxProfilePage').then((m) => ({ default: m.TaxProfilePage })));
const TaxReturnsPage = lazy(() => import('@pages/admin/tax/TaxReturnsPage').then((m) => ({ default: m.TaxReturnsPage })));
const BudgetingPage = lazy(() => import('@pages/admin/budgeting/BudgetingPage').then((m) => ({ default: m.BudgetingPage })));
const BudgetFormPage = lazy(() => import('@pages/admin/budgeting/BudgetFormPage').then((m) => ({ default: m.BudgetFormPage })));
const BudgetDetailPage = lazy(() => import('@pages/admin/budgeting/BudgetDetailPage').then((m) => ({ default: m.BudgetDetailPage })));
const BudgetCategoriesPage = lazy(() => import('@pages/admin/budgeting/BudgetCategoriesPage').then((m) => ({ default: m.BudgetCategoriesPage })));
const AgedReportPage = lazy(() => import('@pages/admin/reports/AgedReportPage').then((m) => ({ default: m.AgedReportPage })));
const DunningPage = lazy(() => import('@pages/admin/reports/DunningPage').then((m) => ({ default: m.DunningPage })));
const VatReportPage = lazy(() => import('@pages/admin/reports/VatReportPage').then((m) => ({ default: m.VatReportPage })));
const CashFlowForecastPage = lazy(() => import('@pages/admin/reports/CashFlowForecastPage').then((m) => ({ default: m.CashFlowForecastPage })));
const ProjectProfitabilityPage = lazy(() => import('@pages/admin/reports/ProjectProfitabilityPage').then((m) => ({ default: m.ProjectProfitabilityPage })));
const PracticePage = lazy(() => import('@pages/admin/practice/PracticePage').then((m) => ({ default: m.PracticePage })));
const PracticeClientPage = lazy(() => import('@pages/admin/practice/PracticeClientPage').then((m) => ({ default: m.PracticeClientPage })));
const DocumentRequestPortalPage = lazy(() => import('@pages/practice/DocumentRequestPortalPage').then((m) => ({ default: m.DocumentRequestPortalPage })));
const AccountingPage = lazy(() => import('@pages/admin/accounting/AccountingPage').then((m) => ({ default: m.AccountingPage })));
const InventoryReportPage = lazy(() => import('@pages/admin/reports/InventoryReportPage').then((m) => ({ default: m.InventoryReportPage })));
const RecurringInvoicesPage = lazy(() => import('@pages/admin/recurring/RecurringInvoicesPage').then((m) => ({ default: m.RecurringInvoicesPage })));
const TaxReturnDetailPage = lazy(() => import('@pages/admin/tax/TaxReturnDetailPage').then((m) => ({ default: m.TaxReturnDetailPage })));
const EmployeeListPage = lazy(() => import('@pages/admin/payroll/EmployeeListPage').then((m) => ({ default: m.EmployeeListPage })));
const EmployeeFormPage = lazy(() => import('@pages/admin/payroll/EmployeeFormPage').then((m) => ({ default: m.EmployeeFormPage })));
const EmployeeDetailPage = lazy(() => import('@pages/admin/payroll/EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })));
const EmployerSettingsPage = lazy(() => import('@pages/admin/payroll/EmployerSettingsPage').then((m) => ({ default: m.EmployerSettingsPage })));
const PayRunListPage = lazy(() => import('@pages/admin/payroll/PayRunListPage').then((m) => ({ default: m.PayRunListPage })));
const PayRunFormPage = lazy(() => import('@pages/admin/payroll/PayRunFormPage').then((m) => ({ default: m.PayRunFormPage })));
const PayRunDetailPage = lazy(() => import('@pages/admin/payroll/PayRunDetailPage').then((m) => ({ default: m.PayRunDetailPage })));
const Emp201ListPage = lazy(() => import('@pages/admin/payroll/Emp201ListPage').then((m) => ({ default: m.Emp201ListPage })));
const Emp201FormPage = lazy(() => import('@pages/admin/payroll/Emp201FormPage').then((m) => ({ default: m.Emp201FormPage })));
const Emp201DetailPage = lazy(() => import('@pages/admin/payroll/Emp201DetailPage').then((m) => ({ default: m.Emp201DetailPage })));
const YearEndListPage = lazy(() => import('@pages/admin/payroll/YearEndListPage').then((m) => ({ default: m.YearEndListPage })));
const YearEndFormPage = lazy(() => import('@pages/admin/payroll/YearEndFormPage').then((m) => ({ default: m.YearEndFormPage })));
const YearEndDetailPage = lazy(() => import('@pages/admin/payroll/YearEndDetailPage').then((m) => ({ default: m.YearEndDetailPage })));
const Emp501ListPage = lazy(() => import('@pages/admin/payroll/Emp501ListPage').then((m) => ({ default: m.Emp501ListPage })));
const Emp501FormPage = lazy(() => import('@pages/admin/payroll/Emp501FormPage').then((m) => ({ default: m.Emp501FormPage })));
const Emp501DetailPage = lazy(() => import('@pages/admin/payroll/Emp501DetailPage').then((m) => ({ default: m.Emp501DetailPage })));
const PayrollOverviewPage = lazy(() => import('@pages/admin/payroll/PayrollOverviewPage').then((m) => ({ default: m.PayrollOverviewPage })));
const SupplierListPage = lazy(() => import('@/pages/admin/suppliers/SupplierListPage').then((m) => ({ default: m.SupplierListPage })));
const SupplierFormPage = lazy(() => import('@/pages/admin/suppliers/SupplierFormPage').then((m) => ({ default: m.SupplierFormPage })));
const SupplierDetailPage = lazy(() => import('@/pages/admin/suppliers/supplierPage/SupplierDetailPage').then((m) => ({ default: m.SupplierDetailPage })));
const QuotationListPage = lazy(() => import('@pages/admin/QuotationListPage').then((m) => ({ default: m.QuotationListPage })));
const QuotationDetailPage = lazy(() => import('@pages/admin/QuotationDetailPage').then((m) => ({ default: m.QuotationDetailPage })));
const QuotationFormPage = lazy(() => import('@pages/admin/QuotationFormPage').then((m) => ({ default: m.QuotationFormPage })));
const StatementsPage = lazy(() => import('@pages/admin/StatementsPage').then((m) => ({ default: m.StatementsPage })));
const PaymentsPage = lazy(() => import('@pages/admin/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const PaymentFormPage = lazy(() => import('@pages/admin/PaymentFormPage').then((m) => ({ default: m.PaymentFormPage })));
const SettingsPage = lazy(() => import('@/pages/admin/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const BusinessSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.BusinessSettingsTab })));
const BankingSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.BankingSettingsTab })));
const DocumentSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.DocumentSettingsTab })));
const StatementsSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.StatementsSettingsTab })));
const PreferencesSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.PreferencesSettingsTab })));
const TeamSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.TeamSettingsTab })));
const ConnectionsSettingsTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.ConnectionsSettingsTab })));
const AuditTrailTab = lazy(() => import('@pages/admin/settings/tabs').then((m) => ({ default: m.AuditTrailTab })));
const BillingPage = lazy(() => import('@/pages/admin/billing/BillingPage').then((m) => ({ default: m.BillingPage })));
const AssistantPage = lazy(() => import('@/pages/admin/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const PaymentSuccess = lazy(() => import('@pages/payment/PaymentSuccess').then((m) => ({ default: m.PaymentSuccess })));
const PaymentCancel = lazy(() => import('@pages/payment/PaymentCancel').then((m) => ({ default: m.PaymentCancel })));
const InviteAccept = lazy(() => import('@pages/team/InviteAccept').then((m) => ({ default: m.InviteAccept })));
const InvitePostAuth = lazy(() => import('@pages/team/InvitePostAuth').then((m) => ({ default: m.InvitePostAuth })));
const PortalLandingPage = lazy(() => import('@pages/portal/PortalLandingPage').then((m) => ({ default: m.PortalLandingPage })));
const PortalProjectViewPage = lazy(() => import('@pages/portal/PortalProjectViewPage').then((m) => ({ default: m.PortalProjectViewPage })));
const DocumentSigningPage = lazy(() => import('@pages/sign/DocumentSigningPage').then((m) => ({ default: m.DocumentSigningPage })));
const StatementPortalEntryPage = lazy(() => import('@pages/statements/StatementPortalEntryPage').then((m) => ({ default: m.StatementPortalEntryPage })));
const StatementPortalViewPage = lazy(() => import('@pages/statements/StatementPortalViewPage').then((m) => ({ default: m.StatementPortalViewPage })));
const StatementPortalInvoiceViewPage = lazy(() => import('@pages/statements/StatementPortalInvoiceViewPage').then((m) => ({ default: m.StatementPortalInvoiceViewPage })));
const RequestLogsPage = lazy(() => import('@pages/superadmin/RequestLogsPage').then((m) => ({ default: m.RequestLogsPage })));
const KnownCompaniesPage = lazy(() => import('@pages/superadmin/KnownCompaniesPage').then((m) => ({ default: m.KnownCompaniesPage })));
const AssistantMetricsPage = lazy(() => import('@pages/superadmin/AssistantMetricsPage').then((m) => ({ default: m.AssistantMetricsPage })));
const PromoCodesPage = lazy(() => import('@pages/superadmin/PromoCodesPage').then((m) => ({ default: m.PromoCodesPage })));
const WelcomePage = lazy(() => import('@pages/WelcomePage').then((m) => ({ default: m.WelcomePage })));

/**
 * Redirects legacy Payments / Purchasing URLs to the unified Finance section,
 * preserving sub-paths (create/edit/detail) and query strings.
 */
function LegacyFinanceRedirect() {
  const location = useLocation();
  let target = location.pathname;
  if (target === '/app/purchasing' || target === '/app/purchasing/') {
    target = '/app/finance/summary';
  } else if (target.startsWith('/app/purchasing/')) {
    target = `/app/finance/${target.slice('/app/purchasing/'.length)}`;
  } else if (target === '/app/purchasing/suppliers' || target.startsWith('/app/purchasing/suppliers/')) {
    target = `/app/companies/suppliers${target.slice('/app/purchasing/suppliers'.length)}`;
  } else if (target === '/app/payments' || target === '/app/payments/') {
    target = '/app/finance/payments';
  } else if (target.startsWith('/app/payments/')) {
    target = `/app/finance/payments/${target.slice('/app/payments/'.length)}`;
  }
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
}

/** Redirects legacy standalone Accounts URLs into the Expenses → Accounts tab. */
function LegacyFinanceAccountsRedirect() {
  const location = useLocation();
  const suffix = location.pathname.replace(/^\/app\/finance\/accounts\/?/, '');
  const target = suffix
    ? `/app/finance/expenses/accounts/${suffix}`
    : '/app/finance/expenses/accounts';
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
}

/** Redirects legacy Finance purchase-order URLs to the Documents purchase-order routes. */
function LegacyFinanceOrdersRedirect() {
  const location = useLocation();
  const suffix = location.pathname.replace(/^\/app\/finance\/orders\/?/, '');
  const target = suffix
    ? `/app/documents/purchase-orders/${suffix}`
    : '/app/documents/purchase-orders';
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
}

/**
 * Redirects the old Finance-owned supplier URLs to the Companies → Suppliers section,
 * preserving sub-paths and query strings.
 */
function LegacySupplierRedirect() {
  const location = useLocation();
  const suffix = location.pathname.startsWith('/app/finance/suppliers/')
    ? location.pathname.slice('/app/finance/suppliers'.length)
    : '';
  return <Navigate to={`/app/companies/suppliers${suffix}${location.search}${location.hash}`} replace />;
}

/**
 * Auth and WebSocket hooks wrapper component
 * Activates multi-tab sync, proactive token refresh, and WebSocket connection
 */
function AuthHooks() {
  useAuthSync();
  useTokenRefresh();

  // This component mounts on app load regardless of auth state (it lives
  // above the public routes), so the socket connection must react to
  // isAuthenticated changing rather than only running once on mount —
  // otherwise a visitor who logs in without a full page reload never gets
  // a realtime connection.
  const isAuthenticated = useAuthStore((s) => !!(s.sessionUser?.accessToken || s.accessToken));

  useEffect(() => {
    if (!isAuthenticated) {
      webSocketService.disconnect();
      return;
    }

    webSocketService.init();

    return () => {
      webSocketService.disconnect();
    };
  }, [isAuthenticated]);

  return null;
}

/**
 * Unauthorized page component
 */
function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-4">403</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          You don't have permission to access this page.
        </p>
        <a
          href="/app/dashboard"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors"
        >
          Go to Dashboard
        </a>
      </div>
    </div>
  );
}

function App() {
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  usePrintLightMode();

  return (
    <ErrorBoundary>
      <AuthProvider verifyOnMount={true}>
        <AuthHooks />
        <ScrollToTop />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
            <Route
              path="/setup-password"
              element={
                <ProtectedRoute>
                  <SetupPassword />
                </ProtectedRoute>
              }
            />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/verify" element={<VerifyForgotPasswordOtp />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/account-deletion" element={<AccountDeletion />} />
            <Route path="/data-deletion" element={<Navigate to="/account-deletion" replace />} />
            <Route path="/support" element={<Support />} />
            <Route path="/tools/vat-calculator" element={<VatCalculatorPage />} />
            <Route path="/tools/invoice-generator" element={<InvoiceGeneratorPage />} />
            <Route path="/guides/how-to-create-an-invoice-south-africa" element={<GuideInvoiceSouthAfricaPage />} />
            <Route path="/compare/:slug" element={<ComparePage />} />
            <Route path="/compare" element={<Navigate to="/compare/foro-vs-sage" replace />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route path="/superadmin/request-logs" element={<Navigate to="/app/request-logs" replace />} />
            <Route path="/superadmin/known-companies" element={<Navigate to="/app/known-companies" replace />} />
            <Route path="/superadmin/promo-codes" element={<Navigate to="/app/promo-codes" replace />} />
            <Route path="/invite/:token" element={<InviteAccept />} />
            <Route path="/invite/:token/accept" element={<InvitePostAuth />} />
            <Route path="/company-invite/:token" element={<CompanyInvitePage />} />
            <Route path="/company-invite/:token/accept" element={<CompanyInvitePostAuth />} />
            <Route path="/document-request/:token" element={<DocumentRequestPortalPage />} />
            <Route path="/portal/v/:portalToken" element={<PortalProjectViewPage />} />
            <Route path="/portal" element={<PortalLandingPage />} />
            <Route path="/statements" element={<StatementPortalEntryPage />} />
            <Route path="/sign/:token" element={<DocumentSigningPage />} />
            <Route path="/statements/:companyId" element={<StatementPortalViewPage />} />
            <Route path="/statements/:companyId/invoices/:invoiceId" element={<StatementPortalInvoiceViewPage />} />
            <Route path="/payment/success" element={<PaymentSuccess />} />
            <Route path="/payment/cancel" element={<PaymentCancel />} />

            {/* Onboarding - requires auth but no role check */}
            <Route path="/onboard" element={<ProtectedRoute><Onboard /></ProtectedRoute>} />

            {/* Protected app routes */}
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <SubscriptionGate>
                    <AppLayout />
                  </SubscriptionGate>
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="request-logs" element={<RequireSuperAdmin><RequestLogsPage /></RequireSuperAdmin>} />
              <Route path="known-companies" element={<RequireSuperAdmin><KnownCompaniesPage /></RequireSuperAdmin>} />
              <Route path="assistant-metrics" element={<RequireSuperAdmin><AssistantMetricsPage /></RequireSuperAdmin>} />
              <Route path="promo-codes" element={<RequireSuperAdmin><PromoCodesPage /></RequireSuperAdmin>} />
              <Route path="tasks" element={<MyTasksPage />} />
              <Route path="projects" element={<ProjectsOverviewPage />} />
              <Route path="companies" element={<Outlet />}>
                <Route index element={<CompaniesPage />} />
                <Route path="clients" element={<Navigate to="/app/companies" replace />} />
                <Route path="suppliers" element={<SupplierListPage />} />
                <Route path="suppliers/create" element={<SupplierFormPage />} />
                <Route path="suppliers/:id" element={<SupplierDetailPage />} />
                <Route path="suppliers/:id/edit" element={<SupplierFormPage />} />
                <Route path="create" element={<CompanyFormPage />} />
                <Route path=":id" element={<CompanyDetailPage />} />
                <Route path=":id/projects/:projectId" element={<ProjectDetailPage />} />
                <Route path=":id/projects" element={<CompanyProjectsPage />} />
                <Route path=":id/edit" element={<CompanyFormPage />} />
                <Route path=":id/received/:kind/:docId" element={<ReceivedDocumentPage />} />
              </Route>
              <Route path="invoices" element={<Outlet />}>
                <Route index element={<Navigate to="/app/dashboard" replace />} />
                <Route path="create" element={<InvoiceFormPage />} />
                <Route path=":id" element={<InvoiceDetailPage />} />
                <Route path=":id/edit" element={<InvoiceFormPage />} />
              </Route>
              <Route path="items" element={<Outlet />}>
                <Route index element={<ItemsPage />} />
                <Route path="create" element={<ItemFormPage />} />
                <Route path=":id" element={<ItemDetailPage />} />
                <Route path=":id/edit" element={<ItemFormPage />} />
              </Route>
              <Route path="documents" element={<DocumentsPage />}>
                <Route index element={<Navigate to="invoices" replace />} />
                <Route path="invoices" element={<InvoiceList />} />
                <Route path="quotations" element={<QuotationList />} />
                <Route path="credit-notes" element={<InvoiceList documentKind="credit_note" />} />
                <Route path="pro-formas" element={<InvoiceList documentKind="proforma" />} />
                <Route path="signing" element={<SigningDocumentList />} />
                <Route path="received" element={<ReceivedDocumentsTab />} />
                <Route path="purchase-orders" element={<PurchaseOrderListPage />} />
                <Route path="recurring" element={<RecurringInvoicesPage />} />
                <Route path="trash" element={<DocumentsTrashPage />} />
              </Route>
              <Route path="documents/signing/new" element={<SigningDocumentFormPage />} />
              <Route path="documents/signing/:id" element={<SigningDocumentDetailPage />} />
              <Route path="documents/signing/:id/edit" element={<SigningDocumentFormPage />} />
              <Route path="documents/purchase-orders/create" element={<PurchaseOrderFormPage />} />
              <Route path="documents/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
              <Route path="documents/purchase-orders/:id/edit" element={<PurchaseOrderFormPage />} />
              <Route path="finance" element={<Navigate to="/app/finance/payments" replace />} />
              <Route path="finance/summary" element={<PaymentsSummaryPage />} />
              <Route path="finance/payments" element={<PaymentsPage />} />
              <Route path="finance/payments/summary" element={<PaymentsPage />} />
              <Route path="finance/bills" element={<Navigate to="/app/finance/expenses" replace />} />
              <Route path="finance/expenses" element={<ExpensesPage />} />
              <Route path="finance/expenses/summary" element={<ExpensesPage />} />
              <Route path="finance/expenses/receipts" element={<ExpensesPage />} />
              <Route path="finance/accounts" element={<LegacyFinanceAccountsRedirect />} />
              <Route path="finance/accounts/*" element={<LegacyFinanceAccountsRedirect />} />
              <Route path="finance/expenses/accounts" element={<ExpensesPage />} />
              <Route path="finance/expenses/accounts/new" element={<ExpensesPage />} />
              <Route path="finance/expenses/accounts/:id" element={<ExpensesPage />} />
              <Route path="finance/expenses/accounts/:id/edit" element={<ExpensesPage />} />
              <Route path="finance/expenses/accounts/:id/payments" element={<ExpensesPage />} />
              <Route path="finance/payments/create" element={<PaymentFormPage />} />
              <Route path="finance/payments/:id/edit" element={<PaymentFormPage />} />
              <Route path="finance/bills/record-expense" element={<RecordExpensePage />} />
              <Route path="finance/expenses/create" element={<ExpenseCreatePage />} />
              <Route path="finance/expenses/:id/edit" element={<ExpenseFormPage />} />
              <Route path="finance/orders" element={<LegacyFinanceOrdersRedirect />} />
              <Route path="finance/orders/*" element={<LegacyFinanceOrdersRedirect />} />
              {/* Legacy Payments / Purchasing URLs redirect into Finance */}
              <Route path="purchasing/*" element={<LegacyFinanceRedirect />} />
              <Route path="payments/*" element={<LegacyFinanceRedirect />} />
              {/* Legacy supplier URLs redirect into Companies → Suppliers */}
              <Route path="finance/suppliers" element={<LegacySupplierRedirect />} />
              <Route path="finance/suppliers/*" element={<LegacySupplierRedirect />} />
              <Route path="payroll" element={<BronzeTierGate feature="Payroll"><PayrollPage /></BronzeTierGate>}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<PayrollOverviewPage />} />
                <Route path="employees" element={<EmployeeListPage />} />
                <Route path="runs" element={<PayRunListPage />} />
                <Route path="emp201" element={<Emp201ListPage />} />
                <Route path="emp501" element={<Emp501ListPage />} />
                <Route path="year-end" element={<YearEndListPage />} />
                <Route path="employer" element={<EmployerSettingsPage />} />
              </Route>
              <Route path="payroll/employees/create" element={<BronzeTierGate feature="Payroll"><EmployeeFormPage /></BronzeTierGate>} />
              <Route path="payroll/employees/:id" element={<BronzeTierGate feature="Payroll"><EmployeeDetailPage /></BronzeTierGate>} />
              <Route path="payroll/employees/:id/edit" element={<BronzeTierGate feature="Payroll"><EmployeeFormPage /></BronzeTierGate>} />
              <Route path="payroll/runs/create" element={<BronzeTierGate feature="Payroll"><PayRunFormPage /></BronzeTierGate>} />
              <Route path="payroll/runs/:id" element={<BronzeTierGate feature="Payroll"><PayRunDetailPage /></BronzeTierGate>} />
              <Route path="payroll/emp201/create" element={<BronzeTierGate feature="Payroll"><Emp201FormPage /></BronzeTierGate>} />
              <Route path="payroll/emp201/:id" element={<BronzeTierGate feature="Payroll"><Emp201DetailPage /></BronzeTierGate>} />
              <Route path="payroll/year-end/create" element={<BronzeTierGate feature="Payroll"><YearEndFormPage /></BronzeTierGate>} />
              <Route path="payroll/year-end/:id" element={<BronzeTierGate feature="Payroll"><YearEndDetailPage /></BronzeTierGate>} />
              <Route path="payroll/emp501/create" element={<BronzeTierGate feature="Payroll"><Emp501FormPage /></BronzeTierGate>} />
              <Route path="payroll/emp501/:id" element={<BronzeTierGate feature="Payroll"><Emp501DetailPage /></BronzeTierGate>} />
              <Route path="tax" element={<BronzeTierGate feature="Tax"><TaxPage /></BronzeTierGate>}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<TaxOverviewPage />} />
                <Route path="returns" element={<TaxReturnsPage />} />
                <Route path="returns/:id" element={<TaxReturnDetailPage />} />
                <Route path="profile" element={<TaxProfilePage />} />
              </Route>
              <Route path="budgeting" element={<BudgetingPage />} />
              <Route path="budgeting/budgets/create" element={<BudgetFormPage />} />
              <Route path="budgeting/budgets/:id" element={<BudgetDetailPage />} />
              <Route path="budgeting/budgets/:id/edit" element={<BudgetFormPage />} />
              <Route path="budgeting/categories" element={<BudgetCategoriesPage />} />
              <Route path="reports" element={<Navigate to="/app/reports/aged" replace />} />
              <Route path="reports/aged" element={<AgedReportPage />} />
              <Route path="reports/dunning" element={<DunningPage />} />
              <Route path="reports/vat" element={<VatReportPage />} />
              <Route path="reports/cash-flow" element={<CashFlowForecastPage />} />
              <Route path="reports/project-profitability" element={<ProjectProfitabilityPage />} />
              <Route path="reports/inventory" element={<InventoryReportPage />} />
              <Route path="accounting" element={<AccountingPage />} />
              <Route path="practice" element={<PracticePage />} />
              <Route path="practice/clients/:businessId" element={<PracticeClientPage />} />
              <Route path="quotations" element={<Outlet />}>
                <Route index element={<QuotationListPage />} />
                <Route path="create" element={<QuotationFormPage />} />
                <Route path=":id" element={<QuotationDetailPage />} />
                <Route path=":id/edit" element={<QuotationFormPage />} />
              </Route>
              <Route path="statements" element={<StatementsPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="settings" element={<SettingsPage />}>
                <Route index element={<BusinessSettingsTab />} />
                <Route path="banking" element={<BankingSettingsTab />} />
                <Route path="documents" element={<DocumentSettingsTab />} />
                <Route path="statements" element={<StatementsSettingsTab />} />
                <Route path="preferences" element={<PreferencesSettingsTab />} />
                <Route path="team" element={<TeamSettingsTab />} />
                <Route path="audit" element={<AuditTrailTab />} />
                <Route path="connections" element={<ConnectionsSettingsTab />} />
              </Route>
            </Route>

            {/* Catch all - redirect to home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
