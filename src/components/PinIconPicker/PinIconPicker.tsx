import React from 'react';
import {
  AppstoreOutlined,
  RocketOutlined,
  FireOutlined,
  ThunderboltOutlined,
  StarOutlined,
  HeartOutlined,
  BellOutlined,
  ShoppingCartOutlined,
  LineChartOutlined,
  TrophyOutlined,
  ExperimentOutlined,
  GlobalOutlined,
  CloudOutlined,
  BugOutlined,
  CodeOutlined,
  FlagOutlined,
} from '@ant-design/icons';
import './PinIconPicker.css';

/** 顶栏 pin 图标可选集合。key 存在后端 pinned_products.icon 列里。 */
export interface PinIconOption {
  /** 存库用的标识；空串表示「默认（产品图标）」 */
  key: string;
  icon: React.ReactNode;
}

/** 默认图标：没有自定义时用产品图标 */
export const DEFAULT_PIN_ICON_KEY = '';

export const PIN_ICON_OPTIONS: PinIconOption[] = [
  { key: DEFAULT_PIN_ICON_KEY, icon: <AppstoreOutlined /> },
  { key: 'rocket', icon: <RocketOutlined /> },
  { key: 'fire', icon: <FireOutlined /> },
  { key: 'thunder', icon: <ThunderboltOutlined /> },
  { key: 'star', icon: <StarOutlined /> },
  { key: 'heart', icon: <HeartOutlined /> },
  { key: 'bell', icon: <BellOutlined /> },
  { key: 'cart', icon: <ShoppingCartOutlined /> },
  { key: 'chart', icon: <LineChartOutlined /> },
  { key: 'trophy', icon: <TrophyOutlined /> },
  { key: 'lab', icon: <ExperimentOutlined /> },
  { key: 'globe', icon: <GlobalOutlined /> },
  { key: 'cloud', icon: <CloudOutlined /> },
  { key: 'bug', icon: <BugOutlined /> },
  { key: 'code', icon: <CodeOutlined /> },
  { key: 'flag', icon: <FlagOutlined /> },
];

const ICON_BY_KEY = new Map(PIN_ICON_OPTIONS.map((o) => [o.key, o.icon]));

/**
 * 把存库的 icon key 归一到可用的 key。
 * 浏览器里存着早期版本留下的未知 key 时回落到默认图标，而不是渲染空白。
 */
export const resolvePinIconKey = (key?: string | null): string => {
  if (!key) return DEFAULT_PIN_ICON_KEY;
  return ICON_BY_KEY.has(key) ? key : DEFAULT_PIN_ICON_KEY;
};

/** 渲染指定 key 的图标；未知 key 回落到默认图标 */
export const renderPinIcon = (key?: string | null): React.ReactNode => {
  return ICON_BY_KEY.get(resolvePinIconKey(key)) ?? <AppstoreOutlined />;
};

/** 图标选择器：受控组件，值就是存库用的 key */
const PinIconPicker: React.FC<{
  value?: string;
  onChange?: (value: string) => void;
}> = ({ value, onChange }) => {
  const current = resolvePinIconKey(value);
  return (
    <div className="pin-icon-picker" role="radiogroup">
      {PIN_ICON_OPTIONS.map((option) => (
        <button
          key={option.key || 'default'}
          type="button"
          role="radio"
          aria-checked={current === option.key}
          title={option.key || 'default'}
          className={`pin-icon-option ${current === option.key ? 'selected' : ''}`}
          onClick={() => onChange?.(option.key)}
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
};

export default PinIconPicker;
