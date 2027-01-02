import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  message,
  Popconfirm,
  Switch,
  Tag,
  Tooltip,
  Row,
  Col,
  Statistic
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  SettingOutlined,
  BarChartOutlined,
  ApiOutlined,
  GithubOutlined
} from '@ant-design/icons';
import './ProductMetrics.css';

const { Title, Text } = Typography;

interface Metric {
  id: number;
  name: string;
  description: string;
  type: string;
  unit: string;
  enabled: boolean;
  config: string;
  created_at: string;
  updated_at: string;
}

interface Product {
  id: number;
  name: string;
  description: string;
}

const ProductMetrics: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  // API基础URL配置
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;


  // 获取产品信息
  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productMetrics.messages.loginRequired'));
        navigate('/login');
        return;
      }

      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch product info');
      }

      const data = await response.json();
      setProduct(data.product);
    } catch (error) {
      console.error('获取产品信息失败:', error);
      message.error(t('productMetrics.messages.fetchProductFailed'));
    }
  };

  // 获取指标列表
  const fetchMetrics = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productMetrics.messages.loginRequired'));
        navigate('/login');
        return;
      }

      const response = await fetch(`${apiBaseUrl}/api/products/${id}/metrics`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch metrics');
      }

      const data = await response.json();
      setMetrics(data.metrics || []);
    } catch (error) {
      console.error('获取指标列表失败:', error);
      message.error(t('productMetrics.messages.fetchMetricsFailed'));
    } finally {
      setLoading(false);
    }
  };



  // 删除指标
  const handleDeleteMetric = async (metricId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productMetrics.messages.loginRequired'));
        return;
      }

      const response = await fetch(`${apiBaseUrl}/api/metrics/${metricId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete metric');
      }

      message.success(t('productMetrics.messages.deleteSuccess'));
      fetchMetrics();
    } catch (error) {
      console.error('删除指标失败:', error);
      message.error(t('productMetrics.messages.deleteFailed'));
    }
  };

  // 切换指标状态
  const handleToggleStatus = async (metricId: number, enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productMetrics.messages.loginRequired'));
        return;
      }

      const response = await fetch(`${apiBaseUrl}/api/metrics/${metricId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      });

      if (!response.ok) {
        throw new Error('Failed to update metric status');
      }

      const status = enabled ? t('productMetrics.status.enabled') : t('productMetrics.status.disabled');
      message.success(t('productMetrics.messages.statusUpdateSuccess', { status }));
      fetchMetrics();
    } catch (error) {
      console.error('更新指标状态失败:', error);
      message.error(t('productMetrics.messages.statusUpdateFailed'));
    }
  };

  // 获取指标类型标签
  const getMetricTypeTag = (type: string) => {
    const typeMap: { [key: string]: { color: string; icon: React.ReactNode; text: string } } = {
      'github_star': { color: 'gold', icon: <GithubOutlined />, text: t('productMetrics.types.githubStar') },
      'github_fork': { color: 'blue', icon: <GithubOutlined />, text: t('productMetrics.types.githubFork') },
      'github_watch': { color: 'green', icon: <GithubOutlined />, text: t('productMetrics.types.githubWatch') },
      'github_issue': { color: 'orange', icon: <GithubOutlined />, text: t('productMetrics.types.githubIssue') },
      'github_pr': { color: 'purple', icon: <GithubOutlined />, text: t('productMetrics.types.githubPr') },
      'github_release': { color: 'magenta', icon: <GithubOutlined />, text: t('productMetrics.types.githubRelease') },
      'http_api': { color: 'cyan', icon: <ApiOutlined />, text: t('productMetrics.types.httpApi') },
      'custom': { color: 'default', icon: <BarChartOutlined />, text: t('productMetrics.types.custom') },
    };

    const config = typeMap[type] || typeMap['custom'];
    return (
      <Tag color={config.color} icon={config.icon}>
        {config.text}
      </Tag>
    );
  };

  // 表格列定义
  const columns = [
    {
      title: t('productMetrics.table.name'),
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Metric) => (
        <div>
          <Text
            strong
            style={{ cursor: 'pointer', color: '#1890ff' }}
            onClick={() => navigate(`/products/${id}/metrics/${record.id}`)}
          >
            {text}
          </Text>
          {record.description && (
            <div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {record.description}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('productMetrics.table.type'),
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getMetricTypeTag(type),
    },
    {
      title: t('productMetrics.table.unit'),
      dataIndex: 'unit',
      key: 'unit',
      render: (unit: string) => unit || '-',
    },
    {
      title: t('productMetrics.table.status'),
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean, record: Metric) => (
        <Switch
          checked={enabled}
          // 行上绑了「点行进详情」，开关点击必须就地停住，否则切换状态的同时被跳到详情页。
          // rc-switch 的 onClick 签名是 (checked, event)，事件在第二个参数上。
          onClick={(_, e) => e.stopPropagation()}
          onChange={(checked) => handleToggleStatus(record.id, checked)}
          checkedChildren={t('productMetrics.status.enabled')}
          unCheckedChildren={t('productMetrics.status.disabled')}
        />
      ),
    },
    {
      title: t('productMetrics.table.createdAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: t('productMetrics.table.actions'),
      key: 'actions',
      render: (_: any, record: Metric) => (
        // 行点击会跳详情；操作列整体停住冒泡，按钮才落到自己的目标上。
        <Space size="small" onClick={(e) => e.stopPropagation()}>
          <Tooltip title={t('productMetrics.actions.view')}>
            <Button
              type="primary"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}`)}
            />
          </Tooltip>
          <Tooltip title={t('productMetrics.actions.edit')}>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}/edit`)}
            />
          </Tooltip>
          <Tooltip title={t('productMetrics.actions.configure')}>
            <Button
              size="small"
              icon={<SettingOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}/alerts`)}
            />
          </Tooltip>
          <Popconfirm
            title={t('productMetrics.messages.deleteConfirm')}
            description={t('productMetrics.messages.deleteDescription')}
            onConfirm={() => handleDeleteMetric(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
          >
            <Tooltip title={t('productMetrics.actions.delete')}>
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={(e) => e.stopPropagation()}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  useEffect(() => {
    if (id) {
      fetchProduct();
      fetchMetrics();
    }
  }, [id]);

  return (
    <div className="product-metrics-page">
      {/* 页面标题和统计 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>{t('productMetrics.title')}</Title>
          <Text type="secondary">
            {t('productMetrics.description', { productName: product?.name || '' })}
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate(`/products/${id}/metrics/create`)}
        >
          {t('productMetrics.createButton')}
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('productMetrics.stats.total')}
              value={metrics.length}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('productMetrics.stats.enabled')}
              value={metrics.filter(m => m.enabled).length}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('productMetrics.stats.disabled')}
              value={metrics.filter(m => !m.enabled).length}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      {/* 指标列表 */}
      <Card>
        <Table
          columns={columns}
          dataSource={metrics}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => t('productMetrics.totalRecords', { total }),
          }}
          locale={{
            emptyText: t('productMetrics.empty'),
          }}
          onRow={(record) => ({
            onClick: () => navigate(`/products/${id}/metrics/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>


    </div>
  );
};

export default ProductMetrics;
