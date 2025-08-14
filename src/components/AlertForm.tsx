import React, { useState } from 'react';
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
  Switch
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
  title,
  initialValues,
  builtinAudios,
  voiceTypes,
  speechTemplates,
  onSubmit,
  onCancel,
  loading = false,
}) => {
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
      .replace(/\$\{metric_name\}/g, '示例指标')
      .replace(/\$\{product_name\}/g, '示例产品')
      .replace(/\$\{current_value\}/g, '100')
      .replace(/\$\{change_value\}/g, '5')
      .replace(/\$\{repo_name\}/g, '示例仓库')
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
        utterance.lang = 'zh-CN';
      }

      speechSynthesis.speak(utterance);
    }
  };

  // 预览音频
  const previewAudio = (audioFile: string) => {
    const audio = new Audio(audioFile);
    audio.play().catch(console.error);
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
          label="提醒名称"
          rules={[{ required: true, message: '请输入提醒名称' }]}
        >
          <Input placeholder="例如：GitHub Stars增长提醒" />
        </Form.Item>

        <Form.Item
          name="enabled"
          label="启用状态"
          valuePropName="checked"
          initialValue={true}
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
          initialValue="any"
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
          initialValue="speech"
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

                  <div style={{ marginBottom: '16px' }}>
                    <Text strong>快速插入：</Text>
                    <div style={{ marginTop: '8px' }}>
                      <Space wrap>
                        {speechTemplates.map((template, index) => (
                          <Button
                            key={index}
                            size="small"
                            onClick={() => insertTemplate(template)}
                          >
                            模板{index + 1}
                          </Button>
                        ))}
                      </Space>
                    </div>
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
                    initialValue="builtin"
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
                                <Button icon={<PlusOutlined />} size="small">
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
            <Button onClick={onCancel}>
              取消
            </Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              保存
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AlertForm;
