import React from 'react';
import { Tag } from 'antd';
import './HttpMethodTag.css';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

// HTTP 方法颜色映射
export const HTTP_METHOD_COLORS: Record<HttpMethod, string> = {
  GET: '#52c41a',     // 绿色
  POST: '#1890ff',    // 蓝色
  PUT: '#faad14',     // 橙色
  DELETE: '#ff4d4f',  // 红色
  PATCH: '#722ed1',   // 紫色
  HEAD: '#13c2c2',    // 青色
  OPTIONS: '#eb2f96', // 粉色
};

export interface HttpMethodTagProps {
  method: HttpMethod | string;
  size?: 'small' | 'default' | 'large';
}

const HttpMethodTag: React.FC<HttpMethodTagProps> = ({
  method,
  size = 'default',
}) => {
  const upperMethod = method.toUpperCase() as HttpMethod;
  const color = HTTP_METHOD_COLORS[upperMethod] || 'default';
  
  return (
    <Tag 
      color={color} 
      className={`http-method-tag http-method-tag-${size}`}
    >
      {upperMethod}
    </Tag>
  );
};

export default HttpMethodTag;
