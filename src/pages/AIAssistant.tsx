import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  List,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  RobotOutlined,
  SendOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons';
import api from '../services/api';
import './AIAssistant.css';

const { Title, Paragraph, Text } = Typography;
const { TextArea } = Input;

type AIAction = { tool: string; args: unknown; summary: string };

type ChatEntry =
  | { role: 'user'; content: string }
  | {
      role: 'assistant';
      content: string;
      actions: AIAction[];
      warnings?: string[];
      executed?: ExecutionState;
      // messageId / conversationId 是服务端落库后的真实 ID：执行时回传，
      // 执行结果才会写回这条消息（否则整页对话不进云端历史）。
      messageId?: number;
      conversationId?: number;
    };

type ExecutionState = {
  applied: Array<{ tool: string; summary: string; detail: string }>;
  failed: Array<{ tool: string; summary: string; detail: string }>;
};

type AIStatus = { enabled: boolean; model?: string; tools?: Array<{ name: string; description: string; writable: boolean }> };

const AIAssistant: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [planning, setPlanning] = useState(false);
  const [executingIndex, setExecutingIndex] = useState<number | null>(null);
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // metric_id / event_id 由指标页与事件页的「问 AI」入口带上：
  // 前者锁定话题指标，后者让 AI 直接拿到那条事件的触发判定摘要。
  const query = useMemo(() => new URLSearchParams(window.location.search), []);
  const metricId = useMemo(() => {
    const n = parseInt(query.get('metric_id') || '', 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [query]);
  const eventId = useMemo(() => {
    const n = parseInt(query.get('event_id') || '', 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [query]);

  const productId = id ? parseInt(id, 10) : undefined;

  useEffect(() => {
    const load = async () => {
      try {
        const response = await api.get('/ai/status');
        setStatus(response.data as AIStatus);
      } catch {
        setStatus({ enabled: false });
      } finally {
        setLoadingStatus(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [entries, planning]);

  // 只把用户/助手的纯文本喂给模型，已执行结果不必回传。
  const history = useMemo(
    () => entries.map((e) => ({ role: e.role, content: e.content })),
    [entries],
  );

  const send = async () => {
    const text = input.trim();
    if (!text || planning) return;
    setInput('');
    const userEntry: ChatEntry = { role: 'user', content: text };
    setEntries((prev) => [...prev, userEntry]);
    setPlanning(true);
    try {
      const response = await api.post('/ai/plan', {
        message: text,
        product_id: productId,
        metric_id: metricId,
        event_id: eventId,
        // 已有会话时带上 conversation_id：服务端用它续上下文、注入长期记忆，
        // 并把本轮消息落库到同一条会话里。
        conversation_id: conversationId,
        history,
      });
      const data = response.data;
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
      }
      setEntries((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || '',
          actions: Array.isArray(data.actions) ? data.actions : [],
          warnings: data.warnings,
          messageId: data.message_id,
          conversationId: data.conversation_id,
        },
      ]);
    } catch (err) {
      const detail = typeof err === 'object' && err && 'response' in err
        ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error || '')
        : '';
      setEntries((prev) => [
        ...prev,
        { role: 'assistant', content: detail || t('aiAssistant.planFailed'), actions: [], warnings: [] },
      ]);
    } finally {
      setPlanning(false);
    }
  };

  const executeActions = async (index: number) => {
    const entry = entries[index];
    if (entry.role !== 'assistant' || entry.actions.length === 0) return;
    setExecutingIndex(index);
    try {
      const response = await api.post('/ai/execute', {
        actions: entry.actions.map((a) => ({ tool: a.tool, args: a.args, summary: a.summary })),
        // 回传会话与消息 ID：执行结果才能写回云端历史（整页以前完全不带）。
        conversation_id: entry.conversationId ?? conversationId,
        message_id: entry.messageId,
      });
      const result = response.data;
      setEntries((prev) =>
        prev.map((e, i) =>
          i === index && e.role === 'assistant'
            ? { ...e, executed: { applied: result.applied || [], failed: result.failed || [] } }
            : e,
        ),
      );
      if ((result.failed || []).length === 0) {
        message.success(t('aiAssistant.executeSuccess'));
      } else {
        message.warning(t('aiAssistant.executePartial'));
      }
    } catch {
      message.error(t('aiAssistant.executeFailed'));
    } finally {
      setExecutingIndex(null);
    }
  };

  if (loadingStatus) {
    return (
      <div className="ai-assistant ai-assistant-loading">
        <Spin size="large" />
      </div>
    );
  }

  if (!status?.enabled) {
    return (
      <div className="ai-assistant">
        <Card>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Space direction="vertical">
                <Text strong>{t('aiAssistant.disabledTitle')}</Text>
                <Text type="secondary">{t('aiAssistant.disabledDesc')}</Text>
              </Space>
            }
          >
            <Button onClick={() => navigate(productId ? `/products/${productId}` : '/dashboard')}>
              {t('common.back')}
            </Button>
          </Empty>
        </Card>
      </div>
    );
  }

  return (
    <div className="ai-assistant">
      <div className="ai-assistant-header">
        <Space align="center">
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(productId ? `/products/${productId}` : '/dashboard')}>
            {t('common.back')}
          </Button>
          <Title level={3} style={{ margin: 0 }}>
            <RobotOutlined /> {t('aiAssistant.pageTitle')}
          </Title>
          {status.model && <Tag color="purple">{status.model}</Tag>}
        </Space>
        <Paragraph type="secondary" style={{ marginTop: 8 }}>
          {t('aiAssistant.pageDesc')}
        </Paragraph>
      </div>

      <Card className="ai-assistant-body">
        {entries.length === 0 && (
          <div className="ai-assistant-empty">
            <Paragraph type="secondary">{t('aiAssistant.intro')}</Paragraph>
            <Space wrap>
              {[t('aiAssistant.sample1'), t('aiAssistant.sample2'), t('aiAssistant.sample3')].map((sample) => (
                <Button key={sample} size="small" onClick={() => setInput(sample)}>
                  {sample}
                </Button>
              ))}
            </Space>
          </div>
        )}

        <List
          className="ai-assistant-list"
          dataSource={entries}
          renderItem={(entry, index) => {
            if (entry.role === 'user') {
              return (
                <div className="ai-msg ai-msg-user">
                  <div className="ai-msg-avatar"><UserOutlined /></div>
                  <div className="ai-msg-bubble">{entry.content}</div>
                </div>
              );
            }
            return (
              <div className="ai-msg ai-msg-assistant">
                <div className="ai-msg-avatar ai-avatar-robot"><RobotOutlined /></div>
                <div className="ai-msg-content">
                  <div className="ai-msg-bubble">{entry.content}</div>
                  {entry.warnings && entry.warnings.length > 0 && (
                    <Alert
                      type="warning"
                      showIcon
                      message={<Space direction="vertical">{entry.warnings.map((w) => <Text key={w}>{w}</Text>)}</Space>}
                      style={{ marginTop: 8 }}
                    />
                  )}

                  {entry.actions.length > 0 && !entry.executed && (
                    <Card size="small" className="ai-action-card" title={<Space><ToolOutlined />{t('aiAssistant.actionsTitle')}</Space>}>
                      <List
                        size="small"
                        dataSource={entry.actions}
                        renderItem={(action) => (
                          <List.Item>
                            <Space direction="vertical" style={{ width: '100%' }}>
                              <Tag color="blue">{action.tool}</Tag>
                              <Text>{action.summary || JSON.stringify(action.args)}</Text>
                            </Space>
                          </List.Item>
                        )}
                      />
                      <Space style={{ marginTop: 12 }}>
                        <Button
                          type="primary"
                          loading={executingIndex === index}
                          onClick={() => executeActions(index)}
                          icon={<CheckCircleOutlined />}
                        >
                          {t('aiAssistant.authorizeAndRun')}
                        </Button>
                        <Button
                          aria-label={t('aiAssistant.dismiss')}
                          onClick={() => setEntries((prev) => prev.filter((_, i) => i !== index))}
                        >
                          {t('aiAssistant.dismiss')}
                        </Button>
                      </Space>
                    </Card>
                  )}

                  {entry.executed && (
                    <Card size="small" className="ai-action-card" title={<Space><ToolOutlined />{t('aiAssistant.executedTitle')}</Space>}>
                      {entry.executed.applied.map((a) => (
                        <div key={`ok-${a.tool}-${a.summary}`} className="ai-exec-row">
                          <CheckCircleOutlined style={{ color: '#52c41a' }} />
                          <div>
                            <Text strong>{a.summary || a.tool}</Text>
                            <div><Text type="secondary" style={{ fontSize: 12 }}>{a.detail}</Text></div>
                          </div>
                        </div>
                      ))}
                      {entry.executed.failed.map((a) => (
                        <div key={`fail-${a.tool}-${a.summary}`} className="ai-exec-row">
                          <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                          <div>
                            <Text strong>{a.summary || a.tool}</Text>
                            <div><Text type="danger" style={{ fontSize: 12 }}>{a.detail}</Text></div>
                          </div>
                        </div>
                      ))}
                    </Card>
                  )}
                </div>
              </div>
            );
          }}
        />
        {planning && (
          <div className="ai-msg ai-msg-assistant">
            <div className="ai-msg-avatar ai-avatar-robot"><RobotOutlined /></div>
            <div className="ai-msg-bubble"><Spin size="small" /> {t('aiAssistant.thinking')}</div>
          </div>
        )}
        <div ref={bottomRef} />
      </Card>

      <div className="ai-assistant-input">
        <TextArea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('aiAssistant.inputPlaceholder')}
          autoSize={{ minRows: 2, maxRows: 5 }}
          onPressEnter={(e) => {
            if (!e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button type="primary" icon={<SendOutlined />} loading={planning} onClick={send}>
          {t('aiAssistant.send')}
        </Button>
      </div>
    </div>
  );
};

export default AIAssistant;
