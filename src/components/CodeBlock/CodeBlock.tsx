import React, { useEffect, useRef, useState } from 'react';
import { Button, message, Tooltip } from 'antd';
import { CopyOutlined, CheckOutlined } from '@ant-design/icons';
import Prism from 'prismjs';
import 'prismjs/themes/prism-tomorrow.css';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import { useTranslation } from 'react-i18next';
import './CodeBlock.css';

export type CodeLanguage = 'javascript' | 'typescript' | 'python' | 'go' | 'bash' | 'json' | 'text';

export interface CodeBlockProps {
  code: string;
  language: CodeLanguage;
  showLineNumbers?: boolean;
  title?: string;
  highlightLines?: number[];
}

const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  go: 'Go',
  bash: 'Bash',
  json: 'JSON',
  text: 'Text',
};

const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  showLineNumbers = true,
  title,
  highlightLines = [],
}) => {
  const { t } = useTranslation();
  const codeRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (codeRef.current) {
      Prism.highlightElement(codeRef.current);
    }
  }, [code, language]);

  const copyToClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        // 降级方案：使用 execCommand
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      message.success(t('common.copied', '已复制到剪贴板'));
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      message.error(t('common.copyFailed', '复制失败，请手动复制'));
    }
  };

  const lines = code.split('\n');
  const prismLanguage = language === 'text' ? 'plaintext' : language;

  return (
    <div className="code-block-container">
      <div className="code-block-header">
        {title && <span className="code-block-title">{title}</span>}
        <span className="code-block-language">{LANGUAGE_LABELS[language]}</span>
        <Tooltip title={copied ? t('common.copied', '已复制') : t('common.copy', '复制')}>
          <Button
            type="text"
            size="small"
            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
            onClick={copyToClipboard}
            className={`code-block-copy-btn ${copied ? 'copied' : ''}`}
          />
        </Tooltip>
      </div>
      <div className="code-block-content">
        {showLineNumbers && (
          <div className="code-block-line-numbers">
            {lines.map((_, index) => (
              <span
                key={index}
                className={`line-number ${highlightLines.includes(index + 1) ? 'highlighted' : ''}`}
              >
                {index + 1}
              </span>
            ))}
          </div>
        )}
        <pre className={`code-block-pre ${showLineNumbers ? 'with-line-numbers' : ''}`}>
          <code ref={codeRef} className={`language-${prismLanguage}`}>
            {code}
          </code>
        </pre>
      </div>
    </div>
  );
};

export default CodeBlock;
