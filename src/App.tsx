import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, matchPath } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PinnedProductProvider } from './contexts/PinnedProductContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Setup from './pages/Setup';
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
import Inbox from './pages/Inbox';
import SharePage from './pages/SharePage';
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
import Quickstart from './pages/Quickstart';
import ScenarioGuide from './pages/ScenarioGuide';
import AIAssistant from './pages/AIAssistant';
import UserManagement from './pages/admin/UserManagement';
import ScheduledTaskManagement from './pages/admin/ScheduledTaskManagement';
import ScheduledTaskDetail from './pages/admin/ScheduledTaskDetail';
import GitHubTaskHistory from './pages/admin/GitHubTaskHistory';
import AdminDashboard from './pages/admin/AdminDashboard';
import AISetting from './pages/admin/AISetting';
import './i18n';
import './App.css';
import { API_URL } from './config/api';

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

// 分享页路由：只从 URL 取产品 ID，不读登录态、不渲染侧边栏。
const ShareRoute: React.FC = () => {
  const location = useLocation();
  const match = matchPath({ path: '/share/:productId', end: true }, location.pathname);
  const productId = match?.params.productId || '';
  return <SharePage productId={productId} />;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();
  const [setupChecked, setSetupChecked] = useState(false);
  const [initialized, setInitialized] = useState(true);

  useEffect(() => {
    const checkSetupStatus = async () => {
      try {
        const response = await fetch(`${API_URL}/setup/status`);
        if (!response.ok) {
          setInitialized(true);
          return;
        }
        const data = await response.json();
        setInitialized(Boolean(data.initialized));
      } catch {
        // 如果接口不可达，按已初始化处理，避免阻塞正常使用
        setInitialized(true);
      } finally {
        setSetupChecked(true);
      }
    };

    checkSetupStatus();
  }, []);

  if (!setupChecked) {
    return <div>Loading...</div>;
  }

  if (!initialized) {
    return (
      <Routes>
        <Route path="/setup" element={<Setup />} />
        <Route path="*" element={<Navigate to="/setup" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/setup" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      {/* 对外分享页：免登录、只读。放在 ProtectedRoute 之外是关键——链接给
          客户/老板时不要求他们先注册登录。 */}
      <Route path="/share/:productId" element={<ShareRoute />} />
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
      <Route path="/quickstart" element={<ProtectedRoute><Quickstart /></ProtectedRoute>} />
      <Route path="/scenarios" element={<ProtectedRoute><ScenarioGuide /></ProtectedRoute>} />
      <Route path="/products/:id/scenarios" element={<ProtectedRoute><ScenarioGuide /></ProtectedRoute>} />
      <Route path="/ai" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
      <Route path="/products/:id/ai" element={<ProtectedRoute><AIAssistant /></ProtectedRoute>} />
      <Route path="/api-docs" element={<ProtectedRoute><ApiDocs /></ProtectedRoute>} />
      <Route path="/pinned-products" element={<ProtectedRoute><PinnedProductsManagement /></ProtectedRoute>} />
      <Route path="/api-tokens" element={<ProtectedRoute><ApiTokens /></ProtectedRoute>} />
      <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
      <Route path="/inbox" element={<ProtectedRoute><Inbox /></ProtectedRoute>} />
      <Route path="/github-api-tokens" element={<ProtectedRoute><GitHubApiTokens /></ProtectedRoute>} />
      <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/ai" element={<AdminRoute><AISetting /></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><UserManagement /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks" element={<AdminRoute><ScheduledTaskManagement /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks/github/history" element={<AdminRoute><GitHubTaskHistory /></AdminRoute>} />
      <Route path="/admin/scheduled-tasks/:taskId" element={<AdminRoute><ScheduledTaskDetail /></AdminRoute>} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

const PageTitleManager: React.FC = () => {
  const location = useLocation();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const pathname = location.pathname;
    const appName = t('login.title', 'GoodNewsRing');

    const routes: Array<{ pattern: string; title: string }> = [
      { pattern: '/setup', title: t('setup.pageTitle', 'Setup Wizard') },
      { pattern: '/login', title: t('login.welcome', 'Login') },
      { pattern: '/terms', title: t('terms.title', 'Terms of Service') },
      { pattern: '/share/:productId', title: t('share.pageTitle', 'Share') },
      { pattern: '/privacy', title: t('privacy.title', 'Privacy Policy') },
      { pattern: '/dashboard', title: t('dashboard.title', 'Dashboard') },
      { pattern: '/products', title: t('products.title', 'Products') },
      { pattern: '/products/create', title: t('products.createNew', 'Create Product') },
      { pattern: '/products/:id', title: t('products.editInfo', 'Product Detail') },
      { pattern: '/products/:id/edit', title: t('products.edit', 'Edit Product') },
      { pattern: '/products/:id/dashboard', title: t('productDashboard.pageTitle', 'Product Dashboard') },
      { pattern: '/products/:id/metrics', title: t('productMetrics.title', 'Metrics') },
      { pattern: '/products/:id/team', title: t('teamManagement.pageTitle', 'Team Management') },
      { pattern: '/products/:id/notifications', title: t('productNotifications.pageTitle', 'Notifications') },
      { pattern: '/products/:id/metrics/create', title: t('metricCreate.pageTitle', 'Create Metric') },
      { pattern: '/products/:id/metrics/:metricId/edit', title: t('metricEdit.pageTitle', 'Edit Metric') },
      { pattern: '/products/:id/metrics/:metricId', title: t('metricDetail.pageTitle', 'Metric Detail') },
      { pattern: '/products/:id/metrics/:metricId/alerts', title: t('metricAlerts.pageTitle', 'Alert Configuration') },
      { pattern: '/products/:id/metrics/:metricId/alerts/create', title: t('alertCreate.pageTitle', 'Create Alert') },
      { pattern: '/products/:id/metrics/:metricId/alerts/:alertId/edit', title: t('alertEdit.pageTitle', 'Edit Alert') },
      { pattern: '/quickstart', title: t('quickstart.title', 'Setup') },
      { pattern: '/scenarios', title: t('scenarioGuide.pageTitle', 'Scenarios') },
      { pattern: '/products/:id/scenarios', title: t('scenarioGuide.pageTitle', 'Scenarios') },
      { pattern: '/ai', title: t('aiAssistant.pageTitle', 'AI Assistant') },
      { pattern: '/products/:id/ai', title: t('aiAssistant.pageTitle', 'AI Assistant') },
      { pattern: '/api-docs', title: t('apiDocs.title', 'API Documentation') },
      { pattern: '/pinned-products', title: t('pinnedProducts.pageTitle', 'Pinned Products') },
      { pattern: '/api-tokens', title: t('apiTokens.pageTitle', 'API Tokens') },
      { pattern: '/messages', title: t('messages.title', 'Messages') },
      { pattern: '/inbox', title: t('nav.inbox', 'Inbox') },
      { pattern: '/github-api-tokens', title: t('githubApiTokens.pageTitle', 'GitHub API Tokens') },
      { pattern: '/admin', title: t('adminDashboard.title', 'Admin Dashboard') },
      { pattern: '/admin/users', title: t('userManagement.title', 'User Management') },
      { pattern: '/admin/ai', title: t('aiSetting.pageTitle', 'AI Model Settings') },
      { pattern: '/admin/scheduled-tasks', title: t('scheduledTasks.management.title', 'Scheduled Tasks') },
      { pattern: '/admin/scheduled-tasks/github/history', title: t('githubTaskHistory.title', 'Task History') },
      { pattern: '/admin/scheduled-tasks/:taskId', title: t('scheduledTasks.detail.title', 'Task Detail') },
    ];

    const matched = routes.find((route) => matchPath({ path: route.pattern, end: true }, pathname));
    document.title = matched ? `${matched.title} - ${appName}` : appName;

    // Keep document language in sync with selected locale.
    document.documentElement.lang = i18n.language === 'en-US' ? 'en' : 'zh-CN';
  }, [location.pathname, t, i18n.language]);

  return null;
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
              <PageTitleManager />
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
