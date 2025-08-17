import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_URL, API_BASE_URL } from '../config/api';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Spin,
  Space
} from 'antd';
import {
  ArrowLeftOutlined,
  SaveOutlined
} from '@ant-design/icons';
import UrlValidator from '../components/UrlValidator';
import './ProductEdit.css';

const { Title } = Typography;
const { TextArea } = Input;

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo: string;
  owner_id: number;
  created_at: string;
  updated_at: string;
}

const ProductEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [homepageUrl, setHomepageUrl] = useState<string>('');

  // 获取产品详情
  const fetchProductDetail = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
        // 设置表单初始值
        const initialHomepageUrl = data.product.homepage_url || '';
        setHomepageUrl(initialHomepageUrl);
        form.setFieldsValue({
          name: data.product.name,
          description: data.product.description,
          homepageUrl: initialHomepageUrl,
          githubRepo: data.product.github_repo || '',
        });
      } else if (response.status === 404) {
        message.error('产品不存在');
        navigate('/products');
      } else if (response.status === 403) {
        message.error('您没有权限编辑此产品');
        navigate('/products');
      } else {
        message.error('获取产品详情失败');
      }
    } catch (error) {
      console.error('获取产品详情失败:', error);
      message.error('获取产品详情失败');
    } finally {
      setLoading(false);
    }
  };

  // 更新产品
  const handleUpdateProduct = async (values: any) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        method: 'PUT',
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
        message.success('产品更新成功！');
        navigate(`/products/${id}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '更新产品失败，请重试');
      }
    } catch (error) {
      console.error('更新产品失败:', error);
      message.error('更新产品失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProductDetail();
    }
  }, [id]);

  // 返回产品详情
  const handleBack = () => {
    navigate(`/products/${id}`);
  };

  if (loading) {
    return (
      <div className="product-edit-loading">
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-edit-error">
        <Card>
          <p>产品不存在或您没有权限编辑此产品</p>
          <Button type="primary" onClick={() => navigate('/products')}>
            返回产品列表
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="product-edit">
      <div className="product-edit-header">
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

      <Card className="edit-form-card">
        <Title level={3} className="form-title">
          编辑产品信息
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateProduct}
          className="product-edit-form"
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
                loading={saving}
                icon={<SaveOutlined />}
                size="large"
              >
                保存更改
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default ProductEdit;
