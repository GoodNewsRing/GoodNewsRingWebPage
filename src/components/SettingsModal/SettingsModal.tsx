import React, { useState } from 'react';
import { Modal, Tabs, Typography, Space, Divider, Switch, Slider, Card } from 'antd';
import { SettingOutlined, BgColorsOutlined, SoundOutlined, EyeOutlined } from '@ant-design/icons';
import ThemeSelector from '../ThemeSelector';
import { useTheme } from '../../hooks/useTheme';
import './SettingsModal.css';

const { Title, Text } = Typography;
const { TabPane } = Tabs;

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onVoiceToggle?: (enabled: boolean) => void;
  isVoiceEnabled?: boolean;
  onThemeChange?: (themeId: string) => void;
  onVoiceSettingsChange?: (settings: {
    voice_speed?: number;
    voice_volume?: number;
  }) => void;
  onDisplaySettingsChange?: (settings: {
    auto_refresh?: boolean;
    refresh_interval?: number;
  }) => void;
  userSettings?: {
    voice_speed: number;
    voice_volume: number;
    auto_refresh: boolean;
    refresh_interval: number;
  };
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  onVoiceToggle,
  isVoiceEnabled = false,
  onThemeChange,
  onVoiceSettingsChange,
  onDisplaySettingsChange,
  userSettings
}) => {
  const { currentTheme } = useTheme();
  const [localVoiceEnabled, setLocalVoiceEnabled] = useState(isVoiceEnabled);
  const [voiceVolume, setVoiceVolume] = useState(userSettings?.voice_volume || 1.0);
  const [voiceSpeed, setVoiceSpeed] = useState(userSettings?.voice_speed || 1.0);
  const [autoRefresh, setAutoRefresh] = useState(userSettings?.auto_refresh ?? true);
  const [refreshInterval, setRefreshInterval] = useState(userSettings?.refresh_interval || 30);

  const handleVoiceToggle = (enabled: boolean) => {
    setLocalVoiceEnabled(enabled);
    onVoiceToggle?.(enabled);
  };

  const handleThemeChange = (themeId: string) => {
    // 主题切换已经在ThemeSelector中处理
    console.log('Theme changed to:', themeId);
    onThemeChange?.(themeId);
  };

  const handleVoiceVolumeChange = (value: number) => {
    setVoiceVolume(value);
    onVoiceSettingsChange?.({ voice_volume: value });
  };

  const handleVoiceSpeedChange = (value: number) => {
    setVoiceSpeed(value);
    onVoiceSettingsChange?.({ voice_speed: value });
  };

  const handleAutoRefreshChange = (enabled: boolean) => {
    setAutoRefresh(enabled);
    onDisplaySettingsChange?.({ auto_refresh: enabled });
  };

  const handleRefreshIntervalChange = (value: number) => {
    setRefreshInterval(value);
    onDisplaySettingsChange?.({ refresh_interval: value });
  };

  return (
    <Modal
      title={
        <Space>
          <SettingOutlined />
          <span>监控大屏设置</span>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={800}
      className="settings-modal"
      destroyOnClose
    >
      <Tabs defaultActiveKey="theme" className="settings-tabs">
        <TabPane
          tab={
            <Space>
              <BgColorsOutlined />
              <span>主题设置</span>
            </Space>
          }
          key="theme"
        >
          <div className="settings-section">
            <div className="section-header">
              <Title level={4}>选择主题风格</Title>
              <Text type="secondary">
                选择您喜欢的监控大屏主题，设置会自动保存
              </Text>
            </div>
            
            <ThemeSelector 
              onThemeChange={handleThemeChange}
              showTitle={false}
              compact={true}
            />
            
            <Divider />
            
            <div className="current-theme-info">
              <Card size="small" className="theme-info-card">
                <Space direction="vertical" size="small">
                  <Text strong>当前主题：{currentTheme.displayName}</Text>
                  <Text type="secondary">{currentTheme.description}</Text>
                  <div className="theme-colors">
                    <Space>
                      <div 
                        className="color-dot"
                        style={{ backgroundColor: currentTheme.colors.primary }}
                        title="主色调"
                      />
                      <div 
                        className="color-dot"
                        style={{ backgroundColor: currentTheme.colors.secondary }}
                        title="辅助色"
                      />
                      <div 
                        className="color-dot"
                        style={{ backgroundColor: currentTheme.colors.accent }}
                        title="强调色"
                      />
                    </Space>
                  </div>
                </Space>
              </Card>
            </div>
          </div>
        </TabPane>

        <TabPane
          tab={
            <Space>
              <SoundOutlined />
              <span>语音设置</span>
            </Space>
          }
          key="voice"
        >
          <div className="settings-section">
            <div className="section-header">
              <Title level={4}>语音播报设置</Title>
              <Text type="secondary">
                配置语音播报功能，让您及时了解数据变化
              </Text>
            </div>
            
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div className="setting-item">
                <div className="setting-label">
                  <Text strong>启用语音播报</Text>
                  <Text type="secondary">开启后会在数据变化时进行语音提醒</Text>
                </div>
                <Switch
                  checked={localVoiceEnabled}
                  onChange={handleVoiceToggle}
                  checkedChildren="开启"
                  unCheckedChildren="关闭"
                />
              </div>
              
              <Divider />
              
              <div className="setting-item">
                <div className="setting-label">
                  <Text strong>语音音量</Text>
                  <Text type="secondary">调整语音播报的音量大小</Text>
                </div>
                <div className="setting-control">
                  <Slider
                    value={voiceVolume * 100}
                    onChange={(value) => handleVoiceVolumeChange(value / 100)}
                    min={0}
                    max={100}
                    marks={{
                      0: '静音',
                      50: '适中',
                      100: '最大'
                    }}
                    disabled={!localVoiceEnabled}
                    style={{ width: 200 }}
                  />
                  <Text type="secondary">{Math.round(voiceVolume * 100)}%</Text>
                </div>
              </div>
              
              <div className="setting-item">
                <div className="setting-label">
                  <Text strong>语音速度</Text>
                  <Text type="secondary">调整语音播报的速度</Text>
                </div>
                <div className="setting-control">
                  <Slider
                    value={voiceSpeed}
                    onChange={handleVoiceSpeedChange}
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    marks={{
                      0.5: '慢',
                      1.0: '正常',
                      2.0: '快'
                    }}
                    disabled={!localVoiceEnabled}
                    style={{ width: 200 }}
                  />
                  <Text type="secondary">{voiceSpeed}x</Text>
                </div>
              </div>
            </Space>
          </div>
        </TabPane>

        <TabPane
          tab={
            <Space>
              <EyeOutlined />
              <span>显示设置</span>
            </Space>
          }
          key="display"
        >
          <div className="settings-section">
            <div className="section-header">
              <Title level={4}>显示与刷新设置</Title>
              <Text type="secondary">
                配置监控大屏的显示和数据刷新选项
              </Text>
            </div>
            
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div className="setting-item">
                <div className="setting-label">
                  <Text strong>自动刷新数据</Text>
                  <Text type="secondary">开启后会定期自动刷新监控数据</Text>
                </div>
                <Switch
                  checked={autoRefresh}
                  onChange={handleAutoRefreshChange}
                  checkedChildren="开启"
                  unCheckedChildren="关闭"
                />
              </div>
              
              <Divider />
              
              <div className="setting-item">
                <div className="setting-label">
                  <Text strong>刷新间隔</Text>
                  <Text type="secondary">设置数据自动刷新的时间间隔</Text>
                </div>
                <div className="setting-control">
                  <Slider
                    value={refreshInterval}
                    onChange={handleRefreshIntervalChange}
                    min={1}
                    max={60}
                    marks={{
                      1: '1秒',
                      5: '5秒',
                      10: '10秒',
                      30: '30秒',
                      60: '1分钟'
                    }}
                    disabled={!autoRefresh}
                    style={{ width: 300 }}
                  />
                  <Text type="secondary">{refreshInterval}秒</Text>
                </div>
              </div>
            </Space>
          </div>
        </TabPane>
      </Tabs>
    </Modal>
  );
};

export default SettingsModal;
