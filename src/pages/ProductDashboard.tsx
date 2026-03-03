import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Row, Col, Typography, Button, message, Spin, Tooltip } from 'antd';
import { SoundOutlined, MutedOutlined, SettingOutlined, ArrowLeftOutlined, BgColorsOutlined } from '@ant-design/icons';
import MetricChart from '../components/MetricChart';
import { MetricCard } from '../components/metrics';
import EventList from '../components/EventList';
import PreviewBar from '../components/PreviewBar';
import { getMetricColor } from '../utils/mockData';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';
import { ThemeEffectsLayer } from '../components/ThemeEffects';
import SettingsModal from '../components/SettingsModal';
import ConnectionStatusIndicator from '../components/ConnectionStatusIndicator';
import { API_URL, getWsUrl } from '../config/api';
import { apiService } from '../services/api';
import productDashboardUserSettingsService, { ProductDashboardUserSettings } from '../services/productDashboardUserSettingsService';
import { useWebSocket, ConnectionStatus } from '../hooks/useWebSocket';
import {
  WebSocketMessage,
  isMetricUpdateMessage,
  isScreenEventMessage,
  MetricUpdatePayload,
  ScreenEventPayload,
} from '../utils/websocket/messageProtocol';
import { getLocalizedThemeName } from '../utils/themeI18n';
import './ProductDashboard.css';
import '../styles/themes/neon-tech.css';

const { Title, Text } = Typography;

interface Metric {
  id: number;
  name: string;
  value: number;
  unit: string;
  change: number;
  changeType: 'increase' | 'decrease';
}

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
  created_at: string;
  owner_id: number;
}

interface MetricHistoryData {
  [metricId: number]: {
    date: string;
    value: number;
  }[];
}

const AUTO_STYLE_THEME_POOL = [
  'deep-ocean',
  'forest-green',
  'sunset-orange',
  'cyber-purple',
  'midnight-blue',
  'aurora-green',
];

const AUTO_STYLE_BACKGROUND_POOL = [
  'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1920&q=80',
  'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1920&q=80',
  'https://images.unsplash.com/photo-1557683316-973673baf926?w=1920&q=80',
  'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1920&q=80',
  'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&q=80',
  'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1920&q=80',
];

interface DeterministicAutoStyle {
  themeId: string;
  backgroundUrl: string;
  opacity: number;
}

const getDeterministicAutoStyle = (productId: number): DeterministicAutoStyle => {
  // 使用 productId 构造稳定 seed，确保同一产品始终映射到同一套风格
  const seed = (productId * 2654435761) >>> 0;
  const themeId = AUTO_STYLE_THEME_POOL[seed % AUTO_STYLE_THEME_POOL.length];
  const backgroundUrl = AUTO_STYLE_BACKGROUND_POOL[(seed >>> 8) % AUTO_STYLE_BACKGROUND_POOL.length];
  const opacity = 0.22 + (((seed >>> 16) % 17) / 100); // 0.22 - 0.38

  return { themeId, backgroundUrl, opacity };
};

