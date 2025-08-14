import React, { useState } from 'react';
import { Input, Button, Modal, message, Space, Typography, Alert } from 'antd';
import { ImportOutlined, InfoCircleOutlined } from '@ant-design/icons';
import './CurlImporter.css';

const { TextArea } = Input;
const { Text, Paragraph } = Typography;

interface CurlData {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

interface CurlImporterProps {
  onImport: (data: CurlData) => void;
  size?: 'small' | 'middle' | 'large';
}

// 解析curl命令
const parseCurl = (curlCommand: string): CurlData | null => {
  try {
    // 清理命令，移除多余的空格和换行
    const cleanCommand = curlCommand.trim().replace(/\\\s*\n\s*/g, ' ');
    
    // 提取URL
    const urlMatch = cleanCommand.match(/curl\s+(?:-[^\s]+\s+)*['"]?([^'"\s]+)['"]?/);
    if (!urlMatch) {
      throw new Error('无法找到URL');
    }
    const url = urlMatch[1];

    // 提取HTTP方法
    const methodMatch = cleanCommand.match(/-X\s+([A-Z]+)/i);
    const method = methodMatch ? methodMatch[1].toUpperCase() : 'GET';

    // 提取请求头
    const headers: Record<string, string> = {};
    const headerMatches = cleanCommand.matchAll(/-H\s+['"]([^'"]+)['"]/g);
    for (const match of headerMatches) {
      const headerLine = match[1];
      const colonIndex = headerLine.indexOf(':');
      if (colonIndex > 0) {
        const key = headerLine.substring(0, colonIndex).trim();
        const value = headerLine.substring(colonIndex + 1).trim();
        headers[key] = value;
      }
    }

    // 提取请求体
    let body: string | undefined;
    const bodyMatch = cleanCommand.match(/-d\s+['"]([^'"]*)['"]/);
    if (bodyMatch) {
      body = bodyMatch[1];
    }

    return {
      url,
      method,
      headers,
      body
    };
  } catch (error) {
    console.error('解析curl命令失败:', error);
    return null;
  }
};

const CurlImporter: React.FC<CurlImporterProps> = ({
  onImport,
  size = 'large'
}) => {
  const [visible, setVisible] = useState(false);
  const [curlCommand, setCurlCommand] = useState('');
  const [loading, setLoading] = useState(false);

  const handleImport = () => {
    if (!curlCommand.trim()) {
      message.warning('请输入curl命令');
      return;
    }

    setLoading(true);
    
    try {
      const parsedData = parseCurl(curlCommand);
      if (!parsedData) {
        message.error('curl命令格式不正确，请检查后重试');
        return;
      }

      onImport(parsedData);
      message.success('curl命令导入成功！');
      setVisible(false);
      setCurlCommand('');
    } catch (error) {
      console.error('导入curl命令失败:', error);
      message.error('导入失败，请检查curl命令格式');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setVisible(false);
    setCurlCommand('');
  };

  const exampleCurl = `curl -X POST 'https://api.example.com/data' \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer your-token' \\
  -d '{"key": "value"}'`;

  return (
    <>
      <Button
        icon={<ImportOutlined />}
        onClick={() => setVisible(true)}
        size={size}
        className="curl-import-button"
      >
        导入curl
      </Button>

      <Modal
        title={
          <Space>
            <ImportOutlined />
            导入curl命令
          </Space>
        }
        open={visible}
        onOk={handleImport}
        onCancel={handleCancel}
        confirmLoading={loading}
        width={700}
        okText="导入"
        cancelText="取消"
        className="curl-import-modal"
      >
        <div className="curl-import-content">
          <Alert
            message="支持的curl格式"
            description={
              <div>
                <Paragraph>
                  支持解析curl命令中的URL、HTTP方法、请求头和请求体。
                  导入后会自动填充到相应的表单字段中。
                </Paragraph>
                <Text strong>示例格式：</Text>
                <pre className="curl-example">
                  {exampleCurl}
                </pre>
              </div>
            }
            type="info"
            icon={<InfoCircleOutlined />}
            style={{ marginBottom: 16 }}
          />

          <div className="curl-input-section">
            <Text strong>请输入curl命令：</Text>
            <TextArea
              value={curlCommand}
              onChange={(e) => setCurlCommand(e.target.value)}
              placeholder="粘贴您的curl命令..."
              rows={8}
              style={{ marginTop: 8 }}
              className="curl-textarea"
            />
          </div>
        </div>
      </Modal>
    </>
  );
};

export default CurlImporter;
