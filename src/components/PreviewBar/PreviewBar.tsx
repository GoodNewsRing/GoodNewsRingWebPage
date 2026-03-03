import React from 'react';
import { Button, Space, Typography } from 'antd';
import { EyeOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './PreviewBar.css';

const { Text } = Typography;

interface PreviewBarProps {
  themeName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const PreviewBar: React.FC<PreviewBarProps> = ({
  themeName,
  onConfirm,
  onCancel
}) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  return (
    <div className="preview-bar">
      <div className="preview-bar-content">
        <Space>
          <EyeOutlined className="preview-icon" />
          <Text className="preview-text">
            {l('正在预览主题：', 'Previewing theme: ')}<strong>{themeName}</strong>
          </Text>
        </Space>
        
        <Space>
          <Button
            type="primary"
            icon={<CheckOutlined />}
            onClick={onConfirm}
            className="confirm-btn"
          >
            {l('应用主题', 'Apply Theme')}
          </Button>
          <Button
            icon={<CloseOutlined />}
            onClick={onCancel}
            className="cancel-btn"
          >
            {l('取消', 'Cancel')}
          </Button>
        </Space>
      </div>
    </div>
  );
};

export default PreviewBar;
