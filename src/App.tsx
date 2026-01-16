import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PinnedProductProvider } from './contexts/PinnedProductContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import ProductCreate from './pages/ProductCreate';
import ProductEdit from './pages/ProductEdit';
import ProductDashboard from './pages/ProductDashboard';
import ProductMetrics from './pages/ProductMetrics';
import TeamManagement from './pages/TeamManagement';
import Messages from './pages/Messages';
import MetricDetail from './pages/MetricDetail';
import MetricAlerts from './pages/MetricAlerts';
import AlertCreate from './pages/AlertCreate';
import AlertEdit from './pages/AlertEdit';
import MetricCreate from './pages/MetricCreate';
import MetricEdit from './pages/MetricEdit';
import ApiDocs from './pages/ApiDocs';
import ApiTokens from './pages/ApiTokens';
import GitHubApiTokens from './pages/GitHubApiTokens';
import PinnedProductsManagement from './pages/PinnedProductsManagement';
import ProductNotifications from './pages/ProductNotifications';
import UserManagement from './pages/admin/UserManagement';
import ScheduledTaskManagement from './pages/admin/ScheduledTaskManagement';
import ScheduledTaskDetail from './pages/admin/ScheduledTaskDetail';
import GitHubTaskHistory from './pages/admin/GitHubTaskHistory';
import AdminDashboard from './pages/admin/AdminDashboard';
import './i18n';
import './App.css';

// 受保护的路由组件
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return <div>{t('common.loading')}</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
};

// 管理员路由组件
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return <div>{t('common.loading')}</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.is_admin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Layout>{children}</Layout>;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute><Products /></ProtectedRoute>} />
      <Route path="/products/create" element={<ProtectedRoute><ProductCreate /></ProtectedRoute>} />
      <Route path="/products/:id" element={<ProtectedRoute><ProductDetail /></ProtectedRoute>} />
      <Route path="/products/:id/edit" element={<ProtectedRoute><ProductEdit /></ProtectedRoute>} />
      <Route path="/products/:id/dashboard" element={<ProductDashboard />} />
      <Route path="/products/:id/metrics" element={<ProtectedRoute><ProductMetrics /></ProtectedRoute>} />
      <Route path="/products/:id/team" element={<ProtectedRoute><TeamManagement /></ProtectedRoute>} />
      <Route path="/products/:id/notifications" element={<ProtectedRoute><ProductNotifications /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/create" element={<ProtectedRoute><MetricCreate /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/:metricId/edit" element={<ProtectedRoute><MetricEdit /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/:metricId" element={<ProtectedRoute><MetricDetail /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/:metricId/alerts" element={<ProtectedRoute><MetricAlerts /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/:metricId/alerts/create" element={<ProtectedRoute><AlertCreate /></ProtectedRoute>} />
      <Route path="/products/:id/metrics/:metricId/alerts/:alertId/edit" element={<ProtectedRoute><AlertEdit /></ProtectedRoute>} />
      <Route path="/api-docs" element={<ProtectedRoute><ApiDocs /></ProtectedRoute>} />
      <Route path="/pinned-products" element={<ProtectedRoute><PinnedProductsManagement /></ProtectedRoute>} />
      <Route path="/api-tokens" element={<ProtectedRoute><ApiTokens /></ProtectedRoute>} />
      <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
      <Route path="/github-api-tokens" element={<ProtectedRoute><GitHubApiTokens /></ProtectedRoute>} />
      <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><UserManagement /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks" element={<AdminRoute><ScheduledTaskManagement /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks/github/history" element={<AdminRoute><GitHubTaskHistory /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks/:taskId" element={<AdminRoute><ScheduledTaskDetail /></AdminRoute>} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

const AppContent: React.FC = () => {
  const { i18n } = useTranslation();
  const [locale, setLocale] = useState(i18n.language === 'en-US' ? enUS : zhCN);

  useEffect(() => {
    const handleLanguageChange = () => {
      setLocale(i18n.language === 'en-US' ? enUS : zhCN);
    };
    
    i18n.on('languageChanged', handleLanguageChange);
    window.addEventListener('languageChange', handleLanguageChange);
    
    return () => {
      i18n.off('languageChanged', handleLanguageChange);
      window.removeEventListener('languageChange', handleLanguageChange);
    };
  }, [i18n]);

  return (
    <ConfigProvider locale={locale}>
      <ThemeProvider>
        <AuthProvider>
          <PinnedProductProvider>
            <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AppRoutes />
            </Router>
          </PinnedProductProvider>
        </AuthProvider>
      </ThemeProvider>
    </ConfigProvider>
  );
};

const App: React.FC = () => {
  return <AppContent />;
};

export default App;
