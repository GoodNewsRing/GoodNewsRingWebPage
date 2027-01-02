import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import {
  Alert,
  Form,
  Input,
  InputNumber,
  Button,
  Card,
  Typography,
  message,
  Space,
  Select,
  Spin
} from 'antd';
import {
  ArrowLeftOutlined,
  SaveOutlined,
  GithubOutlined,
  ApiOutlined,
  BarChartOutlined
} from '@ant-design/icons';
import GitHubMetricConfig from '../components/GitHubMetricConfig';
import HttpApiMetricConfig from '../components/HttpApiMetricConfig';
import CustomMetricConfig from '../components/CustomMetricConfig';
import './MetricEdit.css';

const { Title } = Typography;
const { TextArea } = Input;
const { Option } = Select;

interface Product {
  id: number;
  name: string;
  description: string;
}

interface Metric {
  id: number;
  name: string;
  description: string;
  type: string;
  unit: string;
  config: string;
  enabled: boolean;
  product_id: number;
  target_value?: number;
  target_date?: string | null;
}

const MetricEdit: React.FC = () => {
  const { t, i18n } = useTranslation();
  // 局部双语：这两个表单的中文文案直接写在 JSX 里，Releases 说明沿用同一风格。
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const navigate = useNavigate();
  const { id, metricId } = useParams<{ id: string; metricId: string }>();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [, setProduct] = useState<Product | null>(null);
  const [, setMetric] = useState<Metric | null>(null);
  const [selectedType, setSelectedType] = useState<string>('');

  // Fetch product information
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          message.error(t('metricEdit.loginRequired'));
          navigate('/login');
          return;
        }

        const response = await fetch(`${API_URL}/products/${id}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setProduct(data.product);
        } else {
          message.error(t('metricEdit.fetchProductFailed'));
          navigate('/products');
        }
      } catch (error) {
        console.error('Failed to fetch product info:', error);
        message.error(t('metricEdit.fetchProductFailed'));
        navigate('/products');
      }
    };

    if (id) {
      fetchProduct();
    }
  }, [id, navigate]);

  // Fetch metric information
  useEffect(() => {
    const fetchMetric = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          message.error(t('metricEdit.loginRequired'));
          navigate('/login');
          return;
        }

        const response = await fetch(`${API_URL}/metrics/${metricId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          const metricData = data.metric;
          setMetric(metricData);
          setSelectedType(metricData.type);
          
          // Parse configuration data
          let configData = {};
          if (metricData.config) {
            try {
              configData = JSON.parse(metricData.config);
            } catch (e) {
              // If parsing fails, it might be old data in simple string format
              configData = { repositoryUrl: metricData.config };
            }
          }

          // Fill form data
          form.setFieldsValue({
            name: metricData.name,
            description: metricData.description,
            type: metricData.type,
            unit: metricData.unit,
            target_value: metricData.target_value ?? 0,
            config: configData
          });
        } else {
          message.error(t('metricEdit.fetchMetricFailed'));
          navigate(`/products/${id}/metrics`);
        }
      } catch (error) {
        console.error('Failed to fetch metric info:', error);
        message.error(t('metricEdit.fetchMetricFailed'));
        navigate(`/products/${id}/metrics`);
      } finally {
        setLoading(false);
      }
    };

    if (metricId) {
      fetchMetric();
    }
  }, [metricId, id, navigate, form]);

  // Handle metric type change
  const handleTypeChange = (value: string) => {
    setSelectedType(value);
    // Clear configuration-related form fields
    form.setFieldsValue({ config: undefined });
  };

  // Update metric
  const handleUpdateMetric = async (values: any) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricEdit.loginRequired'));
        navigate('/login');
        return;
      }

      // Process configuration data, convert nested config object to JSON string
      const submitData = {
        ...values,
        config: values.config ? JSON.stringify(values.config) : ''
      };

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      if (response.ok) {
        message.success(t('metricEdit.updateSuccess'));
        // Navigate to metric detail page
        navigate(`/products/${id}/metrics/${metricId}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || t('metricEdit.updateFailed'));
      }
    } catch (error) {
      console.error('Failed to update metric:', error);
      message.error(t('metricEdit.updateFailed'));
    } finally {
      setSaving(false);
    }
  };

  // Return to metric detail page
  const handleBack = () => {
    navigate(`/products/${id}/metrics/${metricId}`);
  };

  // Render configuration component
  const renderConfigComponent = () => {
    if (!selectedType) return null;

    // GitHub type metrics
    if (selectedType.startsWith('github_')) {
      if (selectedType === 'github_release') {
        return (
          <Alert
            type="info"
            showIcon
            message={l('GitHub Releases 由 release webhook 累计', 'GitHub Releases are counted from the release webhook')}
            description={l(
              '在 GitHub 仓库 Webhook 里勾选 Release events 并投递一次 published，这里就会按 tag 累计发布次数（同一条 tag 重复投递不会重复计数）。它不能手动同步，也不参与仓库地址配置。',
              'Enable Release events on the GitHub webhook; each published tag increments this counter once (duplicate deliveries of the same tag are ignored). It is not syncable and does not use a repository URL.'
            )}
          />
        );
      }
      return <GitHubMetricConfig metricType={selectedType} />;
    }
    
    // HTTP API type metrics
    if (selectedType === 'http_api') {
      return <HttpApiMetricConfig />;
    }
    
    // Custom type metrics
    if (selectedType === 'custom') {
      return <CustomMetricConfig />;
    }

    return null;
  };

  if (loading) {
    return (
      <div className="metric-edit-loading">
        <Spin size="large" />
        <p>{t('metricEdit.loadingText')}</p>
      </div>
    );
  }

  return (
    <div className="metric-edit">
      <div className="metric-edit-header">
        <div className="header-actions">
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleBack}
            >
              {t('metricEdit.back')}
            </Button>
          </Space>
        </div>
      </div>

      <Card className="edit-form-card">
        <Title level={3} className="form-title">
          {t('metricEdit.pageTitle')}
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateMetric}
          className="metric-edit-form"
        >
          <Form.Item
            name="name"
            label={t('metricEdit.form.name')}
            rules={[
              { required: true, message: t('metricEdit.form.nameRequired') },
              { min: 2, message: t('metricEdit.form.nameMinLength') },
              { max: 100, message: t('metricEdit.form.nameMaxLength') }
            ]}
          >
            <Input 
              placeholder={t('metricEdit.form.namePlaceholder')}
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={t('metricEdit.form.description')}
            rules={[
              { max: 500, message: t('metricEdit.form.descriptionMaxLength') }
            ]}
          >
            <TextArea
              rows={3}
              placeholder={t('metricEdit.form.descriptionPlaceholder')}
              showCount
              maxLength={500}
            />
          </Form.Item>

          <Form.Item
            name="type"
            label={t('metricEdit.form.dataCollectionMethod')}
            rules={[{ required: true, message: t('metricEdit.form.dataCollectionRequired') }]}
          >
            <Select 
              placeholder={t('metricEdit.form.dataCollectionPlaceholder')}
              size="large"
              onChange={handleTypeChange}
            >
              <Option value="github_star">
                <GithubOutlined /> GitHub Stars
              </Option>
              <Option value="github_fork">
                <GithubOutlined /> GitHub Forks
              </Option>
              <Option value="github_watch">
                <GithubOutlined /> GitHub Watchers
              </Option>
              <Option value="github_issue">
                <GithubOutlined /> GitHub Issues
              </Option>
              <Option value="github_pr">
                <GithubOutlined /> GitHub Pull Requests
              </Option>
              <Option value="github_release">
                <GithubOutlined /> GitHub Releases
              </Option>
              <Option value="http_api">
                <ApiOutlined /> HTTP API
              </Option>
              <Option value="custom">
                <BarChartOutlined /> {t('metricEdit.options.custom')}
              </Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="unit"
            label={t('metricEdit.form.unit')}
          >
            <Input 
              placeholder={t('metricEdit.form.unitPlaceholder')}
              size="large"
            />
          </Form.Item>

          {/* 目标值：设了之后大屏会显示「x / 目标 y，还差 z」。
              0 表示不设目标；「跨过目标时提醒」用已有的 compare(gt) 条件即可。 */}
          <Form.Item
            name="target_value"
            label={t('metricEdit.form.targetValue')}
            extra={t('metricEdit.form.targetValueExtra')}
          >
            <InputNumber min={0} style={{ width: '100%' }} placeholder="2000" />
          </Form.Item>

          {/* Dynamic configuration component */}
          {renderConfigComponent()}

          <Form.Item className="form-actions">
            <Space size="middle">
              <Button 
                size="large" 
                onClick={handleBack}
              >
                {t('metricEdit.cancel')}
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={saving}
                icon={<SaveOutlined />}
                size="large"
              >
                {t('metricEdit.saveChanges')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default MetricEdit;
