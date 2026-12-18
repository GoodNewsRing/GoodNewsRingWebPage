import React, { useEffect, useState } from 'react';
import { Button, Typography, Space, message } from 'antd';
import { GithubOutlined, UserOutlined, KeyOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { API_BASE_URL, API_URL } from '../config/api';
import LanguageSwitcher from '../components/LanguageSwitcher';

const { Title, Text } = Typography;

interface LoginProvider {
  id: string;
  kind: 'github' | 'oidc' | string;
  display_name: string;
  login_url: string;
}

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [guestModeEnabled, setGuestModeEnabled] = useState(false);
  const [providers, setProviders] = useState<LoginProvider[]>([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [guestLoginLoading, setGuestLoginLoading] = useState(false);
  const [checkingGuestMode, setCheckingGuestMode] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      login(token).then(() => {
        navigate('/dashboard');
      });
      return;
    }
    const error = searchParams.get('error');
    if (error) {
      message.error(t(`login.errors.${error}`, t('login.errors.default', '登录失败，请重试')));
    }
  }, [searchParams, login, navigate, t]);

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

  // 登录方式由后端 /auth/providers 下发（GitHub + 租户自带的 OIDC），
  // 前端不再在构建期写死 client_id。
  useEffect(() => {
    const loadProviders = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/providers`);
        if (response.ok) {
          const data = await response.json();
          setProviders(Array.isArray(data.providers) ? data.providers : []);
        }
      } catch (error) {
        console.error('获取登录方式失败:', error);
      } finally {
        setProvidersLoading(false);
      }
    };
    loadProviders();
  }, []);

  // GitHub 也是走 provider 列表；这里统一按后端下发的 login_url 跳转。
  const handleProviderLogin = (provider: LoginProvider) => {
    if (provider.kind === 'github') {
      // GitHub 由后端生成 state 并 302 到授权页，不前端拼参数。
      window.location.href = `${API_BASE_URL}/api/auth/github/login`;
      return;
    }
    window.location.href = provider.login_url.startsWith('http')
      ? provider.login_url
      : `${API_BASE_URL}${provider.login_url}`;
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
            {providersLoading && (
              <Button type="primary" size="large" loading block style={{ height: 48, borderRadius: 6 }} />
            )}
            {providers.map((provider) => (
              <Button
                key={provider.id}
                type="primary"
                size="large"
                icon={provider.kind === 'github' ? <GithubOutlined /> : <KeyOutlined />}
                onClick={() => handleProviderLogin(provider)}
                block
                style={{
                  height: 48,
                  ...(provider.kind === 'github'
                    ? { background: '#24292e', border: 'none', borderRadius: 6 }
                    : { borderRadius: 6 }),
                }}
              >
                {provider.kind === 'github' ? t('login.githubLogin') : provider.display_name}
              </Button>
            ))}

            {!providersLoading && providers.length === 0 && !guestModeEnabled && (
              <Text type="secondary">{t('login.noProviders')}</Text>
            )}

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
