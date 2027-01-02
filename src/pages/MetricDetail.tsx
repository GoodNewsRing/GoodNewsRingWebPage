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
  SendOutlined,
  RobotOutlined,
  PlayCircleOutlined,
  DownloadOutlined,
  UploadOutlined
} from '@ant-design/icons';
import MetricChart from '../components/MetricChart';
import DryRunDrawer from '../components/DryRunDrawer';
import MetricHistoryImport from '../components/MetricHistoryImport';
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
  const { t, i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [metric, setMetric] = useState<Metric | null>(null);
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [historyImportOpen, setHistoryImportOpen] = useState(false);
  const [reports, setReports] = useState<MetricReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggeringPull, setTriggeringPull] = useState(false);
  const [syncingGitHub, setSyncingGitHub] = useState(false);

  // 获取指标详情
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricDetail.loginRequired'));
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
        throw new Error(t('metricDetail.fetchFailed'));
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('fetch metric detail failed:', error);
      message.error(t('metricDetail.fetchFailed'));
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
        throw new Error(l('获取历史数据失败', 'Failed to fetch history data'));
      }

      const data = await response.json();
      setReports(data.history || []);
    } catch (error) {
      console.error('fetch history failed:', error);
      message.error(l('获取历史数据失败', 'Failed to fetch history data'));
    } finally {
      setLoading(false);
    }
  };



  // 切换指标状态
  const handleToggleStatus = async (enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricDetail.loginRequired'));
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
        throw new Error(l('更新指标状态失败', 'Failed to update metric status'));
      }

      message.success(enabled ? l('指标已启用', 'Metric enabled') : l('指标已禁用', 'Metric disabled'));
      fetchMetric();
    } catch (error) {
      console.error('update metric status failed:', error);
      message.error(l('更新指标状态失败', 'Failed to update metric status'));
    }
  };

  // 删除指标
  const handleDeleteMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricDetail.loginRequired'));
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
        throw new Error(l('删除指标失败', 'Failed to delete metric'));
      }

      message.success(l('指标删除成功', 'Metric deleted successfully'));
      navigate(`/products/${productId}/metrics`);
    } catch (error) {
      console.error('delete metric failed:', error);
      message.error(l('删除指标失败', 'Failed to delete metric'));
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
      'custom': { color: 'default', icon: <BarChartOutlined />, text: l('自定义', 'Custom') },
    };

    return typeMap[type] || typeMap['custom'];
  };

  // 复制到剪贴板
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success(`${label} ${l('已复制到剪贴板', 'copied to clipboard')}`);
    }).catch(() => {
      message.error(l('复制失败', 'Copy failed'));
    });
  };

  // 手动触发HTTP Pull拉取
  const handleTriggerPull = async () => {
    try {
      setTriggeringPull(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricDetail.loginRequired'));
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
        throw new Error(errorData.error || l('触发拉取失败', 'Failed to trigger pull'));
      }

      await response.json();
      message.success(l('数据拉取成功！', 'Data pull succeeded!'));
      
      // 刷新指标数据和历史记录
      fetchMetric();
      fetchReports();
    } catch (error: any) {
      console.error('trigger pull failed:', error);
      message.error(error.message || l('触发拉取失败', 'Failed to trigger pull'));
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
        message.error(t('metricDetail.loginRequired'));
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
          message.error(l('登录已过期，请重新登录', 'Login expired, please log in again'));
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        
        const errorData = await response.json();
        throw new Error(errorData.error || l('同步GitHub数据失败', 'Failed to sync GitHub data'));
      }

      await response.json();
      message.success(l('GitHub数据同步成功！', 'GitHub sync succeeded!'));
      
      // 刷新指标数据和历史记录
      fetchMetric();
      fetchReports();
    } catch (error: any) {
      console.error('sync github failed:', error);
      message.error(error.message || l('同步GitHub数据失败', 'Failed to sync GitHub data'));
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
              <span>{l('GitHub同步配置', 'GitHub Sync Configuration')}</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message={l('同步说明', 'Sync Notes')}
            description={l('系统会按照设置的间隔自动从GitHub同步数据。您也可以点击下方按钮手动触发同步。', 'System will sync data from GitHub at configured intervals. You can also trigger sync manually below.')}
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label={l('仓库地址', 'Repository URL')}>
              {repoUrl ? (
                <a href={repoUrl} target="_blank" rel="noopener noreferrer">
                  {repoUrl}
                </a>
              ) : (
                l('未配置', 'Not configured')
              )}
            </Descriptions.Item>

            <Descriptions.Item label={l('同步间隔', 'Sync Interval')}>
              {config.syncInterval || l('未配置', 'Not configured')}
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
              {l('手动同步GitHub数据', 'Sync GitHub Data')}
            </Button>
            <Text type="secondary">{l('点击此按钮立即从GitHub同步最新数据', 'Click to sync latest data from GitHub now')}</Text>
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
              <span>{l('HTTP拉取配置', 'HTTP Pull Configuration')}</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message={l('拉取说明', 'Pull Notes')}
            description={l('系统会按照设置的间隔自动从API拉取数据。您也可以点击下方按钮手动触发拉取。', 'System will pull data from API at configured intervals. You can also trigger pull manually below.')}
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label={l('API地址', 'API URL')}>
              {config.apiUrl || l('未配置', 'Not configured')}
            </Descriptions.Item>

            <Descriptions.Item label={l('拉取间隔', 'Pull Interval')}>
              {config.pullInterval || l('未配置', 'Not configured')}
            </Descriptions.Item>

            <Descriptions.Item label={l('响应值路径', 'Response Value Path')}>
              {config.responseValuePath || l('未配置', 'Not configured')}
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
              {l('手动触发拉取', 'Trigger Pull')}
            </Button>
            <Text type="secondary">{l('点击此按钮立即从API拉取最新数据', 'Click to pull latest data from API now')}</Text>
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
          message: l("数据更新说明（可选）", "Data update note (optional)")
        };
      } else {
        // 如果是简单字段名，直接使用
        pushDataExample = {
          [valueField]: 123,
          message: l("数据更新说明（可选）", "Data update note (optional)")
        };
      }

      return (
        <Card
          title={
            <Space>
              <SendOutlined />
              <span>{l('HTTP推送配置', 'HTTP Push Configuration')}</span>
            </Space>
          }
          style={{ marginTop: '16px' }}
        >
          <Alert
            message={l('推送说明', 'Push Notes')}
            description={l('使用以下信息向您的指标推送数据。请妥善保管认证令牌，不要泄露给他人。', 'Use the following information to push data to your metric. Keep auth token safe and do not expose it.')}
            type="info"
            showIcon
            style={{ marginBottom: '16px' }}
          />

          <Descriptions column={1} bordered>
            <Descriptions.Item label="Webhook URL">
              <Input.Group compact>
                <Input
                  value={config.webhookUrl || l('未生成', 'Not generated')}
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

            <Descriptions.Item label={l('认证令牌', 'Auth Token')}>
              <Input.Group compact>
                <Input.Password
                  value={config.authToken || l('未生成', 'Not generated')}
                  readOnly
                  style={{ width: 'calc(100% - 32px)' }}
                />
                <Button
                  icon={<CopyOutlined />}
                  onClick={() => copyToClipboard(config.authToken || '', l('认证令牌', 'Auth Token'))}
                  disabled={!config.authToken}
                />
              </Input.Group>
            </Descriptions.Item>

            <Descriptions.Item label={l('数据格式', 'Data Format')}>
              {config.dataFormat || 'JSON'}
            </Descriptions.Item>

            <Descriptions.Item label={l('字段JSON Path Selector', 'Field JSON Path Selector')}>
              {config.valueField || l('未配置', 'Not configured')}
            </Descriptions.Item>
          </Descriptions>

          <Divider />

          <Typography.Title level={5}>{l('推送示例', 'Push Example')}</Typography.Title>

          {/* JSON数据示例 */}
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <Typography.Text strong>{l('JSON数据格式：', 'JSON data format:')}</Typography.Text>
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(JSON.stringify(pushDataExample, null, 2), l('JSON示例', 'JSON example'))}
              >
                {l('复制JSON', 'Copy JSON')}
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
              <Typography.Text strong>{l('cURL命令示例：', 'cURL command example:')}</Typography.Text>
              <Button
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(
                  `curl -X POST "${config.webhookUrl || 'YOUR_WEBHOOK_URL'}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${config.authToken || 'YOUR_AUTH_TOKEN'}" \\\n  -d '${JSON.stringify(pushDataExample, null, 2)}'`,
                  l('cURL命令', 'cURL command')
                )}
              >
                {l('复制命令', 'Copy command')}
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
      title: l('时间', 'Time'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: l('数值', 'Value'),
      dataIndex: 'value',
      key: 'value',
      render: (value: number) => (
        <Text strong>
          {value} {metric?.unit}
        </Text>
      ),
    },
    {
      title: l('变化', 'Change'),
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
      title: l('说明', 'Description'),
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
    return <div>{t('common.loading')}</div>;
  }

  const typeInfo = getMetricTypeInfo(metric.type);
  const latestReport = reports[reports.length - 1];

  return (
    <div className="metric-detail-page">
      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>{metric.name}</Title>
          <Text type="secondary">{metric.description || l('暂无描述', 'No description')}</Text>
        </div>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              fetchMetric();
              fetchReports();
            }}
          >
            {l('刷新', 'Refresh')}
          </Button>
          <Button
            icon={<EditOutlined />}
            onClick={() => navigate(`/products/${productId}/metrics/${metricId}/edit`)}
          >
            {l('编辑', 'Edit')}
          </Button>
          <Button
            icon={<SettingOutlined />}
            onClick={() => navigate(`/products/${productId}/metrics/${metricId}/alerts`)}
          >
            {l('提醒配置', 'Alert Configuration')}
          </Button>
          {/* 导出 CSV：用户要拿数据去汇报/贴周报。带 token 请求由后端返回附件，
              因此用 fetch + blob，而不是直接开新窗口（新窗口带不了 Authorization 头）。 */}
          <Button
            icon={<DownloadOutlined />}
            onClick={async () => {
              try {
                const token = localStorage.getItem('token');
                const res = await fetch(
                  `${API_URL}/metrics/${metricId}/history.csv?days=30`,
                  { headers: { Authorization: `Bearer ${token}` } },
                );
                if (!res.ok) throw new Error('export failed');
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `metric-${metricId}-history.csv`;
                a.click();
                URL.revokeObjectURL(url);
              } catch {
                message.error(l('导出失败', 'Export failed'));
              }
            }}
          >
            {l('导出 CSV', 'Export CSV')}
          </Button>
          {/* 导入历史：从别的工具/表格迁徙过来时，没有历史就没有周对比、月趋势、
              动量与异常基线——产品值钱的「结论」全都要先有基准。 */}
          <Button
            icon={<UploadOutlined />}
            onClick={() => setHistoryImportOpen(true)}
            data-testid="metric-history-import-open"
          >
            {l('导入历史', 'Import history')}
          </Button>
          {/* 试响：配完提醒后立刻验证「增长时会不会响」，不用等真实增长。 */}
          <Button
            icon={<PlayCircleOutlined />}
            onClick={() => setDryRunOpen(true)}
          >
            {l('试响', 'Dry run')}
          </Button>
          {/* 从指标页进入助手时带上 metric_id：后端会据此锁定当前指标并在上下文里
              附上它的提醒，模型不必反问「你说的是哪个指标」。 */}
          <Button
            icon={<RobotOutlined />}
            onClick={() => navigate(`/products/${productId}/ai?metric_id=${metricId}`)}
          >
            {l('问 AI', 'Ask AI')}
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={() => {
              Modal.confirm({
                title: l('确定要删除这个指标吗？', 'Are you sure you want to delete this metric?'),
                content: l('删除后将无法恢复，相关的历史数据也会被删除。', 'This action cannot be undone and related history data will be removed.'),
                onOk: handleDeleteMetric,
                okText: t('common.confirm'),
                cancelText: t('common.cancel'),
              });
            }}
          >
            {l('删除', 'Delete')}
          </Button>
        </Space>
      </div>

      {/* 指标概览 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('metricDetail.currentValue')}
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
              title={t('metricDetail.recentChange')}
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
              title={t('metricDetail.historyCount')}
              value={reports.length}
              suffix={t('metricDetail.historyUnit')}
              valueStyle={{ color: '#722ed1' }}
              prefix={<HistoryOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* 详细信息和图表 */}
      <Tabs defaultActiveKey="overview">
        <TabPane tab={l('概览信息', 'Overview')} key="overview">
          <Card>
            <Descriptions title={t('metricDetail.detailsTitle')} bordered column={2}>
              <Descriptions.Item label={l('指标名称', 'Metric Name')}>{metric.name}</Descriptions.Item>
              <Descriptions.Item label={l('状态', 'Status')}>
                <Switch
                  checked={metric.enabled}
                  onChange={handleToggleStatus}
                  checkedChildren={l('启用', 'Enabled')}
                  unCheckedChildren={l('禁用', 'Disabled')}
                />
              </Descriptions.Item>
              <Descriptions.Item label={l('数据类型', 'Data Type')}>
                <Tag color={typeInfo.color} icon={typeInfo.icon}>
                  {typeInfo.text}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={l('单位', 'Unit')}>{metric.unit || '-'}</Descriptions.Item>
              <Descriptions.Item label={l('创建时间', 'Created At')}>
                {new Date(metric.created_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label={l('更新时间', 'Updated At')}>
                {new Date(metric.updated_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label={l('配置信息', 'Configuration')} span={2}>
                <Text code style={{ wordBreak: 'break-all' }}>
                  {metric.config || l('无配置', 'No configuration')}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={l('描述', 'Description')} span={2}>
                {metric.description || l('暂无描述', 'No description')}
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

        <TabPane tab={l('趋势图表', 'Trend Chart')} key="chart">
          <Card>
            {reports.length > 0 ? (
              <MetricChart
                title={`${metric.name} ${l('趋势图', 'Trend')}`}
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
                {l('暂无历史数据', 'No history data')}
              </div>
            )}
          </Card>
        </TabPane>

        <TabPane tab={l('历史记录', 'History')} key="history">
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
                showTotal: (total) => l(`共 ${total} 条记录`, `Total ${total} records`),
              }}
              locale={{
                emptyText: l('暂无历史数据', 'No history data'),
              }}
            />
          </Card>
        </TabPane>
      </Tabs>


      <DryRunDrawer
        metricId={parseInt(metricId || '0', 10) || undefined}
        open={dryRunOpen}
        onClose={() => setDryRunOpen(false)}
      />

      <MetricHistoryImport
        metricId={metricId || ''}
        open={historyImportOpen}
        onClose={() => setHistoryImportOpen(false)}
        onImported={() => {
          fetchMetric();
          fetchReports();
        }}
        l={l}
      />
    </div>
  );
};

export default MetricDetail;
