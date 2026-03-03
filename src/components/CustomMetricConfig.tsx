import React from 'react';
import { Form, Input, Select, Typography, Alert } from 'antd';
import { BarChartOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import DurationInput from './DurationInput';
import './CustomMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface CustomMetricConfigProps {
  // 可以添加props如果需要
}

const CustomMetricConfig: React.FC<CustomMetricConfigProps> = () => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  return (
    <div className="custom-metric-config">
      <div className="config-header">
        <BarChartOutlined className="config-icon" />
        <Text strong>{l('自定义指标配置', 'Custom Metric Configuration')}</Text>
      </div>

      <Alert
        message={l('自定义指标说明', 'Custom Metric Notes')}
        description={l('自定义指标需要您手动上报数据。您可以通过API接口或者管理界面手动录入指标数据。', 'Custom metrics require manual reporting. You can submit values via API or management UI.')}
        type="info"
        icon={<InfoCircleOutlined />}
        showIcon
        className="config-alert"
      />

      <Form.Item
        name={['config', 'dataSource']}
        label={l('数据来源', 'Data Source')}
        rules={[{ required: true, message: l('请选择数据来源', 'Please select data source') }]}
      >
        <Select placeholder={l('选择数据来源', 'Select data source')} size="large">
          <Option value="manual">{l('手动录入', 'Manual Input')}</Option>
          <Option value="api">{l('API上报', 'API Report')}</Option>
          <Option value="import">{l('文件导入', 'File Import')}</Option>
          <Option value="database">{l('数据库查询', 'Database Query')}</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'updateFrequency']}
        label={l('更新频率', 'Update Frequency')}
        extra={l('指标数据的预期更新频率，最低1秒，最长1年', 'Expected update frequency, minimum 1 second, maximum 1 year')}
        rules={[
          { required: true, message: l('请设置更新频率', 'Please set update frequency') }
        ]}
      >
        <DurationInput
          placeholder={l('请输入更新频率', 'Please enter update frequency')}
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'dataType']}
        label={l('数据类型', 'Data Type')}
        extra={l('指标数值的数据类型', 'Numeric data type')}
      >
        <Select placeholder={l('选择数据类型', 'Select data type')} size="large" defaultValue="integer">
          <Option value="integer">{l('整数', 'Integer')}</Option>
          <Option value="decimal">{l('小数', 'Decimal')}</Option>
          <Option value="percentage">{l('百分比', 'Percentage')}</Option>
          <Option value="currency">{l('货币', 'Currency')}</Option>
          <Option value="duration">{l('时长', 'Duration')}</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'minValue']}
        label={l('最小值 (可选)', 'Minimum (Optional)')}
        extra={l('指标的最小有效值', 'Minimum valid value')}
      >
        <Input
          type="number"
          placeholder="0"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'maxValue']}
        label={l('最大值 (可选)', 'Maximum (Optional)')}
        extra={l('指标的最大有效值', 'Maximum valid value')}
      >
        <Input
          type="number"
          placeholder="1000000"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'defaultValue']}
        label={l('默认值 (可选)', 'Default Value (Optional)')}
        extra={l('指标的初始默认值', 'Initial default value')}
      >
        <Input
          type="number"
          placeholder="0"
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'aggregationMethod']}
        label={l('聚合方式', 'Aggregation Method')}
        extra={l('多个数据点的聚合计算方式', 'How to aggregate multiple data points')}
      >
        <Select placeholder={l('选择聚合方式', 'Select aggregation method')} size="large" defaultValue="sum">
          <Option value="sum">{l('求和', 'Sum')}</Option>
          <Option value="average">{l('平均值', 'Average')}</Option>
          <Option value="max">{l('最大值', 'Maximum')}</Option>
          <Option value="min">{l('最小值', 'Minimum')}</Option>
          <Option value="count">{l('计数', 'Count')}</Option>
          <Option value="latest">{l('最新值', 'Latest')}</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name={['config', 'formula']}
        label={l('计算公式 (可选)', 'Formula (Optional)')}
        extra={l('如果需要基于其他指标计算，请输入计算公式', 'If you need calculation based on other metrics, input formula')}
      >
        <TextArea
          rows={2}
          placeholder={l('例如：(指标A + 指标B) / 指标C * 100', 'e.g. (MetricA + MetricB) / MetricC * 100')}
          maxLength={500}
          showCount
        />
      </Form.Item>

      <Form.Item
        name={['config', 'tags']}
        label={l('标签 (可选)', 'Tags (Optional)')}
        extra={l('用于分类和筛选的标签，多个标签用逗号分隔', 'Tags for classification and filtering, separated by commas')}
      >
        <Input
          placeholder={l('业务指标, 核心KPI, 月度目标', 'Business metric, Core KPI, Monthly target')}
          size="large"
        />
      </Form.Item>

      <Form.Item
        name={['config', 'notes']}
        label={l('备注说明 (可选)', 'Notes (Optional)')}
        extra={l('关于这个指标的详细说明或使用注意事项', 'Detailed description or usage notes')}
      >
        <TextArea
          rows={3}
          placeholder={l('描述指标的业务含义、计算逻辑、使用场景等', 'Describe business meaning, calculation logic, and scenarios')}
          maxLength={500}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default CustomMetricConfig;
