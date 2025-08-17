import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL, API_BASE_URL } from '../config/api';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Space
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined
} from '@ant-design/icons';
import UrlValidator from '../components/UrlValidator';
import './ProductCreate.css';

const { Title } = Typography;
const { TextArea } = Input;

const ProductCreate: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const [homepageUrl, setHomepageUrl] = useState<string>('');

  // 创建产品
  const handleCreateProduct = async (values: any) => {
    try {
      setCreating(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: values.name,
          description: values.description,
          homepage_url: values.homepageUrl || '',
          github_repo: values.githubRepo || '',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        message.success('产品创建成功！');
        // 跳转到产品详情页面
        navigate(`/products/${data.product.id}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '创建产品失败，请重试');
      }
    } catch (error) {
      console.error('创建产品失败:', error);
      message.error('创建产品失败，请重试');
    } finally {
      setCreating(false);
    }
  };

  // 返回产品列表
  const handleBack = () => {
    navigate('/products');
  };

  return (
    <div className="product-create">
      <div className="product-create-header">
        <div className="header-actions">
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleBack}
            >
              返回
            </Button>
          </Space>
        </div>
      </div>

      <Card className="create-form-card">
        <Title level={3} className="form-title">
          <PlusOutlined /> 创建新产品
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateProduct}
          className="product-create-form"
        >
          <Form.Item
            name="name"
            label="产品名称"
            rules={[
              { required: true, message: '请输入产品名称' },
              { min: 2, message: '产品名称至少2个字符' },
              { max: 100, message: '产品名称不能超过100个字符' }
            ]}
          >
            <Input 
              placeholder="输入产品名称" 
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label="产品描述 (可选)"
          >
            <TextArea
              rows={6}
              placeholder="详细描述您的产品..."
            />
          </Form.Item>

          <Form.Item
            name="homepageUrl"
            label={
              <div style={{ display: 'flex', alignItems: 'center' }}>
                产品首页 (可选)
                <UrlValidator url={homepageUrl} />
              </div>
            }
            rules={[
              {
                type: 'url',
                message: '请输入有效的网址'
              }
            ]}
          >
            <Input
              placeholder="https://example.com"
              size="large"
              onChange={(e) => setHomepageUrl(e.target.value)}
            />
          </Form.Item>

          <Form.Item
            name="githubRepo"
            label="GitHub 仓库 (可选)"
            tooltip="配置GitHub仓库后，系统将自动创建Stars、Forks、Issues、Pull Requests等监控指标，每5分钟更新一次"
            rules={[
              {
                pattern: /^https:\/\/github\.com\/[\w\-\.]+\/[\w\-\.]+$/,
                message: '请输入有效的GitHub仓库地址'
              }
            ]}
          >
            <Input
              placeholder="https://github.com/username/repo"
              size="large"
              suffix={
                <span style={{ color: '#999', fontSize: '12px' }}>
                  自动创建监控指标
                </span>
              }
            />
          </Form.Item>

          <Form.Item className="form-actions">
            <Space size="middle">
              <Button 
                size="large" 
                onClick={handleBack}
              >
                取消
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={creating}
                icon={<PlusOutlined />}
                size="large"
              >
                创建产品
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default ProductCreate;
