import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, InputNumber, Radio, Space, Tabs, Alert, Button } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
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
  title = '编辑定时任务执行周期'
}) => {
  const [form] = Form.useForm();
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

  // 预设的常用cron表达式
  const presets = [
    { label: '每30秒', value: '*/30 * * * * *', type: 'seconds' },
    { label: '每分钟', value: '0 * * * * *', type: 'minutes' },
    { label: '每5分钟', value: '0 */5 * * * *', type: 'minutes' },
    { label: '每10分钟', value: '0 */10 * * * *', type: 'minutes' },
    { label: '每30分钟', value: '0 */30 * * * *', type: 'minutes' },
    { label: '每小时', value: '0 0 * * * *', type: 'hours' },
    { label: '每天凌晨2点', value: '0 0 2 * * *', type: 'daily' },
    { label: '每周一凌晨2点', value: '0 0 2 * * 1', type: 'weekly' },
    { label: '每月1号凌晨2点', value: '0 0 2 1 * *', type: 'monthly' }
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

  // 获取cron表达式的人类可读描述
  const getCronDescription = (cron: string): string => {
    const parts = parseCronExpression(cron);
    
    // 检查是否是预设值
    const preset = presets.find(p => p.value === cron);
    if (preset) {
      return preset.label;
    }

    let description = '执行时间：';
    
    // 秒
    if (parts.second === '*') {
      description += '每秒';
    } else if (parts.second.startsWith('*/')) {
      description += `每${parts.second.substring(2)}秒`;
    } else if (parts.second !== '0') {
      description += `第${parts.second}秒`;
    }

    // 分钟
    if (parts.minute === '*') {
      description += '每分钟';
    } else if (parts.minute.startsWith('*/')) {
      description += `每${parts.minute.substring(2)}分钟`;
    } else if (parts.minute !== '0') {
      description += `第${parts.minute}分钟`;
    }

    // 小时
    if (parts.hour === '*') {
      description += '每小时';
    } else if (parts.hour.startsWith('*/')) {
      description += `每${parts.hour.substring(2)}小时`;
    } else {
      description += `${parts.hour}点`;
    }

    // 日期
    if (parts.day !== '*') {
      if (parts.day.startsWith('*/')) {
        description += `每${parts.day.substring(2)}天`;
      } else {
        description += `${parts.day}号`;
      }
    }

    // 月份
    if (parts.month !== '*') {
      description += `${parts.month}月`;
    }

    // 星期
    if (parts.weekday !== '*') {
      const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
      const day = parseInt(parts.weekday);
      if (!isNaN(day) && day >= 0 && day <= 6) {
        description += `星期${weekdays[day]}`;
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

  // 渲染可视化编辑器
  const renderVisualEditor = () => (
    <div className="cron-visual-editor">
      <Form layout="vertical">
        <Form.Item label="快速预设">
          <Select
            value={presets.find(p => p.value === cronExpression)?.value || 'custom'}
            onChange={handlePresetChange}
            placeholder="选择常用的执行周期"
          >
            <Option value="custom">自定义</Option>
            {presets.map(preset => (
              <Option key={preset.value} value={preset.value}>
                {preset.label}
              </Option>
            ))}
          </Select>
        </Form.Item>

        {presetType === 'custom' && (
          <>
            <Form.Item label="秒 (0-59)">
              <Input
                value={cronParts.second}
                onChange={(e) => handleVisualChange('second', e.target.value)}
                placeholder="0 或 * 或 */30"
              />
            </Form.Item>

            <Form.Item label="分钟 (0-59)">
              <Input
                value={cronParts.minute}
                onChange={(e) => handleVisualChange('minute', e.target.value)}
                placeholder="0 或 * 或 */5"
              />
            </Form.Item>

            <Form.Item label="小时 (0-23)">
              <Input
                value={cronParts.hour}
                onChange={(e) => handleVisualChange('hour', e.target.value)}
                placeholder="* 或 2 或 */6"
              />
            </Form.Item>

            <Form.Item label="日期 (1-31)">
              <Input
                value={cronParts.day}
                onChange={(e) => handleVisualChange('day', e.target.value)}
                placeholder="* 或 1 或 */2"
              />
            </Form.Item>

            <Form.Item label="月份 (1-12)">
              <Input
                value={cronParts.month}
                onChange={(e) => handleVisualChange('month', e.target.value)}
                placeholder="* 或 1 或 */3"
              />
            </Form.Item>

            <Form.Item label="星期 (0-6, 0=周日)">
              <Input
                value={cronParts.weekday}
                onChange={(e) => handleVisualChange('weekday', e.target.value)}
                placeholder="* 或 1 或 0,6"
              />
            </Form.Item>
          </>
        )}
      </Form>
    </div>
  );

  return (
    <Modal
      title={title}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      width={600}
      className="cron-editor-modal"
    >
      <div className="cron-editor">
        <Tabs activeKey={editMode} onChange={(key) => setEditMode(key as 'visual' | 'manual')}>
          <TabPane tab="可视化编辑" key="visual">
            {renderVisualEditor()}
          </TabPane>
          
          <TabPane tab="手动输入" key="manual">
            <Form layout="vertical">
              <Form.Item label="Cron表达式">
                <Input
                  value={cronExpression}
                  onChange={(e) => handleManualChange(e.target.value)}
                  placeholder="秒 分 时 日 月 周"
                />
              </Form.Item>
              
              <Alert
                message="Cron表达式格式说明"
                description={
                  <div>
                    <p>格式：秒 分 时 日 月 周</p>
                    <p>* 表示任意值</p>
                    <p>*/n 表示每n个单位</p>
                    <p>例如：0 */5 * * * * 表示每5分钟执行一次</p>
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
            message="执行周期预览"
            description={getCronDescription(cronExpression)}
            type="success"
            showIcon
          />
          
          <div className="cron-expression">
            <strong>Cron表达式：</strong>
            <code>{cronExpression}</code>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default CronEditor;
