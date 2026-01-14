import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, Tabs, Alert } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './CronEditor.css';

const { Option } = Select;
const { TabPane } = Tabs;

interface CronEditorProps {
  visible: boolean;
  initialValue?: string;
  onOk: (cronExpression: string) => void;
  onCancel: () => void;
  title?: string;
}

interface CronParts {
  second: string;
  minute: string;
  hour: string;
  day: string;
  month: string;
  weekday: string;
}

const CronEditor: React.FC<CronEditorProps> = ({
  visible,
  initialValue = '0 0 * * * *',
  onOk,
  onCancel,
  title
}) => {
  const { t } = useTranslation();
  const modalTitle = title || t('cron.editTitle');

  const [cronExpression, setCronExpression] = useState(initialValue);
  const [editMode, setEditMode] = useState<'visual' | 'manual'>('visual');
  const [cronParts, setCronParts] = useState<CronParts>({
    second: '0',
    minute: '0',
    hour: '*',
    day: '*',
    month: '*',
    weekday: '*'
  });
  const [presetType, setPresetType] = useState<string>('custom');

  // Preset cron expressions
  const presets = [
    { labelKey: 'cron.every30Seconds', value: '*/30 * * * * *', type: 'seconds' },
    { labelKey: 'cron.everyMinute', value: '0 * * * * *', type: 'minutes' },
    { labelKey: 'cron.every5Minutes', value: '0 */5 * * * *', type: 'minutes' },
    { labelKey: 'cron.every10Minutes', value: '0 */10 * * * *', type: 'minutes' },
    { labelKey: 'cron.every30Minutes', value: '0 */30 * * * *', type: 'minutes' },
    { labelKey: 'cron.everyHour', value: '0 0 * * * *', type: 'hours' },
    { labelKey: 'cron.dailyAt2AM', value: '0 0 2 * * *', type: 'daily' },
    { labelKey: 'cron.weeklyMonday2AM', value: '0 0 2 * * 1', type: 'weekly' },
    { labelKey: 'cron.monthly1st2AM', value: '0 0 2 1 * *', type: 'monthly' }
  ];

  // 解析cron表达式
  const parseCronExpression = (cron: string): CronParts => {
    const parts = cron.trim().split(/\s+/);
    if (parts.length === 6) {
      return {
        second: parts[0],
        minute: parts[1],
        hour: parts[2],
        day: parts[3],
        month: parts[4],
        weekday: parts[5]
      };
    }
    return {
      second: '0',
      minute: '0',
      hour: '*',
      day: '*',
      month: '*',
      weekday: '*'
    };
  };

  // 构建cron表达式
  const buildCronExpression = (parts: CronParts): string => {
    return `${parts.second} ${parts.minute} ${parts.hour} ${parts.day} ${parts.month} ${parts.weekday}`;
  };

  // Get human-readable description of cron expression
  const getCronDescription = (cron: string): string => {
    const parts = parseCronExpression(cron);
    
    // Check if it's a preset value
    const preset = presets.find(p => p.value === cron);
    if (preset) {
      return t(preset.labelKey);
    }

    let description = t('cron.executionTime') + ': ';
    
    // Seconds
    if (parts.second === '*') {
      description += t('cron.everySecond');
    } else if (parts.second.startsWith('*/')) {
      description += t('cron.everyNSeconds', { n: parts.second.substring(2) });
    } else if (parts.second !== '0') {
      description += t('cron.atSecond', { n: parts.second });
    }

    // Minutes
    if (parts.minute === '*') {
      description += t('cron.everyMinuteDesc');
    } else if (parts.minute.startsWith('*/')) {
      description += t('cron.everyNMinutes', { n: parts.minute.substring(2) });
    } else if (parts.minute !== '0') {
      description += t('cron.atMinute', { n: parts.minute });
    }

    // Hours
    if (parts.hour === '*') {
      description += t('cron.everyHourDesc');
    } else if (parts.hour.startsWith('*/')) {
      description += t('cron.everyNHours', { n: parts.hour.substring(2) });
    } else {
      description += t('cron.atHour', { n: parts.hour });
    }

    // Day
    if (parts.day !== '*') {
      if (parts.day.startsWith('*/')) {
        description += t('cron.everyNDays', { n: parts.day.substring(2) });
      } else {
        description += t('cron.onDay', { n: parts.day });
      }
    }

    // Month
    if (parts.month !== '*') {
      description += t('cron.inMonth', { n: parts.month });
    }

    // Weekday
    if (parts.weekday !== '*') {
      const weekdays = [
        t('cron.sunday'), t('cron.monday'), t('cron.tuesday'), 
        t('cron.wednesday'), t('cron.thursday'), t('cron.friday'), t('cron.saturday')
      ];
      const day = parseInt(parts.weekday);
      if (!isNaN(day) && day >= 0 && day <= 6) {
        description += weekdays[day];
      }
    }

    return description;
  };

  // 初始化
  useEffect(() => {
    if (visible) {
      setCronExpression(initialValue);
      setCronParts(parseCronExpression(initialValue));
      
      // 检查是否是预设值
      const preset = presets.find(p => p.value === initialValue);
      setPresetType(preset ? preset.type : 'custom');
    }
  }, [visible, initialValue]);

  // 处理预设选择
  const handlePresetChange = (value: string) => {
    setCronExpression(value);
    setCronParts(parseCronExpression(value));
    
    const preset = presets.find(p => p.value === value);
    setPresetType(preset ? preset.type : 'custom');
  };

  // 处理可视化编辑
  const handleVisualChange = (field: keyof CronParts, value: string) => {
    const newParts = { ...cronParts, [field]: value };
    setCronParts(newParts);
    setCronExpression(buildCronExpression(newParts));
    setPresetType('custom');
  };

  // 处理手动输入
  const handleManualChange = (value: string) => {
    setCronExpression(value);
    setCronParts(parseCronExpression(value));
    setPresetType('custom');
  };

  // 确认
  const handleOk = () => {
    onOk(cronExpression);
  };

  // Render visual editor
  const renderVisualEditor = () => (
    <div className="cron-visual-editor">
      <Form layout="vertical">
        <Form.Item label={t('cron.quickPreset')}>
          <Select
            value={presets.find(p => p.value === cronExpression)?.value || 'custom'}
            onChange={handlePresetChange}
            placeholder={t('cron.selectPreset')}
          >
            <Option value="custom">{t('cron.custom')}</Option>
            {presets.map(preset => (
              <Option key={preset.value} value={preset.value}>
                {t(preset.labelKey)}
              </Option>
            ))}
          </Select>
        </Form.Item>

        {presetType === 'custom' && (
          <>
            <Form.Item label={t('cron.secondLabel')}>
              <Input
                value={cronParts.second}
                onChange={(e) => handleVisualChange('second', e.target.value)}
                placeholder="0 or * or */30"
              />
            </Form.Item>

            <Form.Item label={t('cron.minuteLabel')}>
              <Input
                value={cronParts.minute}
                onChange={(e) => handleVisualChange('minute', e.target.value)}
                placeholder="0 or * or */5"
              />
            </Form.Item>

            <Form.Item label={t('cron.hourLabel')}>
              <Input
                value={cronParts.hour}
                onChange={(e) => handleVisualChange('hour', e.target.value)}
                placeholder="* or 2 or */6"
              />
            </Form.Item>

            <Form.Item label={t('cron.dayLabel')}>
              <Input
                value={cronParts.day}
                onChange={(e) => handleVisualChange('day', e.target.value)}
                placeholder="* or 1 or */2"
              />
            </Form.Item>

            <Form.Item label={t('cron.monthLabel')}>
              <Input
                value={cronParts.month}
                onChange={(e) => handleVisualChange('month', e.target.value)}
                placeholder="* or 1 or */3"
              />
            </Form.Item>

            <Form.Item label={t('cron.weekdayLabel')}>
              <Input
                value={cronParts.weekday}
                onChange={(e) => handleVisualChange('weekday', e.target.value)}
                placeholder="* or 1 or 0,6"
              />
            </Form.Item>
          </>
        )}
      </Form>
    </div>
  );

  return (
    <Modal
      title={modalTitle}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      width={600}
      className="cron-editor-modal"
    >
      <div className="cron-editor">
        <Tabs activeKey={editMode} onChange={(key) => setEditMode(key as 'visual' | 'manual')}>
          <TabPane tab={t('cron.visualEdit')} key="visual">
            {renderVisualEditor()}
          </TabPane>
          
          <TabPane tab={t('cron.manualInput')} key="manual">
            <Form layout="vertical">
              <Form.Item label={t('cron.expression')}>
                <Input
                  value={cronExpression}
                  onChange={(e) => handleManualChange(e.target.value)}
                  placeholder={t('cron.expressionPlaceholder')}
                />
              </Form.Item>
              
              <Alert
                message={t('cron.formatHelp')}
                description={
                  <div>
                    <p>{t('cron.formatDesc')}</p>
                    <p>{t('cron.asteriskDesc')}</p>
                    <p>{t('cron.slashDesc')}</p>
                    <p>{t('cron.exampleDesc')}</p>
                  </div>
                }
                type="info"
                showIcon
                icon={<InfoCircleOutlined />}
              />
            </Form>
          </TabPane>
        </Tabs>

        <div className="cron-preview">
          <Alert
            message={t('cron.preview')}
            description={getCronDescription(cronExpression)}
            type="success"
            showIcon
          />
          
          <div className="cron-expression">
            <strong>{t('cron.expressionLabel')}</strong>
            <code>{cronExpression}</code>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default CronEditor;
