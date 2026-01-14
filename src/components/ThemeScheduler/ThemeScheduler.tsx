import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button, Switch, TimePicker, Select, Space, Empty, Modal, message, Tooltip } from 'antd';
import { PlusOutlined, DeleteOutlined, ClockCircleOutlined, SunOutlined, MoonOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTheme } from '../../hooks/useTheme';
import { ThemeSchedule } from '../../contexts/ThemeContext';
import './ThemeScheduler.css';

const { Option } = Select;

interface ThemeSchedulerProps {
  compact?: boolean;
}

export const ThemeScheduler: React.FC<ThemeSchedulerProps> = ({ compact = false }) => {
  const { t } = useTranslation();
  const {
    schedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    availableThemes,
    customThemes,
  } = useTheme();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ThemeSchedule | null>(null);
  
  // 表单状态
  const [formData, setFormData] = useState({
    name: '',
    type: 'custom' as 'custom' | 'daynight',
    themeId: '',
    startTime: '09:00',
    endTime: '18:00',
    daylightThemeId: '',
    nightThemeId: '',
    enabled: true,
  });

  const allThemes = [...availableThemes, ...customThemes];

  // 打开创建弹窗
  const handleCreate = () => {
    setEditingSchedule(null);
    setFormData({
      name: '',
      type: 'custom',
      themeId: allThemes[0]?.id || '',
      startTime: '09:00',
      endTime: '18:00',
      daylightThemeId: allThemes[0]?.id || '',
      nightThemeId: allThemes[0]?.id || '',
      enabled: true,
    });
    setModalVisible(true);
  };

  // 打开编辑弹窗
  const handleEdit = (schedule: ThemeSchedule) => {
    setEditingSchedule(schedule);
    setFormData({
      name: schedule.name,
      type: schedule.type,
      themeId: schedule.themeId,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      daylightThemeId: schedule.daylightThemeId || '',
      nightThemeId: schedule.nightThemeId || '',
      enabled: schedule.enabled,
    });
    setModalVisible(true);
  };

  // 保存调度
  const handleSave = () => {
    if (!formData.name.trim()) {
      message.error('请输入调度名称');
      return;
    }

    if (formData.type === 'custom' && !formData.themeId) {
      message.error('请选择主题');
      return;
    }

    if (formData.type === 'daynight' && (!formData.daylightThemeId || !formData.nightThemeId)) {
      message.error('请选择日间和夜间主题');
      return;
    }

    if (editingSchedule) {
      updateSchedule(editingSchedule.id, formData);
      message.success('调度更新成功');
    } else {
      createSchedule(formData);
      message.success('调度创建成功');
    }

    setModalVisible(false);
  };

  // 删除调度
  const handleDelete = (scheduleId: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个调度吗？',
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        deleteSchedule(scheduleId);
        message.success('调度已删除');
      },
    });
  };

  // 切换启用状态
  const handleToggleEnabled = (scheduleId: string, enabled: boolean) => {
    updateSchedule(scheduleId, { enabled });
  };

  // 获取主题名称
  const getThemeName = (themeId: string): string => {
    const theme = allThemes.find(t => t.id === themeId);
    return theme?.displayName || themeId;
  };

  // 渲染调度卡片
  const renderScheduleCard = (schedule: ThemeSchedule) => (
    <Card
      key={schedule.id}
      className={`schedule-card ${schedule.enabled ? 'enabled' : 'disabled'}`}
      size="small"
    >
      <div className="schedule-header">
        <div className="schedule-info">
          <span className="schedule-name">{schedule.name}</span>
          <span className="schedule-type">
            {schedule.type === 'daynight' ? (
              <><SunOutlined /> / <MoonOutlined /> 日夜模式</>
            ) : (
              <><ClockCircleOutlined /> 定时切换</>
            )}
          </span>
        </div>
        <Switch
          checked={schedule.enabled}
          onChange={(checked) => handleToggleEnabled(schedule.id, checked)}
          size="small"
        />
      </div>
      
      <div className="schedule-details">
        <div className="schedule-time">
          <ClockCircleOutlined />
          <span>{schedule.startTime} - {schedule.endTime}</span>
        </div>
        
        {schedule.type === 'daynight' ? (
          <div className="schedule-themes">
            <div className="theme-item">
              <SunOutlined /> {getThemeName(schedule.daylightThemeId || '')}
            </div>
            <div className="theme-item">
              <MoonOutlined /> {getThemeName(schedule.nightThemeId || '')}
            </div>
          </div>
        ) : (
          <div className="schedule-theme">
            主题: {getThemeName(schedule.themeId)}
          </div>
        )}
      </div>
      
      <div className="schedule-actions">
        <Button size="small" onClick={() => handleEdit(schedule)}>
          编辑
        </Button>
        <Tooltip title="删除">
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(schedule.id)}
          />
        </Tooltip>
      </div>
    </Card>
  );

  return (
    <div className={`theme-scheduler ${compact ? 'compact' : ''}`}>
      <div className="scheduler-header">
        <h4>{t('themeScheduler.title', '主题调度')}</h4>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleCreate}
          size={compact ? 'small' : 'middle'}
        >
          {t('themeScheduler.create', '创建调度')}
        </Button>
      </div>

      {schedules.length > 0 ? (
        <div className="schedule-list">
          {schedules.map(renderScheduleCard)}
        </div>
      ) : (
        <Empty
          description={t('themeScheduler.empty', '暂无调度，点击上方按钮创建')}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      )}

      <Modal
        title={editingSchedule ? '编辑调度' : '创建调度'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleSave}
        okText="保存"
        cancelText="取消"
      >
        <div className="schedule-form">
          <div className="form-item">
            <label>调度名称</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="输入调度名称"
            />
          </div>

          <div className="form-item">
            <label>调度类型</label>
            <Select
              value={formData.type}
              onChange={(value) => setFormData({ ...formData, type: value })}
              style={{ width: '100%' }}
            >
              <Option value="custom">定时切换</Option>
              <Option value="daynight">日夜模式</Option>
            </Select>
          </div>

          <div className="form-item">
            <label>时间范围</label>
            <Space>
              <TimePicker
                value={dayjs(formData.startTime, 'HH:mm')}
                onChange={(time) => setFormData({ 
                  ...formData, 
                  startTime: time?.format('HH:mm') || '00:00' 
                })}
                format="HH:mm"
              />
              <span>至</span>
              <TimePicker
                value={dayjs(formData.endTime, 'HH:mm')}
                onChange={(time) => setFormData({ 
                  ...formData, 
                  endTime: time?.format('HH:mm') || '23:59' 
                })}
                format="HH:mm"
              />
            </Space>
          </div>

          {formData.type === 'custom' ? (
            <div className="form-item">
              <label>选择主题</label>
              <Select
                value={formData.themeId}
                onChange={(value) => setFormData({ ...formData, themeId: value })}
                style={{ width: '100%' }}
              >
                {allThemes.map(theme => (
                  <Option key={theme.id} value={theme.id}>
                    {theme.displayName}
                  </Option>
                ))}
              </Select>
            </div>
          ) : (
            <>
              <div className="form-item">
                <label><SunOutlined /> 日间主题</label>
                <Select
                  value={formData.daylightThemeId}
                  onChange={(value) => setFormData({ ...formData, daylightThemeId: value })}
                  style={{ width: '100%' }}
                >
                  {allThemes.map(theme => (
                    <Option key={theme.id} value={theme.id}>
                      {theme.displayName}
                    </Option>
                  ))}
                </Select>
              </div>
              <div className="form-item">
                <label><MoonOutlined /> 夜间主题</label>
                <Select
                  value={formData.nightThemeId}
                  onChange={(value) => setFormData({ ...formData, nightThemeId: value })}
                  style={{ width: '100%' }}
                >
                  {allThemes.map(theme => (
                    <Option key={theme.id} value={theme.id}>
                      {theme.displayName}
                    </Option>
                  ))}
                </Select>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default ThemeScheduler;
