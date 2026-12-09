import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  ThemeConfig, 
  ThemeCategory, 
  THEME_CATEGORIES,
  DEFAULT_THEME_EFFECTS,
  ThemeEffects 
} from '../../contexts/ThemeContext';
import { validateThemeConfig, ValidationResult } from '../../utils/themeValidation';
import { getLocalizedThemeCategory } from '../../utils/themeI18n';
import './ThemeEditor.css';

interface ThemeEditorProps {
  initialTheme?: ThemeConfig;
  onSave: (theme: Partial<ThemeConfig>) => void;
  onCancel: () => void;
  onPreview?: (colors: ThemeConfig['colors']) => void;
}

interface ColorField {
  key: string;
  label: string;
  path: string[];
  type: 'color' | 'gradient';
}

// 颜色字段定义
const COLOR_FIELDS: ColorField[] = [
  { key: 'primary', label: 'Primary', path: ['colors', 'primary'], type: 'color' },
  { key: 'secondary', label: 'Secondary', path: ['colors', 'secondary'], type: 'color' },
  { key: 'accent', label: 'Accent', path: ['colors', 'accent'], type: 'color' },
  { key: 'textPrimary', label: 'Text Primary', path: ['colors', 'textPrimary'], type: 'color' },
  { key: 'textSecondary', label: 'Text Secondary', path: ['colors', 'textSecondary'], type: 'color' },
  { key: 'textAccent', label: 'Text Accent', path: ['colors', 'textAccent'], type: 'color' },
  { key: 'borderPrimary', label: 'Border', path: ['colors', 'borderPrimary'], type: 'color' },
  { key: 'bgSecondary', label: 'Background Secondary', path: ['colors', 'bgSecondary'], type: 'color' },
];

const CHART_COLOR_FIELDS: ColorField[] = [
  { key: 'chart.primary', label: 'Chart Primary', path: ['colors', 'chart', 'primary'], type: 'color' },
  { key: 'chart.secondary', label: 'Chart Secondary', path: ['colors', 'chart', 'secondary'], type: 'color' },
  { key: 'chart.success', label: 'Success', path: ['colors', 'chart', 'success'], type: 'color' },
  { key: 'chart.warning', label: 'Warning', path: ['colors', 'chart', 'warning'], type: 'color' },
  { key: 'chart.error', label: 'Error', path: ['colors', 'chart', 'error'], type: 'color' },
  { key: 'chart.info', label: 'Info', path: ['colors', 'chart', 'info'], type: 'color' },
];

const STATUS_COLOR_FIELDS: ColorField[] = [
  { key: 'status.connected', label: 'Connected', path: ['colors', 'status', 'connected'], type: 'color' },
  { key: 'status.disconnected', label: 'Disconnected', path: ['colors', 'status', 'disconnected'], type: 'color' },
  { key: 'status.increase', label: 'Increase', path: ['colors', 'status', 'increase'], type: 'color' },
  { key: 'status.decrease', label: 'Decrease', path: ['colors', 'status', 'decrease'], type: 'color' },
];

// 新主题的内部标识：theme-<时间戳><随机后缀>，满足「小写字母 / 数字 / 连字符」的命名规则。
let themeSeq = 0
const makeThemeId = () =>
  `theme-${Date.now().toString(36)}-${(themeSeq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`

// 默认主题模板
const getDefaultTheme = (): Partial<ThemeConfig> => ({
  displayName: '',
  description: '',
  category: 'tech',
  colors: {
    primary: '#1890ff',
    secondary: '#0050b3',
    accent: '#40a9ff',
    backgroundGradient: 'linear-gradient(135deg, #001529 0%, #002766 50%, #1890ff 100%)',
    cardGradient: 'linear-gradient(135deg, rgba(24, 144, 255, 0.08) 0%, rgba(0, 80, 179, 0.12) 100%)',
    textPrimary: '#ffffff',
    textSecondary: 'rgba(255, 255, 255, 0.88)',
    textAccent: '#40a9ff',
    borderPrimary: 'rgba(64, 169, 255, 0.35)',
    bgSecondary: 'rgba(24, 144, 255, 0.08)',
    metricCard: {
      background: 'linear-gradient(135deg, rgba(0, 21, 41, 0.95) 0%, rgba(0, 39, 102, 0.92) 50%, rgba(0, 58, 140, 0.88) 100%)',
      border: 'rgba(64, 169, 255, 0.45)',
      shadow: '0 8px 32px rgba(24, 144, 255, 0.25)',
    },
    chart: {
      primary: '#40a9ff',
      secondary: '#1890ff',
      success: '#52c41a',
      warning: '#faad14',
      error: '#ff4d4f',
      info: '#13c2c2',
    },
    status: {
      connected: '#52c41a',
      disconnected: '#ff4d4f',
      increase: '#52c41a',
      decrease: '#ff4d4f',
    },
    button: {
      primary: '#1890ff',
      primaryHover: '#40a9ff',
      secondary: 'rgba(64, 169, 255, 0.12)',
      secondaryHover: 'rgba(64, 169, 255, 0.20)',
    },
  },
  styles: {
    borderRadius: '6px',
    cardShadow: '0 8px 32px rgba(24, 144, 255, 0.15)',
    cardShadowHover: '0 12px 48px rgba(24, 144, 255, 0.25)',
    backdropFilter: 'blur(16px) saturate(180%)',
    cardOpacity: 0.08,
  },
  effects: DEFAULT_THEME_EFFECTS,
});

