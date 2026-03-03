import React, { useState, useEffect } from 'react';
import { Input, Button, Space, Card, Typography } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './KeyValueEditor.css';

const { Text } = Typography;

interface KeyValuePair {
  key: string;
  value: string;
  id: string;
}

interface KeyValueEditorProps {
  value?: Record<string, string>;
  onChange?: (value: Record<string, string>) => void;
  placeholder?: {
    key?: string;
    value?: string;
  };
  title?: string;
  description?: string;
  size?: 'small' | 'middle' | 'large';
}

const KeyValueEditor: React.FC<KeyValueEditorProps> = ({
  value = {},
  onChange,
  placeholder = { key: 'Key', value: 'Value' },
  title = 'Key-Value Pairs',
  description,
  size = 'large'
}) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [pairs, setPairs] = useState<KeyValuePair[]>([]);

  // 初始化键值对
  useEffect(() => {
    if (value && Object.keys(value).length > 0) {
      const initialPairs = Object.entries(value).map(([key, val], index) => ({
        key,
        value: val,
        id: `pair-${index}-${Date.now()}`
      }));
      setPairs(initialPairs);
    } else if (pairs.length === 0) {
      // 只有在pairs为空时才添加默认键值对
      setPairs([{
        key: '',
        value: '',
        id: `pair-0-${Date.now()}`
      }]);
    }
  }, []);

  // 更新父组件的值
  const updateValue = (newPairs: KeyValuePair[]) => {
    const result: Record<string, string> = {};
    newPairs.forEach(pair => {
      if (pair.key.trim() && pair.value.trim()) {
        result[pair.key.trim()] = pair.value.trim();
      }
    });
    onChange?.(result);
  };

  // 添加新的键值对
  const addPair = () => {
    const newPair: KeyValuePair = {
      key: '',
      value: '',
      id: `pair-${pairs.length}-${Date.now()}`
    };
    const newPairs = [...pairs, newPair];
    setPairs(newPairs);
  };

  // 删除键值对
  const removePair = (id: string) => {
    const newPairs = pairs.filter(pair => pair.id !== id);
    // 确保至少有一个键值对
    if (newPairs.length === 0) {
      newPairs.push({
        key: '',
        value: '',
        id: `pair-0-${Date.now()}`
      });
    }
    setPairs(newPairs);
    updateValue(newPairs);
  };

  // 更新键值对
  const updatePair = (id: string, field: 'key' | 'value', newValue: string) => {
    const newPairs = pairs.map(pair => 
      pair.id === id ? { ...pair, [field]: newValue } : pair
    );
    setPairs(newPairs);
    updateValue(newPairs);
  };

  return (
    <div className="key-value-editor">
      {title && (
        <div className="key-value-editor-header">
          <Text strong>{title}</Text>
          {description && (
            <Text type="secondary" className="key-value-editor-description">
              {description}
            </Text>
          )}
        </div>
      )}
      
      <div className="key-value-editor-content">
        {pairs.map((pair) => (
          <Card 
            key={pair.id} 
            size="small" 
            className="key-value-pair-card"
            bodyStyle={{ padding: '12px' }}
          >
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder={placeholder.key}
                value={pair.key}
                onChange={(e) => updatePair(pair.id, 'key', e.target.value)}
                size={size}
                style={{ width: '40%' }}
                className="key-input"
              />
              <Input
                placeholder={placeholder.value}
                value={pair.value}
                onChange={(e) => updatePair(pair.id, 'value', e.target.value)}
                size={size}
                style={{ width: '50%' }}
                className="value-input"
              />
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => removePair(pair.id)}
                disabled={pairs.length === 1}
                size={size}
                style={{ width: '10%' }}
                className="delete-button"
              />
            </Space.Compact>
          </Card>
        ))}
        
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          onClick={addPair}
          block
          size={size}
          className="add-pair-button"
        >
          {l('添加键值对', 'Add Key-Value Pair')}
        </Button>
      </div>
    </div>
  );
};

export default KeyValueEditor;
