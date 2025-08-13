import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  message,
  Descriptions,
  Tag,
  Switch,
  Modal,
  Form,
  Input,
  Select,
  Breadcrumb,
  Row,
  Col,
  Statistic,
  Table,
  Tabs
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
  HomeOutlined,
  AppstoreOutlined,
  BarChartOutlined,
  ApiOutlined,
  GithubOutlined,
  HistoryOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import MetricChart from '../components/MetricChart';
import './MetricDetail.css';

const { Title, Text } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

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
  product: {
    id: number;
    name: string;
  };
}

interface MetricReport {
  id: number;
  value: number;
  change: number;
  message: string;
  created_at: string;
}

const MetricDetail: React.FC = () => {
  const { id: productId, metricId } = useParams<{ id: string; metricId: string }>();
  const navigate = useNavigate();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [reports, setReports] = useState<MetricReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [form] = Form.useForm();

  // 获取指标详情
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取指标详情失败');
      }

      const data = await response.json();
      setMetric(data.metric);
      
      // 设置表单初始值
      form.setFieldsValue({
        name: data.metric.name,
        description: data.metric.description,
        type: data.metric.type,
        unit: data.metric.unit,
        config: data.metric.config,
      });
    } catch (error) {
      console.error('获取指标详情失败:', error);
      message.error('获取指标详情失败');
    }
  };

  // 获取指标历史数据
  const fetchReports = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}/history?days=30`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取历史数据失败');
      }

      const data = await response.json();
      setReports(data.history || []);
    } catch (error) {
      console.error('获取历史数据失败:', error);
      message.error('获取历史数据失败');
    } finally {
      setLoading(false);
    }
  };

  // 更新指标
  const handleUpdateMetric = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        throw new Error('更新指标失败');
      }

      message.success('指标更新成功');
      setEditModalVisible(false);
      fetchMetric();
    } catch (error) {
      console.error('更新指标失败:', error);
      message.error('更新指标失败');
    }
  };

  // 切换指标状态
  const handleToggleStatus = async (enabled: boolean) => {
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
      fetchMetric();
    } catch (error) {
      console.error('更新指标状态失败:', error);
      message.error('更新指标状态失败');
    }
  };

  // 删除指标
  const handleDeleteMetric = async () => {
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
      navigate(`/products/${productId}/metrics`);
    } catch (error) {
      console.error('删除指标失败:', error);
      message.error('删除指标失败');
    }
  };

  // 获取指标类型信息
  const getMetricTypeInfo = (type: string) => {
    const typeMap: { [key: string]: { color: string; icon: React.ReactNode; text: string } } = {
      'github_star': { color: 'gold', icon: <GithubOutlined />, text: 'GitHub Stars' },
      'github_fork': { color: 'blue', icon: <GithubOutlined />, text: 'GitHub Forks' },
      'github_watch': { color: 'green', icon: <GithubOutlined />, text: 'GitHub Watchers' },
      'github_issue': { color: 'orange', icon: <GithubOutlined />, text: 'GitHub Issues' },
      'github_pr': { color: 'purple', icon: <GithubOutlined />, text: 'GitHub PRs' },
      'http_api': { color: 'cyan', icon: <ApiOutlined />, text: 'HTTP API' },
      'custom': { color: 'default', icon: <BarChartOutlined />, text: '自定义' },
    };

    return typeMap[type] || typeMap['custom'];
  };

  // 历史数据表格列
  const historyColumns = [
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '数值',
      dataIndex: 'value',
      key: 'value',
      render: (value: number) => (
        <Text strong>
          {value} {metric?.unit}
        </Text>
      ),
    },
    {
      title: '变化',
      dataIndex: 'change',
      key: 'change',
      render: (change: number) => {
        if (change === 0) return '-';
        const color = change > 0 ? '#52c41a' : '#ff4d4f';
        const prefix = change > 0 ? '+' : '';
        return (
          <Text style={{ color }}>
            {prefix}{change}
          </Text>
        );
      },
    },
    {
      title: '说明',
      dataIndex: 'message',
      key: 'message',
      render: (message: string) => message || '-',
    },
  ];

  useEffect(() => {
    if (metricId) {
      fetchMetric();
      fetchReports();
    }
  }, [metricId]);

  if (!metric) {
    return <div>加载中...</div>;
  }

  const typeInfo = getMetricTypeInfo(metric.type);
  const latestReport = reports[reports.length - 1];

  return (
    <div className="metric-detail-page">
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
          <span onClick={() => navigate(`/products/${productId}`)} style={{ cursor: 'pointer' }}>
            {metric.product?.name || '产品详情'}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BarChartOutlined />
          <span onClick={() => navigate(`/products/${productId}/metrics`)} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            指标管理
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span style={{ marginLeft: '8px' }}>{metric.name}</span>
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>{metric.name}</Title>
          <Text type="secondary">{metric.description || '暂无描述'}</Text>
        </div>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              fetchMetric();
              fetchReports();
            }}
          >
            刷新
          </Button>
          <Button
            icon={<EditOutlined />}
            onClick={() => setEditModalVisible(true)}
          >
            编辑
          </Button>
          <Button
            icon={<SettingOutlined />}
            onClick={() => navigate(`/products/${productId}/metrics/${metricId}/alerts`)}
          >
            提醒配置
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={() => {
              Modal.confirm({
                title: '确定要删除这个指标吗？',
                content: '删除后将无法恢复，相关的历史数据也会被删除。',
                onOk: handleDeleteMetric,
                okText: '确定',
                cancelText: '取消',
              });
            }}
          >
            删除
          </Button>
        </Space>
      </div>

      {/* 指标概览 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="当前数值"
              value={latestReport?.value || 0}
              suffix={metric.unit}
              valueStyle={{ color: '#1890ff' }}
              prefix={<BarChartOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="最近变化"
              value={latestReport?.change || 0}
              suffix={metric.unit}
              valueStyle={{
                color: (latestReport?.change || 0) >= 0 ? '#52c41a' : '#ff4d4f'
              }}
              prefix={
                (latestReport?.change || 0) >= 0 ?
                  <BarChartOutlined /> :
                  <BarChartOutlined />
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="历史记录"
              value={reports.length}
              suffix="条"
              valueStyle={{ color: '#722ed1' }}
              prefix={<HistoryOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* 详细信息和图表 */}
      <Tabs defaultActiveKey="overview">
        <TabPane tab="概览信息" key="overview">
          <Card>
            <Descriptions title="指标详情" bordered column={2}>
              <Descriptions.Item label="指标名称">{metric.name}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Switch
                  checked={metric.enabled}
                  onChange={handleToggleStatus}
                  checkedChildren="启用"
                  unCheckedChildren="禁用"
                />
              </Descriptions.Item>
              <Descriptions.Item label="数据类型">
                <Tag color={typeInfo.color} icon={typeInfo.icon}>
                  {typeInfo.text}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="单位">{metric.unit || '-'}</Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {new Date(metric.created_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="更新时间">
                {new Date(metric.updated_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="配置信息" span={2}>
                <Text code style={{ wordBreak: 'break-all' }}>
                  {metric.config || '无配置'}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="描述" span={2}>
                {metric.description || '暂无描述'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </TabPane>

        <TabPane tab="趋势图表" key="chart">
          <Card>
            {reports.length > 0 ? (
              <MetricChart
                title={`${metric.name} 趋势图`}
                data={reports.map(report => ({
                  date: new Date(report.created_at).toLocaleDateString(),
                  value: report.value,
                }))}
                unit={metric.unit}
                color="#1890ff"
                height={400}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
                暂无历史数据
              </div>
            )}
          </Card>
        </TabPane>

        <TabPane tab="历史记录" key="history">
          <Card>
            <Table
              columns={historyColumns}
              dataSource={reports}
              rowKey="id"
              loading={loading}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
              locale={{
                emptyText: '暂无历史数据',
              }}
            />
          </Card>
        </TabPane>
      </Tabs>

      {/* 编辑指标弹窗 */}
      <Modal
        title="编辑指标"
        open={editModalVisible}
        onCancel={() => {
          setEditModalVisible(false);
          form.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateMetric}
        >
          <Form.Item
            name="name"
            label="指标名称"
            rules={[{ required: true, message: '请输入指标名称' }]}
          >
            <Input placeholder="例如：GitHub Stars" />
          </Form.Item>

          <Form.Item
            name="description"
            label="指标描述"
          >
            <Input.TextArea
              placeholder="描述这个指标的用途和意义"
              rows={3}
            />
          </Form.Item>

          <Form.Item
            name="type"
            label="数据采集方式"
            rules={[{ required: true, message: '请选择数据采集方式' }]}
          >
            <Select placeholder="选择数据采集方式">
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
            <Input placeholder="例如：个、次、人" />
          </Form.Item>

          <Form.Item
            name="config"
            label="配置信息"
            help="对于GitHub类型，请输入仓库URL；对于HTTP API，可以留空"
          >
            <Input.TextArea
              placeholder="例如：https://github.com/owner/repo"
              rows={2}
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setEditModalVisible(false);
                form.resetFields();
              }}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default MetricDetail;
