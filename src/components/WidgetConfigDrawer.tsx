import React, { useEffect, useMemo } from 'react';
import { Drawer, Form, Input, Select, Slider, ColorPicker, Radio, Button, Space, Empty, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { InputNumber } from 'antd';
import type { DashboardWidgetModel, DashboardWidgetInput, WidgetType } from '../services/dashboardWidgetService';
import type { WidgetMetricOption } from './DashboardWidget';

const { Text } = Typography;

export interface WidgetTypeMeta {
  type: WidgetType;
  label: string;
  /** 需要几个指标：single / multi / none */
  metrics: 'single' | 'multi' | 'none';
}

/** 图表类型清单。label 走 i18n，这里只放类型与指标需求。 */
export const WIDGET_TYPE_META: WidgetTypeMeta[] = [
  { type: 'stat', label: '数值卡', metrics: 'single' },
  { type: 'line', label: '折线图', metrics: 'single' },
  { type: 'area', label: '面积图', metrics: 'single' },
  { type: 'gauge', label: '仪表盘', metrics: 'single' },
  { type: 'bar', label: '柱状图', metrics: 'multi' },
  { type: 'pie', label: '环形图', metrics: 'multi' },
  { type: 'heatmap', label: '热力图', metrics: 'multi' },
  { type: 'events', label: '事件流', metrics: 'none' },
];

interface WidgetConfigDrawerProps {
  open: boolean;
  /** 编辑既有卡片时传入；新建时为空 */
  editing: DashboardWidgetModel | null;
  metricOptions: WidgetMetricOption[];
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: DashboardWidgetInput) => void;
}

const parseIDs = (raw: string): number[] => {
  try {
    const v = JSON.parse(raw || '[]');
    return Array.isArray(v) ? v.map(Number) : [];
  } catch {
    return [];
  }
};

/**
 * 看板卡片配置抽屉：选图表类型、指标、时间范围、颜色与宽度。
 * 新建与编辑共用，只靠 editing 是否为空区分。
 */
