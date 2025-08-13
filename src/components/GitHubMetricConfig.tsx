import React from 'react';
import { Form, Input, Select, Typography } from 'antd';
import { GithubOutlined } from '@ant-design/icons';
import './GitHubMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface GitHubMetricConfigProps {
  metricType: string;
}

const GitHubMetricConfig: React.FC<GitHubMetricConfigProps> = ({ metricType }) => {
  return (
    <div className="github-metric-config">
      <div className="config-header">
        <GithubOutlined className="config-icon" />
        <Text strong>GitHub 配置</Text>
      </div>
      
      <Form.Item
        name={['config', 'repositoryUrl']}
        label="仓库地址"
        rules={[
          { required: true, message: '请输入GitHub仓库地址' },
          {
            pattern: /^https:\/\/github\.com\/[\w\-\.]+\/[\w\-\.]+$/,
            message: '请输入有效的GitHub仓库地址，格式：https://github.com/owner/repo'
          }
        ]}
      >
        <Input
          placeholder="https://github.com/owner/repo"
          size="large"
          prefix={<GithubOutlined />}
        />
      </Form.Item>

      <Form.Item
        name={['config', 'accessToken']}
        label="访问令牌 (可选)"
        extra="如果仓库是私有的，请提供GitHub Personal Access Token"
      >
        <Input.Password
          placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'branch']}
        label="分支 (可选)"
        extra="指定要监控的分支，默认为主分支"
      >
        <Input
          placeholder="main"
          size="large"
        />
      </Form.Item>

      {(metricType === 'github_issue' || metricType === 'github_pr') && (
        <Form.Item
          name={['config', 'state']}
          label="状态筛选"
          extra="选择要统计的Issue或PR状态"
        >
          <Select placeholder="选择状态" size="large" mode="multiple">
            <Option value="open">开放</Option>
            <Option value="closed">已关闭</Option>
            {metricType === 'github_pr' && <Option value="merged">已合并</Option>}
          </Select>
        </Form.Item>
      )}

      <Form.Item
        name={['config', 'labels']}
        label="标签筛选 (可选)"
        extra="只统计包含指定标签的Issue或PR，多个标签用逗号分隔"
      >
        <Input
          placeholder="bug, enhancement, feature"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'syncInterval']}
        label="同步频率"
        extra="数据同步的时间间隔"
      >
        <Select placeholder="选择同步频率" size="large" defaultValue="hourly">
          <Option value="realtime">实时</Option>
          <Option value="hourly">每小时</Option>
          <Option value="daily">每天</Option>
          <Option value="weekly">每周</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'description']}
        label="配置说明 (可选)"
        extra="描述这个配置的特殊用途或注意事项"
      >
        <TextArea
          rows={2}
          placeholder="例如：监控核心功能相关的Issue"
          maxLength={200}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default GitHubMetricConfig;
