import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Space,
  Breadcrumb
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  HomeOutlined
} from '@ant-design/icons';
import './ProductCreate.css';

const { Title } = Typography;
const { TextArea } = Input;

const ProductCreate: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);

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

      const response = await fetch('http://localhost:58306/api/products', {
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
        <Breadcrumb className="breadcrumb">
          <Breadcrumb.Item>
            <HomeOutlined />
            <span onClick={() => navigate('/dashboard')} className="breadcrumb-link">
              首页
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <span onClick={() => navigate('/products')} className="breadcrumb-link">
              产品管理
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <PlusOutlined />
            创建产品
          </Breadcrumb.Item>
        </Breadcrumb>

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
            label="产品描述"
            rules={[
              { required: true, message: '请输入产品描述' },
              { min: 10, message: '产品描述至少10个字符' },
              { max: 1000, message: '产品描述不能超过1000个字符' }
            ]}
          >
            <TextArea
              rows={6}
              placeholder="详细描述您的产品..."
              showCount
              maxLength={1000}
            />
          </Form.Item>

          <Form.Item
            name="homepageUrl"
            label="产品首页 (可选)"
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
            />
          </Form.Item>

          <Form.Item
            name="githubRepo"
            label="GitHub 仓库 (可选)"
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
