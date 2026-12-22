import React, { useState } from 'react';
import { Button, Card, Dropdown, Empty, Space, Typography, message } from 'antd';
import {
  PlusOutlined, MoreOutlined, EditOutlined, DeleteOutlined, BarChartOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import DashboardWidget, { parseMetricIDs, type WidgetMetricOption } from './DashboardWidget';
import type { DashboardWidgetModel } from '../services/dashboardWidgetService';
import './DashboardBoard.css';

const { Text } = Typography;

/** 每个卡片按 span 占 12 列网格中的几列。 */
const COLUMNS = 12;

interface DashboardBoardProps {
  widgets: DashboardWidgetModel[];
  metricOptions: WidgetMetricOption[];
  events: Array<{ id: number; product_id: number; title: string; event_type: string; created_at: string }>;
  loading: boolean;
  onAdd: () => void;
  onEdit: (widget: DashboardWidgetModel) => void;
  onDelete: (widget: DashboardWidgetModel) => void;
  onReorder: (orders: Array<{ id: number; order: number }>) => Promise<void>;
  /** 空看板时引导用户去接指标（与既有空态一致的下一步） */
  onStartScenario?: () => void;
}

/** 卡片默认标题：用户没填题就取指标名，多指标时取第一个并注明「等 N 项」。 */
const resolveTitle = (w: DashboardWidgetModel, metricOptions: WidgetMetricOption[]): string => {
  if (w.title?.trim()) return w.title.trim();
  if (w.type === 'events') return '最近事件';
  const ids = parseMetricIDs(w.metric_ids);
  const first = metricOptions.find((m) => m.id === ids[0]);
  if (!first) return '未命名卡片';
  return ids.length > 1 ? `${first.name} 等 ${ids.length} 项` : first.name;
};

/**
 * 首页看板：用户自定义的卡片网格。
 *
 * 布局是固定 12 列、行高自适应的网格（不是自由像素拖动），所以任何窗口宽度
 * 都不会出现卡片重叠；drag 只调顺序（拖标题栏），不调位置，避免为了一个
 * 「和 Grafana 一样能随意摆」而引入碰撞检测与像素级持久化。
 */
const DashboardBoard: React.FC<DashboardBoardProps> = ({
  widgets, metricOptions, events, loading, onAdd, onEdit, onDelete, onReorder, onStartScenario,
}) => {
  const { t } = useTranslation();
  const [local, setLocal] = useState<DashboardWidgetModel[] | null>(null);

  // 拖拽中先改本地顺序，避免松手到刷新之间卡片回弹
  const list = local ?? widgets;

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination || result.destination.index === result.source.index) {
      setLocal(null);
      return;
    }
    const items = Array.from(list);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setLocal(items);
    try {
      await onReorder(items.map((w, i) => ({ id: w.id, order: i })));
      setLocal(null);
    } catch {
      message.error(t('dashboard.reorderFailed', '调整顺序失败'));
      setLocal(null);
    }
  };

  const header = (
    <div className="board-header">
      <div>
        <Text strong className="board-title">{t('dashboard.myBoard', '我的看板')}</Text>
        <Text type="secondary" className="board-subtitle">
          {t('dashboard.myBoardDesc', '按自己的关注点组合图表；每张卡片可单独配置')}
        </Text>
      </div>
      <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
        {t('dashboard.addWidget', '添加卡片')}
      </Button>
    </div>
  );

  if (!loading && list.length === 0) {
    return (
      <Card className="dashboard-board-card">
        {header}
        <Empty
          image={<BarChartOutlined style={{ fontSize: 40, color: '#bfbfbf' }} />}
          description={
            <span>
              {t('dashboard.boardEmpty', '看板还是空的。添加一张卡片，把你关心的指标放上来。')}
            </span>
          }
        >
          <Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
              {t('dashboard.addFirstWidget', '添加第一张卡片')}
            </Button>
            {onStartScenario && (
              <Button onClick={onStartScenario}>{t('dashboard.emptyStartScenario')}</Button>
            )}
          </Space>
        </Empty>
      </Card>
    );
  }

  return (
    <Card className="dashboard-board-card" loading={loading}>
      {header}
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="dashboard-board" direction="vertical">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="board-grid">
              {list.map((w, index) => {
                const span = Math.min(Math.max(w.span || 6, 1), COLUMNS);
                const title = resolveTitle(w, metricOptions);
                return (
                  <Draggable key={w.id} draggableId={String(w.id)} index={index}>
                    {(dragProvided, snapshot) => (
                      <div
                        ref={dragProvided.innerRef}
                        {...dragProvided.draggableProps}
                        className={`board-tile ${snapshot.isDragging ? 'dragging' : ''}`}
                        style={{
                          gridColumn: `span ${span}`,
                          minHeight: w.height || 220,
                          ...dragProvided.draggableProps.style,
                        }}
                      >
                        <div className="board-tile-head" {...dragProvided.dragHandleProps}>
                          <Text ellipsis className="board-tile-title">{title}</Text>
                          <Dropdown
                            trigger={['click']}
                            menu={{
                              items: [
                                { key: 'edit', icon: <EditOutlined />, label: t('dashboard.editWidget', '编辑') },
                                { key: 'delete', icon: <DeleteOutlined />, label: t('dashboard.deleteWidget', '删除'), danger: true },
                              ],
                              onClick: ({ key }) => {
                                if (key === 'edit') onEdit(w);
                                else onDelete(w);
                              },
                            }}
                          >
                            <Button type="text" size="small" icon={<MoreOutlined />} className="board-tile-menu" />
                          </Dropdown>
                        </div>
                        <div className="board-tile-chart">
                          <DashboardWidget widget={w} metricOptions={metricOptions} events={events} />
                        </div>
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </Card>
  );
};

export default DashboardBoard;
