import React from 'react';
import { Form, Input, Select, Typography, Alert } from 'antd';
import { BarChartOutlined, InfoCircleOutlined } from '@ant-design/icons';
import './CustomMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface CustomMetricConfigProps {
  // 可以添加props如果需要
}

const CustomMetricConfig: React.FC<CustomMetricConfigProps> = () => {
  return (
    <div className="custom-metric-config">
      <div className="config-header">
        <BarChartOutlined className="config-icon" />
        <Text strong>自定义指标配置</Text>
      </div>

      <Alert
        message="自定义指标说明"
        description="自定义指标需要您手动上报数据。您可以通过API接口或者管理界面手动录入指标数据。"
        type="info"
        icon={<InfoCircleOutlined />}
        showIcon
        className="config-alert"
      />

      <Form.Item
        name={['config', 'dataSource']}
        label="数据来源"
        rules={[{ required: true, message: '请选择数据来源' }]}
      >
        <Select placeholder="选择数据来源" size="large">
          <Option value="manual">手动录入</Option>
          <Option value="api">API上报</Option>
          <Option value="import">文件导入</Option>
          <Option value="database">数据库查询</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'updateFrequency']}
        label="更新频率"
        extra="指标数据的预期更新频率"
      >
        <Select placeholder="选择更新频率" size="large" defaultValue="daily">
          <Option value="realtime">实时</Option>
          <Option value="hourly">每小时</Option>
          <Option value="daily">每天</Option>
          <Option value="weekly">每周</Option>
          <Option value="monthly">每月</Option>
          <Option value="manual">手动更新</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'dataType']}
        label="数据类型"
        extra="指标数值的数据类型"
      >
        <Select placeholder="选择数据类型" size="large" defaultValue="integer">
          <Option value="integer">整数</Option>
          <Option value="decimal">小数</Option>
          <Option value="percentage">百分比</Option>
          <Option value="currency">货币</Option>
          <Option value="duration">时长</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'minValue']}
        label="最小值 (可选)"
        extra="指标的最小有效值"
      >
        <Input
          type="number"
          placeholder="0"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'maxValue']}
        label="最大值 (可选)"
        extra="指标的最大有效值"
      >
        <Input
          type="number"
          placeholder="1000000"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'defaultValue']}
        label="默认值 (可选)"
        extra="指标的初始默认值"
      >
        <Input
          type="number"
          placeholder="0"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'aggregationMethod']}
        label="聚合方式"
        extra="多个数据点的聚合计算方式"
      >
        <Select placeholder="选择聚合方式" size="large" defaultValue="sum">
          <Option value="sum">求和</Option>
          <Option value="average">平均值</Option>
          <Option value="max">最大值</Option>
          <Option value="min">最小值</Option>
          <Option value="count">计数</Option>
          <Option value="latest">最新值</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'formula']}
        label="计算公式 (可选)"
        extra="如果需要基于其他指标计算，请输入计算公式"
      >
        <TextArea
          rows={2}
          placeholder="例如：(指标A + 指标B) / 指标C * 100"
          maxLength={500}
          showCount
        />
      </Form.Item>

      <Form.Item
        name={['config', 'tags']}
        label="标签 (可选)"
        extra="用于分类和筛选的标签，多个标签用逗号分隔"
      >
        <Input
          placeholder="业务指标, 核心KPI, 月度目标"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'notes']}
        label="备注说明 (可选)"
        extra="关于这个指标的详细说明或使用注意事项"
      >
        <TextArea
          rows={3}
          placeholder="描述指标的业务含义、计算逻辑、使用场景等"
          maxLength={500}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default CustomMetricConfig;
