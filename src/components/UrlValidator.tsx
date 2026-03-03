import React, { useState, useEffect } from 'react';
import { CheckCircleOutlined, CloseCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';
import './UrlValidator.css';

interface UrlValidatorProps {
  url: string;
  onValidationChange?: (isValid: boolean) => void;
}

type ValidationStatus = 'idle' | 'loading' | 'success' | 'error';

const UrlValidator: React.FC<UrlValidatorProps> = ({ url, onValidationChange }) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [status, setStatus] = useState<ValidationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (!url || !url.trim()) {
      setStatus('idle');
      setErrorMessage('');
      onValidationChange?.(true); // 空URL视为有效
      return;
    }

    // 基本URL格式验证
    try {
      new URL(url);
    } catch {
      setStatus('error');
      setErrorMessage(l('URL格式不正确', 'Invalid URL format'));
      onValidationChange?.(false);
      return;
    }

    // 防抖处理，避免频繁请求
    const timeoutId = setTimeout(() => {
      validateUrl(url);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [url, onValidationChange]);

  const validateUrl = async (urlToValidate: string) => {
    setStatus('loading');
    setErrorMessage('');

    try {
      // 使用fetch进行URL验证，设置较短的超时时间
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5秒超时

      await fetch(urlToValidate, {
        method: 'HEAD',
        mode: 'no-cors', // 避免CORS问题
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      setStatus('success');
      onValidationChange?.(true);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        setStatus('error');
        setErrorMessage(l('请求超时，URL可能无法访问', 'Request timeout, URL may be unreachable'));
      } else {
        setStatus('error');
        setErrorMessage(l('URL无法访问或不存在', 'URL is unreachable or does not exist'));
      }
      onValidationChange?.(false);
    }
  };



  const renderIcon = () => {
    switch (status) {
      case 'loading':
        return (
          <Tooltip title={l('正在验证URL...', 'Validating URL...')}>
            <LoadingOutlined className="url-validator-icon loading" />
          </Tooltip>
        );
      case 'success':
        return (
          <Tooltip title={l('URL可以正常访问', 'URL is reachable')}>
            <CheckCircleOutlined className="url-validator-icon success" />
          </Tooltip>
        );
      case 'error':
        return (
          <Tooltip title={errorMessage || l('URL验证失败', 'URL validation failed')}>
            <CloseCircleOutlined className="url-validator-icon error" />
          </Tooltip>
        );
      default:
        return null;
    }
  };

  if (status === 'idle') {
    return null;
  }

  return (
    <div className="url-validator">
      {renderIcon()}
    </div>
  );
};

export default UrlValidator;
