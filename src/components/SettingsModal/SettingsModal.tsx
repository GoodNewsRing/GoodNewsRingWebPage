import React, { useState, useRef, useEffect } from 'react';
import { Modal, Typography, Space, Switch, Slider, Segmented, Button, message } from 'antd';
import { useTranslation } from 'react-i18next';
import { 
  SettingOutlined, 
  BgColorsOutlined, 
  SoundOutlined, 
  EyeOutlined,
  PictureOutlined,
  CheckCircleFilled,
  PlayCircleOutlined,
  PauseCircleOutlined
} from '@ant-design/icons';
import ThemeSelector from '../ThemeSelector';
import BackgroundImageUploader from '../BackgroundImageUploader';
import { useTheme } from '../../hooks/useTheme';
import { getLocalizedThemeName } from '../../utils/themeI18n';
import './SettingsModal.css';

const { Text } = Typography;

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: 'theme' | 'background' | 'voice' | 'display';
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
  onBackgroundSettingsChange?: (settings: {
    background_image_url?: string;
    background_image_enabled?: boolean;
    background_opacity?: number;
  }) => void;
  productId?: number;
  userSettings?: {
    voice_speed: number;
    voice_volume: number;
    auto_refresh: boolean;
    refresh_interval: number;
    background_image_url?: string;
    background_image_enabled?: boolean;
    background_opacity?: number;
  };
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  initialTab = 'theme',
  onVoiceToggle,
  isVoiceEnabled = false,
  onThemeChange,
  onVoiceSettingsChange,
  onDisplaySettingsChange,
  onBackgroundSettingsChange,
  productId,
  userSettings
}) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const { currentTheme, setSelectedCategory, setSearchQuery } = useTheme();
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [localVoiceEnabled, setLocalVoiceEnabled] = useState(isVoiceEnabled);
  const [voiceVolume, setVoiceVolume] = useState(userSettings?.voice_volume || 1.0);
  const [voiceSpeed, setVoiceSpeed] = useState(userSettings?.voice_speed || 1.0);
  const [autoRefresh, setAutoRefresh] = useState(userSettings?.auto_refresh ?? true);
  const [refreshInterval, setRefreshInterval] = useState(userSettings?.refresh_interval || 30);
  // 背景图片状态
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(userSettings?.background_image_url || '');
  const [backgroundImageEnabled, setBackgroundImageEnabled] = useState(userSettings?.background_image_enabled || false);
  const [backgroundOpacity, setBackgroundOpacity] = useState(userSettings?.background_opacity || 0.3);
  // 语音试听状态
  const [isPlaying, setIsPlaying] = useState(false);
  const speechSynthesisRef = useRef<SpeechSynthesis | null>(
    typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  );

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
      if (initialTab === 'theme') {
        setSelectedCategory('all');
        setSearchQuery('');
      }
    }
  }, [visible, initialTab, setSearchQuery, setSelectedCategory]);

  // 试听语音效果
  const handleVoicePreview = () => {
    if (!speechSynthesisRef.current) {
      message.warning(l('您的浏览器不支持语音合成功能', 'Your browser does not support speech synthesis'));
      return;
    }

    if (isPlaying) {
      // 停止播放
      speechSynthesisRef.current.cancel();
      setIsPlaying(false);
      return;
    }

    // 开始播放试听
    const testText = l('恭喜！您的项目获得了新的Star，大吉大利，今晚吃鸡！', 'Congratulations! Your project got new stars. Keep it up!');
    const utterance = new SpeechSynthesisUtterance(testText);
    
    utterance.lang = i18n.language === 'en-US' ? 'en-US' : 'zh-CN';
    utterance.rate = voiceSpeed;
    utterance.volume = voiceVolume;
    utterance.pitch = 1;

    // 尝试选择中文语音
    const voices = speechSynthesisRef.current.getVoices();
    const chineseVoice = voices.find(voice =>
      voice.lang.includes('zh') || voice.name.includes('Chinese')
    );
    if (chineseVoice) {
      utterance.voice = chineseVoice;
    }

    utterance.onstart = () => setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = () => {
      setIsPlaying(false);
      message.error(l('语音播放失败', 'Speech playback failed'));
    };

    speechSynthesisRef.current.speak(utterance);
  };

  const handleVoiceToggle = (enabled: boolean) => {
    setLocalVoiceEnabled(enabled);
    onVoiceToggle?.(enabled);
  };

  const handleThemeChange = (themeId: string) => {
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

  const tabOptions = [
    { label: <span><BgColorsOutlined /> {l('主题', 'Theme')}</span>, value: 'theme' },
    { label: <span><PictureOutlined /> {l('背景', 'Background')}</span>, value: 'background' },
    { label: <span><SoundOutlined /> {l('语音', 'Voice')}</span>, value: 'voice' },
    { label: <span><EyeOutlined /> {l('显示', 'Display')}</span>, value: 'display' },
  ];

  const renderThemeTab = () => (
    <div className="settings-panel">
      <div className="panel-header">
        <Text className="panel-title">{l('主题风格', 'Theme Style')}</Text>
        <Text className="panel-desc">{l('选择您喜欢的监控大屏主题', 'Choose your preferred dashboard theme')}</Text>
      </div>
      
      <ThemeSelector 
        onThemeChange={handleThemeChange}
        showTitle={false}
        compact={true}
      />
      
      <div className="current-theme-bar">
        <div className="theme-bar-left">
          <CheckCircleFilled style={{ color: currentTheme.colors.primary }} />
          <Text className="theme-name">
            {getLocalizedThemeName(currentTheme.id, currentTheme.displayName, i18n.language)}
          </Text>
        </div>
        <div className="theme-colors-row">
          <div className="color-pill" style={{ backgroundColor: currentTheme.colors.primary }} />
          <div className="color-pill" style={{ backgroundColor: currentTheme.colors.secondary }} />
          <div className="color-pill" style={{ backgroundColor: currentTheme.colors.accent }} />
        </div>
      </div>
    </div>
  );

  const renderBackgroundTab = () => (
    <div className="settings-panel">
      <div className="panel-header">
        <Text className="panel-title">{l('背景图片', 'Background Image')}</Text>
        <Text className="panel-desc">{l('自定义大屏背景图片', 'Customize dashboard background image')}</Text>
      </div>
      
      {productId ? (
        <BackgroundImageUploader
          imageUrl={backgroundImageUrl}
          enabled={backgroundImageEnabled}
          opacity={backgroundOpacity}
          productId={productId}
          onImageChange={(url) => {
            setBackgroundImageUrl(url);
            onBackgroundSettingsChange?.({ background_image_url: url });
          }}
          onEnabledChange={(enabled) => {
            setBackgroundImageEnabled(enabled);
            onBackgroundSettingsChange?.({ background_image_enabled: enabled });
          }}
          onOpacityChange={(opacity) => {
            setBackgroundOpacity(opacity);
            onBackgroundSettingsChange?.({ background_opacity: opacity });
          }}
          onRemove={() => {
            setBackgroundImageUrl('');
            setBackgroundImageEnabled(false);
            onBackgroundSettingsChange?.({ 
              background_image_url: '', 
              background_image_enabled: false 
            });
          }}
        />
      ) : (
        <Text type="secondary">{l('无法加载背景设置', 'Unable to load background settings')}</Text>
      )}
    </div>
  );

  const renderVoiceTab = () => (
    <div className="settings-panel">
      <div className="panel-header">
        <Text className="panel-title">{l('语音播报', 'Voice Announcements')}</Text>
        <Text className="panel-desc">{l('配置数据变化时的语音提醒', 'Configure voice alerts for data changes')}</Text>
      </div>
      
      <div className="settings-grid">
        <div className="setting-row">
          <div className="setting-info">
            <Text className="setting-name">{l('启用语音播报', 'Enable Voice Alerts')}</Text>
          </div>
          <Switch
            checked={localVoiceEnabled}
            onChange={handleVoiceToggle}
            size="small"
          />
        </div>
        
        <div className={`setting-row ${!localVoiceEnabled ? 'disabled' : ''}`}>
          <div className="setting-info">
            <Text className="setting-name">{l('音量', 'Volume')}</Text>
            <Text className="setting-value">{Math.round(voiceVolume * 100)}%</Text>
          </div>
          <div className="setting-slider">
            <Slider
              value={voiceVolume * 100}
              onChange={(value) => handleVoiceVolumeChange(value / 100)}
              min={0}
              max={100}
              disabled={!localVoiceEnabled}
              tooltip={{ formatter: (v) => `${v}%` }}
            />
          </div>
        </div>
        
        <div className={`setting-row ${!localVoiceEnabled ? 'disabled' : ''}`}>
          <div className="setting-info">
            <Text className="setting-name">{l('语速', 'Speed')}</Text>
            <Text className="setting-value">{voiceSpeed}x</Text>
          </div>
          <div className="setting-slider">
            <Slider
              value={voiceSpeed}
              onChange={handleVoiceSpeedChange}
              min={0.5}
              max={2.0}
              step={0.1}
              disabled={!localVoiceEnabled}
              tooltip={{ formatter: (v) => `${v}x` }}
            />
          </div>
        </div>

        {/* 试听按钮 */}
        <div className="voice-preview-section">
          <Button
            type="primary"
            icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
            onClick={handleVoicePreview}
            disabled={!localVoiceEnabled}
            className="voice-preview-btn"
          >
            {isPlaying ? l('停止试听', 'Stop Preview') : l('试听效果', 'Preview Voice')}
          </Button>
          <Text type="secondary" className="preview-hint">
            {l('点击试听当前语音设置效果', 'Click to preview current voice settings')}
          </Text>
        </div>
      </div>
    </div>
  );

  const renderDisplayTab = () => (
    <div className="settings-panel">
      <div className="panel-header">
        <Text className="panel-title">{l('显示设置', 'Display Settings')}</Text>
        <Text className="panel-desc">{l('配置数据刷新和显示选项', 'Configure refresh and display options')}</Text>
      </div>
      
      <div className="settings-grid">
        <div className="setting-row">
          <div className="setting-info">
            <Text className="setting-name">{l('自动刷新', 'Auto Refresh')}</Text>
          </div>
          <Switch
            checked={autoRefresh}
            onChange={handleAutoRefreshChange}
            size="small"
          />
        </div>
        
        <div className={`setting-row ${!autoRefresh ? 'disabled' : ''}`}>
          <div className="setting-info">
            <Text className="setting-name">{l('刷新间隔', 'Refresh Interval')}</Text>
            <Text className="setting-value">{refreshInterval}{l('秒', 's')}</Text>
          </div>
          <div className="setting-slider">
            <Slider
              value={refreshInterval}
              onChange={handleRefreshIntervalChange}
              min={1}
              max={60}
              disabled={!autoRefresh}
              marks={{ 1: '1s', 30: '30s', 60: '60s' }}
              tooltip={{ formatter: (v) => `${v}${l('秒', 's')}` }}
            />
          </div>
        </div>
      </div>
      
      <div className="quick-interval-btns">
        <Text className="quick-label">{l('快速设置：', 'Quick Set:')}</Text>
        <Space size={8}>
          {[1, 5, 10, 30, 60].map(sec => (
            <button
              key={sec}
              className={`quick-btn ${refreshInterval === sec ? 'active' : ''}`}
              onClick={() => autoRefresh && handleRefreshIntervalChange(sec)}
              disabled={!autoRefresh}
            >
              {sec}s
            </button>
          ))}
        </Space>
      </div>
    </div>
  );

  return (
    <Modal
      title={
        <Space className="modal-title-space">
          <SettingOutlined />
          <span>{l('监控大屏设置', 'Dashboard Settings')}</span>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={900}
      className="settings-modal-flat"
      destroyOnClose
      centered
    >
      <div className="settings-container">
        <Segmented
          options={tabOptions}
          value={activeTab}
          onChange={(val) => setActiveTab(val as string)}
          block
          className="settings-segmented"
        />
        
        <div className="settings-content">
          {activeTab === 'theme' && renderThemeTab()}
          {activeTab === 'background' && renderBackgroundTab()}
          {activeTab === 'voice' && renderVoiceTab()}
          {activeTab === 'display' && renderDisplayTab()}
        </div>
      </div>
    </Modal>
  );
};

export default SettingsModal;
