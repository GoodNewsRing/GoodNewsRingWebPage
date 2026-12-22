/**
 * 指标数值的显示格式化。
 *
 * 指标变化量是浮点相减的结果，直接渲染会出现 0.0799999999999403 这种尾巴。
 * 统一按最多两位小数格式化，整数不带小数位。
 */
export const formatMetricNumber = (value: number): string => {
  if (!Number.isFinite(value)) return String(value);
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
};
