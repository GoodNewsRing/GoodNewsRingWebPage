import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zhCN from './locales/zh-CN.json';
import enUS from './locales/en-US.json';

const resources = {
  'zh-CN': { translation: zhCN },
  'en-US': { translation: enUS },
};

// 支持的语言列表
export const supportedLanguages = ['zh-CN', 'en-US'];

// 语言来源：已保存的偏好优先，其次浏览器语言，最后回退中文。
export interface LanguageSource {
  saved: string | null;
  browserLanguage: string;
}

// 按优先级解析默认语言：
// 1. 已保存且受支持的偏好原样返回；
// 2. 浏览器语言精确命中（zh-CN / en-US）；
// 3. 只看语言前缀（zh-Hans -> zh-CN，en-GB -> en-US）；
// 4. 都无法识别时回退 zh-CN。
export const resolveDefaultLanguage = ({ saved, browserLanguage }: LanguageSource): string => {
  if (saved && supportedLanguages.includes(saved)) {
    return saved;
  }

  if (supportedLanguages.includes(browserLanguage)) {
    return browserLanguage;
  }

  const langPrefix = browserLanguage.split('-')[0].toLowerCase();
  if (langPrefix === 'zh') {
    return 'zh-CN';
  }
  if (langPrefix === 'en') {
    return 'en-US';
  }

  return 'zh-CN';
};

// 从浏览器读取语言来源。navigator.language 为空时回退到旧版 IE 的 userLanguage。
const readLanguageSource = (): LanguageSource => ({
  saved: localStorage.getItem('language'),
  browserLanguage: navigator.language || (navigator as { userLanguage?: string }).userLanguage || '',
});

const getDefaultLanguage = (): string => resolveDefaultLanguage(readLanguageSource());

i18n.use(initReactI18next).init({
  resources,
  lng: getDefaultLanguage(),
  fallbackLng: 'zh-CN',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
