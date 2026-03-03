import React, { useState } from 'react';
import { Form, Input, Select, Radio, Typography, Card, InputNumber, Alert } from 'antd';
import { GlobalOutlined, CodeOutlined, FilterOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import DurationInput from './DurationInput';
import ScraperDebugPanel from './ScraperDebugPanel';
import './HtmlScraperConfig.css';

const { Text } = Typography;
const { Option } = Select;

interface HtmlScraperConfigProps {
  onConfigChange?: (config: any) => void;
}

const HtmlScraperConfig: React.FC<HtmlScraperConfigProps> = ({ onConfigChange: _onConfigChange }) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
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
        <Text strong>{l('HTML 页面采集配置', 'HTML Scraper Configuration')}</Text>
      </div>

      <Alert
        message={l('安全提示', 'Security Notice')}
        description={l('系统会自动检查目标 URL 的安全性，禁止访问内网地址和私有 IP。', 'The system checks URL safety automatically and blocks intranet/private IP targets.')}
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Card className="scraper-config-card">
        <Form.Item
          name={['config', 'scraperUrl']}
          label={l('目标网页 URL', 'Target URL')}
          rules={[
            { required: true, message: l('请输入目标网页 URL', 'Please enter target URL') },
            { type: 'url', message: l('请输入有效的 URL 地址', 'Please enter a valid URL') },
            {
              validator: (_, value) => {
                if (value) {
                  const url = value.toLowerCase();
                  if (url.includes('localhost') || url.includes('127.0.0.1') || 
                      url.includes('192.168.') || url.includes('10.') ||
                      url.match(/172\.(1[6-9]|2[0-9]|3[0-1])\./)) {
                    return Promise.reject(l('不允许访问内网地址', 'Intranet/private addresses are not allowed'));
                  }
                }
                return Promise.resolve();
              }
            }
          ]}
          extra={l('输入要采集数据的网页完整 URL', 'Enter the full webpage URL to scrape')}
        >
          <Input
            placeholder="https://example.com/page"
            size="large"
            prefix={<GlobalOutlined />}
          />
        </Form.Item>

        <Form.Item
          name={['config', 'selectorType']}
          label={l('选择器类型', 'Selector Type')}
          initialValue="css"
          rules={[{ required: true, message: l('请选择选择器类型', 'Please select selector type') }]}
        >
          <Radio.Group 
            onChange={(e) => setSelectorType(e.target.value)} 
            size="large"
          >
            <Radio.Button value="css">
              <CodeOutlined /> {l('CSS 选择器', 'CSS Selector')}
            </Radio.Button>
            <Radio.Button value="xpath">
              <FilterOutlined /> XPath
            </Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          name={['config', 'selector']}
          label={selectorType === 'css' ? l('CSS 选择器', 'CSS Selector') : l('XPath 表达式', 'XPath Expression')}
          rules={[{ required: true, message: l('请输入选择器表达式', 'Please enter selector expression') }]}
          extra={
            selectorType === 'css' 
              ? l('例如：.count, #total, div.stats span.number', 'e.g. .count, #total, div.stats span.number')
              : l('例如：//div[@class="count"]/text(), //span[@id="total"]', 'e.g. //div[@class="count"]/text(), //span[@id="total"]')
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
          label={l('文本处理方式', 'Text Processing')}
          initialValue="number"
          rules={[{ required: true, message: l('请选择文本处理方式', 'Please select text processing mode') }]}
          extra={l('选择如何处理提取到的文本内容', 'Choose how to process extracted text')}
        >
          <Select 
            size="large" 
            onChange={(value) => setTextProcessing(value)}
          >
            <Option value="raw">{l('原始文本 - 保留原始内容', 'Raw text - keep original content')}</Option>
            <Option value="trim">{l('去除空白 - 去除首尾空格和换行', 'Trim - remove leading/trailing spaces and newlines')}</Option>
            <Option value="number">{l('提取数字 - 自动提取数值（支持千分位）', 'Extract number - auto parse numeric value (supports commas)')}</Option>
            <Option value="regex">{l('正则提取 - 使用正则表达式提取', 'Regex extract - use regular expression')}</Option>
          </Select>
        </Form.Item>

        {textProcessing === 'regex' && (
          <Form.Item
            name={['config', 'regexPattern']}
            label={l('正则表达式', 'Regular Expression')}
            rules={[{ required: true, message: l('请输入正则表达式', 'Please enter regex pattern') }]}
            extra={l('使用括号 () 捕获需要的内容，例如：(\\d+)', 'Use parentheses () to capture content, e.g. (\\d+)')}
          >
            <Input
              placeholder="(\d+)"
              size="large"
            />
          </Form.Item>
        )}

        <Form.Item
          name={['config', 'timeout']}
          label={l('请求超时时间', 'Request Timeout')}
          initialValue={30}
          extra={l('网页请求的超时时间（秒）', 'Timeout for webpage request (seconds)')}
        >
          <InputNumber
            min={5}
            max={120}
            size="large"
            addonAfter={l('秒', 's')}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item
          name={['config', 'pullInterval']}
          label={l('采集频率', 'Collection Interval')}
          rules={[{ required: true, message: l('请设置采集频率', 'Please set collection interval') }]}
          extra={l('数据采集的时间间隔，最低 1 分钟', 'Time interval between collections, minimum 1 minute')}
        >
          <DurationInput
            placeholder={l('请输入采集频率', 'Please enter collection interval')}
            size="large"
          />
        </Form.Item>

        <Form.Item
          name={['config', 'userAgent']}
          label={l('User-Agent (可选)', 'User-Agent (optional)')}
          extra={l('自定义请求的 User-Agent，留空使用默认值', 'Custom request User-Agent, leave empty to use default')}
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
