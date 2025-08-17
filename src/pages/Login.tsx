import React, { useEffect } from 'react';
import { Card, Button, Typography, Space, Divider } from 'antd';
import { GithubOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

const { Title, Paragraph } = Typography;

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    // 检查URL中是否有GitHub OAuth回调的token
    const token = searchParams.get('token');
    if (token) {
      login(token).then(() => {
        navigate('/dashboard');
      });
    }
  }, [searchParams, login, navigate]);

  const handleGitHubLogin = () => {
    // 重定向到GitHub OAuth
    const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID || 'your-github-client-id';
    const redirectUri = encodeURIComponent(`${API_BASE_URL}/api/auth/github/callback`);
    const scope = 'user:email';

    window.location.href = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}`;
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '20px',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 400,
          textAlign: 'center',
          borderRadius: '12px',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
        }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Title level={2} style={{ color: '#1890ff', margin: 0 }}>
              🎵 捷音坊
            </Title>
            <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
              战报喜报工具，鼓舞团队士气
            </Paragraph>
          </div>

          <Divider />

          <div>
            <Title level={4}>欢迎登录</Title>
            <Paragraph type="secondary">
              使用GitHub账号快速登录，分享您的成功战报
            </Paragraph>
          </div>

          <Button
            type="primary"
            size="large"
            icon={<GithubOutlined />}
            onClick={handleGitHubLogin}
            style={{
              width: '100%',
              height: '48px',
              fontSize: '16px',
              borderRadius: '8px',
            }}
          >
            使用 GitHub 登录
          </Button>

          <div>
            <Paragraph type="secondary" style={{ fontSize: '12px' }}>
              登录即表示您同意我们的服务条款和隐私政策
            </Paragraph>
          </div>
        </Space>
      </Card>
    </div>
  );
};

export default Login;
