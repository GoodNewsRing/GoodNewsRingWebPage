import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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

  Breadcrumb,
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
  HomeOutlined,
  AppstoreOutlined,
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
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);


  // 获取产品信息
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
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取产品信息失败');
      }

      const data = await response.json();
      setProduct(data.product);
    } catch (error) {
      console.error('获取产品信息失败:', error);
      message.error('获取产品信息失败');
    }
  };

  // 获取指标列表
  const fetchMetrics = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/products/${id}/metrics`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取指标列表失败');
      }

      const data = await response.json();
      setMetrics(data.metrics || []);
    } catch (error) {
      console.error('获取指标列表失败:', error);
      message.error('获取指标列表失败');
    } finally {
      setLoading(false);
    }
  };



  // 删除指标
  const handleDeleteMetric = async (metricId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('删除指标失败');
      }

      message.success('指标删除成功');
      fetchMetrics();
    } catch (error) {
      console.error('删除指标失败:', error);
      message.error('删除指标失败');
    }
  };

  // 切换指标状态
  const handleToggleStatus = async (metricId: number, enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      });

      if (!response.ok) {
        throw new Error('更新指标状态失败');
      }

      message.success(`指标已${enabled ? '启用' : '禁用'}`);
      fetchMetrics();
    } catch (error) {
      console.error('更新指标状态失败:', error);
      message.error('更新指标状态失败');
    }
  };

  // 获取指标类型标签
  const getMetricTypeTag = (type: string) => {
    const typeMap: { [key: string]: { color: string; icon: React.ReactNode; text: string } } = {
      'github_star': { color: 'gold', icon: <GithubOutlined />, text: 'GitHub Stars' },
      'github_fork': { color: 'blue', icon: <GithubOutlined />, text: 'GitHub Forks' },
      'github_watch': { color: 'green', icon: <GithubOutlined />, text: 'GitHub Watchers' },
      'github_issue': { color: 'orange', icon: <GithubOutlined />, text: 'GitHub Issues' },
      'github_pr': { color: 'purple', icon: <GithubOutlined />, text: 'GitHub PRs' },
      'http_api': { color: 'cyan', icon: <ApiOutlined />, text: 'HTTP API' },
      'custom': { color: 'default', icon: <BarChartOutlined />, text: '自定义' },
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
      title: '指标名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Metric) => (
        <div>
          <Text strong>{text}</Text>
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
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getMetricTypeTag(type),
    },
    {
      title: '单位',
      dataIndex: 'unit',
      key: 'unit',
      render: (unit: string) => unit || '-',
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean, record: Metric) => (
        <Switch
          checked={enabled}
          onChange={(checked) => handleToggleStatus(record.id, checked)}
          checkedChildren="启用"
          unCheckedChildren="禁用"
        />
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: Metric) => (
        <Space size="small">
          <Tooltip title="查看详情">
            <Button
              type="primary"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}`)}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}/edit`)}
            />
          </Tooltip>
          <Tooltip title="提醒配置">
            <Button
              size="small"
              icon={<SettingOutlined />}
              onClick={() => navigate(`/products/${id}/metrics/${record.id}/alerts`)}
            />
          </Tooltip>
          <Popconfirm
            title="确定要删除这个指标吗？"
            description="删除后将无法恢复，相关的历史数据也会被删除。"
            onConfirm={() => handleDeleteMetric(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Tooltip title="删除">
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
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
      {/* 面包屑导航 */}
      <Breadcrumb style={{ marginBottom: '24px' }}>
        <Breadcrumb.Item>
          <HomeOutlined />
          <span onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            首页
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <AppstoreOutlined />
          <span onClick={() => navigate('/products')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            产品管理
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span onClick={() => navigate(`/products/${id}`)} style={{ cursor: 'pointer' }}>
            {product?.name || '产品详情'}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BarChartOutlined />
          <span style={{ marginLeft: '8px' }}>指标管理</span>
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* 页面标题和统计 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>指标管理</Title>
          <Text type="secondary">
            管理 {product?.name} 的增长指标，配置数据采集方式和提醒规则
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate(`/products/${id}/metrics/create`)}
        >
          创建指标
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="总指标数"
              value={metrics.length}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="启用指标"
              value={metrics.filter(m => m.enabled).length}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="禁用指标"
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
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          locale={{
            emptyText: '暂无指标数据，点击上方按钮创建第一个指标',
          }}
        />
      </Card>


    </div>
  );
};

export default ProductMetrics;
