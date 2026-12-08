import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider, useToast } from '@/context/ToastContext';
import { subscribeForegroundMessages } from '@/services/messaging.service';
import { Layout } from '@/components/Layout';
import { AiSearchPage } from '@/pages/AiSearchPage';
import { AuthPage } from '@/pages/AuthPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ExplorePage } from '@/pages/ExplorePage';
import { LandingPage } from '@/pages/LandingPage';
import { MapPage } from '@/pages/MapPage';
import { MyReportsPage } from '@/pages/MyReportsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ReportDetailPage } from '@/pages/ReportDetailPage';
import { ReportWizardPage } from '@/pages/ReportWizardPage';

function ForegroundPushListener() {
  const { pushToast } = useToast();

  useEffect(() => {
    let unsub = () => {};
    subscribeForegroundMessages(({ title, body }) => {
      pushToast({ kind: 'info', title, description: body });
    }).then((fn) => {
      unsub = fn;
    });
    return () => unsub();
  }, [pushToast]);

  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ForegroundPushListener />
          <Layout>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/ai-search" element={<AiSearchPage />} />
              <Route path="/report" element={<ReportWizardPage />} />
              <Route path="/reports/:id" element={<ReportDetailPage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/my-reports" element={<MyReportsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
