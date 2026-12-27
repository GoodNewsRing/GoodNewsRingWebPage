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
  message
} from 'antd';
import {
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  BulbOutlined,
  NotificationOutlined,
  MessageOutlined
} from '@ant-design/icons';
import './AlertCreate.css';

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

interface TriggerCondition {
  type: string;
  threshold: number;
  compare?: 'lt' | 'gt';
  milestone?: number;
  time_window: number;
  description: string;
}

const AlertCreate: React.FC = () => {
  const { t } = useTranslation();
  const { id: productId, metricId } = useParams<{ id: string; metricId: string }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [builtinAudios, setBuiltinAudios] = useState<BuiltinAudio[]>([]);
  const [voiceTypes, setVoiceTypes] = useState<VoiceType[]>([]);
  const [speechTemplates, setSpeechTemplates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [alertType, setAlertType] = useState<string>('speech');
  const [, setAudioType] = useState<string>('builtin');
  const [uploading, setUploading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  // Fetch metric info
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('alertCreate.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch metric info');
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('Failed to fetch metric info:', error);
      message.error(t('alertCreate.fetchMetricFailed'));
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
        throw new Error('Failed to fetch built-in audios');
      }

      const data = await response.json();
      setBuiltinAudios(data.audios || []);
    } catch (error) {
      console.error('Failed to fetch built-in audios:', error);
    }
  };

  // Fetch voice types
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
        throw new Error('Failed to fetch voice types');
      }

      const data = await response.json();
      setVoiceTypes(data.voice_types || []);
    } catch (error) {
      console.error('Failed to fetch voice types:', error);
    }
  };

  // Fetch speech templates
  const fetchSpeechTemplates = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`${API_URL}/speech-templates`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch speech templates');
      }

      const data = await response.json();
      const templates = data.templates || [];
      setSpeechTemplates(templates);

      // If there are templates and the form's speech_text is empty, auto-fill with the first template
      if (templates.length > 0 && !form.getFieldValue('speech_text')) {
        form.setFieldsValue({
          speech_text: templates[0]
        });
      }
    } catch (error) {
      console.error('Failed to fetch speech templates:', error);
    }
  };

  useEffect(() => {
    if (metricId) {
      fetchMetric();
      fetchBuiltinAudios();
      fetchVoiceTypes();
      fetchSpeechTemplates();
    }
  }, [metricId]);

  // Get trigger description
  const getTriggerDescription = (type: string, threshold?: number, compare?: string) => {
    switch (type) {
      case 'any':
        return t('alertCreate.triggerAny');
      case 'decrease':
        return t('alertCreate.triggerAnyDec');
      case 'compare':
        return compare === 'gt'
          ? t('alertCreate.compareDescGt', { threshold: threshold || 0 })
          : t('alertCreate.compareDescLt', { threshold: threshold || 0 });
      case 'absolute':
        return t('alerts.triggerAbsolute', { threshold: threshold || 0 });
      case 'relative':
        return t('alerts.triggerRelative', { threshold: threshold || 0 });
      case 'milestone':
        return t('alertCreate.milestoneDesc');
      case 'target':
        return t('alertCreate.targetDesc');
      default:
        return t('alertCreate.triggerAny');
    }
  };

  // Create alert configuration
  const handleCreateAlert = async (values: any) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('alertCreate.loginRequired'));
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

      const response = await fetch(`${API_URL}/metrics/${metricId}/alerts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alertData),
      });

      if (!response.ok) {
        throw new Error(t('alertCreate.createFailed'));
      }

      message.success(t('alertCreate.createSuccess'));
      navigate(`/products/${productId}/metrics/${metricId}/alerts`);
    } catch (error) {
      console.error('Failed to create alert configuration:', error);
      message.error(t('alertCreate.createFailed'));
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
  const insertTemplate = (template: string) => {
    form.setFieldsValue({
      speech_text: template,
    });
    setSelectedTemplate(template);
  };

  // Generate template preview text
  const generatePreviewText = (template: string) => {
    return template
      .replace(/\$\{metric_name\}/g, metric?.name || t('alertCreate.sampleMetric'))
      .replace(/\$\{product_name\}/g, metric?.product?.name || t('alertCreate.sampleProduct'))
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{unit\}/g, SAMPLE_UNIT)
      .replace(/\$\{repo_name\}/g, t('alertCreate.sampleRepo'))
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');
  };

  // Insert variable
  const insertVariable = (variable: string) => {
    const currentText = form.getFieldValue('speech_text') || '';
    const newText = currentText + `\${${variable}}`;
    form.setFieldsValue({
      speech_text: newText,
    });
  };

  // Get browser available voices
  const getBrowserVoices = () => {
    if ('speechSynthesis' in window) {
      return speechSynthesis.getVoices();
    }
    return [];
  };

  // Smart voice matching
  const findBestVoice = (voiceTypeId: string) => {
    const voices = getBrowserVoices();
    if (voices.length === 0) return null;

    // Voice mapping rules - Map Azure voice IDs to browser available voices
    const voiceMapping: { [key: string]: string[] } = {
      // Female voice mapping
      'zh-CN-XiaoxiaoNeural': ['Tingting', 'Yushu', 'Flo (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))', 'Shelley (Chinese (Mainland China))'],
      'zh-CN-XiaoyiNeural': ['Yushu', 'Sandy (Chinese (Mainland China))', 'Flo (Chinese (Mainland China))', 'Tingting'],
      'zh-CN-XiaochenNeural': ['Flo (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))', 'Yushu', 'Shelley (Chinese (Mainland China))'],
      'zh-CN-XiaomengNeural': ['Shelley (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))', 'Tingting', 'Yushu'],
      'zh-CN-XiaoruiNeural': ['Shelley (Chinese (Mainland China))', 'Flo (Chinese (Mainland China))', 'Yushu', 'Tingting'],

      // Male voice mapping
      'zh-CN-YunxiNeural': ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Rocko (Chinese (Mainland China))'],
      'zh-CN-YunyangNeural': ['Reed (Chinese (Mainland China))', 'Rocko (Chinese (Mainland China))', 'Grandpa (Chinese (Mainland China))', 'Li-Mu'],
      'zh-CN-YunjianNeural': ['Grandpa (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Rocko (Chinese (Mainland China))', 'Li-Mu'],
      'zh-CN-YunyeNeural': ['Rocko (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Grandpa (Chinese (Mainland China))', 'Li-Mu'],
      'zh-CN-YunfengNeural': ['Reed (Chinese (Mainland China))', 'Eddy (Chinese (Mainland China))', 'Li-Mu', 'Rocko (Chinese (Mainland China))'],

      // Special style mapping
      'zh-CN-Narrator': ['Reed (Chinese (Mainland China))', 'Grandpa (Chinese (Mainland China))', 'Rocko (Chinese (Mainland China))'],
      'zh-CN-NewsAnchor': ['Shelley (Chinese (Mainland China))', 'Tingting', 'Flo (Chinese (Mainland China))'],
      'zh-CN-Happy': ['Flo (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))', 'Eddy (Chinese (Mainland China))'],
      'zh-CN-Calm': ['Reed (Chinese (Mainland China))', 'Grandpa (Chinese (Mainland China))', 'Shelley (Chinese (Mainland China))'],
      'zh-CN-Energetic': ['Eddy (Chinese (Mainland China))', 'Flo (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))'],
      'zh-CN-Gentle': ['Tingting', 'Shelley (Chinese (Mainland China))', 'Yushu'],
      'zh-CN-Confident': ['Reed (Chinese (Mainland China))', 'Li-Mu', 'Rocko (Chinese (Mainland China))'],

      // Default mapping
      'system-default': ['Tingting', 'Yushu', 'Li-Mu']
    };

    // Try exact match
    const preferredVoices = voiceMapping[voiceTypeId] || [];
    for (const preferredName of preferredVoices) {
      const voice = voices.find(v => v.name === preferredName);
      if (voice) {
        console.log(`找到精确匹配的语音: ${voice.name} for ${voiceTypeId}`);
        return voice;
      }
    }

    // Fuzzy match based on gender and language
    const voiceConfig = voiceTypes.find(vt => vt.id === voiceTypeId);
    if (voiceConfig) {
      // Prioritize Chinese voices
      const chineseVoices = voices.filter(v => v.lang === 'zh-CN' || v.lang.startsWith('zh'));

      if (voiceConfig.gender === 'male') {
        // Male voice priority: Li-Mu > Eddy > Reed > Rocko > Grandpa
        const maleVoices = ['Li-Mu', 'Eddy (Chinese (Mainland China))', 'Reed (Chinese (Mainland China))', 'Rocko (Chinese (Mainland China))', 'Grandpa (Chinese (Mainland China))'];
        for (const maleName of maleVoices) {
          const voice = chineseVoices.find(v => v.name === maleName);
          if (voice) {
            console.log(`找到男声匹配: ${voice.name} for ${voiceTypeId}`);
            return voice;
          }
        }
      } else if (voiceConfig.gender === 'female') {
        // Female voice priority: Tingting > Yushu > Flo > Sandy > Shelley > Grandma
        const femaleVoices = ['Tingting', 'Yushu', 'Flo (Chinese (Mainland China))', 'Sandy (Chinese (Mainland China))', 'Shelley (Chinese (Mainland China))', 'Grandma (Chinese (Mainland China))'];
        for (const femaleName of femaleVoices) {
          const voice = chineseVoices.find(v => v.name === femaleName);
          if (voice) {
            console.log(`找到女声匹配: ${voice.name} for ${voiceTypeId}`);
            return voice;
          }
        }
      }

      // If no gender match found, return first Chinese voice
      if (chineseVoices.length > 0) {
        console.log(`使用第一个中文语音: ${chineseVoices[0].name} for ${voiceTypeId}`);
        return chineseVoices[0];
      }
    }

    // Last fallback: return default voice or first available voice
    const fallbackVoice = voices.find(v => v.default) || voices[0] || null;
    if (fallbackVoice) {
      console.log(`使用备选语音: ${fallbackVoice.name} for ${voiceTypeId}`);
    }
    return fallbackVoice;
  };

  // Preview speech
  const previewSpeech = () => {
    const speechText = form.getFieldValue('speech_text');
    const voiceTypeId = form.getFieldValue('voice_type') || 'zh-CN-XiaoxiaoNeural';

    if (!speechText) {
      message.warning(t('alertCreate.enterTextFirst'));
      return;
    }

    // Replace variables with sample values
    const previewText = speechText
      .replace(/\$\{metric_name\}/g, metric?.name || t('alertCreate.sampleMetric'))
      .replace(/\$\{product_name\}/g, metric?.product?.name || t('alertCreate.sampleProduct'))
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{unit\}/g, SAMPLE_UNIT)
      .replace(/\$\{repo_name\}/g, t('alertCreate.sampleRepo'))
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');

    if ('speechSynthesis' in window) {
      // Stop current playback
      speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(previewText);
      const voice = findBestVoice(voiceTypeId);

      if (voice) {
        utterance.voice = voice;
        console.log(`Using voice: ${voice.name} (${voice.lang}) for ${voiceTypeId}`);
      } else {
        console.log('No matching voice found, using system default');
      }

      // Adjust parameters based on voice type configuration
      const voiceConfig = voiceTypes.find(vt => vt.id === voiceTypeId);
      if (voiceConfig) {
        utterance.rate = voiceConfig.rate || 1.0;
        utterance.pitch = voiceConfig.pitch || 1.0;
        utterance.volume = voiceConfig.volume || 1.0;
        utterance.lang = voiceConfig.lang || 'zh-CN';
      } else {
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        utterance.lang = 'zh-CN';
      }

      speechSynthesis.speak(utterance);
    } else {
      message.error(t('alertCreate.browserNotSupported'));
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

  // Handle file upload
  const handleFileUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mp3,.wav,.ogg,.m4a,.aac';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        message.error(t('alertCreate.fileSizeLimit'));
        return;
      }

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('audio', file);

        const token = localStorage.getItem('token');
        const query = productId ? `?product_id=${productId}` : '';
        const response = await fetch(`${API_URL}/upload-audio${query}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
          body: formData,
        });

        if (!response.ok) {
          throw new Error(t('alertCreate.uploadFailed'));
        }

        const data = await response.json();

        // Update form field：优先用后端给的带源 URL（自定义音频在后端域上）
        form.setFieldsValue({
          audio_file: data.url || data.file_path
        });

        message.success(t('alertCreate.uploadSuccess'));
      } catch (error) {
        console.error('Failed to upload file:', error);
        message.error(t('alertCreate.uploadFailed'));
      } finally {
        setUploading(false);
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
    { key: 'metric_name', label: t('alertCreate.variables.metricName') },
    { key: 'product_name', label: t('alertCreate.variables.productName') },
    { key: 'current_value', label: t('alertCreate.variables.currentValue') },
    { key: 'change_value', label: t('alertCreate.variables.changeValue') },
    { key: 'milestone_value', label: t('alertCreate.variables.milestoneValue') },
    { key: 'repo_name', label: t('alertCreate.variables.repoName') },
    { key: 'timestamp', label: t('alertCreate.variables.timestamp') },
  ];

  return (
    <div className="alert-create-page">
      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <PlusOutlined /> {t('alertCreate.pageTitle')}
          </Title>
          <Text type="secondary">
            {t('alertCreate.createFor', { metricName: metric?.name })}
          </Text>
        </div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={handleBack}
        >
          {t('alertCreate.back')}
        </Button>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateAlert}
          initialValues={{
            enabled: true,
            trigger_type: 'any',
            alert_type: 'speech',
            audio_type: 'builtin'
          }}
        >
          {/* 基础设置 */}
          <Form.Item
            name="name"
            label={t('alertCreate.alertName')}
            rules={[{ required: true, message: t('alertCreate.alertNameRequired') }]}
          >
            <Input placeholder={t('alertCreate.alertNamePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="enabled"
            label={t('alertCreate.enabledStatus')}
            valuePropName="checked"
          >
            <Switch
              checkedChildren={t('alertCreate.enabled')}
              unCheckedChildren={t('alertCreate.disabled')}
              defaultChecked={true}
            />
          </Form.Item>

          {/* 触发条件 */}
          <Divider>{t('alertCreate.triggerCondition')}</Divider>

          <Form.Item
            name="trigger_type"
            label={t('alertCreate.triggerType')}
            rules={[{ required: true, message: t('alertCreate.triggerTypeRequired') }]}
          >
            <Radio.Group>
              <Radio value="any">{t('alertCreate.triggerAny')}</Radio>
              <Radio value="decrease">{t('alertCreate.triggerAnyDec')}</Radio>
              <Radio value="absolute">{t('alertCreate.triggerAbsolute')}</Radio>
              <Radio value="relative">{t('alertCreate.triggerRelative')}</Radio>
              <Radio value="compare">{t('alertCreate.triggerCompare')}</Radio>
              <Radio value="milestone">{t('alertCreate.triggerMilestone')}</Radio>
              <Radio value="target">{t('alertCreate.triggerTarget')}</Radio>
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
                      label={t('alertCreate.compareDirection')}
                      rules={[{ required: true, message: t('alertCreate.compareRequired') }]}
                      initialValue="lt"
                    >
                      <Radio.Group>
                        <Radio value="lt">{t('alertCreate.compareLt')}</Radio>
                        <Radio value="gt">{t('alertCreate.compareGt')}</Radio>
                      </Radio.Group>
                    </Form.Item>
                    <Form.Item
                      name="threshold"
                      label={t('alertCreate.valueThreshold')}
                      rules={[{ required: true, message: t('alertCreate.valueThresholdRequired') }]}
                    >
                      <InputNumber placeholder="100" style={{ width: '100%' }} />
                    </Form.Item>
                  </>
                );
              } else if (triggerType === 'absolute') {
                return (
                  <Form.Item
                    name="threshold"
                    label={t('alertCreate.threshold')}
                    rules={[{ required: true, message: t('alertCreate.thresholdRequired') }]}
                  >
                    <InputNumber
                      min={0}
                      placeholder={t('alertCreate.thresholdPlaceholder')}
                      addonAfter={t('alertCreate.thresholdUnit')}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                );
              } else if (triggerType === 'relative') {
                return (
                  <Form.Item
                    name="threshold"
                    label={t('alertCreate.percentageThreshold')}
                    rules={[{ required: true, message: t('alertCreate.percentageRequired') }]}
                  >
                    <InputNumber
                      min={0}
                      max={1000}
                      placeholder={t('alertCreate.percentagePlaceholder')}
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
                      message={t('alertCreate.milestoneDesc')}
                      style={{ marginBottom: 8 }}
                    />
                    <Form.Item
                      name="milestone"
                      label={t('alertCreate.milestoneStep')}
                      extra={t('alertCreate.milestoneStepHint')}
                    >
                      <InputNumber
                        min={0}
                        placeholder={t('alertCreate.milestoneStepPlaceholder')}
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
                    message={t('alertCreate.targetDesc')}
                    description={metric?.target_value ? undefined : t('alertCreate.targetNotSet')}
                  />
                );
              }
              return null;
            }}
          </Form.Item>

          {/* 静默期：0 = 不静默；没有它，高频同步下「每次增长」型提醒会一直响 */}
          <Form.Item
            name="cooldown_minutes"
            label={t('alertCreate.cooldownMinutes')}
            extra={t('alertCreate.cooldownHint')}
            initialValue={30}
          >
            <InputNumber min={0} max={10080} precision={0} style={{ width: '100%' }} />
          </Form.Item>

          {/* 提醒方式 */}
          <Divider>{t('alertCreate.alertMethod')}</Divider>

          <Form.Item
            name="alert_type"
            label={t('alertCreate.alertType')}
            rules={[{ required: true, message: t('alertCreate.alertTypeRequired') }]}
          >
            <Radio.Group onChange={(e) => handleAlertTypeChange(e.target.value)}>
              <Radio value="speech">
                <SoundOutlined /> {t('alertCreate.speechBroadcast')}
              </Radio>
              <Radio value="audio">
                <AudioOutlined /> {t('alertCreate.audioPlayback')}
              </Radio>
              <Radio value="visual">
                <BulbOutlined /> {t('alertCreate.visualEffect')}
              </Radio>
              <Radio value="browser_ping">
                <NotificationOutlined /> {t('alertCreate.browserNotify')}
              </Radio>
              <Radio value="toast">
                <MessageOutlined /> {t('alertCreate.toastNotice')}
              </Radio>
            </Radio.Group>
          </Form.Item>

          {/* 非声音类提醒的配置由组件状态驱动，不再为该字段单独挂 shouldUpdate 监听 */}
          {alertType === 'visual' && (
            <Form.Item name="visual_intensity" label={t('alertCreate.visualIntensity')} initialValue="notice">
              <Radio.Group>
                <Radio value="subtle">{t('alertCreate.visualSubtle')}</Radio>
                <Radio value="notice">{t('alertCreate.visualNotice')}</Radio>
                <Radio value="celebrate">{t('alertCreate.visualCelebrate')}</Radio>
              </Radio.Group>
            </Form.Item>
          )}

          {(alertType === 'browser_ping' || alertType === 'toast') && (
            <Form.Item
              name="notice_text"
              label={t('alertCreate.noticeBody')}
              extra={t('alertCreate.noticeBodyHint')}
            >
              <Input placeholder={t('alertCreate.noticeBodyPlaceholder')} />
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
                      label={t('alertCreate.speechText')}
                      rules={[{ required: true, message: t('alertCreate.speechTextRequired') }]}
                    >
                      <TextArea
                        rows={4}
                        placeholder={t('alertCreate.speechTextPlaceholder')}
                      />
                    </Form.Item>

                    <div className="template-cards-container">
                      <Text strong>{t('alertCreate.templateLabel')}</Text>
                      <div className="template-cards-grid">
                        {speechTemplates.map((template, index) => {
                          const isSelected = selectedTemplate === template;
                          const previewText = generatePreviewText(template);

                          return (
                            <div
                              key={index}
                              className={`template-card ${isSelected ? 'selected' : ''}`}
                              onClick={() => insertTemplate(template)}
                            >
                              <div className="template-card-content">
                                <div className="template-card-text">
                                  {template}
                                </div>
                                <div className="template-card-preview">
                                  {t('alertCreate.preview')}：{previewText}
                                </div>
                              </div>
                              <div className="template-card-footer">
                                <span className="template-card-label">
                                  {t('alertCreate.template')} {index + 1}
                                </span>
                                <span className="template-card-icon">
                                  {isSelected ? <CheckCircleOutlined /> : <CopyOutlined />}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {speechTemplates.length === 0 && (
                        <div style={{
                          textAlign: 'center',
                          color: '#999',
                          padding: '20px',
                          border: '1px dashed #d9d9d9',
                          borderRadius: '6px',
                          marginTop: '12px'
                        }}>
                          {t('alertCreate.noTemplates')}
                        </div>
                      )}
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                      <Text strong>{t('alertCreate.supportedVariables')}</Text>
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
                      label={t('alertCreate.voiceType')}
                      initialValue="zh-CN-XiaoxiaoNeural"
                    >
                      <Select placeholder={t('alertCreate.voiceTypePlaceholder')} showSearch optionFilterProp="children">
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
                      {t('alertCreate.previewVoice')}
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
                      label={t('alertCreate.audioType')}
                    >
                      <Radio.Group onChange={(e) => handleAudioTypeChange(e.target.value)}>
                        <Radio value="builtin">{t('alertCreate.builtinAudio')}</Radio>
                        <Radio value="custom">{t('alertCreate.customAudio')}</Radio>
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
                              label={t('alertCreate.selectAudio')}
                              rules={[{ required: true, message: t('alertCreate.audioFileRequired') }]}
                            >
                              <Select placeholder={t('alertCreate.selectAudioPlaceholder')}>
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
                              label={t('alertCreate.audioFile')}
                              rules={[{ required: true, message: t('alertCreate.uploadAudioRequired') }]}
                            >
                              <Input
                                placeholder={t('alertCreate.audioFilePlaceholder')}
                                addonAfter={
                                  <Button
                                    icon={<PlusOutlined />}
                                    size="small"
                                    loading={uploading}
                                    onClick={handleFileUpload}
                                  >
                                    {t('alertCreate.upload')}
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
            message={t('alertCreate.alertNote')}
            description={t('alertCreate.alertNoteContent')}
            type="info"
            showIcon
            style={{ marginBottom: '24px' }}
          />

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleBack}>
                {t('alertCreate.cancel')}
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                {t('alertCreate.createAlert')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default AlertCreate;
