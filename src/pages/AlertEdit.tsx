import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import { refFromFormValue, type AudioRef } from '../utils/audioPlayback';
import { playBuiltinSound } from '../utils/soundSynth';
import {
  Card,
  Form,
  Input,
  Select,
  Radio,
  InputNumber,
  Button,
  Space,
  Divider,
  Alert,
  Typography,
  Tag,
  Switch,
  message,
  Breadcrumb
} from 'antd';
import {
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  EditOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  AppstoreOutlined,
  BarChartOutlined,
  BellOutlined,
  CopyOutlined,
  PlusOutlined,
  BulbOutlined,
  NotificationOutlined,
  MessageOutlined
} from '@ant-design/icons';
import './AlertEdit.css';

// 预览用的示例单位；与样例数值一起展示，避免在 JSX/逻辑里硬编码文案
const SAMPLE_UNIT = '\u4e2f';

const { Option } = Select;
const { TextArea } = Input;
const { Text, Title } = Typography;

interface BuiltinAudio {
  id: string;
  name: string;
  file: string;
}

interface VoiceType {
  id: string;
  name: string;
  display_name: string;
  lang: string;
  gender: string;
  age: string;
  style: string;
  rate: number;
  pitch: number;
  volume: number;
  is_default: boolean;
  is_system: boolean;
  description: string;
}

interface Metric {
  id: number;
  name: string;
  description: string;
  target_value?: number;
  product: {
    id: number;
    name: string;
  };
}

interface MetricAlert {
  id: number;
  metric_id: number;
  name: string;
  alert_type: string;
  enabled: boolean;
  trigger_condition: string;
  speech_text: string;
  audio_file: string;
  audio_type: string;
  voice_type?: string;
  cooldown_minutes?: number;
  created_at: string;
  updated_at: string;
}

interface TriggerCondition {
  type: string;
  threshold: number;
  compare?: 'lt' | 'gt';
  milestone?: number;
  time_window: number;
  description: string;
}

interface SpeechTemplate {
  id: number;
  text: string;
  preview: string;
  category: string;
}

