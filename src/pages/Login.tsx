import React, { useEffect, useState } from 'react';
import { Button, Typography, Space, message } from 'antd';
import { GithubOutlined, UserOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { API_BASE_URL, API_URL } from '../config/api';
import LanguageSwitcher from '../components/LanguageSwitcher';

const { Title, Text } = Typography;

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [guestModeEnabled, setGuestModeEnabled] = useState(false);
  const [guestLoginLoading, setGuestLoginLoading] = useState(false);
  const [checkingGuestMode, setCheckingGuestMode] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      login(token).then(() => {
        navigate('/dashboard');
      });
    }
  }, [searchParams, login, navigate]);

  useEffect(() => {
    const checkGuestMode = async () => {
      try {
        const response = await fetch(`${API_URL}/config/guest-mode`);
        if (response.ok) {
          const data = await response.json();
          setGuestModeEnabled(data.enabled);
        }
      } catch (error) {
        console.error('检查游客模式状态失败:', error);
      } finally {
        setCheckingGuestMode(false);
      }
    };
    checkGuestMode();
  }, []);

  const handleGitHubLogin = () => {
    const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID || 'your-github-client-id';
    const redirectUri = encodeURIComponent(`${API_BASE_URL}/api/auth/github/callback`);
    const scope = 'user:email';
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}`;
  };

  const handleGuestLogin = async () => {
    setGuestLoginLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/guest/login`, {
        method: 'POST',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || t('login.guestFailed'));
      }
      const data = await response.json();
      await login(data.token);
      message.success(t('login.guestSuccess'));
      navigate('/dashboard');
    } catch (error) {
      console.error('游客登录失败:', error);
      message.error(error instanceof Error ? error.message : t('login.guestFailed'));
    } finally {
      setGuestLoginLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>
      {/* 左侧品牌区 */}
      <div
        style={{
          flex: 1,
          background: '#e74c3c',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 48,
          color: '#fff',
        }}
      >
        <div style={{ fontSize: 64, marginBottom: 24 }}>🎵</div>
        <Title level={1} style={{ color: '#fff', margin: 0, fontWeight: 400 }}>
          {t('login.title')}
        </Title>
        <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 16, marginTop: 8 }}>
          {t('login.subtitle')}
        </Text>
        <div
          style={{
            marginTop: 48,
            padding: '16px 0',
            borderTop: '1px solid rgba(255,255,255,0.2)',
            width: 200,
            textAlign: 'center',
          }}
        >
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14 }}>
            {t('login.slogan')}<br />{t('login.sloganDesc')}
          </Text>
        </div>
      </div>

      {/* 右侧登录区 */}
      <div
        style={{
          flex: 1,
          background: '#fff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 48,
          position: 'relative',
        }}
      >
        {/* 语言切换器 */}
        <div style={{ position: 'absolute', top: 16, right: 16 }}>
          <LanguageSwitcher />
        </div>

        <div style={{ width: '100%', maxWidth: 320 }}>
          <Title level={3} style={{ fontWeight: 400, marginBottom: 8 }}>
            {t('login.welcome')}
          </Title>
          <Text type="secondary">{t('login.selectMethod')}</Text>

          <Space direction="vertical" size={12} style={{ width: '100%', marginTop: 32 }}>
            <Button
              type="primary"
              size="large"
              icon={<GithubOutlined />}
              onClick={handleGitHubLogin}
              block
              style={{
                height: 48,
                background: '#24292e',
                border: 'none',
                borderRadius: 6,
              }}
            >
              {t('login.githubLogin')}
            </Button>

            {!checkingGuestMode && guestModeEnabled && (
              <Button
                size="large"
                icon={<UserOutlined />}
                onClick={handleGuestLogin}
                loading={guestLoginLoading}
                block
                style={{
                  height: 48,
                  borderRadius: 6,
                  borderColor: '#d9d9d9',
                }}
              >
                {t('login.guestLogin')}
              </Button>
            )}
          </Space>

          <div style={{ marginTop: 48 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('login.agreement')}
              <Link to="/terms" style={{ color: '#e74c3c' }}>{t('login.terms')}</Link>
              {t('login.and')}
              <Link to="/privacy" style={{ color: '#e74c3c' }}>{t('login.privacy')}</Link>
            </Text>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
