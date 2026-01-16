import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import {
  Card,
  Button,
  Space,
  Typography,
  message,
  Descriptions,
  Tag,
  Switch,
  Row,
  Col,
  Statistic,
  Table,
  Tabs,
  Modal,
  Input,
  Alert,
  Divider
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
  BarChartOutlined,
  ApiOutlined,
  GithubOutlined,
  HistoryOutlined,
  ReloadOutlined,
  CopyOutlined,
  SendOutlined
} from '@ant-design/icons';
import MetricChart from '../components/MetricChart';
import './MetricDetail.css';

const { Title, Text } = Typography;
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
  const { t: _t } = useTranslation();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [reports, setReports] = useState<MetricReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggeringPull, setTriggeringPull] = useState(false);
  const [syncingGitHub, setSyncingGitHub] = useState(false);

  // 获取指标详情
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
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

      const response = await fetch(`${API_URL}/metrics/${metricId}/history?days=30`, {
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



  // 切换指标状态
  const handleToggleStatus = async (enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}/status`, {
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

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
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

  // 复制到剪贴板
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success(`${label}已复制到剪贴板`);
    }).catch(() => {
      message.error('复制失败');
    });
  };

  // 手动触发HTTP Pull拉取
  const handleTriggerPull = async () => {
    try {
      setTriggeringPull(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}/trigger-pull`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '触发拉取失败');
      }

      await response.json();
      message.success('数据拉取成功！');
      
      // 刷新指标数据和历史记录
      fetchMetric();
      fetchReports();
    } catch (error: any) {
      console.error('触发拉取失败:', error);
      message.error(error.message || '触发拉取失败');
    } finally {
      setTriggeringPull(false);
    }
  };

  // 手动同步GitHub数据
  const handleSyncGitHub = async () => {
    try {
      setSyncingGitHub(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}/sync-github`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        // 如果是401，说明token过期，跳转到登录页
        if (response.status === 401) {
          message.error('登录已过期，请重新登录');
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        
        const errorData = await response.json();
        throw new Error(errorData.error || '同步GitHub数据失败');
      }

      await response.json();
      message.success('GitHub数据同步成功！');
      
      // 刷新指标数据和历史记录
      fetchMetric();
      fetchReports();
    } catch (error: any) {
      console.error('同步GitHub数据失败:', error);
      message.error(error.message || '同步GitHub数据失败');
    } finally {
      setSyncingGitHub(false);
    }
  };

  // 生成嵌套JSON结构
  const generateNestedJson = (path: string, value: any) => {
    const parts = path.split('.');
    const result: any = {};
    let current = result;

    for (let i = 0; i < parts.length - 1; i++) {
      current[parts[i]] = {};
      current = current[parts[i]];
    }

    current[parts[parts.length - 1]] = value;
    return result;
  };

  // 检查是否是GitHub类型的指标
  const isGitHubMetric = () => {
    if (!metric) return false;
    const githubTypes = ['github_star', 'github_fork', 'github_watch', 'github_issue', 'github_pr'];
    return githubTypes.includes(metric.type);
  };

  // 渲染GitHub同步配置信息
  const renderGitHubSyncConfig = () => {
    if (!isGitHubMetric()) return null;

    try {
      const config = JSON.parse(metric?.config || '{}');
      const repoUrl = config.repositoryUrl || '';

      return (
        <Card
          title={
            <Space>
              <GithubOutlined />
              <span>GitHub同步配置</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message="同步说明"
            description="系统会按照设置的间隔自动从GitHub同步数据。您也可以点击下方按钮手动触发同步。"
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label="仓库地址">
              {repoUrl ? (
                <a href={repoUrl} target="_blank" rel="noopener noreferrer">
                  {repoUrl}
                </a>
              ) : (
                '未配置'
              )}
            </Descriptions.Item>

            <Descriptions.Item label="同步间隔">
              {config.syncInterval || '未配置'}
            </Descriptions.Item>
          </Descriptions>

          <Divider />

          <Space>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={handleSyncGitHub}
              loading={syncingGitHub}
            >
              手动同步GitHub数据
            </Button>
            <Text type="secondary">点击此按钮立即从GitHub同步最新数据</Text>
          </Space>
        </Card>
      );
    } catch (error) {
      return null;
    }
  };

  // 渲染HTTP拉取配置信息
  const renderHttpPullConfig = () => {
    if (metric?.type !== 'http_api') return null;

    try {
      const config = JSON.parse(metric.config || '{}');
      if (config.mode !== 'pull') return null;

      return (
        <Card
          title={
            <Space>
              <ApiOutlined />
              <span>HTTP拉取配置</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message="拉取说明"
            description="系统会按照设置的间隔自动从API拉取数据。您也可以点击下方按钮手动触发拉取。"
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label="API地址">
              {config.apiUrl || '未配置'}
            </Descriptions.Item>

            <Descriptions.Item label="拉取间隔">
              {config.pullInterval || '未配置'}
            </Descriptions.Item>

            <Descriptions.Item label="响应值路径">
              {config.responseValuePath || '未配置'}
            </Descriptions.Item>
          </Descriptions>

          <Divider />

          <Space>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={handleTriggerPull}
              loading={triggeringPull}
            >
              手动触发拉取
            </Button>
            <Text type="secondary">点击此按钮立即从API拉取最新数据</Text>
          </Space>
        </Card>
      );
    } catch (error) {
      return null;
    }
  };

  // 渲染HTTP推送配置信息
  const renderHttpPushConfig = () => {
    if (metric?.type !== 'http_api') return null;

    try {
      const config = JSON.parse(metric.config || '{}');
      if (config.mode !== 'push') return null;

      // 生成推送数据示例
      const valueField = config.valueField || 'value';
      let pushDataExample: any;

      if (valueField.includes('.')) {
        // 如果是JSON path selector（包含点），生成嵌套结构
        pushDataExample = {
          ...generateNestedJson(valueField, 123),
          message: "数据更新说明（可选）"
        };
      } else {
        // 如果是简单字段名，直接使用
        pushDataExample = {
          [valueField]: 123,
          message: "数据更新说明（可选）"
        };
      }

      return (
        <Card
          title={
            <Space>
              <SendOutlined />
              <span>HTTP推送配置</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message="推送说明"
            description="使用以下信息向您的指标推送数据。请妥善保管认证令牌，不要泄露给他人。"
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label="Webhook URL">
              <Input.Group compact>
                <Input
                  value={config.webhookUrl || '未生成'}
                  readOnly
                  style={{ width: 'calc(100% - 32px)' }}
                />
                <Button
                  icon={<CopyOutlined />}
                  onClick={() => copyToClipboard(config.webhookUrl || '', 'Webhook URL')}
                  disabled={!config.webhookUrl}
                />
              </Input.Group>
            </Descriptions.Item>

            <Descriptions.Item label="认证令牌">
              <Input.Group compact>
                <Input.Password
                  value={config.authToken || '未生成'}
                  readOnly
                  style={{ width: 'calc(100% - 32px)' }}
                />
                <Button
                  icon={<CopyOutlined />}
                  onClick={() => copyToClipboard(config.authToken || '', '认证令牌')}
                  disabled={!config.authToken}
                />
              </Input.Group>
            </Descriptions.Item>

            <Descriptions.Item label="数据格式">
              {config.dataFormat || 'JSON'}
            </Descriptions.Item>

            <Descriptions.Item label="字段JSON Path Selector">
              {config.valueField || '未配置'}
            </Descriptions.Item>
          </Descriptions>

          <Divider />

          <Typography.Title level={5}>推送示例</Typography.Title>

          {/* JSON数据示例 */}
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <Typography.Text strong>JSON数据格式：</Typography.Text>
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(JSON.stringify(pushDataExample, null, 2), 'JSON示例')}
              >
                复制JSON
              </Button>
            </div>
            <Typography.Text
              code
              style={{
                display: 'block',
                whiteSpace: 'pre-wrap',
                backgroundColor: '#f5f5f5',
                padding: '12px',
                borderRadius: '4px',
                border: '1px solid #d9d9d9'
              }}
            >
              {JSON.stringify(pushDataExample, null, 2)}
            </Typography.Text>
          </div>

          {/* cURL命令示例 */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <Typography.Text strong>cURL命令示例：</Typography.Text>
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(
                  `curl -X POST "${config.webhookUrl || 'YOUR_WEBHOOK_URL'}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${config.authToken || 'YOUR_AUTH_TOKEN'}" \\\n  -d '${JSON.stringify(pushDataExample, null, 2)}'`,
                  'cURL命令'
                )}
              >
                复制命令
              </Button>
            </div>
            <Typography.Text
              code
              style={{
                display: 'block',
                whiteSpace: 'pre-wrap',
                backgroundColor: '#f5f5f5',
                padding: '12px',
                borderRadius: '4px',
                border: '1px solid #d9d9d9'
              }}
            >
{`curl -X POST "${config.webhookUrl || 'YOUR_WEBHOOK_URL'}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${config.authToken || 'YOUR_AUTH_TOKEN'}" \\
  -d '${JSON.stringify(pushDataExample, null, 2)}'`}
            </Typography.Text>
          </div>
        </Card>
      );
    } catch (error) {
      return null;
    }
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
            onClick={() => navigate(`/products/${productId}/metrics/${metricId}/edit`)}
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

          {/* GitHub同步配置信息 */}
          {renderGitHubSyncConfig()}

          {/* HTTP拉取配置信息 */}
          {renderHttpPullConfig()}

          {/* HTTP推送配置信息 */}
          {renderHttpPushConfig()}
        </TabPane>

        <TabPane tab="趋势图表" key="chart">
          <Card>
            {reports.length > 0 ? (
              <MetricChart
                title={`${metric.name} 趋势图`}
                data={reports.map(report => ({
                  date: report.created_at, // 保留完整的时间信息，让MetricChart智能处理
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


    </div>
  );
};

export default MetricDetail;
