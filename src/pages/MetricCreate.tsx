import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Space,
  Select
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  RiseOutlined,
  GithubOutlined,
  ApiOutlined,
  BarChartOutlined,
  GlobalOutlined
} from '@ant-design/icons';
import GitHubMetricConfig from '../components/GitHubMetricConfig';
import HttpApiMetricConfig from '../components/HttpApiMetricConfig';
import CustomMetricConfig from '../components/CustomMetricConfig';
import HtmlScraperConfig from '../components/HtmlScraperConfig';
import './MetricCreate.css';

const { Title } = Typography;
const { TextArea } = Input;
const { Option } = Select;

interface Product {
  id: number;
  name: string;
  description: string;
}

const MetricCreate: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const [, setProduct] = useState<Product | null>(null);
  const [selectedType, setSelectedType] = useState<string>('');

  // 获取产品信息
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          message.error(t('metricCreate.loginRequired'));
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
          message.error(t('metricCreate.fetchProductFailed'));
          navigate('/products');
        }
      } catch (error) {
        console.error('Failed to fetch product info:', error);
        message.error(t('metricCreate.fetchProductFailed'));
        navigate('/products');
      }
    };

    if (id) {
      fetchProduct();
    }
  }, [id, navigate]);

  // 处理指标类型变化
  const handleTypeChange = (value: string) => {
    setSelectedType(value);
    // 清空配置相关的表单字段
    form.setFieldsValue({ config: undefined });
  };

  // 创建指标
  const handleCreateMetric = async (values: any) => {
    try {
      setCreating(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricCreate.loginRequired'));
        navigate('/login');
        return;
      }

      // 处理配置数据，将嵌套的config对象转换为JSON字符串
      const submitData = {
        ...values,
        config: values.config ? JSON.stringify(values.config) : ''
      };

      const response = await fetch(`${API_URL}/products/${id}/metrics`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      if (response.ok) {
        message.success(t('metricCreate.createSuccess'));
        // 跳转到指标管理页面
        navigate(`/products/${id}/metrics`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || t('metricCreate.createFailed'));
      }
    } catch (error) {
      console.error('Failed to create metric:', error);
      message.error(t('metricCreate.createFailed'));
    } finally {
      setCreating(false);
    }
  };

  // 返回指标管理页面
  const handleBack = () => {
    navigate(`/products/${id}/metrics`);
  };

  // 渲染配置组件
  const renderConfigComponent = () => {
    if (!selectedType) return null;

    // GitHub类型的指标
    if (selectedType.startsWith('github_')) {
      return <GitHubMetricConfig metricType={selectedType} />;
    }

    // HTTP API类型的指标
    if (selectedType === 'http_api') {
      return <HttpApiMetricConfig />;
    }

    // HTML 页面采集类型的指标
    if (selectedType === 'html_scraper') {
      return <HtmlScraperConfig />;
    }

    // 自定义类型的指标
    if (selectedType === 'custom') {
      return <CustomMetricConfig />;
    }

    return null;
  };

  return (
    <div className="metric-create">
      <div className="metric-create-header">
        <div className="header-actions">
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleBack}
            >
              {t('metricCreate.back')}
            </Button>
          </Space>
        </div>
      </div>

      <Card className="create-form-card">
        <Title level={3} className="form-title">
          <RiseOutlined /> {t('metricCreate.pageTitle')}
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateMetric}
          className="metric-create-form"
        >
          <Form.Item
            name="name"
            label={t('metricCreate.form.name')}
            rules={[
              { required: true, message: t('metricCreate.form.nameRequired') },
              { min: 2, message: t('metricCreate.form.nameMinLength') },
              { max: 100, message: t('metricCreate.form.nameMaxLength') }
            ]}
          >
            <Input 
              placeholder={t('metricCreate.form.namePlaceholder')}
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={t('metricCreate.form.description')}
            rules={[
              { max: 500, message: t('metricCreate.form.descriptionMaxLength') }
            ]}
          >
            <TextArea
              rows={3}
              placeholder={t('metricCreate.form.descriptionPlaceholder')}
              showCount
              maxLength={500}
            />
          </Form.Item>

          <Form.Item
            name="type"
            label={t('metricCreate.form.dataCollectionMethod')}
            rules={[{ required: true, message: t('metricCreate.form.dataCollectionRequired') }]}
          >
            <Select
              placeholder={t('metricCreate.form.dataCollectionPlaceholder')}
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
              <Option value="http_api">
                <ApiOutlined /> HTTP API
              </Option>
              <Option value="html_scraper">
                <GlobalOutlined /> {t('metricCreate.options.htmlScraper')}
              </Option>
              <Option value="custom">
                <BarChartOutlined /> {t('metricCreate.options.custom')}
              </Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="unit"
            label={t('metricCreate.form.unit')}
          >
            <Input
              placeholder={t('metricCreate.form.unitPlaceholder')}
              size="large"
            />
          </Form.Item>

          {/* 动态配置组件 */}
          {renderConfigComponent()}

          <Form.Item className="form-actions">
            <Space size="middle">
              <Button 
                size="large" 
                onClick={handleBack}
              >
                {t('metricCreate.cancel')}
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={creating}
                icon={<PlusOutlined />}
                size="large"
              >
                {t('metricCreate.createButton')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default MetricCreate;
