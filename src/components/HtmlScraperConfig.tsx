import React, { useState } from 'react';
import { Form, Input, Select, Radio, Typography, Card, InputNumber, Alert } from 'antd';
import { GlobalOutlined, CodeOutlined, FilterOutlined } from '@ant-design/icons';
import DurationInput from './DurationInput';
import ScraperDebugPanel from './ScraperDebugPanel';
import './HtmlScraperConfig.css';

const { Text } = Typography;
const { Option } = Select;

interface HtmlScraperConfigProps {
  onConfigChange?: (config: any) => void;
}

const HtmlScraperConfig: React.FC<HtmlScraperConfigProps> = ({ onConfigChange: _onConfigChange }) => {
  const [selectorType, setSelectorType] = useState<'xpath' | 'css'>('css');
  const [textProcessing, setTextProcessing] = useState<string>('number');
  const form = Form.useFormInstance();

  // 获取当前配置用于调试
  const getCurrentConfig = () => {
    const config = form.getFieldValue('config') || {};
    return {
      url: config.scraperUrl || '',
      selectorType: config.selectorType || 'css',
      selector: config.selector || '',
      textProcessing: config.textProcessing || 'number',
      regexPattern: config.regexPattern || '',
    };
  };

  return (
    <div className="html-scraper-config">
      <div className="config-header">
        <GlobalOutlined className="config-icon" />
        <Text strong>HTML 页面采集配置</Text>
      </div>

      <Alert
        message="安全提示"
        description="系统会自动检查目标 URL 的安全性，禁止访问内网地址和私有 IP。"
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Card className="scraper-config-card">
        <Form.Item
          name={['config', 'scraperUrl']}
          label="目标网页 URL"
          rules={[
            { required: true, message: '请输入目标网页 URL' },
            { type: 'url', message: '请输入有效的 URL 地址' },
            {
              validator: (_, value) => {
                if (value) {
                  const url = value.toLowerCase();
                  if (url.includes('localhost') || url.includes('127.0.0.1') || 
                      url.includes('192.168.') || url.includes('10.') ||
                      url.match(/172\.(1[6-9]|2[0-9]|3[0-1])\./)) {
                    return Promise.reject('不允许访问内网地址');
                  }
                }
                return Promise.resolve();
              }
            }
          ]}
          extra="输入要采集数据的网页完整 URL"
        >
          <Input
            placeholder="https://example.com/page"
            size="large"
            prefix={<GlobalOutlined />}
          />
        </Form.Item>

        <Form.Item
          name={['config', 'selectorType']}
          label="选择器类型"
          initialValue="css"
          rules={[{ required: true, message: '请选择选择器类型' }]}
        >
          <Radio.Group 
            onChange={(e) => setSelectorType(e.target.value)} 
            size="large"
          >
            <Radio.Button value="css">
              <CodeOutlined /> CSS 选择器
            </Radio.Button>
            <Radio.Button value="xpath">
              <FilterOutlined /> XPath
            </Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          name={['config', 'selector']}
          label={selectorType === 'css' ? 'CSS 选择器' : 'XPath 表达式'}
          rules={[{ required: true, message: '请输入选择器表达式' }]}
          extra={
            selectorType === 'css' 
              ? '例如：.count, #total, div.stats span.number'
              : '例如：//div[@class="count"]/text(), //span[@id="total"]'
          }
        >
          <Input
            placeholder={
              selectorType === 'css' 
                ? '.count' 
                : '//div[@class="count"]/text()'
            }
            size="large"
            prefix={<CodeOutlined />}
          />
        </Form.Item>

        <Form.Item
          name={['config', 'textProcessing']}
          label="文本处理方式"
          initialValue="number"
          rules={[{ required: true, message: '请选择文本处理方式' }]}
          extra="选择如何处理提取到的文本内容"
        >
          <Select 
            size="large" 
            onChange={(value) => setTextProcessing(value)}
          >
            <Option value="raw">原始文本 - 保留原始内容</Option>
            <Option value="trim">去除空白 - 去除首尾空格和换行</Option>
            <Option value="number">提取数字 - 自动提取数值（支持千分位）</Option>
            <Option value="regex">正则提取 - 使用正则表达式提取</Option>
          </Select>
        </Form.Item>

        {textProcessing === 'regex' && (
          <Form.Item
            name={['config', 'regexPattern']}
            label="正则表达式"
            rules={[{ required: true, message: '请输入正则表达式' }]}
            extra="使用括号 () 捕获需要的内容，例如：(\d+)"
          >
            <Input
              placeholder="(\d+)"
              size="large"
            />
          </Form.Item>
        )}

        <Form.Item
          name={['config', 'timeout']}
          label="请求超时时间"
          initialValue={30}
          extra="网页请求的超时时间（秒）"
        >
          <InputNumber
            min={5}
            max={120}
            size="large"
            addonAfter="秒"
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item
          name={['config', 'pullInterval']}
          label="采集频率"
          rules={[{ required: true, message: '请设置采集频率' }]}
          extra="数据采集的时间间隔，最低 1 分钟"
        >
          <DurationInput
            placeholder="请输入采集频率"
            size="large"
          />
        </Form.Item>

        <Form.Item
          name={['config', 'userAgent']}
          label="User-Agent (可选)"
          extra="自定义请求的 User-Agent，留空使用默认值"
        >
          <Input
            placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) ..."
            size="large"
          />
        </Form.Item>
      </Card>

      {/* 在线调试面板 */}
      <ScraperDebugPanel getConfig={getCurrentConfig} />
    </div>
  );
};

export default HtmlScraperConfig;
