import React from 'react';
import { Button, Space, Typography } from 'antd';
import { EyeOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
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
  return (
    <div className="preview-bar">
      <div className="preview-bar-content">
        <Space>
          <EyeOutlined className="preview-icon" />
          <Text className="preview-text">
            正在预览主题：<strong>{themeName}</strong>
          </Text>
        </Space>
        
        <Space>
          <Button
            type="primary"
            icon={<CheckOutlined />}
            onClick={onConfirm}
            className="confirm-btn"
          >
            应用主题
          </Button>
          <Button
            icon={<CloseOutlined />}
            onClick={onCancel}
            className="cancel-btn"
          >
            取消
          </Button>
        </Space>
      </div>
    </div>
  );
};

export default PreviewBar;
