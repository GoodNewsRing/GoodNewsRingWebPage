import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, API_URL } from '../config/api';
import {
  Typography,
  message,
  Tag,
  Row,
  Col,
  Table,
  Layout,
} from 'antd';
import { HttpMethodTag } from '../components/HttpMethodTag';
import {
  HomeOutlined,
  ApiOutlined,
  KeyOutlined,
  CodeOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import Breadcrumb from '../components/Breadcrumb';
import { CodeBlock } from '../components/CodeBlock';
import { TokenManager } from '../components/TokenManager';
import { NavigationSidebar, NavigationItem } from '../components/NavigationSidebar';
import { DocTabs, DocTabItem } from '../components/DocTabs';
import { MobileNavigation } from '../components/MobileNavigation';
import './ApiDocs.css';

const { Title, Text, Paragraph } = Typography;
const { Sider, Content } = Layout;

interface User {
  id: number;
  username: string;
  api_token: string;
}

const ApiDocs: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeNavKey, setActiveNavKey] = useState('overview');
  
  // Section refs for scroll tracking
  const sectionRefs = useRef<Map<string, HTMLElement | null>>(new Map());

  // 获取用户信息和API Token
  const fetchUserInfo = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('common.pleaseLogin', '请先登录'));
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
        throw new Error('Failed to fetch user info');
      }

      const data = await response.json();
      setUser(data.user);
    } catch (error) {
      console.error('获取用户信息失败:', error);
      message.error(t('apiDocs.fetchUserFailed', '获取用户信息失败'));
    } finally {
      setLoading(false);
    }
  }, [navigate, t]);

  // 重新生成API Token
  const regenerateApiToken = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      message.error(t('common.pleaseLogin', '请先登录'));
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
      throw new Error('Failed to regenerate API token');
    }

    const data = await response.json();
    setUser(prev => prev ? { ...prev, api_token: data.api_token } : null);
  };

  // 导航菜单项
  const navigationItems: NavigationItem[] = [
    {
      key: 'overview',
      label: t('apiDocs.overview', 'API 概览'),
      icon: <BookOutlined />,
    },
    {
      key: 'authentication',
      label: t('apiDocs.authentication', '认证方式'),
      icon: <KeyOutlined />,
      children: [
        { key: 'jwt-auth', label: 'JWT Token' },
        { key: 'api-token-auth', label: 'API Token' },
      ],
    },
    {
      key: 'endpoints',
      label: t('apiDocs.endpoints', 'API 端点'),
      icon: <ApiOutlined />,
      children: [
        { key: 'report-metric', label: t('apiDocs.reportMetric', '上报指标') },
      ],
    },
    {
      key: 'examples',
      label: t('apiDocs.codeExamples', '代码示例'),
      icon: <CodeOutlined />,
      children: [
        { key: 'javascript', label: 'JavaScript' },
        { key: 'python', label: 'Python' },
      ],
    },
  ];

  // API端点列表
  const apiEndpoints = [
    {
      method: 'POST',
      path: '/api-token/metrics/{metric_id}/report',
      description: t('apiDocs.reportMetricDesc', '上报指标数据'),
      auth: 'API Token',
    },
    {
      method: 'GET',
      path: '/api/products',
      description: t('apiDocs.getProductsDesc', '获取产品列表'),
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/products/{id}/metrics',
      description: t('apiDocs.getMetricsDesc', '获取产品指标列表'),
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/metrics/{metric_id}',
      description: t('apiDocs.getMetricDetailDesc', '获取指标详情'),
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/scenarios',
      description: t('apiDocs.getScenariosDesc', '获取预设接入场景'),
      auth: 'JWT Token',
    },
    {
      method: 'POST',
      path: '/api/scenarios/{key}/apply',
      description: t('apiDocs.applyScenarioDesc', '应用场景（建产品/指标/提醒/通知）'),
      auth: 'JWT Token',
    },
    {
      method: 'POST',
      path: '/api/ai/plan',
      description: t('apiDocs.aiPlanDesc', 'AI 规划：返回待授权动作，不写数据'),
      auth: 'JWT Token',
    },
    {
      method: 'POST',
      path: '/api/ai/execute',
      description: t('apiDocs.aiExecuteDesc', 'AI 执行：用户授权后逐条校验并执行'),
      auth: 'JWT Token',
    },
    {
      method: 'GET',
      path: '/api/ai/status',
      description: t('apiDocs.aiStatusDesc', 'AI 助手是否启用（公开）'),
      auth: t('apiDocs.public', '公开'),
    },
    {
      method: 'POST',
      path: '/api/notifications/{id}/test',
      description: t('apiDocs.testNotificationDesc', '发送一条测试通知（校验渠道是否真的可达）'),
      auth: 'JWT Token',
    },
  ];

  const columns = [
    {
      title: t('apiDocs.method', '方法'),
      dataIndex: 'method',
      key: 'method',
      render: (method: string) => <HttpMethodTag method={method} />,
    },
    {
      title: t('apiDocs.path', '路径'),
      dataIndex: 'path',
      key: 'path',
      render: (path: string) => <Text code>{path}</Text>,
    },
    {
      title: t('apiDocs.description', '描述'),
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: t('apiDocs.authMethod', '认证方式'),
      dataIndex: 'auth',
      key: 'auth',
      render: (auth: string) => (
        <Tag color={auth === 'API Token' ? 'purple' : 'cyan'}>{auth}</Tag>
      ),
    },
  ];

  // 设置 section ref
  const setSectionRef = (key: string) => (el: HTMLDivElement | null) => {
    sectionRefs.current.set(key, el);
  };

  useEffect(() => {
    fetchUserInfo();
  }, [fetchUserInfo]);

  if (loading) {
    return <div className="api-docs-loading">{t('common.loading', '加载中...')}</div>;
  }

  // 概览内容
  const OverviewContent = (
    <div ref={setSectionRef('overview')} className="doc-section">
      <Title level={3}>{t('apiDocs.overview', 'API概览')}</Title>
      <Paragraph>
        {t('apiDocs.overviewDesc', '捷音坊提供了完整的RESTful API，支持通过HTTP请求上报指标数据、获取产品信息等操作。API支持两种认证方式：')}
      </Paragraph>
      
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={12}>
          <div className="auth-card">
            <Title level={5}>JWT Token {t('apiDocs.auth', '认证')}</Title>
            <Text type="secondary">
              {t('apiDocs.jwtAuthDesc', '用于Web应用程序，通过登录获取JWT Token进行认证')}
            </Text>
          </div>
        </Col>
        <Col xs={24} md={12}>
          <div className="auth-card">
            <Title level={5}>API Token {t('apiDocs.auth', '认证')}</Title>
            <Text type="secondary">
              {t('apiDocs.apiTokenAuthDesc', '用于服务端应用程序，使用固定的API Token进行认证')}
            </Text>
          </div>
        </Col>
      </Row>

      <Title level={4}>{t('apiDocs.basicInfo', '基础信息')}</Title>
      <ul className="info-list">
        <li><Text strong>Base URL:</Text> <Text code>{API_BASE_URL}</Text></li>
        <li><Text strong>Content-Type:</Text> <Text code>application/json</Text></li>
        <li><Text strong>{t('apiDocs.encoding', '字符编码')}:</Text> <Text code>UTF-8</Text></li>
      </ul>

      <Title level={4}>{t('apiDocs.endpointList', 'API端点列表')}</Title>
      <Table
        columns={columns}
        dataSource={apiEndpoints}
        rowKey="path"
        pagination={false}
        size="small"
        className="endpoints-table"
      />
    </div>
  );

  // 上报指标内容
  const ReportMetricContent = (
    <div ref={setSectionRef('report-metric')} className="doc-section">
      <Title level={3}>{t('apiDocs.reportMetricTitle', '上报指标数据')}</Title>
      <Paragraph>
        {t('apiDocs.reportMetricIntro', '使用API Token方式上报指标数据，适用于服务端应用程序自动上报数据。')}
      </Paragraph>

      <Title level={4}>{t('apiDocs.requestInfo', '请求信息')}</Title>
      <ul className="info-list">
        <li><Text strong>URL:</Text> <Text code>POST /api-token/metrics/{'{metric_id}'}/report</Text></li>
        <li><Text strong>{t('apiDocs.auth', '认证')}:</Text> API Token</li>
        <li><Text strong>Content-Type:</Text> <Text code>application/json</Text></li>
      </ul>

      <Title level={4}>{t('apiDocs.requestHeaders', '请求头')}</Title>
      <CodeBlock
        code={`Authorization: Bearer ${user?.api_token || 'YOUR_API_TOKEN'}
Content-Type: application/json`}
        language="text"
        showLineNumbers={false}
      />

      <Title level={4}>{t('apiDocs.requestBody', '请求体')}</Title>
      <CodeBlock
        code={`{
  "value": 100,
  "message": "Metric data description (optional)"
}`}
        language="json"
      />

      <Title level={4}>{t('apiDocs.responseExample', '响应示例')}</Title>
      <CodeBlock
        code={`{
  "report": {
    "id": 123,
    "metric_id": 1,
    "product_id": 1,
    "user_id": 1,
    "value": 100,
    "change": 5,
    "message": "Metric data description",
    "created_at": "2024-01-01T12:00:00Z"
  }
}`}
        language="json"
      />

      <Title level={4}>cURL {t('apiDocs.example', '示例')}</Title>
      <CodeBlock
        code={`curl -X POST "${API_BASE_URL}/api-token/metrics/1/report" \\
  -H "Authorization: Bearer ${user?.api_token || 'YOUR_API_TOKEN'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "value": 100,
    "message": "GitHub Stars increased by 5"
  }'`}
        language="bash"
      />
    </div>
  );

  // JavaScript 示例内容
  const JavaScriptContent = (
    <div ref={setSectionRef('javascript')} className="doc-section">
      <Title level={3}>JavaScript {t('apiDocs.integrationExample', '集成示例')}</Title>
      <Paragraph>
        {t('apiDocs.jsIntroDesc', '以下是在JavaScript应用程序中集成API的示例代码。')}
      </Paragraph>

      <Title level={4}>{t('apiDocs.basicWrapper', '基础封装')}</Title>
      <CodeBlock
        code={`class GoodNewsRingAPI {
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
api.reportMetric(1, 150, 'GitHub Stars increased')
  .then(result => console.log('Report success:', result))
  .catch(error => console.error('Report failed:', error));`}
        language="javascript"
        title="browser.js"
      />

      <Title level={4}>Node.js {t('apiDocs.example', '示例')}</Title>
      <CodeBlock
        code={`const axios = require('axios');

class MetricsReporter {
  constructor(apiToken) {
    this.apiToken = apiToken;
    this.baseURL = '${API_BASE_URL}';
  }

  async reportGitHubStars(metricId, repoOwner, repoName) {
    try {
      // 获取GitHub仓库信息
      const githubResponse = await axios.get(
        \`https://api.github.com/repos/\${repoOwner}/\${repoName}\`
      );
      const stars = githubResponse.data.stargazers_count;

      // 上报到捷音坊
      const response = await axios.post(
        \`\${this.baseURL}/api-token/metrics/\${metricId}/report\`,
        { value: stars, message: \`GitHub Stars: \${stars}\` },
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
        language="javascript"
        title="node.js"
      />
    </div>
  );

  // Python 示例内容
  const PythonContent = (
    <div ref={setSectionRef('python')} className="doc-section">
      <Title level={3}>Python {t('apiDocs.integrationExample', '集成示例')}</Title>
      <Paragraph>
        {t('apiDocs.pythonIntroDesc', '以下是在Python应用程序中集成API的示例代码。')}
      </Paragraph>

      <Title level={4}>{t('apiDocs.basicWrapper', '基础封装')}</Title>
      <CodeBlock
        code={`import requests

class GoodNewsRingAPI:
    def __init__(self, api_token, base_url='${API_BASE_URL}'):
        self.api_token = api_token
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {api_token}',
            'Content-Type': 'application/json'
        }

    def report_metric(self, metric_id, value, message=''):
        """Report metric data"""
        url = f'{self.base_url}/api-token/metrics/{metric_id}/report'
        data = {'value': value, 'message': message}

        response = requests.post(url, headers=self.headers, json=data)
        response.raise_for_status()
        return response.json()

# Usage example
api = GoodNewsRingAPI('${user?.api_token || 'YOUR_API_TOKEN'}')

try:
    result = api.report_metric(1, 150, 'GitHub Stars increased')
    print('Report success:', result)
except requests.exceptions.RequestException as e:
    print('Report failed:', e)`}
        language="python"
        title="api_client.py"
      />

      <Title level={4}>{t('apiDocs.scheduledTask', '定时任务示例')}</Title>
      <CodeBlock
        code={`import requests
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
        """Fetch and report GitHub Stars"""
        try:
            # Fetch GitHub repository info
            github_url = f'https://api.github.com/repos/{repo_owner}/{repo_name}'
            github_response = requests.get(github_url)
            github_response.raise_for_status()

            stars = github_response.json()['stargazers_count']

            # Report to GoodNewsRing
            url = f'{self.base_url}/api-token/metrics/{metric_id}/report'
            data = {
                'value': stars,
                'message': f'GitHub Stars: {stars} at {datetime.now().isoformat()}'
            }

            response = requests.post(url, headers=self.headers, json=data)
            response.raise_for_status()

            print(f'${l('成功上报', 'Reported successfully')} {repo_owner}/{repo_name} Stars: {stars}')
            return response.json()

        except Exception as e:
            print(f'${l('上报失败', 'Report failed')}: {e}')
            return None

# Create reporter instance
reporter = MetricsReporter('${user?.api_token || 'YOUR_API_TOKEN'}')

# Scheduled task: report once per hour
schedule.every().hour.do(
    reporter.report_github_stars,
    metric_id=1,
    repo_owner='facebook',
    repo_name='react'
)

# Run scheduled task
while True:
    schedule.run_pending()
    time.sleep(60)`}
        language="python"
        title="scheduled_reporter.py"
      />
    </div>
  );

  // 标签页配置
  const tabItems: DocTabItem[] = [
    {
      key: 'overview',
      label: t('apiDocs.overview', '概览'),
      icon: <BookOutlined />,
      children: OverviewContent,
    },
    {
      key: 'report-metric',
      label: t('apiDocs.reportMetric', '上报指标'),
      icon: <ApiOutlined />,
      children: ReportMetricContent,
    },
    {
      key: 'javascript',
      label: 'JavaScript',
      icon: <CodeOutlined style={{ color: '#f7df1e' }} />,
      children: JavaScriptContent,
    },
    {
      key: 'python',
      label: 'Python',
      icon: <CodeOutlined style={{ color: '#3776ab' }} />,
      children: PythonContent,
    },
  ];

  return (
    <div className="api-docs-page">
      {/* 面包屑导航 */}
      <Breadcrumb
        items={[
          { 
            title: (
              <span>
                <HomeOutlined style={{ marginRight: 4 }} />
                {t('breadcrumb.home')}
              </span>
            ), 
            path: '/dashboard' 
          },
          { 
            title: (
              <span>
                <ApiOutlined style={{ marginRight: 4 }} />
                {t('apiDocs.title')}
              </span>
            )
          },
        ]}
      />

      {/* 页面标题 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <ApiOutlined /> {t('apiDocs.title', 'API文档')}
          </Title>
          <Text type="secondary">
            {t('apiDocs.subtitle', '了解如何使用HTTP API方式上报指标数据，集成到您的应用程序中')}
          </Text>
        </div>
      </div>

      {/* 双栏布局 */}
      <Layout className="api-docs-layout">
        <Sider
          width={240}
          className="api-docs-sider"
          breakpoint="lg"
          collapsedWidth={0}
          trigger={null}
        >
          <NavigationSidebar
            items={navigationItems}
            activeKey={activeNavKey}
            onSelect={setActiveNavKey}
            sectionRefs={sectionRefs.current}
          />
        </Sider>
        
        <Content className="api-docs-content">
          {/* API Token管理 */}
          <TokenManager
            token={user?.api_token || ''}
            onRegenerate={regenerateApiToken}
          />

          {/* 文档内容标签页 */}
          <DocTabs
            items={tabItems}
            defaultActiveKey="overview"
            onTabChange={setActiveNavKey}
          />
        </Content>
      </Layout>

      {/* 移动端底部导航 */}
      <MobileNavigation
        activeKey={activeNavKey}
        onSelect={(key) => {
          setActiveNavKey(key);
          // 滚动到对应区域
          const element = sectionRefs.current.get(key);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }}
      />
    </div>
  );
};

export default ApiDocs;
