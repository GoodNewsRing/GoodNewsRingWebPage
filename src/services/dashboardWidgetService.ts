import api from './api';

/** 与后端 DashboardWidgetType 对齐 */
export type WidgetType = 'line' | 'bar' | 'gauge' | 'pie' | 'stat' | 'area' | 'heatmap' | 'events';

export interface DashboardWidgetModel {
  id: number;
  user_id: number;
  type: WidgetType;
  title: string;
  /** JSON 数组字符串，例如 "[1,2]" */
  metric_ids: string;
  span: number;
  order: number;
  height: number;
  time_range: number;
  color: string;
  /** 阈值：值越过它时用 threshold_color（只在 stat / gauge 生效） */
  threshold_value?: number;
  threshold_direction?: 'above' | 'below' | '';
  threshold_color?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardWidgetInput {
  type: WidgetType;
  title: string;
  metric_ids: number[];
  span: number;
  order: number;
  height: number;
  time_range: number;
  color: string;
  threshold_value?: number;
  threshold_direction?: 'above' | 'below' | '';
  threshold_color?: string;
}

class DashboardWidgetService {
  async list(): Promise<DashboardWidgetModel[]> {
    const res = await api.get('/dashboard/widgets');
    return res.data.widgets || [];
  }

  async create(input: DashboardWidgetInput): Promise<DashboardWidgetModel> {
    const res = await api.post('/dashboard/widgets', input);
    return res.data.widget;
  }

  async update(id: number, input: DashboardWidgetInput): Promise<DashboardWidgetModel> {
    const res = await api.put(`/dashboard/widgets/${id}`, input);
    return res.data.widget;
  }

  async remove(id: number): Promise<void> {
    await api.delete(`/dashboard/widgets/${id}`);
  }

  async reorder(orders: Array<{ id: number; order: number }>): Promise<void> {
    await api.put('/dashboard/widgets/order', { orders });
  }
}

export const dashboardWidgetService = new DashboardWidgetService();