export const ThemeEditor: React.FC<ThemeEditorProps> = ({
  initialTheme,
  onSave,
  onCancel,
  onPreview,
}) => {
  const { t, i18n } = useTranslation();
  const [theme, setTheme] = useState<Partial<ThemeConfig>>(
    initialTheme || getDefaultTheme()
  );
  const [errors, setErrors] = useState<ValidationResult['errors']>([]);
  const [activeTab, setActiveTab] = useState<'basic' | 'colors' | 'effects'>('basic');

  // 实时预览
  useEffect(() => {
    if (onPreview && theme.colors) {
      onPreview(theme.colors as ThemeConfig['colors']);
    }
  }, [theme.colors, onPreview]);

  // 获取嵌套对象的值
  const getNestedValue = useCallback((obj: Record<string, unknown>, path: string[]): unknown => {
    let result: unknown = obj;
    for (const key of path) {
      if (result && typeof result === 'object') {
        result = (result as Record<string, unknown>)[key];
      } else {
        return undefined;
      }
    }
    return result;
  }, []);

  // 设置嵌套对象的值
  const setNestedValue = useCallback((obj: Record<string, unknown>, path: string[], value: unknown): Record<string, unknown> => {
    const result = { ...obj };
    let current = result;
    for (let i = 0; i < path.length - 1; i++) {
      current[path[i]] = { ...(current[path[i]] as Record<string, unknown>) };
      current = current[path[i]] as Record<string, unknown>;
    }
    current[path[path.length - 1]] = value;
    return result;
  }, []);

  // 处理颜色变化
  const handleColorChange = useCallback((path: string[], value: string) => {
    setTheme(prev => setNestedValue(prev as Record<string, unknown>, path, value) as Partial<ThemeConfig>);
  }, [setNestedValue]);

  // 处理基本信息变化
  const handleBasicChange = useCallback((field: keyof ThemeConfig, value: string | ThemeCategory) => {
    setTheme(prev => ({ ...prev, [field]: value }));
  }, []);

  // 处理特效变化
  const handleEffectsChange = useCallback((field: keyof ThemeEffects, value: boolean | number | string) => {
    setTheme(prev => ({
      ...prev,
      effects: {
        ...(prev.effects || DEFAULT_THEME_EFFECTS),
        [field]: value,
      },
    }));
  }, []);

  // 验证并保存
  const handleSave = useCallback(() => {
    // 新主题的 id / name 由编辑器自动生成：用户只需要填显示名称，
    // 不必再手写一份只允许小写字母和连字符的内部标识。
    const draft = {
      ...theme,
      id: theme.id || makeThemeId(),
      name: theme.name || theme.id || makeThemeId(),
    };
    const result = validateThemeConfig(draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onSave(draft);
  }, [theme, onSave]);

  // 渲染颜色选择器
  const renderColorPicker = (field: ColorField) => {
    const value = getNestedValue(theme as Record<string, unknown>, field.path) as string || '#000000';
    const hexValue = value.startsWith('#') ? value : '#000000';
    
    return (
      <div key={field.key} className="theme-editor-color-field">
        <label>{field.label}</label>
        <div className="color-input-wrapper">
          <input
            type="color"
            value={hexValue.slice(0, 7)}
            onChange={(e) => handleColorChange(field.path, e.target.value)}
          />
          <input
            type="text"
            value={value}
            onChange={(e) => handleColorChange(field.path, e.target.value)}
            placeholder="#000000"
          />
        </div>
      </div>
    );
  };

  // 获取字段错误
  const getFieldError = (field: string): string | undefined => {
    const error = errors.find(e => e.field === field);
    return error?.message;
  };

  return (
    <div className="theme-editor">
      <div className="theme-editor-header">
        <h3>{initialTheme ? t('themeEditor.editTheme', 'Edit Theme') : t('themeEditor.createTheme', 'Create Theme')}</h3>
        <div className="theme-editor-tabs">
          <button
            className={activeTab === 'basic' ? 'active' : ''}
            onClick={() => setActiveTab('basic')}
          >
            {t('themeEditor.basicInfo', 'Basic Info')}
          </button>
          <button
            className={activeTab === 'colors' ? 'active' : ''}
            onClick={() => setActiveTab('colors')}
          >
            {t('themeEditor.colors', 'Color Settings')}
          </button>
          <button
            className={activeTab === 'effects' ? 'active' : ''}
            onClick={() => setActiveTab('effects')}
          >
            {t('themeEditor.effects', 'Effects')}
          </button>
        </div>
      </div>

      <div className="theme-editor-content">
        {activeTab === 'basic' && (
          <div className="theme-editor-section">
            <div className="theme-editor-field">
              <label>{t('themeEditor.themeName', 'Theme Name')} *</label>
              <input
                type="text"
                value={theme.displayName || ''}
                onChange={(e) => handleBasicChange('displayName', e.target.value)}
                placeholder={t('themeEditor.themeNamePlaceholder', 'Enter theme name')}
              />
              {getFieldError('displayName') && (
                <span className="error-message">{getFieldError('displayName')}</span>
              )}
            </div>

            <div className="theme-editor-field">
              <label>{t('themeEditor.description', 'Description')}</label>
              <textarea
                value={theme.description || ''}
                onChange={(e) => handleBasicChange('description', e.target.value)}
                placeholder={t('themeEditor.descriptionPlaceholder', 'Enter theme description')}
                rows={3}
              />
              {getFieldError('description') && (
                <span className="error-message">{getFieldError('description')}</span>
              )}
            </div>

            <div className="theme-editor-field">
              <label>{t('themeEditor.category', 'Category')} *</label>
              <select
                value={theme.category || 'tech'}
                onChange={(e) => handleBasicChange('category', e.target.value as ThemeCategory)}
              >
                {THEME_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {getLocalizedThemeCategory(cat.id, i18n.language)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {activeTab === 'colors' && (
          <div className="theme-editor-section">
            <div className="color-section">
              <h4>{t('themeEditor.basicColors', 'Basic Colors')}</h4>
              <div className="color-grid">
                {COLOR_FIELDS.map(renderColorPicker)}
              </div>
            </div>

            <div className="color-section">
              <h4>{t('themeEditor.chartColors', 'Chart Colors')}</h4>
              <div className="color-grid">
                {CHART_COLOR_FIELDS.map(renderColorPicker)}
              </div>
            </div>

            <div className="color-section">
              <h4>{t('themeEditor.statusColors', 'Status Colors')}</h4>
              <div className="color-grid">
                {STATUS_COLOR_FIELDS.map(renderColorPicker)}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'effects' && (
          <div className="theme-editor-section">
            <div className="theme-editor-field">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={theme.effects?.particleEnabled || false}
                  onChange={(e) => handleEffectsChange('particleEnabled', e.target.checked)}
                />
                {t('themeEditor.enableParticles', 'Enable Particles')}
              </label>
            </div>

            {theme.effects?.particleEnabled && (
              <>
                <div className="theme-editor-field">
                  <label>{t('themeEditor.particleType', 'Particle Type')}</label>
                  <select
                    value={theme.effects?.particleType || 'dots'}
                    onChange={(e) => handleEffectsChange('particleType', e.target.value)}
                  >
                    <option value="dots">{t('themeEditor.particleDots', 'Dots')}</option>
                    <option value="lines">{t('themeEditor.particleLines', 'Lines')}</option>
                    <option value="stars">{t('themeEditor.particleStars', 'Stars')}</option>
                    <option value="snow">{t('themeEditor.particleSnow', 'Snow')}</option>
                  </select>
                </div>

                <div className="theme-editor-field">
                  <label>{t('themeEditor.particleDensity', 'Particle Density')}: {theme.effects?.particleDensity || 30}</label>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={theme.effects?.particleDensity || 30}
                    onChange={(e) => handleEffectsChange('particleDensity', parseInt(e.target.value))}
                  />
                </div>

                <div className="theme-editor-field">
                  <label>{t('themeEditor.particleSpeed', 'Particle Speed')}: {theme.effects?.particleSpeed || 50}</label>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={theme.effects?.particleSpeed || 50}
                    onChange={(e) => handleEffectsChange('particleSpeed', parseInt(e.target.value))}
                  />
                </div>
              </>
            )}

            <div className="theme-editor-field">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={theme.effects?.gradientAnimation || false}
                  onChange={(e) => handleEffectsChange('gradientAnimation', e.target.checked)}
                />
                {t('themeEditor.enableGradientAnimation', 'Enable Gradient Animation')}
              </label>
            </div>

            {theme.effects?.gradientAnimation && (
              <div className="theme-editor-field">
                <label>{t('themeEditor.animationSpeed', 'Animation Speed')}: {theme.effects?.animationSpeed || 50}</label>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={theme.effects?.animationSpeed || 50}
                  onChange={(e) => handleEffectsChange('animationSpeed', parseInt(e.target.value))}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {errors.length > 0 && (
        <div className="theme-editor-errors">
          {errors.map((error, index) => (
            <div key={index} className="error-item">
              {error.field}: {error.message}
            </div>
          ))}
        </div>
      )}

      <div className="theme-editor-footer">
        <button className="btn-cancel" onClick={onCancel}>
          {t('common.cancel', 'Cancel')}
        </button>
        <button className="btn-save" onClick={handleSave}>
          {t('common.save', 'Save')}
        </button>
      </div>
    </div>
  );
};

export default ThemeEditor;
