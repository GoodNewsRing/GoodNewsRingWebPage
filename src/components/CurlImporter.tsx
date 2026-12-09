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

// 把 curl 命令拆成 token，正确处理单引号、双引号和行尾续行符。
// 直接用正则匹配空格分隔会踩两个坑：`-X POST` 的值被当成 URL；
// `-d '{"k":"v"}'` 这类「单引号里带双引号」的请求体被截断成 `{`。
const tokenizeCurl = (command: string): string[] => {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '\\' && quote === '"') {
        // 双引号内允许转义，保留转义字符本身，交给下游处理。
        current += ch + (command[++i] ?? '');
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '\\') {
      // 续行符后面的换行直接吃掉；其它转义原样保留。
      const next = command[++i];
      if (next !== '\n') current += ch + (next ?? '');
    } else if (ch === '\n' || ch === '\r' || ch === '\t' || ch === ' ') {
      if (current) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
};

// 这些选项后面紧跟一个值，值不能当成 URL。
const VALUE_OPTIONS = new Set([
  '-X', '--request', '-H', '--header', '-d', '--data', '--data-raw', '--data-binary',
  '-u', '--user', '-A', '--user-agent', '-e', '--referer', '-o', '--output',
  '-F', '--form', '-T', '--upload-file', '-b', '--cookie', '-c', '--cookie-jar',
  '--url', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '--resolve',
]);

// 解析curl命令
const parseCurl = (curlCommand: string, t: (key: string) => string): CurlData | null => {
  try {
    const tokens = tokenizeCurl(curlCommand.trim());
    // 第一条必须确实是 curl（允许 /usr/bin/curl 这种带路径的写法）。
    if (!tokens[0] || !tokens[0].toLowerCase().includes('curl')) {
      throw new Error(t('curlImporter.parseError'));
    }

    // 找位置参数：跳过选项和它的取值。`-s` 这类没有取值的开关只跳自己。
    let url = '';
    for (let i = 1; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.startsWith('--url=')) {
        url = token.slice('--url='.length);
        break;
      }
      if (token.startsWith('-')) {
        if (VALUE_OPTIONS.has(token)) i++;
        continue;
      }
      url = token;
      break;
    }
    if (!url) {
      throw new Error(t('curlImporter.parseError'));
    }

    // 选项取值：取 token 后一个位置。
    const valueOf = (...names: string[]): string | undefined => {
      for (let i = 1; i < tokens.length - 1; i++) {
        if (names.includes(tokens[i])) return tokens[i + 1];
      }
      return undefined;
    };

    const method = (valueOf('-X', '--request') ?? 'GET').toUpperCase();

    const headers: Record<string, string> = {};
    for (let i = 1; i < tokens.length - 1; i++) {
      if (tokens[i] !== '-H' && tokens[i] !== '--header') continue;
      const headerLine = tokens[i + 1];
      const colonIndex = headerLine.indexOf(':');
      if (colonIndex > 0) {
        headers[headerLine.substring(0, colonIndex).trim()] = headerLine
          .substring(colonIndex + 1)
          .trim();
      }
    }

    const body = valueOf('-d', '--data', '--data-raw', '--data-binary');

    return { url, method, headers, body };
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
