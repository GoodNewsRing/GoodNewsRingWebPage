import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
  Space,
  Breadcrumb,
  Select
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  HomeOutlined,
  RiseOutlined,
  GithubOutlined,
  ApiOutlined,
  BarChartOutlined
} from '@ant-design/icons';
import GitHubMetricConfig from '../components/GitHubMetricConfig';
import HttpApiMetricConfig from '../components/HttpApiMetricConfig';
import CustomMetricConfig from '../components/CustomMetricConfig';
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
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedType, setSelectedType] = useState<string>('');

  // 获取产品信息
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          message.error('请先登录');
          navigate('/login');
          return;
        }

        const response = await fetch(`http://localhost:58306/api/products/${id}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setProduct(data.product);
        } else {
          message.error('获取产品信息失败');
          navigate('/products');
        }
      } catch (error) {
        console.error('获取产品信息失败:', error);
        message.error('获取产品信息失败');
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
        message.error('请先登录');
        navigate('/login');
        return;
      }

      // 处理配置数据，将嵌套的config对象转换为JSON字符串
      const submitData = {
        ...values,
        config: values.config ? JSON.stringify(values.config) : ''
      };

      const response = await fetch(`http://localhost:58306/api/products/${id}/metrics`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      if (response.ok) {
        message.success('指标创建成功！');
        // 跳转到指标管理页面
        navigate(`/products/${id}/metrics`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '创建指标失败，请重试');
      }
    } catch (error) {
      console.error('创建指标失败:', error);
      message.error('创建指标失败，请重试');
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

    // 自定义类型的指标
    if (selectedType === 'custom') {
      return <CustomMetricConfig />;
    }

    return null;
  };

  return (
    <div className="metric-create">
      <div className="metric-create-header">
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
            <span onClick={() => navigate(`/products/${id}`)} className="breadcrumb-link">
              {product?.name || '产品详情'}
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <span onClick={() => navigate(`/products/${id}/metrics`)} className="breadcrumb-link">
              指标管理
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <PlusOutlined />
            创建指标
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
          <RiseOutlined /> 创建新指标
        </Title>
        
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateMetric}
          className="metric-create-form"
        >
          <Form.Item
            name="name"
            label="指标名称"
            rules={[
              { required: true, message: '请输入指标名称' },
              { min: 2, message: '指标名称至少2个字符' },
              { max: 100, message: '指标名称不能超过100个字符' }
            ]}
          >
            <Input 
              placeholder="例如：GitHub Stars" 
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="description"
            label="指标描述"
            rules={[
              { max: 500, message: '指标描述不能超过500个字符' }
            ]}
          >
            <TextArea
              rows={3}
              placeholder="描述这个指标的用途和意义"
              showCount
              maxLength={500}
            />
          </Form.Item>

          <Form.Item
            name="type"
            label="数据采集方式"
            rules={[{ required: true, message: '请选择数据采集方式' }]}
          >
            <Select
              placeholder="选择数据采集方式"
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
              <Option value="custom">
                <BarChartOutlined /> 自定义
              </Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="unit"
            label="单位"
          >
            <Input
              placeholder="例如：个、次、人"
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
                取消
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={creating}
                icon={<PlusOutlined />}
                size="large"
              >
                创建指标
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default MetricCreate;
