import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zhCN from './locales/zh-CN.json';
import enUS from './locales/en-US.json';

const resources = {
  'zh-CN': { translation: zhCN },
  'en-US': { translation: enUS },
};

// 支持的语言列表
const supportedLanguages = ['zh-CN', 'en-US'];

// 获取保存的语言偏好
const getDefaultLanguage = (): string => {
  // 1. 优先使用用户保存的语言偏好
  const saved = localStorage.getItem('language');
  if (saved && supportedLanguages.includes(saved)) {
    return saved;
  }
  
  // 2. 首次访问时检测浏览器语言
  const browserLang = navigator.language || (navigator as any).userLanguage || '';
  
  // 精确匹配
  if (supportedLanguages.includes(browserLang)) {
    return browserLang;
  }
  
  // 语言前缀匹配 (如 zh -> zh-CN, en -> en-US)
  const langPrefix = browserLang.split('-')[0].toLowerCase();
  if (langPrefix === 'zh') {
    return 'zh-CN';
  }
  if (langPrefix === 'en') {
    return 'en-US';
  }
  
  // 3. 默认中文
  return 'zh-CN';
};

i18n.use(initReactI18next).init({
  resources,
  lng: getDefaultLanguage(),
  fallbackLng: 'zh-CN',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
