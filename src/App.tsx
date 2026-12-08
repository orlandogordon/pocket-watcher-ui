import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DEMO_MODE } from '@/lib/demo';
import { AuthProvider } from '@/contexts/AuthContext';
import { RequireAuth } from '@/components/layout/RequireAuth';
import { RequireAdmin } from '@/components/layout/RequireAdmin';
import { AppLayout } from '@/components/layout/AppLayout';
import { SignInPage } from '@/pages/SignInPage';
import { PageFallback } from '@/components/layout/PageFallback';

// Route-level code splitting: each page is its own chunk (PW-152).
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AccountsPage = lazy(() => import('@/pages/AccountsPage').then((m) => ({ default: m.AccountsPage })));
const AccountDetailPage = lazy(() => import('@/pages/AccountDetailPage').then((m) => ({ default: m.AccountDetailPage })));
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const TransactionsPage = lazy(() => import('@/pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })));
const InboxPage = lazy(() => import('@/pages/InboxPage').then((m) => ({ default: m.InboxPage })));
const TagsPage = lazy(() => import('@/pages/TagsPage').then((m) => ({ default: m.TagsPage })));
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })));
const BudgetTemplatesPage = lazy(() => import('@/pages/BudgetTemplatesPage').then((m) => ({ default: m.BudgetTemplatesPage })));
const UploadsPage = lazy(() => import('@/pages/UploadsPage').then((m) => ({ default: m.UploadsPage })));
const UploadHistoryPage = lazy(() => import('@/pages/UploadHistoryPage').then((m) => ({ default: m.UploadHistoryPage })));
const InvestmentsPage = lazy(() => import('@/pages/InvestmentsPage').then((m) => ({ default: m.InvestmentsPage })));
const InvestmentDetailPage = lazy(() => import('@/pages/InvestmentDetailPage').then((m) => ({ default: m.InvestmentDetailPage })));
const DebtPage = lazy(() => import('@/pages/DebtPage').then((m) => ({ default: m.DebtPage })));
const DebtDetailPage = lazy(() => import('@/pages/DebtDetailPage').then((m) => ({ default: m.DebtDetailPage })));
const PlansPage = lazy(() => import('@/pages/PlansPage').then((m) => ({ default: m.PlansPage })));
const PlanDetailPage = lazy(() => import('@/pages/PlanDetailPage').then((m) => ({ default: m.PlanDetailPage })));
const NetWorthPage = lazy(() => import('@/pages/NetWorthPage').then((m) => ({ default: m.NetWorthPage })));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/sign-in" element={<SignInPage />} />
            <Route element={<RequireAuth />}>
              {/* The bulk-import wizard has a free-form file dropzone, which the
                  demo can't allow (backend 403s non-sample uploads). Point it at
                  the samples-only uploads page instead. */}
              <Route
                path="onboarding"
                element={DEMO_MODE ? <Navigate to="/uploads" replace /> : <OnboardingPage />}
              />
              <Route element={<AppLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="accounts" element={<AccountsPage />} />
                <Route path="accounts/:id" element={<AccountDetailPage />} />
                <Route path="transactions" element={<TransactionsPage />} />
                <Route path="inbox" element={<InboxPage />} />
                <Route path="tags" element={<TagsPage />} />
                <Route path="budgets" element={<BudgetsPage />} />
                <Route path="budgets/templates" element={<BudgetTemplatesPage />} />
                <Route path="uploads" element={<UploadsPage />} />
                <Route path="uploads/history" element={<UploadHistoryPage />} />
                <Route path="investments" element={<InvestmentsPage />} />
                <Route path="investments/:accountUuid" element={<InvestmentDetailPage />} />
                <Route path="debt" element={<DebtPage />} />
                <Route path="debt/:accountUuid" element={<DebtDetailPage />} />
                <Route path="plans" element={<PlansPage />} />
                <Route path="plans/:uuid" element={<PlanDetailPage />} />
                <Route path="net-worth" element={<NetWorthPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route element={<RequireAdmin />}>
                  <Route path="admin" element={<AdminPage />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