const WidgetConfigDrawer: React.FC<WidgetConfigDrawerProps> = ({
  open, editing, metricOptions, saving, onCancel, onSubmit,
}) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();

  const type: WidgetType = Form.useWatch('type', form) || 'stat';
  const meta = useMemo(
    () => WIDGET_TYPE_META.find((m) => m.type === type) || WIDGET_TYPE_META[0],
    [type],
  );

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        type: editing.type,
        title: editing.title,
        metric_ids: parseIDs(editing.metric_ids),
        span: editing.span,
        height: editing.height,
        time_range: editing.time_range,
        color: editing.color || undefined,
        threshold_value: editing.threshold_value || undefined,
        threshold_direction: editing.threshold_direction || '',
        threshold_color: editing.threshold_color || undefined,
      });
    } else {
      form.setFieldsValue({
        type: 'line',
        title: '',
        metric_ids: [],
        span: 6,
        height: 240,
        time_range: 30,
        color: undefined,
        threshold_value: undefined,
        threshold_direction: '',
        threshold_color: undefined,
      });
    }
  }, [open, editing, form]);

  const handleOk = async () => {
    const v = await form.validateFields();
    onSubmit({
      type: v.type,
      title: v.title || '',
      metric_ids: v.type === 'events' ? [] : (v.metric_ids || []),
      span: v.span ?? 6,
      order: editing?.order ?? 0,
      height: v.height ?? 240,
      time_range: v.time_range ?? 30,
      color: v.color ? (typeof v.color === 'string' ? v.color : v.color.toHexString()) : '',
      threshold_value: v.threshold_value ?? 0,
      threshold_direction: v.threshold_direction || '',
      threshold_color: v.threshold_color ? (typeof v.threshold_color === 'string' ? v.threshold_color : v.threshold_color.toHexString()) : '',
    });
  };

  /* 指标下拉：按产品分组，方便在多产品看板里找到目标指标 */
  const metricGroups = useMemo(() => {
    const byProduct = new Map<string, WidgetMetricOption[]>();
    metricOptions.forEach((m) => {
      const key = m.product_name || '未知产品';
      if (!byProduct.has(key)) byProduct.set(key, []);
      byProduct.get(key)!.push(m);
    });
    return Array.from(byProduct.entries()).map(([label, options]) => ({
      label,
      options: options.map((m) => ({ label: `${m.name}${m.unit ? ` (${m.unit})` : ''}`, value: m.id })),
    }));
  }, [metricOptions]);

  const showTimeRange = type === 'line' || type === 'area' || type === 'heatmap';

  return (
    <Drawer
      title={editing ? t('dashboard.editWidget', '编辑卡片') : t('dashboard.addWidget', '添加卡片')}
      open={open}
      width={420}
      onClose={onCancel}
      destroyOnClose
      extra={
        <Space>
          <Button onClick={onCancel}>{t('common.cancel')}</Button>
          <Button type="primary" loading={saving} onClick={handleOk}>{t('common.save', '保存')}</Button>
        </Space>
      }
    >
      {metricOptions.length === 0 ? (
        <Empty description={t('dashboard.noMetricsForWidget', '还没有指标，先去产品里接入一个')} />
      ) : (
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item label={t('dashboard.widgetType', '图表类型')} name="type" rules={[{ required: true }]}>
            <Radio.Group optionType="button" buttonStyle="solid" className="widget-type-group">
              {WIDGET_TYPE_META.map((m) => (
                <Radio.Button value={m.type} key={m.type}>{m.label}</Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>

          {meta.metrics !== 'none' && (
            <Form.Item
              label={t('dashboard.widgetMetrics', '指标')}
              name="metric_ids"
              rules={[{ required: true, message: t('dashboard.widgetMetricRequired', '请至少选择一个指标') }]}
            >
              <Select
                mode="multiple"
                showSearch
                optionFilterProp="label"
                placeholder={t('dashboard.widgetMetricPlaceholder', '选择要展示的指标')}
                options={metricGroups}
                maxTagCount={meta.metrics === 'single' ? 1 : undefined}
                onChange={(vals: number[]) => {
                  // 单指标类型只保留最后选中的那一个，避免用户以为能选多个
                  if (meta.metrics === 'single' && vals.length > 1) {
                    form.setFieldsValue({ metric_ids: [vals[0]] });
                  }
                }}
              />
            </Form.Item>
          )}

          <Form.Item label={t('dashboard.widgetTitle', '标题（可选）')} name="title" extra={t('dashboard.widgetTitleExtra', '留空则自动使用指标名')}>
            <Input maxLength={80} showCount placeholder={t('dashboard.widgetTitlePlaceholder', '例如：本周增长')} />
          </Form.Item>

          {showTimeRange && (
            <Form.Item label={t('dashboard.widgetTimeRange', '时间范围（天）')} name="time_range">
              <Select
                options={[
                  { label: t('dashboard.range7', '最近 7 天'), value: 7 },
                  { label: t('dashboard.range30', '最近 30 天'), value: 30 },
                  { label: t('dashboard.range90', '最近 90 天'), value: 90 },
                  { label: t('dashboard.range365', '最近一年'), value: 365 },
                ]}
              />
            </Form.Item>
          )}

          <Form.Item
            label={t('dashboard.widgetSpan', '宽度')}
            name="span"
            extra={t('dashboard.widgetSpanExtra', '占整行的比例：12 列满宽')}
          >
            <Slider min={2} max={12} step={1} marks={{ 3: '¼', 6: '半行', 12: '满行' }} />
          </Form.Item>

          <Form.Item label={t('dashboard.widgetHeight', '高度')} name="height">
            <Slider min={140} max={480} step={20} marks={{ 220: '紧凑', 320: '标准', 480: '加高' }} />
          </Form.Item>

          <Form.Item label={t('dashboard.widgetColor', '主题色')} name="color" extra={t('dashboard.widgetColorExtra', '不选则按图表类型自动配色')}>
            <ColorPicker
              allowClear
              showText
              format="hex"
              presets={[{
                label: t('dashboard.widgetColor', '主题色'),
                colors: ['#1677ff', '#722ed1', '#13c2c2', '#52c41a', '#fa8c16', '#eb2f96', '#c0202a', '#595959'],
              }]}
            />
          </Form.Item>

          {(type === 'stat' || type === 'gauge') && (
            <>
              <Form.Item
                label={t('dashboard.widgetThreshold', '阈值（可选）')}
                extra={t('dashboard.widgetThresholdExtra', '值越过阈值时，卡片用警示色突出显示')}
              >
                <Space.Compact style={{ width: '100%' }}>
                  <Form.Item name="threshold_direction" noStyle>
                    <Select
                      style={{ width: 110 }}
                      options={[
                        { label: t('dashboard.thresholdAbove', '高于'), value: 'above' },
                        { label: t('dashboard.thresholdBelow', '低于'), value: 'below' },
                      ]}
                      placeholder={t('dashboard.thresholdNone', '不设')}
                      allowClear
                    />
                  </Form.Item>
                  <Form.Item name="threshold_value" noStyle>
                    <InputNumber style={{ flex: 1 }} placeholder={t('dashboard.thresholdValue', '阈值')} />
                  </Form.Item>
                </Space.Compact>
              </Form.Item>
              <Form.Item label={t('dashboard.thresholdColor', '警示色')} name="threshold_color">
                <ColorPicker allowClear showText format="hex" />
              </Form.Item>
            </>
          )}

          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('dashboard.widgetHint', '保存后可拖拽卡片标题栏调整顺序。')}
          </Text>
        </Form>
      )}
    </Drawer>
  );
};

export default WidgetConfigDrawer;
