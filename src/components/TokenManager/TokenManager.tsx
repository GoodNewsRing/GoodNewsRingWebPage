import React, { useState } from 'react';
import { Card, Input, Button, Space, Alert, Modal, message, Tooltip } from 'antd';
import {
  KeyOutlined,
  CopyOutlined,
  ReloadOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './TokenManager.css';

export interface TokenManagerProps {
  token: string;
  onRegenerate: () => Promise<void>;
  loading?: boolean;
}

const TokenManager: React.FC<TokenManagerProps> = ({
  token,
  onRegenerate,
  loading = false,
}) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  // 生成掩码 Token
  const getMaskedToken = (token: string): string => {
    if (!token) return '';
    if (token.length <= 8) return '••••••••';
    return token.substring(0, 4) + '••••••••••••••••' + token.substring(token.length - 4);
  };

  // 切换显示/隐藏
  const toggleVisibility = () => {
    setVisible(!visible);
  };

  // 复制到剪贴板
  const copyToClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(token);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = token;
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

  // 重新生成 Token
  const handleRegenerate = () => {
    Modal.confirm({
      title: t('apiDocs.regenerateTokenTitle', '确认重新生成API Token？'),
      content: (
        <div>
          <p>{t('apiDocs.regenerateTokenWarning1', '重新生成后，旧的API Token将立即失效。')}</p>
          <p style={{ color: '#ff4d4f', marginTop: '8px' }}>
            <strong>⚠️ {t('common.warning', '警告')}：</strong>
            {t('apiDocs.regenerateTokenWarning2', '所有使用旧Token的应用程序将无法继续访问API，请确保及时更新。')}
          </p>
        </div>
      ),
      okText: t('apiDocs.confirmRegenerate', '确认生成'),
      cancelText: t('common.cancel', '取消'),
      okType: 'danger',
      async onOk() {
        setRegenerating(true);
        try {
          await onRegenerate();
          message.success(t('apiDocs.tokenRegenerated', 'API Token已重新生成'));
        } catch (error) {
          message.error(t('apiDocs.regenerateFailed', '重新生成API Token失败'));
        } finally {
          setRegenerating(false);
        }
      },
    });
  };

  return (
    <Card
      title={
        <Space>
          <KeyOutlined />
          {t('apiDocs.tokenManagement', 'API Token管理')}
        </Space>
      }
      className="token-manager-card"
    >
      <Alert
        message={t('apiDocs.tokenSecurityTitle', 'API Token用于身份验证')}
        description={t('apiDocs.tokenSecurityDesc', '请妥善保管您的API Token，不要在公开场所泄露。如果Token泄露，请立即重新生成。')}
        type="warning"
        showIcon
        className="token-manager-alert"
      />

      <div className="token-manager-content">
        <div className="token-display-section">
          <label className="token-label">
            {t('apiDocs.yourToken', '您的API Token')}:
          </label>
          <div className="token-input-group">
            <Input
              value={visible ? token : getMaskedToken(token)}
              readOnly
              className="token-input"
              placeholder="API Token"
            />
            <Tooltip title={visible ? t('common.hide', '隐藏') : t('common.show', '显示')}>
              <Button
                icon={visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                onClick={toggleVisibility}
                className="token-action-btn"
              />
            </Tooltip>
            <Tooltip title={copied ? t('common.copied', '已复制') : t('common.copy', '复制')}>
              <Button
                icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                onClick={copyToClipboard}
                className={`token-action-btn ${copied ? 'copied' : ''}`}
              />
            </Tooltip>
          </div>
        </div>

        <div className="token-actions-section">
          <Button
            type="primary"
            danger
            icon={<ReloadOutlined />}
            onClick={handleRegenerate}
            loading={loading || regenerating}
          >
            {t('apiDocs.regenerateToken', '重新生成Token')}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default TokenManager;
