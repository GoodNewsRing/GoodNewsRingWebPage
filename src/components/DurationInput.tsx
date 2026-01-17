import React, { useState, useEffect } from 'react';
import { Input, Select, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import './DurationInput.css';

const { Option } = Select;

interface DurationInputProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  size?: 'small' | 'middle' | 'large';
}

// Time unit definitions (labels will be translated at render time)
const TIME_UNITS = [
  { value: 'second', labelKey: 'duration.second', seconds: 1 },
  { value: 'minute', labelKey: 'duration.minute', seconds: 60 },
  { value: 'hour', labelKey: 'duration.hour', seconds: 3600 },
  { value: 'day', labelKey: 'duration.day', seconds: 86400 },
  { value: 'week', labelKey: 'duration.week', seconds: 604800 },
  { value: 'month', labelKey: 'duration.month', seconds: 2592000 }, // 30 days
  { value: 'year', labelKey: 'duration.year', seconds: 31536000 }, // 365 days
];

// 解析时长字符串，返回数值和单位
const parseDuration = (duration: string): { value: number; unit: string } => {
  if (!duration) return { value: 1, unit: 'hour' };
  
  // 尝试解析格式如 "30second", "5minute", "1hour" 等
  const match = duration.match(/^(\d+)(\w+)$/);
  if (match) {
    const [, valueStr, unit] = match;
    const value = parseInt(valueStr, 10);
    const unitInfo = TIME_UNITS.find(u => u.value === unit);
    if (unitInfo && value > 0) {
      return { value, unit };
    }
  }
  
  // 兼容旧格式
  const legacyMap: Record<string, { value: number; unit: string }> = {
    'realtime': { value: 1, unit: 'second' },
    'minute': { value: 1, unit: 'minute' },
    'hourly': { value: 1, unit: 'hour' },
    'daily': { value: 1, unit: 'day' },
    'weekly': { value: 1, unit: 'week' },
    'monthly': { value: 1, unit: 'month' },
  };
  
  return legacyMap[duration] || { value: 1, unit: 'hour' };
};

// 格式化时长为字符串
const formatDuration = (value: number, unit: string): string => {
  return `${value}${unit}`;
};

// 验证时长是否在有效范围内
const validateDuration = (value: number, unit: string, t: (key: string) => string): { valid: boolean; message?: string } => {
  const unitInfo = TIME_UNITS.find(u => u.value === unit);
  if (!unitInfo) {
    return { valid: false, message: t('durationInput.invalidUnit') };
  }
  
  const totalSeconds = value * unitInfo.seconds;
  
  // 最小1秒
  if (totalSeconds < 1) {
    return { valid: false, message: t('durationInput.minDuration') };
  }
  
  // 最大1年（365天）
  if (totalSeconds > 31536000) {
    return { valid: false, message: t('durationInput.maxDuration') };
  }
  
  return { valid: true };
};

const DurationInput: React.FC<DurationInputProps> = ({
  value,
  onChange,
  size = 'large'
}) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<string>('hour');
  const [error, setError] = useState<string>('');

  // Initialize value
  useEffect(() => {
    if (value) {
      const parsed = parseDuration(value);
      setInputValue(parsed.value);
      setSelectedUnit(parsed.unit);
    }
  }, [value]);

  // Handle value change
  const handleValueChange = (newValue: number | null) => {
    if (newValue === null || newValue <= 0) {
      setError(t('common.error'));
      return;
    }
    
    setInputValue(newValue);
    
    // Validate new duration
    const validation = validateDuration(newValue, selectedUnit, t);
    if (!validation.valid) {
      setError(validation.message || '');
      return;
    }
    
    setError('');
    const newDuration = formatDuration(newValue, selectedUnit);
    onChange?.(newDuration);
  };

  // Handle unit change
  const handleUnitChange = (newUnit: string) => {
    setSelectedUnit(newUnit);
    
    // Validate new duration
    const validation = validateDuration(inputValue, newUnit, t);
    if (!validation.valid) {
      setError(validation.message || '');
      return;
    }
    
    setError('');
    const newDuration = formatDuration(inputValue, newUnit);
    onChange?.(newDuration);
  };

  return (
    <div className="duration-input">
      <Space.Compact style={{ width: '100%' }}>
        <Input
          type="number"
          value={inputValue}
          onChange={(e) => handleValueChange(parseInt(e.target.value, 10))}
          placeholder="1"
          size={size}
          min={1}
          style={{ width: '60%' }}
          status={error ? 'error' : ''}
        />
        <Select
          value={selectedUnit}
          onChange={handleUnitChange}
          size={size}
          style={{ width: '40%' }}
        >
          {TIME_UNITS.map(unit => (
            <Option key={unit.value} value={unit.value}>
              {t(unit.labelKey)}
            </Option>
          ))}
        </Select>
      </Space.Compact>
      {error && (
        <div className="duration-input-error">
          {error}
        </div>
      )}
    </div>
  );
};

export default DurationInput;