const AlertEdit: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { id: productId, metricId, alertId } = useParams<{
    id: string;
    metricId: string;
    alertId: string;
  }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();

  const zhBuiltinTemplates: SpeechTemplate[] = [];
  const enBuiltinTemplates: SpeechTemplate[] = [
    { id: 1, text: '${product_name} ${metric_name} increased by ${change_value}${unit}', preview: 'GitHub Stars of Sample Product increased by 5${unit}', category: 'Basic' },
    { id: 2, text: 'Great news! ${metric_name} reached ${current_value}${unit}', preview: 'Great news! GitHub Stars reached 100${unit}', category: 'Celebrate' },
    { id: 3, text: 'GitHub repo ${repo_name} ${metric_name} increased by ${change_value}', preview: 'GitHub repo sample-repo GitHub Stars increased by 5', category: 'GitHub' },
    { id: 4, text: 'Awesome! ${product_name} keeps growing, ${metric_name} increased by ${change_value}${unit}', preview: 'Awesome! Sample Product keeps growing, GitHub Stars increased by 5${unit}', category: 'Motivation' },
    { id: 5, text: 'Good news! ${metric_name} increased by ${change_value}${unit} at ${timestamp}', preview: 'Good news! GitHub Stars increased by 5${unit} at 2025-08-13 15:30:00', category: 'Time' },
    { id: 6, text: 'Milestone! ${product_name} ${metric_name} broke ${current_value}${unit}!', preview: 'Milestone! Sample Product GitHub Stars broke 100${unit}!', category: 'Milestone' },
    { id: 7, text: 'Keep it up! ${metric_name} increased by ${change_value}${unit}', preview: 'Keep it up! GitHub Stars increased by 5${unit}', category: 'Motivation' },
    { id: 8, text: 'Breakthrough! ${product_name} made new progress on ${metric_name}', preview: 'Breakthrough! Sample Product made new progress on GitHub Stars', category: 'Breakthrough' },
    { id: 9, text: 'Congratulations! ${metric_name} increased by ${change_value}${unit}', preview: 'Congratulations! GitHub Stars increased by 5${unit}', category: 'Celebrate' },
    { id: 10, text: '${product_name} ${metric_name} reached a new high: ${current_value}${unit}', preview: 'Sample Product GitHub Stars reached a new high: 100${unit}', category: 'Achievement' },
    { id: 11, text: 'Nice progress! ${product_name} ${metric_name} is now ${current_value}${unit}', preview: 'Nice progress! Sample Product GitHub Stars is now 100${unit}', category: 'Progress' },
    { id: 12, text: 'Fantastic momentum! ${metric_name} increased by ${change_value}${unit}', preview: 'Fantastic momentum! GitHub Stars increased by 5${unit}', category: 'Momentum' },
    { id: 13, text: 'Excellent! ${product_name} gained new ${metric_name} at ${timestamp}', preview: 'Excellent! Sample Product gained new GitHub Stars at 2025-08-13 15:30:00', category: 'Excellent' },
    { id: 14, text: 'Target achieved! ${metric_name} increased by ${change_value}${unit}', preview: 'Target achieved! GitHub Stars increased by 5${unit}', category: 'Target' },
    { id: 15, text: 'Data update: ${product_name} ${metric_name} keeps rising to ${current_value}${unit}', preview: 'Data update: Sample Product GitHub Stars keeps rising to 100${unit}', category: 'Data' },
    { id: 16, text: 'Open-source project ${repo_name} got ${change_value} new ${metric_name}', preview: 'Open-source project sample-repo got 5 new GitHub Stars', category: 'Open Source' },
    { id: 17, text: 'GitHub repo ${repo_name} ${metric_name} surpassed ${current_value}', preview: 'GitHub repo sample-repo GitHub Stars surpassed 100', category: 'GitHub' },
    { id: 18, text: 'Open-source power! ${repo_name} ${metric_name} increased by ${change_value}', preview: 'Open-source power! sample-repo GitHub Stars increased by 5', category: 'Open Source' },
    { id: 19, text: 'Code wins! ${repo_name} ${metric_name} reached milestone ${current_value}', preview: 'Code wins! sample-repo GitHub Stars reached milestone 100', category: 'Code' },
    { id: 20, text: 'Community recognition! ${repo_name} ${metric_name} increased by ${change_value}', preview: 'Community recognition! sample-repo GitHub Stars increased by 5', category: 'Community' },
    { id: 21, text: 'Report: ${product_name} ${metric_name} increased ${change_value}${unit} at ${timestamp}', preview: 'Report: Sample Product GitHub Stars increased 5${unit} at 2025-08-13 15:30:00', category: 'Report' },
    { id: 22, text: 'Analysis: ${metric_name} performs well, current value is ${current_value}${unit}', preview: 'Analysis: GitHub Stars performs well, current value is 100${unit}', category: 'Analysis' },
    { id: 23, text: 'Performance boost: ${product_name} achieved ${change_value}${unit} growth on ${metric_name}', preview: 'Performance boost: Sample Product achieved 5${unit} growth on GitHub Stars', category: 'Performance' },
    { id: 24, text: 'Business success: ${metric_name} remains strong at ${current_value}${unit}', preview: 'Business success: GitHub Stars remains strong at 100${unit}', category: 'Business' },
    { id: 25, text: 'Achievement unlocked: ${product_name} ${metric_name} hit a new record ${current_value}${unit}', preview: 'Achievement unlocked: Sample Product GitHub Stars hit a new record 100${unit}', category: 'Achievement' },
  ];
  const builtinTemplates: SpeechTemplate[] = i18n.language === 'en-US' ? enBuiltinTemplates : (zhBuiltinTemplates.length > 0 ? zhBuiltinTemplates : enBuiltinTemplates);
  const [metric, setMetric] = useState<Metric | null>(null);
  const [alert, setAlert] = useState<MetricAlert | null>(null);
  const [builtinAudios, setBuiltinAudios] = useState<BuiltinAudio[]>([]);
  const [voiceTypes, setVoiceTypes] = useState<VoiceType[]>([]);
  // const [, setSpeechTemplates] = useState<SpeechTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [alertType, setAlertType] = useState<string>('speech');
  const [, setAudioType] = useState<string>('builtin');
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null);

  // Get browser available voices
  const getBrowserVoices = () => {
    return speechSynthesis.getVoices();
  };

  // Smart voice matching function
  const findBestVoice = (voiceTypeId: string) => {
    const voices = getBrowserVoices();
    console.log('Available voices:', voices.map(v => ({ name: v.name, lang: v.lang })));
    console.log('Current voice type:', voiceTypeId);

    // Voice mapping table
    const voiceMapping: { [key: string]: string[] } = {
      // Female voice mapping
      'zh-CN-XiaoxiaoNeural': ['Tingting', 'Yushu', 'Flo (Chinese (Mainland China))', 'Tingting', 'Yaoyao', 'Xiaoyi'],
      'zh-CN-XiaoyiNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoyi', 'Tingting', 'Yaoyao'],
      'zh-CN-XiaochenNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaochen', 'Tingting', 'Yaoyao'],

      // Male voice mapping
      'zh-CN-YunxiNeural': ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Yunxi', 'Kangkang'],
      'zh-CN-YunyangNeural': ['Eddy (Chinese (Mainland China))', 'Li-Mu', 'Reed (Chinese (Mainland China))', 'Yunyang', 'Kangkang'],
      'zh-CN-YunjianNeural': ['Reed (Chinese (Mainland China))', 'Eddy (Chinese (Mainland China))', 'Li-Mu', 'Yunjian', 'Kangkang'],

      // Special style mapping
      'zh-CN-XiaoxuanNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoxuan', 'Tingting'],
      'zh-CN-XiaohanNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaohan', 'Tingting'],
      'zh-CN-XiaomoNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaomo', 'Tingting'],
      'zh-CN-XiaoqiuNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoqiu', 'Tingting'],
      'zh-CN-XiaoruiNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaorui', 'Tingting'],
      'zh-CN-XiaoshuangNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoshuang', 'Tingting'],
      'zh-CN-XiaoyanNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoyan', 'Tingting'],
      'zh-CN-XiaoyouNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaoyou', 'Tingting'],
      'zh-CN-XiaozhenNeural': ['Yushu', 'Tingting', 'Flo (Chinese (Mainland China))', 'Xiaozhen', 'Tingting'],
      'zh-CN-YunfengNeural': ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Yunfeng', 'Kangkang'],
      'zh-CN-YunhaoNeural': ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Yunhao', 'Kangkang'],
      'zh-CN-YunzeNeural': ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Yunze', 'Kangkang']
    };

    // First layer: exact match with predefined mapping
    const preferredNames = voiceMapping[voiceTypeId] || [];
    for (const preferredName of preferredNames) {
      const exactMatch = voices.find(voice => voice.name === preferredName);
      if (exactMatch) {
        console.log(`找到精确匹配的语音: ${exactMatch.name} for ${voiceTypeId}`);
        return exactMatch;
      }
    }

    // Second layer: fuzzy match based on gender and language
    const isFemaleVoice = voiceTypeId.includes('Xiaoxiao') || voiceTypeId.includes('Xiaoyi') ||
                         voiceTypeId.includes('Xiaochen') || voiceTypeId.includes('Xiaoxuan') ||
                         voiceTypeId.includes('Xiaohan') || voiceTypeId.includes('Xiaomo') ||
                         voiceTypeId.includes('Xiaoqiu') || voiceTypeId.includes('Xiaorui') ||
                         voiceTypeId.includes('Xiaoshuang') || voiceTypeId.includes('Xiaoyan') ||
                         voiceTypeId.includes('Xiaoyou') || voiceTypeId.includes('Xiaozhen');

    const isMaleVoice = voiceTypeId.includes('Yunxi') || voiceTypeId.includes('Yunyang') ||
                       voiceTypeId.includes('Yunjian') || voiceTypeId.includes('Yunfeng') ||
                       voiceTypeId.includes('Yunhao') || voiceTypeId.includes('Yunze');

    // Chinese voice filtering
    const chineseVoices = voices.filter(voice =>
      voice.lang.includes('zh') || voice.lang.includes('CN') ||
      voice.name.includes('Chinese')
    );

    if (isFemaleVoice) {
      // Find female voice
      const femaleVoice = chineseVoices.find(voice =>
        voice.name.includes('Tingting') || voice.name.includes('Yushu') ||
        voice.name.includes('Flo') || voice.name.includes('Tingting') ||
        voice.name.includes('Yaoyao') || voice.name.includes('Xiaoyi') ||
        voice.name.includes('female') || voice.name.includes('Female')
      );
      if (femaleVoice) {
        console.log(`找到女声匹配: ${femaleVoice.name} for ${voiceTypeId}`);
        return femaleVoice;
      }
    } else if (isMaleVoice) {
      // Find male voice
      const maleVoice = chineseVoices.find(voice =>
        voice.name.includes('Li-Mu') || voice.name.includes('Eddy') ||
        voice.name.includes('Reed') || voice.name.includes('Kangkang') ||
        voice.name.includes('male') || voice.name.includes('Male')
      );
      if (maleVoice) {
        console.log(`找到男声匹配: ${maleVoice.name} for ${voiceTypeId}`);
        return maleVoice;
      }
    }

    // Third layer: fallback default voice
    const defaultVoice = chineseVoices[0] || voices.find(voice => voice.default) || voices[0];
    if (defaultVoice) {
      console.log(`使用默认语音: ${defaultVoice.name} for ${voiceTypeId}`);
      return defaultVoice;
    }

    console.log(`未找到合适的语音 for ${voiceTypeId}`);
    return null;
  };

  // Fetch metric info
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('alertEdit.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(t('alertEdit.fetchMetricFailed'));
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('Failed to fetch metric info:', error);
      message.error(t('alertEdit.fetchMetricFailed'));
    }
  };

  // Fetch alert configuration details
  const fetchAlert = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('alertEdit.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/alerts/${alertId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(t('alertEdit.fetchFailed'));
      }

      const data = await response.json();
      const alertData = data.alert;
      setAlert(alertData);

      // Parse trigger condition
      let triggerCondition: TriggerCondition = {
        type: 'any',
        threshold: 0,
        time_window: 60,
        description: t('alertEdit.triggerAny'),
      };

      if (alertData.trigger_condition) {
        try {
          triggerCondition = JSON.parse(alertData.trigger_condition);
        } catch (e) {
          console.error('Failed to parse trigger condition:', e);
        }
      }

      // Set form initial values
      form.setFieldsValue({
        name: alertData.name,
        enabled: alertData.enabled,
        trigger_type: triggerCondition.type,
        threshold: triggerCondition.threshold,
        compare: triggerCondition.compare || 'lt',
        milestone: triggerCondition.milestone || 0,
        time_window: triggerCondition.time_window,
        alert_type: alertData.alert_type,
        speech_text: alertData.speech_text,
        notice_text: alertData.alert_type === 'browser_ping' || alertData.alert_type === 'toast'
          ? alertData.speech_text
          : undefined,
        audio_file: alertData.audio_file,
        audio_type: alertData.alert_type === 'visual' ? undefined : (alertData.audio_type || 'builtin'),
        visual_intensity: alertData.alert_type === 'visual' ? (alertData.audio_type || 'notice') : undefined,
        voice_type: alertData.voice_type || 'zh-CN-XiaoxiaoNeural',
        cooldown_minutes: alertData.cooldown_minutes ?? 0,
      });

      setAlertType(alertData.alert_type);
      setAudioType(alertData.audio_type || 'builtin');
    } catch (error) {
      console.error('Failed to fetch alert configuration:', error);
      message.error(t('alertEdit.fetchFailed'));
    } finally {
      setPageLoading(false);
    }
  };

  // Fetch built-in audio list
  const fetchBuiltinAudios = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`${API_URL}/builtin-audios`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(t('alerts.fetchAudioFailed'));
      }

      const data = await response.json();
      setBuiltinAudios(data.audios || []);
    } catch (error) {
      console.error('Failed to fetch built-in audios:', error);
    }
  };

  // Fetch voice types list
  const fetchVoiceTypes = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`${API_URL}/voice-types`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(t('alerts.fetchVoiceTypesFailed'));
      }

      const data = await response.json();
      setVoiceTypes(data.voice_types || []);
    } catch (error) {
      console.error('Failed to fetch voice types:', error);
    }
  };



  useEffect(() => {
    if (metricId && alertId) {
      fetchMetric();
      fetchAlert();
      fetchBuiltinAudios();
      fetchVoiceTypes();
    }
  }, [metricId, alertId]);

  // Get trigger description
  const getTriggerDescription = (type: string, threshold?: number, compare?: string) => {
    switch (type) {
      case 'any':
        return t('alertEdit.triggerAny');
      case 'decrease':
        return t('alertEdit.triggerAnyDec');
      case 'compare':
        return compare === 'gt'
          ? t('alertEdit.compareDescGt', { threshold: threshold || 0 })
          : t('alertEdit.compareDescLt', { threshold: threshold || 0 });
      case 'absolute':
        return t('alerts.triggerAbsolute', { threshold: threshold || 0 });
      case 'relative':
        return t('alerts.triggerRelative', { threshold: threshold || 0 });
      case 'milestone':
        return t('alertEdit.milestoneDesc');
      case 'target':
        return t('alertEdit.targetDesc');
      default:
        return t('alertEdit.triggerAny');
    }
  };

  // Update alert configuration
  const handleUpdateAlert = async (values: any) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('alertEdit.loginRequired'));
        return;
      }

      // Build trigger condition
      const triggerCondition: TriggerCondition = {
        type: values.trigger_type,
        threshold: values.threshold || 0,
        compare: values.trigger_type === 'compare' ? (values.compare || 'lt') : undefined,
        milestone: values.trigger_type === 'milestone' ? (values.milestone || 0) : undefined,
        time_window: values.time_window || 60,
        description: getTriggerDescription(values.trigger_type, values.threshold, values.compare),
      };

      const alertData = {
        name: values.name,
        alert_type: values.alert_type,
        enabled: values.enabled !== false,
        trigger_condition: JSON.stringify(triggerCondition),
        speech_text: values.alert_type === 'browser_ping' || values.alert_type === 'toast'
          ? (values.notice_text || '')
          : (values.speech_text || ''),
        audio_file: values.audio_file || '',
        audio_type: values.alert_type === 'visual'
          ? (values.visual_intensity || 'notice')
          : (values.audio_type || 'builtin'),
        voice_type: values.voice_type || 'zh-CN-XiaoxiaoNeural',
        cooldown_minutes: values.cooldown_minutes || 0,
      };

      const response = await fetch(`${API_URL}/alerts/${alertId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alertData),
      });

      if (!response.ok) {
        throw new Error(t('alertEdit.updateFailed'));
      }

      message.success(t('alertEdit.updateSuccess'));
      navigate(`/products/${productId}/metrics/${metricId}/alerts`);
    } catch (error) {
      console.error('Failed to update alert configuration:', error);
      message.error(t('alertEdit.updateFailed'));
    } finally {
      setLoading(false);
    }
  };

  // Listen for alert type changes
  const handleAlertTypeChange = (value: string) => {
    setAlertType(value);
  };

  // Listen for audio type changes
  const handleAudioTypeChange = (value: string) => {
    setAudioType(value);
  };

  // Insert speech template
  const insertTemplate = (template: SpeechTemplate) => {
    form.setFieldsValue({
      speech_text: template.text,
    });
    setSelectedTemplate(template.id);
    message.success(t('alertEdit.templateApplied'));
  };

  // Copy template to clipboard
  const copyTemplate = async (template: SpeechTemplate, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(template.text);
      message.success(t('alertEdit.templateCopied'));
    } catch (err) {
      console.error('Failed to copy template:', err);
      message.error(t('alertEdit.copyFailed'));
    }
  };

  // Insert variable
  const insertVariable = (variable: string) => {
    const currentText = form.getFieldValue('speech_text') || '';
    const newText = currentText + `\${${variable}}`;
    form.setFieldsValue({
      speech_text: newText,
    });
  };

  // Preview speech
  const previewSpeech = () => {
    const speechText = form.getFieldValue('speech_text');
    const voiceTypeId = form.getFieldValue('voice_type') || 'zh-CN-XiaoxiaoNeural';

    if (!speechText) {
      return;
    }

    // Replace variables with sample values
    const previewText = speechText
      .replace(/\$\{metric_name\}/g, metric?.name || t('alerts.sampleMetric'))
      .replace(/\$\{product_name\}/g, metric?.product?.name || t('alerts.sampleProduct'))
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{unit\}/g, SAMPLE_UNIT)
      .replace(/\$\{repo_name\}/g, t('alerts.sampleRepo'))
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(previewText);

      // Use smart voice matching
      const bestVoice = findBestVoice(voiceTypeId);
      if (bestVoice) {
        utterance.voice = bestVoice;
        console.log(`使用语音: ${bestVoice.name} (${bestVoice.lang}) for ${voiceTypeId}`);
      }

      // Find corresponding voice type configuration to set parameters
      const voiceType = voiceTypes.find(v => v.id === voiceTypeId);
      if (voiceType) {
        utterance.lang = voiceType.lang;
        utterance.rate = voiceType.rate;
        utterance.pitch = voiceType.pitch;
        utterance.volume = voiceType.volume;
      } else {
        utterance.lang = 'zh-CN';
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
      }

      speechSynthesis.speak(utterance);
    }
  };

  // Preview audio
  const previewAudio = (audioFile: string) => {
    const ref: AudioRef | null = refFromFormValue(audioFile);
    if (!ref) return;
    if (ref.kind === 'builtin' && ref.id) {
      playBuiltinSound(ref.id);
      return;
    }
    const base = API_URL.replace(/\/api$/, '');
    const url = audioFile.startsWith('http') ? audioFile : `${base}${audioFile}`;
    const audio = new Audio(url);
    audio.play().catch(console.error);
  };

  // 自定义音频上传：与创建页保持一致，缺失上传入口会让编辑页只能手填路径
  const handleAudioUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mp3,.wav,.ogg,.m4a,.aac';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        message.error(t('alertEdit.fileSizeLimit'));
        return;
      }
      setUploadingAudio(true);
      try {
        const formData = new FormData();
        formData.append('audio', file);
        const token = localStorage.getItem('token');
        const query = productId ? `?product_id=${productId}` : '';
        const response = await fetch(`${API_URL}/upload-audio${query}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        if (!response.ok) throw new Error('upload failed');
        const data = await response.json();
        form.setFieldsValue({ audio_file: data.url || data.file_path });
        message.success(t('alertEdit.uploadSuccess'));
      } catch {
        message.error(t('alertEdit.uploadFailed'));
      } finally {
        setUploadingAudio(false);
      }
    };
    input.click();
  };

  // Go back to previous page
  const handleBack = () => {
    navigate(`/products/${productId}/metrics/${metricId}/alerts`);
  };

  // Supported variables list
  const variables = [
    { key: 'metric_name', label: t('alertEdit.variables.metricName') },
    { key: 'product_name', label: t('alertEdit.variables.productName') },
    { key: 'current_value', label: t('alertEdit.variables.currentValue') },
    { key: 'change_value', label: t('alertEdit.variables.changeValue') },
    { key: 'milestone_value', label: t('alertEdit.variables.milestoneValue') },
    { key: 'repo_name', label: t('alertEdit.variables.repoName') },
    { key: 'timestamp', label: t('alertEdit.variables.timestamp') },
  ];

  if (pageLoading) {
    return <div>{t('alertEdit.loading')}</div>;
  }

  return (
    <div className="alert-edit-page">
      {/* 面包屑导航 */}
      <Breadcrumb style={{ marginBottom: '24px' }}>
        <Breadcrumb.Item>
          <HomeOutlined />
          <span>{t('breadcrumb.home')}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <AppstoreOutlined />
          <span>{t('breadcrumb.products')}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span>{metric?.product?.name}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BarChartOutlined />
          <span>{t('breadcrumb.metrics')}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span>{metric?.name}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BellOutlined />
          <span>{t('breadcrumb.alerts')}</span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <EditOutlined />
          <span>{t('breadcrumb.edit')}</span>
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <EditOutlined /> {t('alertEdit.pageTitle')}
          </Title>
          <Text type="secondary">
            {t('alertEdit.editFor', { metricName: metric?.name, alertName: alert?.name })}
          </Text>
        </div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={handleBack}
        >
          {t('alertEdit.back')}
        </Button>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateAlert}
        >
          {/* 基础设置 */}
          <Form.Item
            name="name"
            label={t('alertEdit.alertName')}
            rules={[{ required: true, message: t('alertEdit.alertNameRequired') }]}
          >
            <Input placeholder={t('alertEdit.alertNamePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="enabled"
            label={t('alertEdit.enabledStatus')}
            valuePropName="checked"
          >
            <Switch
              checkedChildren={t('alertEdit.enabled')}
              unCheckedChildren={t('alertEdit.disabled')}
            />
          </Form.Item>

          {/* 触发条件 */}
          <Divider>{t('alertEdit.triggerCondition')}</Divider>

          <Form.Item
            name="trigger_type"
            label={t('alertEdit.triggerType')}
            rules={[{ required: true, message: t('alertEdit.triggerTypeRequired') }]}
          >
            <Radio.Group>
              <Radio value="any">{t('alertEdit.triggerAny')}</Radio>
              <Radio value="decrease">{t('alertEdit.triggerAnyDec')}</Radio>
              <Radio value="absolute">{t('alertEdit.triggerAbsolute')}</Radio>
              <Radio value="relative">{t('alertEdit.triggerRelative')}</Radio>
              <Radio value="compare">{t('alertEdit.triggerCompare')}</Radio>
              <Radio value="milestone">{t('alertEdit.triggerMilestone')}</Radio>
              <Radio value="target">{t('alertEdit.triggerTarget')}</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.trigger_type !== currentValues.trigger_type ||
              prevValues.compare !== currentValues.compare
            }
          >
            {({ getFieldValue }) => {
              const triggerType = getFieldValue('trigger_type');
              if (triggerType === 'compare') {
                return (
                  <>
                    <Form.Item
                      name="compare"
                      label={t('alertEdit.compareDirection')}
                      rules={[{ required: true, message: t('alertEdit.compareRequired') }]}
                      initialValue="lt"
                    >
                      <Radio.Group>
                        <Radio value="lt">{t('alertEdit.compareLt')}</Radio>
                        <Radio value="gt">{t('alertEdit.compareGt')}</Radio>
                      </Radio.Group>
                    </Form.Item>
                    <Form.Item
                      name="threshold"
                      label={t('alertEdit.valueThreshold')}
                      rules={[{ required: true, message: t('alertEdit.valueThresholdRequired') }]}
                    >
                      <InputNumber placeholder="100" style={{ width: '100%' }} />
                    </Form.Item>
                  </>
                );
              } else if (triggerType === 'absolute') {
                return (
                  <Form.Item
                    name="threshold"
                    label={t('alertEdit.threshold')}
                    rules={[{ required: true, message: t('alertEdit.thresholdRequired') }]}
                  >
                    <InputNumber
                      min={0}
                      placeholder={t('alertEdit.thresholdPlaceholder')}
                      addonAfter={t('alertEdit.thresholdUnit')}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                );
              } else if (triggerType === 'relative') {
                return (
                  <Form.Item
                    name="threshold"
                    label={t('alertEdit.percentageThreshold')}
                    rules={[{ required: true, message: t('alertEdit.percentageRequired') }]}
                  >
                    <InputNumber
                      min={0}
                      max={1000}
                      placeholder={t('alertEdit.percentagePlaceholder')}
                      addonAfter="%"
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                );
              } else if (triggerType === 'milestone') {
                return (
                  <>
                    <Alert
                      type="info"
                      showIcon
                      message={t('alertEdit.milestoneDesc')}
                      style={{ marginBottom: 8 }}
                    />
                    <Form.Item
                      name="milestone"
                      label={t('alertEdit.milestoneStep')}
                      extra={t('alertEdit.milestoneStepHint')}
                    >
                      <InputNumber
                        min={0}
                        placeholder={t('alertEdit.milestoneStepPlaceholder')}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </>
                );
              } else if (triggerType === 'target') {
                return (
                  <Alert
                    type="info"
                    showIcon
                    message={t('alertEdit.targetDesc')}
                    description={metric?.target_value ? undefined : t('alertEdit.targetNotSet')}
                  />
                );
              }
              return null;
            }}
          </Form.Item>

          {/* 静默期：0 = 不静默；没有它，高频同步下「每次增长」型提醒会一直响 */}
          <Form.Item
            name="cooldown_minutes"
            label={t('alertEdit.cooldownMinutes')}
            extra={t('alertEdit.cooldownHint')}
            initialValue={0}
          >
            <InputNumber min={0} max={10080} precision={0} style={{ width: '100%' }} />
          </Form.Item>

          {/* 提醒方式 */}
          <Divider>{t('alertEdit.alertMethod')}</Divider>

          <Form.Item
            name="alert_type"
            label={t('alertEdit.alertType')}
            rules={[{ required: true, message: t('alertEdit.alertTypeRequired') }]}
          >
            <Radio.Group onChange={(e) => handleAlertTypeChange(e.target.value)}>
              <Radio value="speech">
                <SoundOutlined /> {t('alertEdit.speechBroadcast')}
              </Radio>
              <Radio value="audio">
                <AudioOutlined /> {t('alertEdit.audioPlayback')}
              </Radio>
              <Radio value="visual">
                <BulbOutlined /> {t('alertEdit.visualEffect')}
              </Radio>
              <Radio value="browser_ping">
                <NotificationOutlined /> {t('alertEdit.browserNotify')}
              </Radio>
              <Radio value="toast">
                <MessageOutlined /> {t('alertEdit.toastNotice')}
              </Radio>
            </Radio.Group>
          </Form.Item>

          {/* 非声音类提醒的配置由组件状态驱动，不再为该字段单独挂 shouldUpdate 监听 */}
          {alertType === 'visual' && (
            <Form.Item name="visual_intensity" label={t('alertEdit.visualIntensity')} initialValue="notice">
              <Radio.Group>
                <Radio value="subtle">{t('alertEdit.visualSubtle')}</Radio>
                <Radio value="notice">{t('alertEdit.visualNotice')}</Radio>
                <Radio value="celebrate">{t('alertEdit.visualCelebrate')}</Radio>
              </Radio.Group>
            </Form.Item>
          )}

          {(alertType === 'browser_ping' || alertType === 'toast') && (
            <Form.Item
              name="notice_text"
              label={t('alertEdit.noticeBody')}
              extra={t('alertEdit.noticeBodyHint')}
            >
              <Input placeholder={t('alertEdit.noticeBodyPlaceholder')} />
            </Form.Item>
          )}

          {/* 语音播报配置 */}
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.alert_type !== currentValues.alert_type
            }
          >
            {({ getFieldValue }) => {
              const currentAlertType = getFieldValue('alert_type');
              if (currentAlertType === 'speech') {
                return (
                  <>
                    <Form.Item
                      name="speech_text"
                      label={t('alertEdit.speechText')}
                      rules={[{ required: true, message: t('alertEdit.speechTextRequired') }]}
                    >
                      <TextArea
                        rows={4}
                        placeholder={t('alertEdit.speechTextPlaceholder')}
                      />
                    </Form.Item>

                    <div className="template-cards-container">
                      <Text strong>{t('alertEdit.templateLabel')}</Text>
                      <div className="template-cards-grid">
                        {builtinTemplates.map((template) => (
                          <div
                            key={template.id}
                            className={`template-card ${selectedTemplate === template.id ? 'selected' : ''}`}
                            onClick={() => insertTemplate(template)}
                          >
                            <div className="template-card-content">
                              <div className="template-card-text">
                                {template.text}
                              </div>
                              <div className="template-card-preview">
                                {t('alertEdit.preview')}：{template.preview}
                              </div>
                            </div>
                            <div className="template-card-footer">
                              <span className="template-card-label">
                                {t('alertEdit.template')} {template.id}
                              </span>
                              <div>
                                <CopyOutlined
                                  className="template-card-icon"
                                  onClick={(e) => copyTemplate(template, e)}
                                  title={t('alertEdit.copyTemplate')}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                      <Text strong>{t('alertEdit.supportedVariables')}</Text>
                      <div style={{ marginTop: '8px' }}>
                        <Space wrap>
                          {variables.map((variable) => (
                            <Tag
                              key={variable.key}
                              color="blue"
                              style={{ cursor: 'pointer' }}
                              onClick={() => insertVariable(variable.key)}
                            >
                              ${variable.key} ({variable.label})
                            </Tag>
                          ))}
                        </Space>
                      </div>
                    </div>

                    <Form.Item
                      name="voice_type"
                      label={t('alertEdit.voiceType')}
                    >
                      <Select placeholder={t('alertEdit.voiceTypePlaceholder')} showSearch optionFilterProp="children">
                        {voiceTypes.map((voice) => (
                          <Option key={voice.id} value={voice.id}>
                            <div>
                              <div style={{ fontWeight: 'bold' }}>{voice.display_name}</div>
                              <div style={{ fontSize: '12px', color: '#666' }}>
                                {voice.description}
                              </div>
                            </div>
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>

                    <Button
                      icon={<PlayCircleOutlined />}
                      onClick={previewSpeech}
                      style={{ marginBottom: '16px' }}
                    >
                      {t('alertEdit.previewVoice')}
                    </Button>
                  </>
                );
              }
              return null;
            }}
          </Form.Item>

          {/* 音频播放配置 */}
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.alert_type !== currentValues.alert_type
            }
          >
            {({ getFieldValue }) => {
              const currentAlertType = getFieldValue('alert_type');
              if (currentAlertType === 'audio') {
                return (
                  <>
                    <Form.Item
                      name="audio_type"
                      label={t('alertEdit.audioType')}
                    >
                      <Radio.Group onChange={(e) => handleAudioTypeChange(e.target.value)}>
                        <Radio value="builtin">{t('alertEdit.builtinAudio')}</Radio>
                        <Radio value="custom">{t('alertEdit.customAudio')}</Radio>
                      </Radio.Group>
                    </Form.Item>

                    <Form.Item
                      noStyle
                      shouldUpdate={(prevValues, currentValues) =>
                        prevValues.audio_type !== currentValues.audio_type
                      }
                    >
                      {({ getFieldValue }) => {
                        const currentAudioType = getFieldValue('audio_type');
                        if (currentAudioType === 'builtin') {
                          return (
                            <Form.Item
                              name="audio_file"
                              label={t('alertEdit.selectAudio')}
                              rules={[{ required: true, message: t('alertEdit.audioFileRequired') }]}
                            >
                              <Select placeholder={t('alertEdit.selectAudioPlaceholder')}>
                                {builtinAudios.map((audio) => (
                                  <Option key={audio.id} value={audio.file}>
                                    <Space>
                                      {audio.name}
                                      <Button
                                        type="link"
                                        size="small"
                                        icon={<PlayCircleOutlined />}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          previewAudio(audio.file);
                                        }}
                                      />
                                    </Space>
                                  </Option>
                                ))}
                              </Select>
                            </Form.Item>
                          );
                        } else {
                          return (
                            <Form.Item
                              name="audio_file"
                              label={t('alertEdit.audioFile')}
                              rules={[{ required: true, message: t('alertEdit.uploadAudioRequired') }]}
                            >
                              <Input
                                placeholder={t('alertEdit.audioFilePlaceholder')}
                                addonAfter={
                                  <Button
                                    icon={<PlusOutlined />}
                                    size="small"
                                    loading={uploadingAudio}
                                    onClick={handleAudioUpload}
                                  >
                                    {t('alertEdit.upload')}
                                  </Button>
                                }
                              />
                            </Form.Item>
                          );
                        }
                      }}
                    </Form.Item>
                  </>
                );
              }
              return null;
            }}
          </Form.Item>

          <Alert
            message={t('alertEdit.alertNote')}
            description={t('alertEdit.alertNoteContent')}
            type="info"
            showIcon
            style={{ marginBottom: '24px' }}
          />

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleBack}>
                {t('alertEdit.cancel')}
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                {t('alertEdit.updateAlert')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default AlertEdit;
