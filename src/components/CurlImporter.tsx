import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
const parseCurl = (curlCommand: string, t: (key: string) => string): CurlData | null => {
  try {
    // 清理命令，移除多余的空格和换行
    const cleanCommand = curlCommand.trim().replace(/\\\s*\n\s*/g, ' ');
    
    // 提取URL
    const urlMatch = cleanCommand.match(/curl\s+(?:-[^\s]+\s+)*['"]?([^'"\s]+)['"]?/);
    if (!urlMatch) {
      throw new Error(t('curlImporter.parseError'));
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
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [curlCommand, setCurlCommand] = useState('');
  const [loading, setLoading] = useState(false);

  const handleImport = () => {
    if (!curlCommand.trim()) {
      message.warning(t('curlImporter.emptyWarning'));
      return;
    }

    setLoading(true);
    
    try {
      const parsedData = parseCurl(curlCommand, t);
      if (!parsedData) {
        message.error(t('curlImporter.formatError'));
        return;
      }

      onImport(parsedData);
      message.success(t('curlImporter.importSuccess'));
      setVisible(false);
      setCurlCommand('');
    } catch (error) {
      console.error('导入curl命令失败:', error);
      message.error(t('curlImporter.importFailed'));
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
        {t('curlImporter.buttonText')}
      </Button>

      <Modal
        title={
          <Space>
            <ImportOutlined />
            {t('curlImporter.modalTitle')}
          </Space>
        }
        open={visible}
        onOk={handleImport}
        onCancel={handleCancel}
        confirmLoading={loading}
        width={700}
        okText={t('curlImporter.import')}
        cancelText={t('curlImporter.cancel')}
        className="curl-import-modal"
      >
        <div className="curl-import-content">
          <Alert
            message={t('curlImporter.supportedFormat')}
            description={
              <div>
                <Paragraph>
                  {t('curlImporter.description')}
                </Paragraph>
                <Text strong>{t('curlImporter.exampleFormat')}</Text>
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
            <Text strong>{t('curlImporter.inputLabel')}</Text>
            <TextArea
              value={curlCommand}
              onChange={(e) => setCurlCommand(e.target.value)}
              placeholder={t('curlImporter.placeholder')}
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
