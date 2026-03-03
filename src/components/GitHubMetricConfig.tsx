import React from 'react';
import { Form, Input, Select, Typography } from 'antd';
import { GithubOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import DurationInput from './DurationInput';
import './GitHubMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface GitHubMetricConfigProps {
  metricType: string;
}

const GitHubMetricConfig: React.FC<GitHubMetricConfigProps> = ({ metricType }) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  return (
    <div className="github-metric-config">
      <div className="config-header">
        <GithubOutlined className="config-icon" />
        <Text strong>{l('GitHub 配置', 'GitHub Configuration')}</Text>
      </div>
      
      <Form.Item
        name={['config', 'repositoryUrl']}
        label={l('仓库地址', 'Repository URL')}
        rules={[
          { required: true, message: l('请输入GitHub仓库地址', 'Please enter GitHub repository URL') },
          {
            pattern: /^https:\/\/github\.com\/[\w\-\.]+\/[\w\-\.]+$/,
            message: l('请输入有效的GitHub仓库地址，格式：https://github.com/owner/repo', 'Please enter a valid GitHub URL, format: https://github.com/owner/repo')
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
        label={l('访问令牌 (可选)', 'Access Token (Optional)')}
        extra={l('如果仓库是私有的，请提供GitHub Personal Access Token', 'For private repos, provide GitHub Personal Access Token')}
      >
        <Input.Password
          placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'branch']}
        label={l('分支 (可选)', 'Branch (Optional)')}
        extra={l('指定要监控的分支，默认为主分支', 'Specify branch to monitor, default is main')}
      >
        <Input
          placeholder="main"
          size="large"
        />
      </Form.Item>

      {(metricType === 'github_issue' || metricType === 'github_pr') && (
        <Form.Item
          name={['config', 'state']}
          label={l('状态筛选', 'State Filter')}
          extra={l('选择要统计的Issue或PR状态', 'Choose Issue/PR states to include')}
        >
          <Select placeholder={l('选择状态', 'Select state')} size="large" mode="multiple">
            <Option value="open">{l('开放', 'Open')}</Option>
            <Option value="closed">{l('已关闭', 'Closed')}</Option>
            {metricType === 'github_pr' && <Option value="merged">{l('已合并', 'Merged')}</Option>}
          </Select>
        </Form.Item>
      )}

      <Form.Item
        name={['config', 'labels']}
        label={l('标签筛选 (可选)', 'Label Filter (Optional)')}
        extra={l('只统计包含指定标签的Issue或PR，多个标签用逗号分隔', 'Only include Issues/PRs with specified labels, comma-separated')}
      >
        <Input
          placeholder="bug, enhancement, feature"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'syncInterval']}
        label={l('同步频率', 'Sync Interval')}
        extra={l('数据同步的时间间隔，最低1秒，最长1年', 'Sync interval, minimum 1 second and maximum 1 year')}
        rules={[
          { required: true, message: l('请设置同步频率', 'Please set sync interval') }
        ]}
      >
        <DurationInput
          placeholder={l('请输入同步频率', 'Please enter sync interval')}
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'description']}
        label={l('配置说明 (可选)', 'Description (Optional)')}
        extra={l('描述这个配置的特殊用途或注意事项', 'Describe special usage or notes for this config')}
      >
        <TextArea
          rows={2}
          placeholder={l('例如：监控核心功能相关的Issue', 'e.g. Monitor Issues related to core features')}
          maxLength={200}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default GitHubMetricConfig;
