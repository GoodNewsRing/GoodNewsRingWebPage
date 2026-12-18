import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import { refFromFormValue, type AudioRef } from '../utils/audioPlayback';
import { playBuiltinSound } from '../utils/soundSynth';
import {
  Modal,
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
} from 'antd';
import {
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  PlusOutlined
} from '@ant-design/icons';

const { Option } = Select;
const { TextArea } = Input;
const { Text } = Typography;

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

interface AlertFormProps {
  visible: boolean;
  productId?: number;
  title: string;
  initialValues?: any;
  builtinAudios: BuiltinAudio[];
  voiceTypes: VoiceType[];
  speechTemplates: string[];
  onSubmit: (values: any) => void;
  onCancel: () => void;
  loading?: boolean;
}

const AlertForm: React.FC<AlertFormProps> = ({
  visible,
  productId,
  title,
  initialValues,
  builtinAudios,
  voiceTypes,
  speechTemplates,
  onSubmit,
  onCancel,
  loading = false,
}) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [form] = Form.useForm();
  const [, setAlertType] = useState<string>('speech');
  const [, setAudioType] = useState<string>('builtin');

  // 当语音模板加载完成且没有初始值时，自动填充第一个模板
  React.useEffect(() => {
    if (speechTemplates.length > 0 && !initialValues?.speech_text && !form.getFieldValue('speech_text')) {
      form.setFieldsValue({
        speech_text: speechTemplates[0]
      });
    }
  }, [speechTemplates, initialValues, form]);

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
  };

  // 插入变量
  const insertVariable = (variable: string) => {
    const currentText = form.getFieldValue('speech_text') || '';
    const newText = currentText + `\${${variable}}`;
    form.setFieldsValue({
      speech_text: newText,
    });
  };

  // 预览语音
  const previewSpeech = () => {
    const speechText = form.getFieldValue('speech_text');
    const voiceTypeId = form.getFieldValue('voice_type') || 'zh-CN-XiaoxiaoNeural';

    if (!speechText) {
      return;
    }

    // 替换变量为示例值
    const previewText = speechText
      .replace(/\$\{metric_name\}/g, l('示例指标', 'Sample Metric'))
      .replace(/\$\{product_name\}/g, l('示例产品', 'Sample Product'))
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{repo_name\}/g, l('示例仓库', 'sample-repo'))
      .replace(/\$\{timestamp\}/g, '2025-08-13 15:30:00');

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(previewText);

      // 查找对应的语音类型配置
      const voiceType = voiceTypes.find(v => v.id === voiceTypeId);
      if (voiceType) {
        utterance.lang = voiceType.lang;
        utterance.rate = voiceType.rate;
        utterance.pitch = voiceType.pitch;
        utterance.volume = voiceType.volume;

        // 如果不是系统语音，尝试使用浏览器的语音
        if (!voiceType.is_system) {
          const voices = speechSynthesis.getVoices();
          // 尝试匹配语音名称或语言
          const matchedVoice = voices.find(voice =>
            voice.name.includes(voiceType.name) ||
            voice.lang === voiceType.lang ||
            (voiceType.gender === 'female' && voice.name.toLowerCase().includes('female')) ||
            (voiceType.gender === 'male' && voice.name.toLowerCase().includes('male'))
          );
          if (matchedVoice) {
            utterance.voice = matchedVoice;
          }
        }
      } else {
        utterance.lang = i18n.language === 'en-US' ? 'en-US' : 'zh-CN';
      }

      speechSynthesis.speak(utterance);
    }
  };

  // 预览音频：内置音效由前端合成，自定义/历史路径走后端的绝对值 URL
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

  // 自定义音频：上传后直接写回表单
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const handleAudioUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mp3,.wav,.ogg,.m4a,.aac';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        message.error(l('文件不能超过 10MB', 'File must be smaller than 10MB'));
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
        const path = data.url || data.file_path;
        form.setFieldsValue({ audio_file: path });
        message.success(l('上传成功', 'Uploaded'));
      } catch {
        message.error(l('上传失败', 'Upload failed'));
      } finally {
        setUploadingAudio(false);
      }
    };
    input.click();
  };

  // 支持的变量列表
  const variables = [
    { key: 'metric_name', label: l('指标名称', 'Metric Name') },
    { key: 'product_name', label: l('产品名称', 'Product Name') },
    { key: 'current_value', label: l('当前数值', 'Current Value') },
    { key: 'change_value', label: l('变化数值', 'Change Value') },
    { key: 'repo_name', label: l('仓库名称', 'Repository Name') },
    { key: 'timestamp', label: l('时间戳', 'Timestamp') },
  ];

  return (
    <Modal
      title={title}
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={800}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={onSubmit}
      >
        {/* 基础设置 */}
        <Form.Item
          name="name"
          label={l('提醒名称', 'Alert Name')}
          rules={[{ required: true, message: l('请输入提醒名称', 'Please enter alert name') }]}
        >
          <Input placeholder={l('例如：GitHub Stars增长提醒', 'e.g. GitHub Stars Growth Alert')} />
        </Form.Item>

        <Form.Item
          name="enabled"
          label={l('启用状态', 'Enabled')}
          valuePropName="checked"
          initialValue={true}
        >
          <Switch
            checkedChildren={l('启用', 'On')}
            unCheckedChildren={l('禁用', 'Off')}
            defaultChecked={true}
          />
        </Form.Item>

        {/* 触发条件 */}
        <Divider>{l('触发条件', 'Trigger Conditions')}</Divider>
        
        <Form.Item
          name="trigger_type"
          label={l('触发类型', 'Trigger Type')}
          rules={[{ required: true, message: l('请选择触发类型', 'Please select trigger type') }]}
          initialValue="any"
        >
          <Radio.Group>
            <Radio value="any">{l('任何增长', 'Any Increase')}</Radio>
            <Radio value="decrease">{l('任何下降', 'Any Decrease')}</Radio>
            <Radio value="absolute">{l('绝对增长', 'Absolute Increase')}</Radio>
            <Radio value="relative">{l('相对增长', 'Relative Increase')}</Radio>
            <Radio value="compare">{l('数值阈值', 'Value Threshold')}</Radio>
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
                    label={l('比较方向', 'Comparison')}
                    rules={[{ required: true, message: l('请选择比较方向', 'Please choose a comparison') }]}
                    initialValue="lt"
                  >
                    <Radio.Group>
                      <Radio value="lt">{l('当前值低于阈值时触发', 'Fire when the value is below')}</Radio>
                      <Radio value="gt">{l('当前值高于阈值时触发', 'Fire when the value is above')}</Radio>
                    </Radio.Group>
                  </Form.Item>
                  <Form.Item
                    name="threshold"
                    label={l('数值阈值', 'Value Threshold')}
                    rules={[{ required: true, message: l('请输入数值阈值', 'Please enter a threshold') }]}
                  >
                    <InputNumber
                      placeholder={l('例如：100', 'e.g. 100')}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                </>
              );
            } else if (triggerType === 'absolute') {
              return (
                <Form.Item
                  name="threshold"
                  label={l('增长阈值', 'Increase Threshold')}
                  rules={[{ required: true, message: l('请输入增长阈值', 'Please enter threshold') }]}
                >
                  <InputNumber
                    min={0}
                    placeholder={l('例如：5', 'e.g. 5')}
                    addonAfter={l('个', 'units')}
                    style={{ width: '100%' }}
                  />
                </Form.Item>
              );
            } else if (triggerType === 'relative') {
              return (
                <Form.Item
                  name="threshold"
                  label={l('增长百分比', 'Increase Percentage')}
                  rules={[{ required: true, message: l('请输入增长百分比', 'Please enter percentage') }]}
                >
                  <InputNumber
                    min={0}
                    max={1000}
                    placeholder={l('例如：10', 'e.g. 10')}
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
        <Divider>{l('提醒方式', 'Alert Method')}</Divider>
        
        <Form.Item
          name="alert_type"
          label={l('提醒类型', 'Alert Type')}
          rules={[{ required: true, message: l('请选择提醒类型', 'Please select alert type') }]}
          initialValue="speech"
        >
          <Radio.Group onChange={(e) => handleAlertTypeChange(e.target.value)}>
            <Radio value="speech">
              <SoundOutlined /> {l('语音播报', 'Speech')}
            </Radio>
            <Radio value="audio">
              <AudioOutlined /> {l('音频播放', 'Audio')}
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
                    label={l('播报文本', 'Speech Text')}
                    rules={[{ required: true, message: l('请输入播报文本', 'Please enter speech text') }]}
                  >
                    <TextArea
                      rows={4}
                      placeholder={l('例如：${product_name}的${metric_name}增加了${change_value}个', 'e.g. ${product_name} ${metric_name} increased by ${change_value}')}
                    />
                  </Form.Item>

                  <div style={{ marginBottom: '16px' }}>
                    <Text strong>{l('快速插入：', 'Quick Insert:')}</Text>
                    <div style={{ marginTop: '8px' }}>
                      <Space wrap>
                        {speechTemplates.map((template, index) => (
                          <Button
                            key={index}
                            size="small"
                            onClick={() => insertTemplate(template)}
                          >
                            {l(`模板${index + 1}`, `Template ${index + 1}`)}
                          </Button>
                        ))}
                      </Space>
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <Text strong>{l('支持变量：', 'Supported Variables:')}</Text>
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
                    label={l('语音类型', 'Voice Type')}
                    initialValue="zh-CN-XiaoxiaoNeural"
                  >
                    <Select placeholder={l('选择语音类型', 'Select voice type')} showSearch optionFilterProp="children">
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
                    {l('预览语音', 'Preview Speech')}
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
                    label={l('音频类型', 'Audio Type')}
                    initialValue="builtin"
                  >
                    <Radio.Group onChange={(e) => handleAudioTypeChange(e.target.value)}>
                      <Radio value="builtin">{l('内置音频', 'Built-in Audio')}</Radio>
                      <Radio value="custom">{l('自定义音频', 'Custom Audio')}</Radio>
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
                            label={l('选择音频', 'Select Audio')}
                            rules={[{ required: true, message: l('请选择音频文件', 'Please select audio file') }]}
                          >
                            <Select placeholder={l('选择内置音频', 'Select built-in audio')}>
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
                            label={l('音频文件', 'Audio File')}
                            rules={[{ required: true, message: l('请上传音频文件', 'Please upload audio file') }]}
                          >
                            <Input
                              placeholder={l('音频文件URL或路径', 'Audio file URL or path')}
                              addonAfter={
                                <Button
                                  icon={<PlusOutlined />}
                                  size="small"
                                  loading={uploadingAudio}
                                  onClick={handleAudioUpload}
                                >
                                  {l('上传', 'Upload')}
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
          message={l('提醒说明', 'Alert Notes')}
          description={l('语音播报使用浏览器内置的语音合成功能，音频播放支持常见的音频格式。变量会在触发时自动替换为实际值。', 'Speech uses browser text-to-speech, audio playback supports common formats, and variables are replaced with real values on trigger.')}
          type="info"
          showIcon
          style={{ marginBottom: '24px' }}
        />

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Space>
            <Button onClick={onCancel}>
              {l('取消', 'Cancel')}
            </Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              {l('保存', 'Save')}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AlertForm;
