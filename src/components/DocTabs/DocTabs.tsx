import React, { useState, useEffect, useCallback } from 'react';
import { Tabs } from 'antd';
import type { TabsProps } from 'antd';
import {
  BookOutlined,
  CodeOutlined,
  ApiOutlined,
} from '@ant-design/icons';
import './DocTabs.css';

// 语言图标映射
const LANGUAGE_ICONS: Record<string, React.ReactNode> = {
  javascript: <CodeOutlined style={{ color: '#f7df1e' }} />,
  typescript: <CodeOutlined style={{ color: '#3178c6' }} />,
  python: <CodeOutlined style={{ color: '#3776ab' }} />,
  go: <CodeOutlined style={{ color: '#00add8' }} />,
  overview: <BookOutlined />,
  'report-metric': <ApiOutlined />,
};

export interface DocTabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export interface DocTabsProps {
  items: DocTabItem[];
  defaultActiveKey?: string;
  onTabChange?: (key: string) => void;
  storageKey?: string;
}

const DocTabs: React.FC<DocTabsProps> = ({
  items,
  defaultActiveKey = 'overview',
  onTabChange,
  storageKey = 'api-docs-tab',
}) => {
  // 从 URL hash 或 localStorage 获取初始标签
  const getInitialKey = useCallback((): string => {
    // 优先从 URL hash 获取
    const hash = window.location.hash.slice(1);
    if (hash && items.some(item => item.key === hash)) {
      return hash;
    }
    
    // 其次从 localStorage 获取
    const stored = localStorage.getItem(storageKey);
    if (stored && items.some(item => item.key === stored)) {
      return stored;
    }
    
    return defaultActiveKey;
  }, [items, defaultActiveKey, storageKey]);

  const [activeKey, setActiveKey] = useState<string>(getInitialKey);

  // 监听 URL hash 变化
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1);
      if (hash && items.some(item => item.key === hash)) {
        setActiveKey(hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [items]);

  // 处理标签切换
  const handleTabChange = (key: string) => {
    setActiveKey(key);
    
    // 更新 URL hash
    window.history.replaceState(null, '', `#${key}`);
    
    // 保存到 localStorage
    localStorage.setItem(storageKey, key);
    
    // 触发回调
    onTabChange?.(key);
  };

  // 转换为 Ant Design Tabs 格式
  const tabItems: TabsProps['items'] = items.map((item) => ({
    key: item.key,
    label: (
      <span className="doc-tab-label">
        {item.icon || LANGUAGE_ICONS[item.key]}
        <span className="doc-tab-text">{item.label}</span>
      </span>
    ),
    children: item.children,
  }));

  return (
    <div className="doc-tabs-container">
      <Tabs
        activeKey={activeKey}
        onChange={handleTabChange}
        items={tabItems}
        className="doc-tabs"
        animated={{ inkBar: true, tabPane: true }}
      />
    </div>
  );
};

export default DocTabs;
