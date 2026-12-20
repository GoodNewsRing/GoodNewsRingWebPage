import React from 'react';
import { Layout as AntLayout, Menu, Avatar, Dropdown, Space, Tooltip, Badge } from 'antd';
import { UserOutlined, DashboardOutlined, AppstoreOutlined, LogoutOutlined, GithubOutlined, PushpinOutlined, ApiOutlined, KeyOutlined, ClockCircleOutlined, MailOutlined, RobotOutlined, InboxOutlined, EllipsisOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import { useUnreadMessages } from '../hooks/useUnreadMessages';
import CustomBreadcrumb from './Breadcrumb';
import LanguageSwitcher from './LanguageSwitcher';
import AIFloatingAssistant from './AIFloatingAssistant';
import { DEFAULT_PIN_ICON_KEY, renderPinIcon, resolvePinIconKey } from './PinIconPicker';
import './Layout.css';

const { Header, Content } = AntLayout;
// const { Title } = Typography;

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { pinnedProducts } = usePinnedProducts();
  const { unreadCount } = useUnreadMessages();
  const { t } = useTranslation();

  // 基础菜单项。
  // 「场景引导」刻意不放进导航：它是「产品列表 → 一键接入」这个动作的目标页，
  // 只从 Products（顶部按钮 / 空状态按钮）和产品详情页进入。菜单里常驻一个
  // 只能「建东西」的入口，会让不打算接入的用户误以为必须点进来。
  const baseMenuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: t('nav.dashboard'),
    },
    {
      key: '/products',
      icon: <AppstoreOutlined />,
      label: t('nav.products'),
    },
    {
      key: '/ai',
      icon: <RobotOutlined />,
      label: t('nav.aiAssistant'),
    },
    // 收件箱：跨产品的未读事件。带未读徽标，让用户一进系统就知道「有事情发生了」。
    {
      key: '/inbox',
      icon: <InboxOutlined />,
      label: t('nav.inbox'),
    },
  ];

  // 创建key到productId的映射
  const pinnedProductMap = new Map<string, number>();
  
  // 动态生成pin的产品菜单项
  // 使用pinnedProduct.id作为唯一key，避免重复key警告。
  // 第一个置顶项额外带分隔线类，与基础菜单视觉上分开。
  //
  // 展示规则：优先用用户给这个 pin 设置的简称（alias）与图标/颜色（icon/color），
  // 未设置时回落到产品名与默认产品图标 —— alias 存在 pinned_products 上，
  // 是当前用户自己的个性化设置，团队里别人看到的仍是产品原名。
  const pinnedMenuItems = pinnedProducts.map((pinnedProduct, index) => {
    const key = `pinned-product-${pinnedProduct.id}`;
    // 存储key到productId的映射
    pinnedProductMap.set(key, pinnedProduct.product.id);

    const displayName = pinnedProduct.alias?.trim() || pinnedProduct.product.name;
    const iconKey = resolvePinIconKey(pinnedProduct.icon);
    const iconColor = pinnedProduct.color || undefined;

    return {
      key,
      icon: (
        <span
          className={`pinned-product-icon ${iconKey === DEFAULT_PIN_ICON_KEY ? 'pinned-product-icon-default' : 'pinned-product-icon-custom'}`}
          style={iconColor ? { color: iconColor } : undefined}
        >
          {renderPinIcon(iconKey)}
        </span>
      ),
      // 名称在顶栏里会被截断（每项限宽），悬停提示给出「简称 + 产品全名」，
      // 免得用户看简称想不起对应哪个产品。
      label: (
        <Tooltip
          title={displayName === pinnedProduct.product.name
            ? pinnedProduct.product.name
            : `${displayName}（${pinnedProduct.product.name}）`}
          mouseEnterDelay={0.4}
          placement="bottom"
        >
          <span className="pinned-product-name">{displayName}</span>
        </Tooltip>
      ),
      title: pinnedProduct.product.description || pinnedProduct.product.name,
      className: index === 0
        ? 'pinned-product-menu-item pinned-product-menu-first'
        : 'pinned-product-menu-item',
    };
  });

  // 合并所有菜单项
  const menuItems = [...baseMenuItems, ...pinnedMenuItems];

  const userMenuItems = [
    {
      key: 'messages',
      icon: <MailOutlined />,
      label: (
        <Space>
          {t('nav.messages')}
          {unreadCount > 0 && (
            <Badge count={unreadCount} size="small" />
          )}
        </Space>
      ),
      onClick: () => navigate('/messages'),
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'api-docs',
      icon: <ApiOutlined />,
      label: t('nav.apiDocs'),
      onClick: () => navigate('/api-docs'),
    },
    {
      key: 'api-tokens',
      icon: <KeyOutlined />,
      label: t('nav.apiTokens'),
      onClick: () => navigate('/api-tokens'),
    },
    {
      key: 'github-api-tokens',
      icon: <GithubOutlined />,
      label: t('nav.githubApiTokens'),
      onClick: () => navigate('/github-api-tokens'),
    },
    {
      key: 'pinned-products',
      icon: <PushpinOutlined />,
      label: t('nav.pinnedProducts'),
      onClick: () => navigate('/pinned-products'),
    },
    // 管理员菜单项
    ...(user?.is_admin ? [
      {
        type: 'divider' as const,
      },
      {
        key: 'admin-users',
        icon: <UserOutlined />,
        label: t('nav.admin'),
        onClick: () => navigate('/admin/users'),
      },
      {
        key: 'admin-tasks',
        icon: <ClockCircleOutlined />,
        label: t('nav.admin'),
        onClick: () => navigate('/admin/scheduled-tasks'),
      },
      {
        key: 'admin-ai',
        icon: <RobotOutlined />,
        label: t('nav.adminAI'),
        onClick: () => navigate('/admin/ai'),
      },
    ] : []),
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: t('nav.logout'),
      onClick: logout,
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    // 处理pinned product的导航
    const productId = pinnedProductMap.get(key);
    if (productId !== undefined) {
      navigate(`/products/${productId}`);
      return;
    }
    // 普通菜单项直接使用key导航
    navigate(key);
  };

  const handleGithubClick = () => {
    window.open('https://github.com/GoodNewsRing/GoodNewsRing', '_blank');
  };

  // 计算当前选中的菜单key
  const getSelectedKey = (): string => {
    const pathname = location.pathname;
    
    // 检查是否在产品详情页 /products/:id
    const productMatch = pathname.match(/^\/products\/(\d+)/);
    if (productMatch) {
      const productId = parseInt(productMatch[1], 10);
      // 在Map中反向查找key
      for (const [key, id] of pinnedProductMap.entries()) {
        if (id === productId) {
          return key;
        }
      }
    }
    
    // 对于其他路径，使用pathname本身
    return pathname;
  };

  return (
    <AntLayout className="top-nav-layout">
      <Header className="top-nav-header">
        <div className="header-left">
          <div className="logo">
            <img
              src="/favicon.svg"
              alt={t('layout.logoAlt')}
              style={{ height: '40px', width: 'auto', cursor: 'pointer' }}
              onClick={() => navigate('/dashboard')}
            />
          </div>
          <Menu
            mode="horizontal"
            selectedKeys={[getSelectedKey()]}
            items={menuItems}
            onClick={handleMenuClick}
            className="top-nav-menu"
            overflowedIndicator={<EllipsisOutlined />}
            overflowedIndicatorPopupClassName="top-nav-overflow-popup"
          />
        </div>
        <div className="header-right">
          <Space size="middle" align="center">
            <LanguageSwitcher />
            <Tooltip title={t('layout.githubStar')} placement="bottom">
              <div className="github-link" onClick={handleGithubClick}>
                <GithubOutlined />
              </div>
            </Tooltip>
            <Dropdown
              menu={{ items: userMenuItems }}
              placement="bottomRight"
            >
              <Space className="user-info" align="center">
                <Badge count={unreadCount} size="small" offset={[-5, 5]}>
                  <Avatar
                    size="small"
                    icon={<UserOutlined />}
                    src={user?.avatar}
                  />
                </Badge>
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
      <AIFloatingAssistant />
    </AntLayout>
  );
};

export default Layout;
