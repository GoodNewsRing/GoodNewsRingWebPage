import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Spin,
  Space,
  Switch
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
  public_dashboard?: boolean;
  created_at: string;
  updated_at: string;
}

const ProductEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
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
        message.error(t('products.loginRequired'));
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
          // 老数据没有这个字段时按「公开」处理，与后端默认值一致。
          publicDashboard: data.product.public_dashboard !== false,
        });
      } else if (response.status === 404) {
        message.error(t('products.notFound'));
        navigate('/products');
      } else if (response.status === 403) {
        message.error(t('products.noPermission'));
        navigate('/products');
      } else {
        message.error(t('products.fetchDetailFailed'));
      }
    } catch (error) {
      console.error('Failed to fetch product details:', error);
      message.error(t('products.fetchDetailFailed'));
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
        message.error(t('products.loginRequired'));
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
          public_dashboard: values.publicDashboard !== false,
        }),
      });

      if (response.ok) {
        message.success(t('products.updateSuccess'));
        navigate(`/products/${id}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || t('products.updateFailed'));
      }
    } catch (error) {
      console.error('Failed to update product:', error);
      message.error(t('products.updateFailed'));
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
        <p>{t('common.loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-edit-error">
        <Card>
          <p>{t('products.notFoundOrNoPermission')}</p>
          <Button type="primary" onClick={() => navigate('/products')}>
            {t('products.backToList')}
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
              {t('common.back')}
            </Button>
          </Space>
        </div>
      </div>

      <Card className="edit-form-card">
        <Title level={3} className="form-title">
          {t('products.editInfo')}
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateProduct}
          className="product-edit-form"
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
            label={t('products.description')}
            rules={[
              { required: true, message: t('products.descriptionRequired') },
              { min: 10, message: t('products.descriptionMinLength') },
              { max: 1000, message: t('products.descriptionMaxLength') }
            ]}
          >
            <TextArea
              rows={6}
              placeholder={t('products.descriptionPlaceholder')}
              showCount
              maxLength={1000}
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
            />
          </Form.Item>

          <Form.Item
            name="publicDashboard"
            label={t('products.publicDashboard')}
            extra={t('products.publicDashboardHint')}
            valuePropName="checked"
          >
            <Switch
              aria-label={t('products.publicDashboard')}
              checkedChildren={t('products.publicDashboardOn')}
              unCheckedChildren={t('products.publicDashboardOff')}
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
                loading={saving}
                icon={<SaveOutlined />}
                size="large"
              >
                {t('products.saveChanges')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default ProductEdit;
