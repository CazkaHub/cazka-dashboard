import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { LoadingBlock } from '@/components/ui/StateFeedback';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { AuditLogsPage } from '@/pages/AuditLogsPage';
import { LockerDetailPage } from '@/pages/LockerDetailPage';
import { LockersPage } from '@/pages/LockersPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { StationsPage } from '@/pages/StationsPage';
import { TariffsPage } from '@/pages/TariffsPage';
import { TransactionDetailPage } from '@/pages/TransactionDetailPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { UsersPage } from '@/pages/UsersPage';
import { logDiagnostic } from '@/utils/errorLogger';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EEEEEE] p-6">
        <div className="w-full max-w-sm">
          <LoadingBlock label="Checking session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  useEffect(() => {
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      logDiagnostic({
        level: 'error',
        category: 'runtime',
        code: 'ERR_UNHANDLED_REJECTION',
        message: reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection'),
      });
    };
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', onUnhandledRejection);
  }, []);

  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/overview" replace />} />
                <Route path="overview" element={<OverviewPage />} />
                <Route path="stations" element={<StationsPage />} />
                <Route path="lockers" element={<LockersPage />} />
                <Route path="lockers/:lockerId" element={<LockerDetailPage />} />
                <Route path="transactions" element={<TransactionsPage />} />
                <Route path="transactions/:sessionId" element={<TransactionDetailPage />} />
                <Route path="tariffs" element={<TariffsPage />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="audit-logs" element={<AuditLogsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
};

export default App;
