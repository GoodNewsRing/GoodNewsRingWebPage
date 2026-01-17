import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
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
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const [homepageUrl, setHomepageUrl] = useState<string>('');

  // 创建产品
  const handleCreateProduct = async (values: any) => {
    try {
      setCreating(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('products.loginRequired'));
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
        message.success(t('products.createSuccess'));
        // 跳转到产品详情页面
        navigate(`/products/${data.product.id}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || t('products.createFailed'));
      }
    } catch (error) {
      console.error('Failed to create product:', error);
      message.error(t('products.createFailed'));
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
              {t('common.back')}
            </Button>
          </Space>
        </div>
      </div>

      <Card className="create-form-card">
        <Title level={3} className="form-title">
          <PlusOutlined /> {t('products.createNew')}
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateProduct}
          className="product-create-form"
        >
          <Form.Item
            name="name"
            label={t('products.name')}
            rules={[
              { required: true, message: t('products.nameRequired') },
              { min: 2, message: t('products.nameMinLength') },
              { max: 100, message: t('products.nameMaxLength') }
            ]}
          >
            <Input 
              placeholder={t('products.namePlaceholder')} 
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={t('products.descriptionOptional')}
          >
            <TextArea
              rows={6}
              placeholder={t('products.descriptionPlaceholder')}
            />
          </Form.Item>

          <Form.Item
            name="homepageUrl"
            label={
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {t('products.homepageOptional')}
                <UrlValidator url={homepageUrl} />
              </div>
            }
            rules={[
              {
                type: 'url',
                message: t('products.homepageInvalid')
              }
            ]}
          >
            <Input
              placeholder={t('products.homepagePlaceholder')}
              size="large"
              onChange={(e) => setHomepageUrl(e.target.value)}
            />
          </Form.Item>

          <Form.Item
            name="githubRepo"
            label={t('products.githubRepoOptional')}
            tooltip={t('products.githubRepoTooltip')}
            rules={[
              {
                pattern: /^https:\/\/github\.com\/[\w\-\.]+\/[\w\-\.]+$/,
                message: t('products.githubRepoInvalid')
              }
            ]}
          >
            <Input
              placeholder={t('products.githubRepoPlaceholder')}
              size="large"
              suffix={
                <span style={{ color: '#999', fontSize: '12px' }}>
                  {t('products.autoCreateMetrics')}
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
                {t('common.cancel')}
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={creating}
                icon={<PlusOutlined />}
                size="large"
              >
                {t('products.create')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default ProductCreate;
