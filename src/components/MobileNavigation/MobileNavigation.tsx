import React from 'react';
import {
  BookOutlined,
  ApiOutlined,
  CodeOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './MobileNavigation.css';

export interface MobileNavigationItem {
  key: string;
  label: string;
  icon: React.ReactNode;
}

export interface MobileNavigationProps {
  activeKey: string;
  onSelect: (key: string) => void;
  items?: MobileNavigationItem[];
}

const defaultItems: MobileNavigationItem[] = [
  { key: 'overview', label: 'Overview', icon: <BookOutlined /> },
  { key: 'report-metric', label: 'Report', icon: <ApiOutlined /> },
  { key: 'javascript', label: 'JS', icon: <CodeOutlined /> },
  { key: 'python', label: 'Python', icon: <CodeOutlined /> },
];

const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeKey,
  onSelect,
  items = defaultItems,
}) => {
  const { t } = useTranslation();

  const getLabel = (item: MobileNavigationItem) => {
    // 尝试翻译，如果没有翻译则使用原始标签
    const translationKey = `apiDocs.nav.${item.key}`;
    const translated = t(translationKey, item.label);
    return translated === translationKey ? item.label : translated;
  };

  return (
    <div className="mobile-navigation">
      <div className="mobile-navigation-content">
        {items.map((item) => (
          <div
            key={item.key}
            className={`mobile-nav-item ${activeKey === item.key ? 'active' : ''}`}
            onClick={() => onSelect(item.key)}
          >
            {item.icon}
            <span>{getLabel(item)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MobileNavigation;
