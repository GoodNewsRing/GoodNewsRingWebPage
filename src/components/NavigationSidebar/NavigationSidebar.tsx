import React, { useState, useEffect, useCallback } from 'react';
import { Menu } from 'antd';
import type { MenuProps } from 'antd';
import './NavigationSidebar.css';

export interface NavigationItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  children?: NavigationItem[];
}

export interface NavigationSidebarProps {
  items: NavigationItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  collapsed?: boolean;
  sectionRefs?: Map<string, HTMLElement | null>;
}

type MenuItem = Required<MenuProps>['items'][number];

const NavigationSidebar: React.FC<NavigationSidebarProps> = ({
  items,
  activeKey,
  onSelect,
  collapsed = false,
  sectionRefs,
}) => {
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const [currentActiveKey, setCurrentActiveKey] = useState(activeKey);

  // 转换导航项为 Ant Design Menu 格式
  const convertToMenuItems = (navItems: NavigationItem[]): MenuItem[] => {
    return navItems.map((item) => {
      if (item.children && item.children.length > 0) {
        return {
          key: item.key,
          icon: item.icon,
          label: item.label,
          children: convertToMenuItems(item.children),
        };
      }
      return {
        key: item.key,
        icon: item.icon,
        label: item.label,
      };
    });
  };

  // 获取所有父级 key
  const getParentKeys = useCallback((key: string, navItems: NavigationItem[]): string[] => {
    const parentKeys: string[] = [];
    
    const findParent = (items: NavigationItem[], targetKey: string, parents: string[]): boolean => {
      for (const item of items) {
        if (item.key === targetKey) {
          parentKeys.push(...parents);
          return true;
        }
        if (item.children) {
          if (findParent(item.children, targetKey, [...parents, item.key])) {
            return true;
          }
        }
      }
      return false;
    };

    findParent(navItems, key, []);
    return parentKeys;
  }, []);

  // 初始化展开状态
  useEffect(() => {
    const parentKeys = getParentKeys(activeKey, items);
    setOpenKeys(parentKeys);
  }, [activeKey, items, getParentKeys]);

  // 滚动监听，高亮当前可见章节
  useEffect(() => {
    if (!sectionRefs || sectionRefs.size === 0) return;

    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const offset = 100; // 偏移量，用于提前触发高亮

      let currentSection = '';
      
      sectionRefs.forEach((element, key) => {
        if (element) {
          const rect = element.getBoundingClientRect();
          const elementTop = rect.top + scrollTop;
          
          if (scrollTop >= elementTop - offset) {
            currentSection = key;
          }
        }
      });

      if (currentSection && currentSection !== currentActiveKey) {
        setCurrentActiveKey(currentSection);
        const parentKeys = getParentKeys(currentSection, items);
        setOpenKeys((prev) => [...new Set([...prev, ...parentKeys])]);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sectionRefs, items, currentActiveKey, getParentKeys]);

  // 处理菜单点击
  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    onSelect(key);
    
    // 平滑滚动到对应区域
    if (sectionRefs) {
      const element = sectionRefs.get(key);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  // 处理子菜单展开/折叠
  const handleOpenChange: MenuProps['onOpenChange'] = (keys) => {
    setOpenKeys(keys);
  };

  const menuItems = convertToMenuItems(items);

  return (
    <div className={`navigation-sidebar ${collapsed ? 'collapsed' : ''}`}>
      <Menu
        mode="inline"
        selectedKeys={[currentActiveKey]}
        openKeys={openKeys}
        onOpenChange={handleOpenChange}
        onClick={handleMenuClick}
        items={menuItems}
        className="navigation-menu"
      />
    </div>
  );
};

export default NavigationSidebar;
