import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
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
  CopyOutlined
} from '@ant-design/icons';
import './AlertEdit.css';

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
  created_at: string;
  updated_at: string;
}

interface TriggerCondition {
  type: string;
  threshold: number;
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
  const { t } = useTranslation();
  const { id: productId, metricId, alertId } = useParams<{
    id: string;
    metricId: string;
    alertId: string;
  }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();

  // Built-in template data - keeping templates in original language as they are user-facing content
  const builtinTemplates: SpeechTemplate[] = [
    {
      id: 1,
      text: "${product_name}的${metric_name}增加了${change_value}${unit}",
      preview: "测试GitHub自动指标创建的GitHub Stars增加了5${unit}",
      category: "基础"
    },
    {
      id: 2,
      text: "恭喜！${metric_name}达到了${current_value}${unit}",
      preview: "恭喜！GitHub Stars达到了100${unit}",
      category: "庆祝"
    },
    {
      id: 3,
      text: "GitHub仓库${repo_name}的${metric_name}增长了${change_value}个",
      preview: "GitHub仓库示例仓库的GitHub Stars增长了5个",
      category: "GitHub"
    },
    {
      id: 4,
      text: "太棒了！${product_name}又有新的增长，${metric_name}增加了${change_value}${unit}",
      preview: "太棒了！测试GitHub自动指标创建又有新的增长，GitHub Stars增加了5${unit}",
      category: "激励"
    },
    {
      id: 5,
      text: "好消息！${metric_name}在${timestamp}增长了${change_value}${unit}",
      preview: "好消息！GitHub Stars在2025-08-13 15:30:00增长了5${unit}",
      category: "时间"
    },
    {
      id: 6,
      text: "🎉 庆祝！${product_name}的${metric_name}突破了${current_value}${unit}！",
      preview: "🎉 庆祝！测试GitHub自动指标创建的GitHub Stars突破了100${unit}！",
      category: "里程碑"
    },
    {
      id: 7,
      text: "🚀 厉害了！${metric_name}又增长了${change_value}${unit}，继续加油！",
      preview: "🚀 厉害了！GitHub Stars又增长了5${unit}，继续加油！",
      category: "激励"
    },
    {
      id: 8,
      text: "✨ 太棒了！${product_name}在${metric_name}方面取得了新突破！",
      preview: "✨ 太棒了！测试GitHub自动指标创建在GitHub Stars方面取得了新突破！",
      category: "突破"
    },
    {
      id: 9,
      text: "🎊 恭喜恭喜！${metric_name}增长了${change_value}${unit}，值得庆祝！",
      preview: "🎊 恭喜恭喜！GitHub Stars增长了5${unit}，值得庆祝！",
      category: "庆祝"
    },
    {
      id: 10,
      text: "🌟 好消息！${product_name}的${metric_name}达到了新高度：${current_value}${unit}！",
      preview: "🌟 好消息！测试GitHub自动指标创建的GitHub Stars达到了新高度：100${unit}！",
      category: "成就"
    },
    {
      id: 11,
      text: "💪 加油！${product_name}的${metric_name}正在稳步增长，已达${current_value}${unit}！",
      preview: "💪 加油！测试GitHub自动指标创建的GitHub Stars正在稳步增长，已达100${unit}！",
      category: "进步"
    },
    {
      id: 12,
      text: "🔥 热烈祝贺！${metric_name}增长了${change_value}${unit}，势头很好！",
      preview: "🔥 热烈祝贺！GitHub Stars增长了5${unit}，势头很好！",
      category: "热烈"
    },
    {
      id: 13,
      text: "⭐ 优秀！${product_name}在${timestamp}实现了${metric_name}的新增长！",
      preview: "⭐ 优秀！测试GitHub自动指标创建在2025-08-13 15:30:00实现了GitHub Stars的新增长！",
      category: "优秀"
    },
    {
      id: 14,
      text: "🎯 目标达成！${metric_name}成功增长${change_value}${unit}！",
      preview: "🎯 目标达成！GitHub Stars成功增长5${unit}！",
      category: "目标"
    },
    {
      id: 15,
      text: "📈 数据喜人！${product_name}的${metric_name}持续上升，现已达${current_value}${unit}！",
      preview: "📈 数据喜人！测试GitHub自动指标创建的GitHub Stars持续上升，现已达100${unit}！",
      category: "数据"
    },
    {
      id: 16,
      text: "👨‍💻 开源项目${repo_name}获得了${change_value}个新的${metric_name}！",
      preview: "👨‍💻 开源项目示例仓库获得了5个新的GitHub Stars！",
      category: "开源"
    },
    {
      id: 17,
      text: "🌟 GitHub仓库${repo_name}的${metric_name}突破${current_value}个，太棒了！",
      preview: "🌟 GitHub仓库示例仓库的GitHub Stars突破100个，太棒了！",
      category: "GitHub"
    },
    {
      id: 18,
      text: "🚀 开源力量！${repo_name}项目的${metric_name}增长了${change_value}个！",
      preview: "🚀 开源力量！示例仓库项目的GitHub Stars增长了5个！",
      category: "开源"
    },
    {
      id: 19,
      text: "💻 代码的魅力！${repo_name}仓库${metric_name}达到${current_value}个里程碑！",
      preview: "💻 代码的魅力！示例仓库仓库GitHub Stars达到100个里程碑！",
      category: "代码"
    },
    {
      id: 20,
      text: "🎉 开源社区的认可！${repo_name}的${metric_name}又增加了${change_value}个！",
      preview: "🎉 开源社区的认可！示例仓库的GitHub Stars又增加了5个！",
      category: "社区"
    },
    {
      id: 21,
      text: "📊 数据报告：${product_name}的${metric_name}指标在${timestamp}增长${change_value}${unit}",
      preview: "📊 数据报告：测试GitHub自动指标创建的GitHub Stars指标在2025-08-13 15:30:00增长5${unit}",
      category: "报告"
    },
    {
      id: 22,
      text: "📈 增长分析：${metric_name}表现优异，当前值为${current_value}${unit}",
      preview: "📈 增长分析：GitHub Stars表现优异，当前值为100${unit}",
      category: "分析"
    },
    {
      id: 23,
      text: "🎯 业绩提升：${product_name}在${metric_name}方面实现${change_value}${unit}的增长",
      preview: "🎯 业绩提升：测试GitHub自动指标创建在GitHub Stars方面实现5${unit}的增长",
      category: "业绩"
    },
    {
      id: 24,
      text: "💼 商业成功：${metric_name}指标持续向好，已达${current_value}${unit}",
      preview: "💼 商业成功：GitHub Stars指标持续向好，已达100${unit}",
      category: "商业"
    },
    {
      id: 25,
      text: "🏆 成就解锁：${product_name}的${metric_name}创下${current_value}${unit}新纪录！",
      preview: "🏆 成就解锁：测试GitHub自动指标创建的GitHub Stars创下100${unit}新纪录！",
      category: "成就"
    }
  ];
  const [metric, setMetric] = useState<Metric | null>(null);
  const [alert, setAlert] = useState<MetricAlert | null>(null);
  const [builtinAudios, setBuiltinAudios] = useState<BuiltinAudio[]>([]);
  const [voiceTypes, setVoiceTypes] = useState<VoiceType[]>([]);
  // const [, setSpeechTemplates] = useState<SpeechTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [, setAlertType] = useState<string>('speech');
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
      'zh-CN-XiaoxiaoNeural': ['婷婷', '语舒', 'Flo (中文（中国大陆）)', 'Tingting', 'Yaoyao', 'Xiaoyi'],
      'zh-CN-XiaoyiNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoyi', 'Tingting', 'Yaoyao'],
      'zh-CN-XiaochenNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaochen', 'Tingting', 'Yaoyao'],

      // Male voice mapping
      'zh-CN-YunxiNeural': ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Yunxi', 'Kangkang'],
      'zh-CN-YunyangNeural': ['Eddy (中文（中国大陆）)', 'Li-Mu', 'Reed (中文（中国大陆）)', 'Yunyang', 'Kangkang'],
      'zh-CN-YunjianNeural': ['Reed (中文（中国大陆）)', 'Eddy (中文（中国大陆）)', 'Li-Mu', 'Yunjian', 'Kangkang'],

      // Special style mapping
      'zh-CN-XiaoxuanNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoxuan', 'Tingting'],
      'zh-CN-XiaohanNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaohan', 'Tingting'],
      'zh-CN-XiaomoNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaomo', 'Tingting'],
      'zh-CN-XiaoqiuNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoqiu', 'Tingting'],
      'zh-CN-XiaoruiNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaorui', 'Tingting'],
      'zh-CN-XiaoshuangNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoshuang', 'Tingting'],
      'zh-CN-XiaoyanNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoyan', 'Tingting'],
      'zh-CN-XiaoyouNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaoyou', 'Tingting'],
      'zh-CN-XiaozhenNeural': ['语舒', '婷婷', 'Flo (中文（中国大陆）)', 'Xiaozhen', 'Tingting'],
      'zh-CN-YunfengNeural': ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Yunfeng', 'Kangkang'],
      'zh-CN-YunhaoNeural': ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Yunhao', 'Kangkang'],
      'zh-CN-YunzeNeural': ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Yunze', 'Kangkang']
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
      voice.name.includes('中文') || voice.name.includes('Chinese')
    );

    if (isFemaleVoice) {
      // Find female voice
      const femaleVoice = chineseVoices.find(voice =>
        voice.name.includes('婷婷') || voice.name.includes('语舒') ||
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
        time_window: triggerCondition.time_window,
        alert_type: alertData.alert_type,
        speech_text: alertData.speech_text,
        audio_file: alertData.audio_file,
        audio_type: alertData.audio_type || 'builtin',
        voice_type: alertData.voice_type || 'zh-CN-XiaoxiaoNeural',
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

      const response = await fetch('${API_URL}/voice-types', {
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
  const getTriggerDescription = (type: string, threshold?: number) => {
    switch (type) {
      case 'any':
        return t('alertEdit.triggerAny');
      case 'absolute':
        return t('alerts.triggerAbsolute', { threshold: threshold || 0 });
      case 'relative':
        return t('alerts.triggerRelative', { threshold: threshold || 0 });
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
        time_window: values.time_window || 60,
        description: getTriggerDescription(values.trigger_type, values.threshold),
      };

      const alertData = {
        name: values.name,
        alert_type: values.alert_type,
        enabled: values.enabled !== false,
        trigger_condition: JSON.stringify(triggerCondition),
        speech_text: values.speech_text || '',
        audio_file: values.audio_file || '',
        audio_type: values.audio_type || 'builtin',
        voice_type: values.voice_type || 'zh-CN-XiaoxiaoNeural',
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
    const audio = new Audio(audioFile);
    audio.play().catch(console.error);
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
              <Radio value="absolute">{t('alertEdit.triggerAbsolute')}</Radio>
              <Radio value="relative">{t('alertEdit.triggerRelative')}</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.trigger_type !== currentValues.trigger_type
            }
          >
            {({ getFieldValue }) => {
              const triggerType = getFieldValue('trigger_type');
              if (triggerType === 'absolute') {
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
              }
              return null;
            }}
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
            </Radio.Group>
          </Form.Item>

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
