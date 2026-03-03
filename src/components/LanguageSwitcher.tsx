import React from 'react';
import { Dropdown, Button } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { MenuProps } from 'antd';

const LanguageSwitcher: React.FC = () => {
  const { i18n, t } = useTranslation();
  const languages = [
    { key: 'zh-CN', label: t('common.languageChinese', '中文') },
    { key: 'en-US', label: t('common.languageEnglish', 'English') },
  ];

  const handleChange = (key: string) => {
    i18n.changeLanguage(key);
    localStorage.setItem('language', key);
    // 触发 Ant Design locale 更新
    window.dispatchEvent(new Event('languageChange'));
  };

  const currentLang = languages.find(l => l.key === i18n.language) || languages[0];

  const items: MenuProps['items'] = languages.map(lang => ({
    key: lang.key,
    label: lang.label,
    onClick: () => handleChange(lang.key),
  }));

  return (
    <Dropdown menu={{ items, selectedKeys: [i18n.language] }} placement="bottomRight">
      <Button 
        type="default" 
        icon={<GlobalOutlined />}
        style={{
          color: '#262626',
          borderColor: '#d9d9d9',
          background: 'rgba(255, 255, 255, 0.9)',
        }}
      >
        {currentLang.label}
      </Button>
    </Dropdown>
  );
};

export default LanguageSwitcher;
