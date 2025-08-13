import React from 'react';
import { Layout as AntLayout, Menu, Avatar, Dropdown, Space, Typography, Tooltip } from 'antd';
import { UserOutlined, DashboardOutlined, AppstoreOutlined, LogoutOutlined, GithubOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './Layout.css';

const { Header, Content } = AntLayout;
const { Title } = Typography;

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '仪表板',
    },
    {
      key: '/products',
      icon: <AppstoreOutlined />,
      label: '产品管理',
    },
  ];

  const userMenuItems = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: logout,
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const handleGithubClick = () => {
    window.open('https://github.com/GoodNewsRing/GoodNewsRing', '_blank');
  };

  return (
    <AntLayout className="top-nav-layout">
      <Header className="top-nav-header">
        <div className="header-left">
          <div className="logo">
            <Title level={4} style={{ margin: 0, color: '#1890ff' }}>
              🎵 捷音坊
            </Title>
          </div>
          <Menu
            mode="horizontal"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={handleMenuClick}
            className="top-nav-menu"
          />
        </div>
        <div className="header-right">
          <Space size="middle">
            <Tooltip title="去Github star支持一下！" placement="bottom">
              <div className="github-link" onClick={handleGithubClick}>
                <GithubOutlined />
              </div>
            </Tooltip>
            <Dropdown
              menu={{ items: userMenuItems }}
              placement="bottomRight"
            >
              <Space className="user-info">
                <Avatar
                  size="small"
                  icon={<UserOutlined />}
                  src={user?.avatar}
                />
                <span className="username">{user?.username}</span>
              </Space>
            </Dropdown>
          </Space>
        </div>
      </Header>
      <Content className="main-content">
        {children}
      </Content>
    </AntLayout>
  );
};

export default Layout;
