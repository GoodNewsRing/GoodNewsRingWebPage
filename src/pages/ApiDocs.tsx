import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, API_URL } from '../config/api';
import {
  Card,
  Typography,
  Tabs,
  Space,
  Button,
  message,
  Breadcrumb,
  Alert,
  Modal,
  Tag,
  Row,
  Col,
  Input,
  Table
} from 'antd';
import {
  HomeOutlined,
  ApiOutlined,
  CopyOutlined,
  ReloadOutlined,
  KeyOutlined,
  CodeOutlined,
  BookOutlined
} from '@ant-design/icons';
import './ApiDocs.css';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;


interface User {
  id: number;
  username: string;
  api_token: string;
}

const ApiDocs: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // 获取用户信息和API Token
  const fetchUserInfo = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_URL}/user`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取用户信息失败');
      }

      const data = await response.json();
      setUser(data.user);
    } catch (error) {
      console.error('获取用户信息失败:', error);
      message.error('获取用户信息失败');
    } finally {
      setLoading(false);
    }
  };

  // 重新生成API Token
  const regenerateApiToken = () => {
    Modal.confirm({
      title: '确认重新生成API Token？',
      content: (
        <div>
          <p>重新生成后，旧的API Token将立即失效。</p>
          <p style={{ color: '#ff4d4f', marginTop: '8px' }}>
            <strong>⚠️ 警告：</strong>所有使用旧Token的应用程序将无法继续访问API，请确保及时更新。
          </p>
        </div>
      ),
      okText: '确认生成',
      cancelText: '取消',
      okType: 'danger',
      async onOk() {
        try {
          const token = localStorage.getItem('token');
          if (!token) {
            message.error('请先登录');
            return;
          }

          const response = await fetch(`${API_URL}/user/renew-token`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });

          if (!response.ok) {
            throw new Error('重新生成API Token失败');
          }

          const data = await response.json();
          setUser(prev => prev ? { ...prev, api_token: data.api_token } : null);
          message.success('API Token已重新生成');
        } catch (error) {
          console.error('重新生成API Token失败:', error);
          message.error('重新生成API Token失败');
        }
      },
    });
  };

  // 复制到剪贴板
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success('已复制到剪贴板');
    }).catch(() => {
      message.error('复制失败');
    });
  };

  // API端点列表
  const apiEndpoints = [
    {
      method: 'POST',
      path: '/api-token/metrics/{metric_id}/report',
      description: '上报指标数据',
      auth: 'API Token',
    },
    {
      method: 'GET',
      path: '/api/products',
      description: '获取产品列表',
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/products/{id}/metrics',
      description: '获取产品指标列表',
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/metrics/{metric_id}',
      description: '获取指标详情',
      auth: 'JWT Token',
    },
  ];

  const columns = [
    {
      title: '方法',
      dataIndex: 'method',
      key: 'method',
      render: (method: string) => (
        <Tag color={method === 'GET' ? 'blue' : method === 'POST' ? 'green' : 'orange'}>
          {method}
        </Tag>
      ),
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
      render: (path: string) => <Text code>{path}</Text>,
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: '认证方式',
      dataIndex: 'auth',
      key: 'auth',
      render: (auth: string) => (
        <Tag color={auth === 'API Token' ? 'purple' : 'cyan'}>
          {auth}
        </Tag>
      ),
    },
  ];

  useEffect(() => {
    fetchUserInfo();
  }, []);

  if (loading) {
    return <div>加载中...</div>;
  }

  return (
    <div className="api-docs-page">
      {/* 面包屑导航 */}
      <Breadcrumb style={{ marginBottom: '24px' }}>
        <Breadcrumb.Item>
          <HomeOutlined />
          <span onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            首页
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <ApiOutlined />
          <span style={{ marginLeft: '8px' }}>API文档</span>
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* 页面标题 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <ApiOutlined /> API文档
          </Title>
          <Text type="secondary">
            了解如何使用HTTP API方式上报指标数据，集成到您的应用程序中
          </Text>
        </div>
      </div>

      {/* API Token管理 */}
      <Card title={<><KeyOutlined /> API Token管理</>} style={{ marginBottom: '24px' }}>
        <Alert
          message="API Token用于身份验证"
          description="请妥善保管您的API Token，不要在公开场所泄露。如果Token泄露，请立即重新生成。"
          type="warning"
          showIcon
          style={{ marginBottom: '16px' }}
        />
        
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={16}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text strong>您的API Token:</Text>
              <Input.Group compact>
                <Input
                  value={user?.api_token || ''}
                  readOnly
                  style={{ width: 'calc(100% - 80px)' }}
                  placeholder="API Token"
                />
                <Button
                  icon={<CopyOutlined />}
                  onClick={() => copyToClipboard(user?.api_token || '')}
                >
                  复制
                </Button>
              </Input.Group>
            </Space>
          </Col>
          <Col xs={24} lg={8}>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={regenerateApiToken}
              block
            >
              重新生成Token
            </Button>
          </Col>
        </Row>
      </Card>

      {/* API文档内容 */}
      <Tabs defaultActiveKey="overview">
        <TabPane tab={<><BookOutlined /> 概览</>} key="overview">
          <Card>
            <Title level={3}>API概览</Title>
            <Paragraph>
              捷音坊提供了完整的RESTful API，支持通过HTTP请求上报指标数据、获取产品信息等操作。
              API支持两种认证方式：
            </Paragraph>
            
            <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
              <Col xs={24} md={12}>
                <Card size="small" title="JWT Token认证">
                  <Text>用于Web应用程序，通过登录获取JWT Token进行认证</Text>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card size="small" title="API Token认证">
                  <Text>用于服务端应用程序，使用固定的API Token进行认证</Text>
                </Card>
              </Col>
            </Row>

            <Title level={4}>基础信息</Title>
            <ul>
              <li><Text strong>Base URL:</Text> <Text code>{API_BASE_URL}</Text></li>
              <li><Text strong>Content-Type:</Text> <Text code>application/json</Text></li>
              <li><Text strong>字符编码:</Text> <Text code>UTF-8</Text></li>
            </ul>

            <Title level={4}>API端点列表</Title>
            <Table
              columns={columns}
              dataSource={apiEndpoints}
              rowKey="path"
              pagination={false}
              size="small"
            />
          </Card>
        </TabPane>

        <TabPane tab={<><CodeOutlined /> 上报指标</>} key="report-metric">
          <Card>
            <Title level={3}>上报指标数据</Title>
            <Paragraph>
              使用API Token方式上报指标数据，适用于服务端应用程序自动上报数据。
            </Paragraph>

            <Title level={4}>请求信息</Title>
            <ul>
              <li><Text strong>URL:</Text> <Text code>POST /api-token/metrics/{`{metric_id}`}/report</Text></li>
              <li><Text strong>认证:</Text> API Token</li>
              <li><Text strong>Content-Type:</Text> <Text code>application/json</Text></li>
            </ul>

            <Title level={4}>请求头</Title>
            <pre className="code-block">
{`Authorization: Bearer ${user?.api_token || 'YOUR_API_TOKEN'}
Content-Type: application/json`}
            </pre>

            <Title level={4}>请求体</Title>
            <pre className="code-block">
{`{
  "value": 100,
  "message": "指标数据描述（可选）"
}`}
            </pre>

            <Title level={4}>响应示例</Title>
            <pre className="code-block">
{`{
  "report": {
    "id": 123,
    "metric_id": 1,
    "product_id": 1,
    "user_id": 1,
    "value": 100,
    "change": 5,
    "message": "指标数据描述",
    "created_at": "2024-01-01T12:00:00Z"
  }
}`}
            </pre>

            <Title level={4}>cURL示例</Title>
            <pre className="code-block">
{`curl -X POST "${API_BASE_URL}/api-token/metrics/1/report" \\
  -H "Authorization: Bearer ${user?.api_token || 'YOUR_API_TOKEN'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "value": 100,
    "message": "GitHub Stars增加了5个"
  }'`}
            </pre>

            <Button
              icon={<CopyOutlined />}
              onClick={() => copyToClipboard(`curl -X POST "${API_BASE_URL}/api-token/metrics/1/report" \\
  -H "Authorization: Bearer ${user?.api_token || 'YOUR_API_TOKEN'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "value": 100,
    "message": "GitHub Stars增加了5个"
  }'`)}
              style={{ marginTop: '8px' }}
            >
              复制cURL命令
            </Button>
          </Card>
        </TabPane>

        <TabPane tab={<><CodeOutlined /> JavaScript示例</>} key="javascript">
          <Card>
            <Title level={3}>JavaScript集成示例</Title>
            <Paragraph>
              以下是在JavaScript应用程序中集成API的示例代码。
            </Paragraph>

            <Title level={4}>基础封装</Title>
            <pre className="code-block">
{`class GoodNewsRingAPI {
  constructor(apiToken, baseURL = '${API_BASE_URL}') {
    this.apiToken = apiToken;
    this.baseURL = baseURL;
  }

  async reportMetric(metricId, value, message = '') {
    const response = await fetch(\`\${this.baseURL}/api-token/metrics/\${metricId}/report\`, {
      method: 'POST',
      headers: {
        'Authorization': \`Bearer \${this.apiToken}\`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ value, message }),
    });

    if (!response.ok) {
      throw new Error(\`API request failed: \${response.statusText}\`);
    }

    return response.json();
  }
}

// 使用示例
const api = new GoodNewsRingAPI('${user?.api_token || 'YOUR_API_TOKEN'}');

// 上报GitHub Stars数量
api.reportMetric(1, 150, 'GitHub Stars增加')
  .then(result => console.log('上报成功:', result))
  .catch(error => console.error('上报失败:', error));`}
            </pre>

            <Title level={4}>Node.js示例</Title>
            <pre className="code-block">
{`const axios = require('axios');

class MetricsReporter {
  constructor(apiToken) {
    this.apiToken = apiToken;
    this.baseURL = '${API_BASE_URL}';
  }

  async reportGitHubStars(metricId, repoOwner, repoName) {
    try {
      // 获取GitHub仓库信息
      const githubResponse = await axios.get(\`https://api.github.com/repos/\${repoOwner}/\${repoName}\`);
      const stars = githubResponse.data.stargazers_count;

      // 上报到捷音坊
      const response = await axios.post(
        \`\${this.baseURL}/api-token/metrics/\${metricId}/report\`,
        {
          value: stars,
          message: \`GitHub Stars: \${stars}\`
        },
        {
          headers: {
            'Authorization': \`Bearer \${this.apiToken}\`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('上报成功:', response.data);
      return response.data;
    } catch (error) {
      console.error('上报失败:', error.message);
      throw error;
    }
  }
}

// 使用示例
const reporter = new MetricsReporter('${user?.api_token || 'YOUR_API_TOKEN'}');
reporter.reportGitHubStars(1, 'facebook', 'react');`}
            </pre>

            <Button
              icon={<CopyOutlined />}
              onClick={() => copyToClipboard(`const axios = require('axios');

class MetricsReporter {
  constructor(apiToken) {
    this.apiToken = apiToken;
    this.baseURL = '${API_BASE_URL}';
  }

  async reportGitHubStars(metricId, repoOwner, repoName) {
    try {
      // 获取GitHub仓库信息
      const githubResponse = await axios.get(\`https://api.github.com/repos/\${repoOwner}/\${repoName}\`);
      const stars = githubResponse.data.stargazers_count;

      // 上报到捷音坊
      const response = await axios.post(
        \`\${this.baseURL}/api-token/metrics/\${metricId}/report\`,
        {
          value: stars,
          message: \`GitHub Stars: \${stars}\`
        },
        {
          headers: {
            'Authorization': \`Bearer \${this.apiToken}\`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('上报成功:', response.data);
      return response.data;
    } catch (error) {
      console.error('上报失败:', error.message);
      throw error;
    }
  }
}

// 使用示例
const reporter = new MetricsReporter('${user?.api_token || 'YOUR_API_TOKEN'}');
reporter.reportGitHubStars(1, 'facebook', 'react');`)}
              style={{ marginTop: '8px' }}
            >
              复制Node.js代码
            </Button>
          </Card>
        </TabPane>

        <TabPane tab={<><CodeOutlined /> Python示例</>} key="python">
          <Card>
            <Title level={3}>Python集成示例</Title>
            <Paragraph>
              以下是在Python应用程序中集成API的示例代码。
            </Paragraph>

            <Title level={4}>基础封装</Title>
            <pre className="code-block">
{`import requests
import json

class GoodNewsRingAPI:
    def __init__(self, api_token, base_url='${API_BASE_URL}'):
        self.api_token = api_token
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {api_token}',
            'Content-Type': 'application/json'
        }

    def report_metric(self, metric_id, value, message=''):
        """上报指标数据"""
        url = f'{self.base_url}/api-token/metrics/{metric_id}/report'
        data = {
            'value': value,
            'message': message
        }

        response = requests.post(url, headers=self.headers, json=data)
        response.raise_for_status()
        return response.json()

# 使用示例
api = GoodNewsRingAPI('${user?.api_token || 'YOUR_API_TOKEN'}')

try:
    result = api.report_metric(1, 150, 'GitHub Stars增加')
    print('上报成功:', result)
except requests.exceptions.RequestException as e:
    print('上报失败:', e)`}
            </pre>

            <Title level={4}>定时任务示例</Title>
            <pre className="code-block">
{`import requests
import schedule
import time
from datetime import datetime

class MetricsReporter:
    def __init__(self, api_token):
        self.api_token = api_token
        self.base_url = '${API_BASE_URL}'
        self.headers = {
            'Authorization': f'Bearer {api_token}',
            'Content-Type': 'application/json'
        }

    def report_github_stars(self, metric_id, repo_owner, repo_name):
        """获取并上报GitHub Stars数量"""
        try:
            # 获取GitHub仓库信息
            github_url = f'https://api.github.com/repos/{repo_owner}/{repo_name}'
            github_response = requests.get(github_url)
            github_response.raise_for_status()

            stars = github_response.json()['stargazers_count']

            # 上报到捷音坊
            url = f'{self.base_url}/api-token/metrics/{metric_id}/report'
            data = {
                'value': stars,
                'message': f'GitHub Stars: {stars} at {datetime.now().isoformat()}'
            }

            response = requests.post(url, headers=self.headers, json=data)
            response.raise_for_status()

            print(f'成功上报 {repo_owner}/{repo_name} Stars: {stars}')
            return response.json()

        except Exception as e:
            print(f'上报失败: {e}')
            return None

# 创建报告器实例
reporter = MetricsReporter('${user?.api_token || 'YOUR_API_TOKEN'}')

# 定时任务：每小时上报一次
schedule.every().hour.do(
    reporter.report_github_stars,
    metric_id=1,
    repo_owner='facebook',
    repo_name='react'
)

# 运行定时任务
while True:
    schedule.run_pending()
    time.sleep(60)`}
            </pre>

            <Button
              icon={<CopyOutlined />}
              onClick={() => copyToClipboard(`import requests
import json

class GoodNewsRingAPI:
    def __init__(self, api_token, base_url='${API_BASE_URL}'):
        self.api_token = api_token
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {api_token}',
            'Content-Type': 'application/json'
        }

    def report_metric(self, metric_id, value, message=''):
        """上报指标数据"""
        url = f'{self.base_url}/api-token/metrics/{metric_id}/report'
        data = {
            'value': value,
            'message': message
        }

        response = requests.post(url, headers=self.headers, json=data)
        response.raise_for_status()
        return response.json()

# 使用示例
api = GoodNewsRingAPI('${user?.api_token || 'YOUR_API_TOKEN'}')

try:
    result = api.report_metric(1, 150, 'GitHub Stars增加')
    print('上报成功:', result)
except requests.exceptions.RequestException as e:
    print('上报失败:', e)`)}
              style={{ marginTop: '8px' }}
            >
              复制Python代码
            </Button>
          </Card>
        </TabPane>
      </Tabs>
    </div>
  );
};

export default ApiDocs;
