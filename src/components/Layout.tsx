import React from 'react';
import { Layout as AntLayout, Menu, Avatar, Dropdown, Space, Typography, Tooltip } from 'antd';
import { UserOutlined, DashboardOutlined, AppstoreOutlined, LogoutOutlined, GithubOutlined, ProductOutlined, PushpinOutlined, EllipsisOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import CustomBreadcrumb from './Breadcrumb';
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
  const { pinnedProducts } = usePinnedProducts();

  // 基础菜单项 - 高优先级，不应该被折叠
  const baseMenuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '仪表板',
      style: { order: 1 }, // 确保基础菜单项优先显示
    },
    {
      key: '/products',
      icon: <AppstoreOutlined />,
      label: '产品管理',
      style: { order: 2 }, // 确保基础菜单项优先显示
    },
  ];

  // 动态生成pin的产品菜单项 - 中等优先级
  const pinnedMenuItems = pinnedProducts.map((pinnedProduct, index) => ({
    key: `/products/${pinnedProduct.product.id}`,
    icon: <ProductOutlined />,
    label: pinnedProduct.product.name,
    title: pinnedProduct.product.description || pinnedProduct.product.name,
    className: 'pinned-product-menu-item',
    style: { order: 10 + index }, // pin的产品有较高优先级，但低于基础菜单
  }));

  // 合并所有菜单项
  const menuItems = [...baseMenuItems, ...pinnedMenuItems];

  const userMenuItems = [
    {
      key: 'pinned-products',
      icon: <PushpinOutlined />,
      label: '固定产品管理',
      onClick: () => navigate('/pinned-products'),
    },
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
            overflowedIndicator={
              <div className="menu-overflow-indicator">
                <EllipsisOutlined />
                <span>更多</span>
              </div>
            }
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
        <CustomBreadcrumb />
        {children}
      </Content>
    </AntLayout>
  );
};

export default Layout;