const ProductDashboardContent: React.FC = () => {
  const { t, i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentTheme, isPreviewMode, previewTheme, confirmPreview, cancelPreview, effectSettings, switchTheme } = useTheme();
  const [product, setProduct] = useState<Product | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [metricsHistory, setMetricsHistory] = useState<MetricHistoryData>({});
  const [loading, setLoading] = useState(true);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'theme' | 'background' | 'voice' | 'display'>('theme');
  const [userSettings, setUserSettings] = useState<ProductDashboardUserSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  // 背景图片状态
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string>('');
  const [backgroundImageEnabled, setBackgroundImageEnabled] = useState<boolean>(false);
  const [backgroundOpacity, setBackgroundOpacity] = useState<number>(0.3);
  const speechSynthesisRef = useRef<SpeechSynthesis | null>(null);
  const productRef = useRef<Product | null>(null);
  const metricsRef = useRef<Metric[]>([]);
  const isVoiceEnabledRef = useRef<boolean>(true);

  // 更新 refs 以便在回调中使用最新值
  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  useEffect(() => {
    isVoiceEnabledRef.current = isVoiceEnabled;
  }, [isVoiceEnabled]);

  // 初始化语音合成
  useEffect(() => {
    if ('speechSynthesis' in window) {
      speechSynthesisRef.current = window.speechSynthesis;
    } else {
      message.warning(t('productDashboard.browserNotSupported'));
      setIsVoiceEnabled(false);
    }
  }, [t]);

  // 加载用户设置
  const loadUserSettings = async () => {
    if (!id) return;

    try {
      setSettingsLoading(true);
      const settings = await productDashboardUserSettingsService.getUserSettings(parseInt(id));
      setUserSettings(settings);

      // 应用设置到当前状态
      setIsVoiceEnabled(settings.voice_enabled);
      
      // 应用背景图片设置
      setBackgroundImageUrl(settings.background_image_url || '');
      setBackgroundImageEnabled(settings.background_image_enabled || false);
      setBackgroundOpacity(settings.background_opacity || 0.3);

      const productId = parseInt(id);
      const autoStyle = getDeterministicAutoStyle(productId);

      // 应用主题设置：优先使用用户已设置主题；如果为空则使用产品维度的固定风格
      const configuredThemeId = (settings.theme_id || '').trim();
      if (configuredThemeId) {
        switchTheme(configuredThemeId);
      } else {
        switchTheme(autoStyle.themeId);
        try {
          const updated = await saveUserSettings({ theme_id: autoStyle.themeId });
          if (updated) {
            setUserSettings(updated);
          }
        } catch {
          // 主题写回失败不影响当前页面展示
        }
      }

      // 首次未个性化时：按 productId 固定映射主题+背景图并持久化（不依赖 localStorage）
      const looksUnconfigured =
        (settings.theme_id === 'tech-blue' || !settings.theme_id) &&
        !settings.background_image_enabled &&
        !settings.background_image_url;

      if (looksUnconfigured) {
        switchTheme(autoStyle.themeId);
        setBackgroundImageUrl(autoStyle.backgroundUrl);
        setBackgroundImageEnabled(true);
        setBackgroundOpacity(autoStyle.opacity);

        try {
          const updated = await saveUserSettings({
            theme_id: autoStyle.themeId,
            background_image_url: autoStyle.backgroundUrl,
            background_image_enabled: true,
            background_opacity: autoStyle.opacity,
          });
          if (updated) {
            setUserSettings(updated);
          }
        } catch {
          // 自动风格写回失败不影响页面展示
        }
      }

      console.log(t('productDashboard.userSettingsLoaded'), settings);
    } catch (error) {
      console.error(t('productDashboard.loadSettingsFailed'), error);
      // 使用默认设置
      setIsVoiceEnabled(true);
    } finally {
      setSettingsLoading(false);
    }
  };

  // 保存用户设置
  const saveUserSettings = async (newSettings: Partial<ProductDashboardUserSettings>) => {
    if (!id) return;

    try {
      const updatedSettings = await productDashboardUserSettingsService.updateUserSettings(
        parseInt(id),
        newSettings
      );
      setUserSettings(updatedSettings);
      console.log(t('productDashboard.userSettingsSaved'), updatedSettings);
      return updatedSettings;
    } catch (error) {
      console.error(t('productDashboard.saveSettingsFailed'), error);
      message.error(t('productDashboard.saveSettingsFailed'));
      throw error;
    }
  };

  // 获取产品信息和指标数据
  const fetchProductAndMetrics = async () => {
    try {
      const response = await fetch(`${API_URL}/products/${id}/dashboard-metrics`, {
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
        productRef.current = data.product; // 同时更新ref

        // 转换指标数据格式
        const formattedMetrics = data.metrics.map((metric: any) => ({
          id: metric.id,
          name: metric.name,
          value: metric.value,
          unit: metric.unit || t('productDashboard.defaultUnit'),
          change: metric.change,
          changeType: metric.changeType
        }));

        setMetrics(formattedMetrics);

        // 获取历史数据
        await fetchMetricsHistory(formattedMetrics);
      } else {
        message.error(t('productDashboard.fetchProductFailed'));
        navigate('/products');
      }
    } catch (error) {
      console.error(t('productDashboard.fetchProductFailed'), error);
      message.error(t('productDashboard.fetchProductFailed'));
      navigate('/products');
    }
  };

  // 获取指标历史数据
  const fetchMetricsHistory = async (_metrics: Metric[]) => {
    try {
      if (!id) return;

      const historyData = await apiService.getProductMetricsHistory(parseInt(id), 7);

      // 转换历史数据格式
      const formattedHistory: MetricHistoryData = {};

      // 检查返回的数据格式
      console.log(t('productDashboard.historyDataReceived'), historyData);

      if (historyData.data && historyData.data.history && Array.isArray(historyData.data.history)) {
        historyData.data.history.forEach((item: any) => {
          if (!formattedHistory[item.metric_id]) {
            formattedHistory[item.metric_id] = [];
          }
          formattedHistory[item.metric_id].push({
            date: item.date,
            value: item.value
          });
        });
      } else if (historyData.history && Array.isArray(historyData.history)) {
        historyData.history.forEach((item: any) => {
          if (!formattedHistory[item.metric_id]) {
            formattedHistory[item.metric_id] = [];
          }
          formattedHistory[item.metric_id].push({
            date: item.date,
            value: item.value
          });
        });
      } else {
        console.log(t('productDashboard.historyDataInvalid'), historyData);
      }

      setMetricsHistory(formattedHistory);
    } catch (error) {
      console.error(t('productDashboard.fetchHistoryFailed'), error);
      // 如果获取历史数据失败，不影响主要功能，只记录错误
    }
  };

  // 语音播报功能
  const speakMessage = (text: string) => {
    if (!isVoiceEnabled || !speechSynthesisRef.current) {
      return;
    }

    // 停止当前播放的语音
    speechSynthesisRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    // 设置语音参数
    utterance.lang = 'zh-CN'; // 中文
    utterance.rate = 1; // 语速
    utterance.pitch = 1; // 音调
    utterance.volume = 1; // 音量

    // 尝试选择中文语音
    const voices = speechSynthesisRef.current.getVoices();
    const chineseVoice = voices.find(voice =>
      voice.lang.includes('zh') || voice.name.includes('Chinese')
    );
    if (chineseVoice) {
      utterance.voice = chineseVoice;
    }

    speechSynthesisRef.current.speak(utterance);
  };

  // 使用指定语音类型播报消息
  const speakMessageWithVoice = (text: string, voiceType?: string) => {
    console.log(t('productDashboard.startVoice'), { text, voiceType, isVoiceEnabled });

    if (!isVoiceEnabled || !speechSynthesisRef.current) {
      console.log(t('productDashboard.voiceSkipped'), { isVoiceEnabled, hasSpeechSynthesis: !!speechSynthesisRef.current });
      return;
    }

    // 停止当前播放的语音
    speechSynthesisRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    // 设置语音参数
    utterance.lang = 'zh-CN'; // 中文
    utterance.rate = 1; // 语速
    utterance.pitch = 1; // 音调
    utterance.volume = 1; // 音量

    // 尝试选择指定的语音类型
    const voices = speechSynthesisRef.current.getVoices();
    console.log(t('productDashboard.availableVoices'), voices.map(v => ({ name: v.name, lang: v.lang })));

    let selectedVoice = null;

    if (voiceType) {
      console.log(t('productDashboard.tryMatchVoice'), voiceType);
      // 首先尝试精确匹配语音类型ID
      selectedVoice = voices.find(voice => voice.name === voiceType);
      console.log(t('productDashboard.exactMatch'), selectedVoice?.name || t('productDashboard.notFound'));

      if (!selectedVoice) {
        // 如果没有找到，尝试模糊匹配
        if (voiceType.includes('Xiaoxiao') || voiceType.includes('Xiaoxiao')) {
          selectedVoice = voices.find(voice =>
            voice.lang.includes('zh') && voice.name.toLowerCase().includes('female')
          );
          console.log(t('productDashboard.femaleMatch'), selectedVoice?.name || t('productDashboard.notFound'));
        } else if (voiceType.includes('Yunxi') || voiceType.includes('Yunxi')) {
          selectedVoice = voices.find(voice =>
            voice.lang.includes('zh') && voice.name.toLowerCase().includes('male')
          );
          console.log(t('productDashboard.maleMatch'), selectedVoice?.name || t('productDashboard.notFound'));
        }
      }
    }

    // 如果没有找到指定语音，使用默认中文语音
    if (!selectedVoice) {
      selectedVoice = voices.find(voice =>
        voice.lang.includes('zh') || voice.name.includes('Chinese')
      );
      console.log(t('productDashboard.defaultChineseVoice'), selectedVoice?.name || t('productDashboard.notFound'));
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      console.log(t('productDashboard.usingVoice'), selectedVoice.name);
    } else {
      console.log(t('productDashboard.noSuitableVoice'));
    }

    // 添加事件监听器来调试语音播报
    utterance.onstart = () => {
      console.log(t('productDashboard.voiceStarted'));
    };

    utterance.onend = () => {
      console.log(t('productDashboard.voiceEnded'));
    };

    utterance.onerror = (event) => {
      console.error(t('productDashboard.voiceError'), event);
    };

    console.log(t('productDashboard.startVoice'));
    speechSynthesisRef.current.speak(utterance);
  };

  // 更新指标历史数据（用于折线图实时更新）
  const updateMetricHistory = useCallback((metricId: number, newValue: number) => {
    const currentTime = new Date().toISOString();

    setMetricsHistory(prevHistory => {
      const updatedHistory = { ...prevHistory };

      if (!updatedHistory[metricId]) {
        updatedHistory[metricId] = [];
      }

      // 添加新的数据点
      updatedHistory[metricId] = [
        ...updatedHistory[metricId],
        {
          date: currentTime,
          value: newValue
        }
      ];

      // 保持最近30个数据点，避免数据过多
      if (updatedHistory[metricId].length > 30) {
        updatedHistory[metricId] = updatedHistory[metricId].slice(-30);
      }

      console.log(`${t('productDashboard.metricHistoryUpdated')}:`, updatedHistory[metricId]);

      return updatedHistory;
    });
  }, []);

  // 触发视觉特效
  const triggerVisualEffect = useCallback((metricIndex: number, changeType: 'increase' | 'decrease') => {
    // 添加页面闪烁效果
    const dashboard = document.querySelector('.product-dashboard');
    if (dashboard) {
      dashboard.classList.add(`flash-${changeType}`);
      setTimeout(() => {
        dashboard.classList.remove(`flash-${changeType}`);
      }, 1000);
    }

    // 添加指标卡片特效
    const metricCards = document.querySelectorAll('.metric-card');
    if (metricCards[metricIndex]) {
      metricCards[metricIndex].classList.add(`pulse-${changeType}`);
      setTimeout(() => {
        metricCards[metricIndex].classList.remove(`pulse-${changeType}`);
      }, 2000);
    }

    // 添加全屏特效（如果是重要指标增长）
    if (changeType === 'increase') {
      const body = document.body;
      body.classList.add('celebration-effect');
      setTimeout(() => {
        body.classList.remove('celebration-effect');
      }, 3000);
    }
  }, []);

  // 处理大屏事件
  const handleScreenEvent = useCallback((payload: ScreenEventPayload) => {
    console.log(t('productDashboard.receivedScreenEvent'), payload);
    console.log(t('productDashboard.voiceStatus'), { isVoiceEnabled: isVoiceEnabledRef.current, hasAudioConfig: !!payload.audio_config });

    // 根据优先级添加视觉效果
    if (payload.priority === 'critical') {
      const dashboard = document.querySelector('.product-dashboard');
      if (dashboard) {
        dashboard.classList.add('flash-critical');
        setTimeout(() => {
          dashboard.classList.remove('flash-critical');
        }, 2000);
      }
    } else if (payload.priority === 'important') {
      const dashboard = document.querySelector('.product-dashboard');
      if (dashboard) {
        dashboard.classList.add('flash-important');
        setTimeout(() => {
          dashboard.classList.remove('flash-important');
        }, 1500);
      }
    }

    // 检查是否有音频配置
    if (payload.audio_config && isVoiceEnabledRef.current) {
      console.log(t('productDashboard.audioConfig'), payload.audio_config);

      if (payload.audio_config.type === 'speech' && payload.audio_config.text) {
        // 自定义语音播报
        console.log(t('productDashboard.customVoiceBroadcast'), payload.audio_config.text, t('productDashboard.voiceType'), payload.audio_config.voice_type);
        speakMessageWithVoice(payload.audio_config.text, payload.audio_config.voice_type);
      } else if (payload.audio_config.type === 'audio_file' && payload.audio_config.file_url) {
        // 音频文件播放
        console.log(t('productDashboard.playAudioFile'), payload.audio_config.file_url);
        const audio = new Audio(payload.audio_config.file_url);
        audio.play().catch(err => console.error(t('productDashboard.audioPlayFailed'), err));
      }
    } else {
      console.log(t('productDashboard.skipVoiceBroadcast'), {
        hasAudioConfig: !!payload.audio_config,
        isVoiceEnabled: isVoiceEnabledRef.current,
        reason: !payload.audio_config ? t('productDashboard.noAudioConfig') : t('productDashboard.voiceDisabledReason')
      });
    }
  }, [speakMessageWithVoice]);

  // 处理指标更新
  const handleMetricUpdate = useCallback((payload: MetricUpdatePayload) => {
    const { metric_name, new_value, change, metric_id } = payload;

    console.log(t('productDashboard.processingMetricUpdate'), payload);

    // 指标名称映射
    const metricNameMap: { [key: string]: string } = {
      'github_stars': 'GitHub Stars',
      'github_forks': 'GitHub Forks',
      'issues': 'Issues',
      'pull_requests': 'Pull Requests'
    };

    const displayName = metricNameMap[metric_name] || metric_name;

    // 更新指标数据
    setMetrics(prevMetrics => {
      const updatedMetrics = [...prevMetrics];
      // 优先使用 metric_id 匹配，其次使用名称匹配
      let metricIndex = metric_id ? updatedMetrics.findIndex(m => m.id === metric_id) : -1;
      if (metricIndex < 0) {
        metricIndex = updatedMetrics.findIndex(m => m.name === displayName);
      }

      if (metricIndex >= 0) {
        const metricIdToUpdate = updatedMetrics[metricIndex].id;

        updatedMetrics[metricIndex] = {
          ...updatedMetrics[metricIndex],
          value: new_value,
          change: change,
          changeType: change > 0 ? 'increase' : 'decrease'
        };
        console.log(t('productDashboard.metricUpdated'), updatedMetrics[metricIndex]);

        // 同时更新折线图历史数据
        updateMetricHistory(metricIdToUpdate, new_value);

        // 触发视觉特效
        triggerVisualEffect(metricIndex, change > 0 ? 'increase' : 'decrease');
      } else {
        console.log(t('productDashboard.metricNotFound'), displayName, t('productDashboard.availableMetrics'), prevMetrics.map(m => m.name));
      }

      return updatedMetrics;
    });

    // 语音播报
    const currentProduct = productRef.current;
    if (isVoiceEnabledRef.current && currentProduct) {
      let voiceMessage = '';
      if (metric_name === 'github_stars') {
        if (change > 0) {
          voiceMessage = l(
            `Project ${currentProduct.name} gained ${change} stars. Great news!`,
            `Project ${currentProduct.name} gained ${change} stars. Great news!`
          );
        } else if (change < 0) {
          voiceMessage = l(
            `Project ${currentProduct.name} lost ${Math.abs(change)} stars.`,
            `Project ${currentProduct.name} lost ${Math.abs(change)} stars.`
          );
        }
      } else {
        if (change > 0) {
          voiceMessage = l(`${displayName} increased by ${change}. Great job!`, `${displayName} increased by ${change}. Great job!`);
        } else if (change < 0) {
          voiceMessage = l(`${displayName} decreased by ${Math.abs(change)}.`, `${displayName} decreased by ${Math.abs(change)}.`);
        }
      }

      if (voiceMessage) {
        speakMessage(voiceMessage);
      }
    }
  }, [updateMetricHistory, triggerVisualEffect, speakMessage]);

  // 处理 WebSocket 消息
  const handleWebSocketMessage = useCallback((wsMessage: WebSocketMessage) => {
    console.log(t('productDashboard.receivedWSMessage'), wsMessage);

    // 处理不同类型的消息
    if (isMetricUpdateMessage(wsMessage)) {
      handleMetricUpdate(wsMessage.payload as MetricUpdatePayload);
    } else if (isScreenEventMessage(wsMessage)) {
      handleScreenEvent(wsMessage.payload as ScreenEventPayload);
    }
  }, [handleMetricUpdate, handleScreenEvent]);

  // 处理连接状态变化
  const handleConnectionChange = useCallback((newStatus: ConnectionStatus) => {
    console.log(t('productDashboard.wsStatusChanged'), newStatus);
    if (newStatus === 'connected') {
      message.success(t('productDashboard.wsConnected'));
    } else if (newStatus === 'disconnected') {
      message.warning(t('productDashboard.wsDisconnected'));
    } else if (newStatus === 'reconnecting') {
      console.log(t('productDashboard.wsReconnecting'));
    }
  }, [t]);

  // 使用新的 WebSocket Hook
  const token = localStorage.getItem('token') || '';
  const wsUrl = id ? `${getWsUrl()}/ws/products/${id}` : '';
  
  const {
    status: wsStatus,
    reconnectAttempt,
    nextRetryIn,
    reconnect: wsReconnect,
    subscribe,
  } = useWebSocket({
    url: wsUrl,
    token,
    productId: parseInt(id || '0'),
    onMessage: handleWebSocketMessage,
    onConnectionChange: handleConnectionChange,
    autoConnect: !!id && !loading,
    reconnectConfig: {
      initialDelay: 1000,
      maxDelay: 30000,
      multiplier: 2,
    },
  });

  // 连接成功后自动订阅产品更新
  useEffect(() => {
    if (wsStatus === 'connected' && id) {
      subscribe('product', parseInt(id));
    }
  }, [wsStatus, id, subscribe]);

  // 组件挂载时获取数据
  useEffect(() => {
    const initDashboard = async () => {
      setLoading(true);

      // 并行加载产品数据和用户设置
      await Promise.all([
        fetchProductAndMetrics(),
        loadUserSettings()
      ]);

      setLoading(false);
    };

    initDashboard();

    // 清理函数
    return () => {
      if (speechSynthesisRef.current) {
        speechSynthesisRef.current.cancel();
      }
    };
  }, [id]);

  // 切换语音开关
  const toggleVoice = async () => {
    const newVoiceEnabled = !isVoiceEnabled;
    setIsVoiceEnabled(newVoiceEnabled);

    // 保存到数据库
    try {
      await saveUserSettings({ voice_enabled: newVoiceEnabled });
    } catch (error) {
      // 如果保存失败，回滚状态
      setIsVoiceEnabled(!newVoiceEnabled);
      return;
    }

    if (newVoiceEnabled) {
      speakMessage(t('productDashboard.voiceEnabled'));
    } else {
      speechSynthesisRef.current?.cancel();
    }
  };



  // 测试语音功能（保留但不在UI中显示）
  // const testVoice = () => {
  //   if (product) {
  //     speakMessage(`欢迎来到${product.name}的实时监控大屏！`);
  //   }
  // };

  // 处理背景设置变更
  const handleBackgroundSettingsChange = async (settings: {
    background_image_url?: string;
    background_image_enabled?: boolean;
    background_opacity?: number;
  }) => {
    // 更新本地状态
    if (settings.background_image_url !== undefined) {
      setBackgroundImageUrl(settings.background_image_url);
    }
    if (settings.background_image_enabled !== undefined) {
      setBackgroundImageEnabled(settings.background_image_enabled);
    }
    if (settings.background_opacity !== undefined) {
      setBackgroundOpacity(settings.background_opacity);
    }
    
    // 保存到数据库
    await saveUserSettings(settings);
  };

  // 打开设置弹窗
  const openSettings = () => {
    setSettingsInitialTab('theme');
    setSettingsVisible(true);
  };

  const openThemeSettings = () => {
    setSettingsInitialTab('theme');
    setSettingsVisible(true);
  };

  // 关闭设置弹窗
  const closeSettings = () => {
    setSettingsVisible(false);
  };

  if (loading) {
    return (
      <div className="product-dashboard-loading">
        <Spin size="large" />
        <p>{t('common.loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-dashboard-error">
        <Title level={3}>{t('productDashboard.notFoundTitle')}</Title>
        <Button onClick={() => navigate('/products')}>{t('productDashboard.backToProducts')}</Button>
      </div>
    );
  }

  return (
    <div className={`product-dashboard theme-${currentTheme.id}`}>
      {/* 背景图片层 */}
      {backgroundImageEnabled && backgroundImageUrl && (
        <div 
          className="dashboard-background-image"
          style={{
            backgroundImage: `url(${backgroundImageUrl})`,
            opacity: backgroundOpacity,
          }}
        />
      )}
      {/* 背景遮罩层 - 确保UI可读性 */}
      {backgroundImageEnabled && backgroundImageUrl && (
        <div className="dashboard-background-overlay" />
      )}
      
      {/* 主题特效层 */}
      <ThemeEffectsLayer effects={effectSettings} />
      
      <div className="dashboard-header">
          <div className="header-content">
            <Title level={2}>{`${product.name} - ${t('productDashboard.pageTitleSuffix')}`}</Title>
            <Text type="secondary">{product.description}</Text>
          </div>
          <div className="header-controls">
            <div className="header-toolbar">
              <div className="header-group nav-group">
                {/* 返回产品详情按钮 */}
                <Tooltip title={t('productDashboard.backToDetail')}>
                  <Button
                    type="text"
                    size="small"
                    icon={<ArrowLeftOutlined />}
                    onClick={() => navigate(`/products/${id}`)}
                    className="back-to-detail-btn toolbar-text-btn"
                  >
                    {t('common.back')}
                  </Button>
                </Tooltip>
              </div>

              <div className="header-group action-group">
                {/* 语音开关 */}
                <Tooltip title={isVoiceEnabled ? t('productDashboard.toggleVoiceOff') : t('productDashboard.toggleVoice')}>
                  <Button
                    type="text"
                    size="small"
                    icon={isVoiceEnabled ? <SoundOutlined /> : <MutedOutlined />}
                    onClick={toggleVoice}
                    className={`voice-toggle-btn toolbar-text-btn ${isVoiceEnabled ? 'enabled' : 'disabled'}`}
                  >
                    {isVoiceEnabled
                      ? t('productDashboard.voiceOnShort', 'Voice On')
                      : t('productDashboard.voiceOffShort', 'Voice Off')}
                  </Button>
                </Tooltip>

                {/* 主题入口按钮 */}
                <Tooltip title={t('productDashboard.themeEntryTooltip')}>
                  <Button
                    size="small"
                    icon={<BgColorsOutlined />}
                    onClick={openThemeSettings}
                    className="theme-entry-btn"
                  >
                    {t('productDashboard.themeEntry')}
                  </Button>
                </Tooltip>

                {/* 设置按钮 */}
                <Tooltip title={t('productDashboard.settingsTooltip')}>
                  <Button
                    type="text"
                    size="small"
                    icon={<SettingOutlined />}
                    onClick={openSettings}
                    className="settings-btn"
                  />
                </Tooltip>
              </div>

              <div className="header-group status-group">
                {/* 连接状态指示器 */}
                <ConnectionStatusIndicator
                  status={wsStatus}
                  reconnectAttempt={reconnectAttempt}
                  nextRetryIn={nextRetryIn}
                  onReconnect={wsReconnect}
                  compact={false}
                  showDetails={true}
                />
              </div>
            </div>
          </div>
        </div>

      <Row gutter={[24, 24]} className="metrics-grid">
        {metrics.map((metric) => (
          <Col xs={24} sm={12} lg={6} key={metric.id}>
            <MetricCard
              id={metric.id}
              name={metric.name}
              value={metric.value}
              unit={metric.unit}
              change={metric.change}
              changeType={metric.changeType}
            />
          </Col>
        ))}
      </Row>

      {/* 图表区域标题 */}
      <div className="charts-section-title">
        <Title level={3}>{t('productDashboard.trendsTitle')}</Title>
        <Text>{t('productDashboard.trendsSubtitle')}</Text>
      </div>

      {/* 折线图区域 */}
      <Row gutter={[24, 24]} className="charts-section">
        {metrics.map((metric) => {
          // 获取该指标的历史数据，如果没有则使用空数组
          const historyData = metricsHistory[metric.id] || [];

          return (
            <Col xs={24} lg={12} key={`chart-${metric.id}`}>
              <MetricChart
                title={`${metric.name} ${t('productDashboard.trendSuffix')}`}
                data={historyData}
                unit={metric.unit}
                color={getMetricColor(metric.name)}
                height={280}
              />
            </Col>
          );
        })}
      </Row>

      {/* 事件列表区域 */}
      <div className="events-section">
        <EventList
          productId={parseInt(id!)}
          limit={20}
          showTitle={true}
          height={400}
        />
      </div>

      <div className="dashboard-footer">
        <Text type="secondary">
          {t('productDashboard.lastUpdated')}: {new Date().toLocaleString()}
          {product.github_repo && (
            <>
              {' | '}
              <a href={product.github_repo} target="_blank" rel="noopener noreferrer">
                {t('productDashboard.githubRepo')}
              </a>
            </>
          )}
        </Text>
      </div>

      {/* 设置弹窗 */}
      {!settingsLoading && (
        <SettingsModal
          visible={settingsVisible}
          initialTab={settingsInitialTab}
          onClose={closeSettings}
          onVoiceToggle={async (enabled) => {
            setIsVoiceEnabled(enabled);
            await saveUserSettings({ voice_enabled: enabled });
          }}
          isVoiceEnabled={isVoiceEnabled}
          onThemeChange={async (themeId) => {
            switchTheme(themeId);
            await saveUserSettings({ theme_id: themeId });
          }}
          onVoiceSettingsChange={async (settings) => {
            await saveUserSettings(settings);
          }}
          onDisplaySettingsChange={async (settings) => {
            await saveUserSettings(settings);
          }}
          onBackgroundSettingsChange={handleBackgroundSettingsChange}
          productId={parseInt(id!)}
          userSettings={userSettings ? {
            voice_speed: userSettings.voice_speed,
            voice_volume: userSettings.voice_volume,
            auto_refresh: userSettings.auto_refresh,
            refresh_interval: userSettings.refresh_interval,
            background_image_url: userSettings.background_image_url,
            background_image_enabled: userSettings.background_image_enabled,
            background_opacity: userSettings.background_opacity,
          } : undefined}
        />
      )}

      {/* 主题预览栏 */}
      {isPreviewMode && previewTheme && (
        <PreviewBar
          themeName={getLocalizedThemeName(previewTheme.id, previewTheme.displayName, i18n.language)}
          onConfirm={confirmPreview}
          onCancel={cancelPreview}
        />
      )}
    </div>
  );
};

const ProductDashboard: React.FC = () => {
  return (
    <ThemeProvider>
      <ProductDashboardContent />
    </ThemeProvider>
  );
};

export default ProductDashboard;
