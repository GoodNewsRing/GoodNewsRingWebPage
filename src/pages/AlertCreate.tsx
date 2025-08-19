import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  message
} from 'antd';
import {
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CopyOutlined
} from '@ant-design/icons';
import './AlertCreate.css';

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

interface TriggerCondition {
  type: string;
  threshold: number;
  time_window: number;
  description: string;
}

const AlertCreate: React.FC = () => {
  const { id: productId, metricId } = useParams<{ id: string; metricId: string }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [builtinAudios, setBuiltinAudios] = useState<BuiltinAudio[]>([]);
  const [voiceTypes, setVoiceTypes] = useState<VoiceType[]>([]);
  const [speechTemplates, setSpeechTemplates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [, setAlertType] = useState<string>('speech');
  const [, setAudioType] = useState<string>('builtin');
  const [uploading, setUploading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');

  // 获取指标信息
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取指标信息失败');
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('获取指标信息失败:', error);
      message.error('获取指标信息失败');
    }
  };

  // 获取内置音频列表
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
        throw new Error('获取内置音频失败');
      }

      const data = await response.json();
      setBuiltinAudios(data.audios || []);
    } catch (error) {
      console.error('获取内置音频失败:', error);
    }
  };

  // 获取语音类型列表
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
        throw new Error('获取语音类型失败');
      }

      const data = await response.json();
      setVoiceTypes(data.voice_types || []);
    } catch (error) {
      console.error('获取语音类型失败:', error);
    }
  };

  // 获取语音模板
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
        throw new Error('获取语音模板失败');
      }

      const data = await response.json();
      const templates = data.templates || [];
      setSpeechTemplates(templates);

      // 如果有模板且表单中的播报文本为空，则自动填充第一个模板
      if (templates.length > 0 && !form.getFieldValue('speech_text')) {
        form.setFieldsValue({
          speech_text: templates[0]
        });
      }
    } catch (error) {
      console.error('获取语音模板失败:', error);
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

  // 获取触发描述
  const getTriggerDescription = (type: string, threshold?: number) => {
    switch (type) {
      case 'any':
        return '任何增长';
      case 'absolute':
        return `绝对增长超过${threshold || 0}个`;
      case 'relative':
        return `相对增长超过${threshold || 0}%`;
      default:
        return '任何增长';
    }
  };

  // 创建提醒配置
  const handleCreateAlert = async (values: any) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      // 构造触发条件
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

      const response = await fetch(`${API_URL}/metrics/${metricId}/alerts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alertData),
      });

      if (!response.ok) {
        throw new Error('创建提醒配置失败');
      }

      message.success('提醒配置创建成功');
      navigate(`/products/${productId}/metrics/${metricId}/alerts`);
    } catch (error) {
      console.error('创建提醒配置失败:', error);
      message.error('创建提醒配置失败');
    } finally {
      setLoading(false);
    }
  };

  // 监听提醒类型变化
  const handleAlertTypeChange = (value: string) => {
    setAlertType(value);
  };

  // 监听音频类型变化
  const handleAudioTypeChange = (value: string) => {
    setAudioType(value);
  };

  // 插入语音模板
  const insertTemplate = (template: string) => {
    form.setFieldsValue({
      speech_text: template,
    });
    setSelectedTemplate(template);
  };

  // 生成模板预览文本
  const generatePreviewText = (template: string) => {
    return template
      .replace(/\$\{metric_name\}/g, metric?.name || '示例指标')
      .replace(/\$\{product_name\}/g, metric?.product?.name || '示例产品')
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{repo_name\}/g, '示例仓库')
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');
  };

  // 插入变量
  const insertVariable = (variable: string) => {
    const currentText = form.getFieldValue('speech_text') || '';
    const newText = currentText + `\${${variable}}`;
    form.setFieldsValue({
      speech_text: newText,
    });
  };

  // 获取浏览器可用的语音列表
  const getBrowserVoices = () => {
    if ('speechSynthesis' in window) {
      return speechSynthesis.getVoices();
    }
    return [];
  };

  // 智能匹配语音
  const findBestVoice = (voiceTypeId: string) => {
    const voices = getBrowserVoices();
    if (voices.length === 0) return null;

    // 语音映射规则 - 将Azure语音ID映射到浏览器实际可用的语音
    const voiceMapping: { [key: string]: string[] } = {
      // 女声映射
      'zh-CN-XiaoxiaoNeural': ['婷婷', '语舒', 'Flo (中文（中国大陆）)', 'Sandy (中文（中国大陆）)', 'Shelley (中文（中国大陆）)'],
      'zh-CN-XiaoyiNeural': ['语舒', 'Sandy (中文（中国大陆）)', 'Flo (中文（中国大陆）)', '婷婷'],
      'zh-CN-XiaochenNeural': ['Flo (中文（中国大陆）)', 'Sandy (中文（中国大陆）)', '语舒', 'Shelley (中文（中国大陆）)'],
      'zh-CN-XiaomengNeural': ['Shelley (中文（中国大陆）)', 'Sandy (中文（中国大陆）)', '婷婷', '语舒'],
      'zh-CN-XiaoruiNeural': ['Shelley (中文（中国大陆）)', 'Flo (中文（中国大陆）)', '语舒', '婷婷'],

      // 男声映射
      'zh-CN-YunxiNeural': ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Rocko (中文（中国大陆）)'],
      'zh-CN-YunyangNeural': ['Reed (中文（中国大陆）)', 'Rocko (中文（中国大陆）)', 'Grandpa (中文（中国大陆）)', 'Li-Mu'],
      'zh-CN-YunjianNeural': ['Grandpa (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Rocko (中文（中国大陆）)', 'Li-Mu'],
      'zh-CN-YunyeNeural': ['Rocko (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Grandpa (中文（中国大陆）)', 'Li-Mu'],
      'zh-CN-YunfengNeural': ['Reed (中文（中国大陆）)', 'Eddy (中文（中国大陆）)', 'Li-Mu', 'Rocko (中文（中国大陆）)'],

      // 特殊风格映射
      'zh-CN-Narrator': ['Reed (中文（中国大陆）)', 'Grandpa (中文（中国大陆）)', 'Rocko (中文（中国大陆）)'],
      'zh-CN-NewsAnchor': ['Shelley (中文（中国大陆）)', '婷婷', 'Flo (中文（中国大陆）)'],
      'zh-CN-Happy': ['Flo (中文（中国大陆）)', 'Sandy (中文（中国大陆）)', 'Eddy (中文（中国大陆）)'],
      'zh-CN-Calm': ['Reed (中文（中国大陆）)', 'Grandpa (中文（中国大陆）)', 'Shelley (中文（中国大陆）)'],
      'zh-CN-Energetic': ['Eddy (中文（中国大陆）)', 'Flo (中文（中国大陆）)', 'Sandy (中文（中国大陆）)'],
      'zh-CN-Gentle': ['婷婷', 'Shelley (中文（中国大陆）)', '语舒'],
      'zh-CN-Confident': ['Reed (中文（中国大陆）)', 'Li-Mu', 'Rocko (中文（中国大陆）)'],

      // 默认映射
      'system-default': ['婷婷', '语舒', 'Li-Mu']
    };

    // 尝试精确匹配
    const preferredVoices = voiceMapping[voiceTypeId] || [];
    for (const preferredName of preferredVoices) {
      const voice = voices.find(v => v.name === preferredName);
      if (voice) {
        console.log(`找到精确匹配的语音: ${voice.name} for ${voiceTypeId}`);
        return voice;
      }
    }

    // 根据性别和语言进行模糊匹配
    const voiceConfig = voiceTypes.find(vt => vt.id === voiceTypeId);
    if (voiceConfig) {
      // 优先匹配中文语音
      const chineseVoices = voices.filter(v => v.lang === 'zh-CN' || v.lang.startsWith('zh'));

      if (voiceConfig.gender === 'male') {
        // 男声优先级：Li-Mu > Eddy > Reed > Rocko > Grandpa
        const maleVoices = ['Li-Mu', 'Eddy (中文（中国大陆）)', 'Reed (中文（中国大陆）)', 'Rocko (中文（中国大陆）)', 'Grandpa (中文（中国大陆）)'];
        for (const maleName of maleVoices) {
          const voice = chineseVoices.find(v => v.name === maleName);
          if (voice) {
            console.log(`找到男声匹配: ${voice.name} for ${voiceTypeId}`);
            return voice;
          }
        }
      } else if (voiceConfig.gender === 'female') {
        // 女声优先级：婷婷 > 语舒 > Flo > Sandy > Shelley > Grandma
        const femaleVoices = ['婷婷', '语舒', 'Flo (中文（中国大陆）)', 'Sandy (中文（中国大陆）)', 'Shelley (中文（中国大陆）)', 'Grandma (中文（中国大陆）)'];
        for (const femaleName of femaleVoices) {
          const voice = chineseVoices.find(v => v.name === femaleName);
          if (voice) {
            console.log(`找到女声匹配: ${voice.name} for ${voiceTypeId}`);
            return voice;
          }
        }
      }

      // 如果没有找到性别匹配的，返回第一个中文语音
      if (chineseVoices.length > 0) {
        console.log(`使用第一个中文语音: ${chineseVoices[0].name} for ${voiceTypeId}`);
        return chineseVoices[0];
      }
    }

    // 最后的备选：返回默认语音或第一个可用语音
    const fallbackVoice = voices.find(v => v.default) || voices[0] || null;
    if (fallbackVoice) {
      console.log(`使用备选语音: ${fallbackVoice.name} for ${voiceTypeId}`);
    }
    return fallbackVoice;
  };

  // 预览语音
  const previewSpeech = () => {
    const speechText = form.getFieldValue('speech_text');
    const voiceTypeId = form.getFieldValue('voice_type') || 'zh-CN-XiaoxiaoNeural';

    if (!speechText) {
      message.warning('请先输入播报文本');
      return;
    }

    // 替换变量为示例值
    const previewText = speechText
      .replace(/\$\{metric_name\}/g, metric?.name || '示例指标')
      .replace(/\$\{product_name\}/g, metric?.product?.name || '示例产品')
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{repo_name\}/g, '示例仓库')
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');

    if ('speechSynthesis' in window) {
      // 停止当前播放
      speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(previewText);
      const voice = findBestVoice(voiceTypeId);

      if (voice) {
        utterance.voice = voice;
        console.log(`使用语音: ${voice.name} (${voice.lang}) for ${voiceTypeId}`);
      } else {
        console.log('未找到匹配的语音，使用系统默认');
      }

      // 根据语音类型配置调整参数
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
      message.error('您的浏览器不支持语音合成功能');
    }
  };

  // 预览音频
  const previewAudio = (audioFile: string) => {
    const audio = new Audio(audioFile);
    audio.play().catch(console.error);
  };

  // 处理文件上传
  const handleFileUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mp3,.wav,.ogg,.m4a,.aac';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      // 检查文件大小（10MB限制）
      if (file.size > 10 * 1024 * 1024) {
        message.error('文件大小不能超过10MB');
        return;
      }

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('audio', file);

        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/upload-audio`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
          body: formData,
        });

        if (!response.ok) {
          throw new Error('文件上传失败');
        }

        const data = await response.json();

        // 更新表单字段
        form.setFieldsValue({
          audio_file: data.file_path
        });

        message.success('文件上传成功');
      } catch (error) {
        console.error('文件上传失败:', error);
        message.error('文件上传失败');
      } finally {
        setUploading(false);
      }
    };
    input.click();
  };

  // 返回上一页
  const handleBack = () => {
    navigate(`/products/${productId}/metrics/${metricId}/alerts`);
  };

  // 支持的变量列表
  const variables = [
    { key: 'metric_name', label: '指标名称' },
    { key: 'product_name', label: '产品名称' },
    { key: 'current_value', label: '当前数值' },
    { key: 'change_value', label: '变化数值' },
    { key: 'repo_name', label: '仓库名称' },
    { key: 'timestamp', label: '时间戳' },
  ];

  return (
    <div className="alert-create-page">
      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <PlusOutlined /> 创建提醒配置
          </Title>
          <Text type="secondary">
            为 {metric?.name} 创建新的提醒配置
          </Text>
        </div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={handleBack}
        >
          返回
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
            label="提醒名称"
            rules={[{ required: true, message: '请输入提醒名称' }]}
          >
            <Input placeholder="例如：GitHub Stars增长提醒" />
          </Form.Item>

          <Form.Item
            name="enabled"
            label="启用状态"
            valuePropName="checked"
          >
            <Switch
              checkedChildren="启用"
              unCheckedChildren="禁用"
              defaultChecked={true}
            />
          </Form.Item>

          {/* 触发条件 */}
          <Divider>触发条件</Divider>

          <Form.Item
            name="trigger_type"
            label="触发类型"
            rules={[{ required: true, message: '请选择触发类型' }]}
          >
            <Radio.Group>
              <Radio value="any">任何增长</Radio>
              <Radio value="absolute">绝对增长</Radio>
              <Radio value="relative">相对增长</Radio>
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
                    label="增长阈值"
                    rules={[{ required: true, message: '请输入增长阈值' }]}
                  >
                    <InputNumber
                      min={0}
                      placeholder="例如：5"
                      addonAfter="个"
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                );
              } else if (triggerType === 'relative') {
                return (
                  <Form.Item
                    name="threshold"
                    label="增长百分比"
                    rules={[{ required: true, message: '请输入增长百分比' }]}
                  >
                    <InputNumber
                      min={0}
                      max={1000}
                      placeholder="例如：10"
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
          <Divider>提醒方式</Divider>

          <Form.Item
            name="alert_type"
            label="提醒类型"
            rules={[{ required: true, message: '请选择提醒类型' }]}
          >
            <Radio.Group onChange={(e) => handleAlertTypeChange(e.target.value)}>
              <Radio value="speech">
                <SoundOutlined /> 语音播报
              </Radio>
              <Radio value="audio">
                <AudioOutlined /> 音频播放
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
                      label="播报文本"
                      rules={[{ required: true, message: '请输入播报文本' }]}
                    >
                      <TextArea
                        rows={4}
                        placeholder="例如：${product_name}的${metric_name}增加了${change_value}个"
                      />
                    </Form.Item>

                    <div className="template-cards-container">
                      <Text strong>播报文本模板：</Text>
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
                                  预览：{previewText}
                                </div>
                              </div>
                              <div className="template-card-footer">
                                <span className="template-card-label">
                                  模板 {index + 1}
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
                          暂无可用模板
                        </div>
                      )}
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                      <Text strong>支持变量：</Text>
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
                      label="语音类型"
                      initialValue="zh-CN-XiaoxiaoNeural"
                    >
                      <Select placeholder="选择语音类型" showSearch optionFilterProp="children">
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
                      预览语音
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
                      label="音频类型"
                    >
                      <Radio.Group onChange={(e) => handleAudioTypeChange(e.target.value)}>
                        <Radio value="builtin">内置音频</Radio>
                        <Radio value="custom">自定义音频</Radio>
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
                              label="选择音频"
                              rules={[{ required: true, message: '请选择音频文件' }]}
                            >
                              <Select placeholder="选择内置音频">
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
                              label="音频文件"
                              rules={[{ required: true, message: '请上传音频文件' }]}
                            >
                              <Input
                                placeholder="音频文件URL或路径"
                                addonAfter={
                                  <Button
                                    icon={<PlusOutlined />}
                                    size="small"
                                    loading={uploading}
                                    onClick={handleFileUpload}
                                  >
                                    上传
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
            message="提醒说明"
            description="语音播报使用浏览器内置的语音合成功能，音频播放支持常见的音频格式。变量会在触发时自动替换为实际值。"
            type="info"
            showIcon
            style={{ marginBottom: '24px' }}
          />

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleBack}>
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                创建提醒
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default AlertCreate;
