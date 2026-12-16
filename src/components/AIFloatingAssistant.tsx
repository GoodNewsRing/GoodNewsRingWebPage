import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Empty, Input, Popover, Space, Spin, Tooltip, Typography, message } from 'antd';
import {
  CloseOutlined,
  DeleteOutlined,
  HistoryOutlined,
  PlusOutlined,
  RobotOutlined,
  SendOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import api from '../services/api';
import './AIFloatingAssistant.css';

const { Text } = Typography;
const { TextArea } = Input;

type AIAction = { tool: string; args: unknown; summary: string };

type ExecutionState = {
  applied: Array<{ tool: string; summary: string; detail: string }>;
  failed: Array<{ tool: string; summary: string; detail: string }>;
};

type Message = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  actions: AIAction[];
  warnings?: string[];
  executed?: ExecutionState;
};

type Conversation = {
  id: number;
  title: string;
  product_id: number;
  last_message_at: string;
  summary?: string;
};

type MemoryItem = { id: number; kind: string; content: string };

type AIStatus = { enabled: boolean; model?: string };

// 从路由里推断当前所在的产品 id：/products/:id/... 时绑定该产品。
function productIdFromPath(pathname: string): number {
  const m = pathname.match(/^\/products\/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

const AIFloatingAssistant: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const productId = productIdFromPath(location.pathname);

  useEffect(() => {
    api.get('/ai/status')
      .then((r) => setStatus(r.data as AIStatus))
      .catch(() => setStatus({ enabled: false }));
  }, []);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, open, busy]);

  const parseMsg = (raw: any): Message => ({
    id: raw.id,
    role: raw.role,
    content: raw.content || '',
    actions: safeJSON(raw.actions, []),
    warnings: safeJSON(raw.warnings, []),
    executed: raw.executed ? safeJSON(raw.executed, undefined as unknown as ExecutionState) : undefined,
  });

  // 打开会话：从云端拉取该会话的全部消息。
  const loadConversation = useCallback(async (id: number) => {
    setLoadingConv(true);
    try {
      const r = await api.get(`/ai/conversations/${id}`);
      const conv = r.data.conversation as Conversation & { messages?: any[] };
      setConversation(conv);
      setMessages((conv.messages || []).map(parseMsg));
    } catch {
      message.error(t('aiAssistant.loadFailed'));
    } finally {
      setLoadingConv(false);
    }
  }, [t]);

  // 每次展开浮窗：加载当前产品的记忆 + 最近会话（续上最近一次）。
  const openPanel = async () => {
    setOpen(true);
    if (messages.length > 0 || !status?.enabled) return;
    try {
      const [memRes, convRes] = await Promise.all([
        api.get('/ai/memories', { params: { product_id: productId } }),
        api.get('/ai/conversations', { params: { product_id: productId } }),
      ]);
      setMemories(memRes.data.memories || []);
      const list = convRes.data.conversations || [];
      setConversations(list);
      if (list.length > 0) {
        await loadConversation(list[0].id);
      }
    } catch {
      // 增强信息，失败不阻塞输入
    }
  };

  const startNew = () => {
    setConversation(null);
    setMessages([]);
    setHistoryOpen(false);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    // 先本地乐观显示用户消息，服务端会在 plan 里落库并回带 id。
    setMessages((prev) => [...prev, { id: -1, role: 'user', content: text, actions: [] }]);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        message: text,
        product_id: productId || undefined,
      };
      if (conversation?.id) body.conversation_id = conversation.id;
      const r = await api.post('/ai/plan', body);
      const d = r.data;
      if (d.conversation_id) {
        setConversation((prev) => prev || { id: d.conversation_id, title: text.slice(0, 40), product_id: productId, last_message_at: '' });
      }
      setMessages((prev) => [
        ...prev,
        {
          id: d.message_id || -1,
          role: 'assistant',
          content: d.reply || '',
          actions: Array.isArray(d.actions) ? d.actions : [],
          warnings: d.warnings || [],
        },
      ]);
      if (d.memories_used?.length) {
        message.info(t('aiFloating.memoriesUsed', { count: d.memories_used.length }));
      }
    } catch (err) {
      const detail = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setMessages((prev) => [
        ...prev,
        { id: -1, role: 'assistant', content: detail || t('aiAssistant.planFailed'), actions: [] },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const execute = async (msg: Message) => {
    if (!msg.actions.length) return;
    setBusy(true);
    try {
      const r = await api.post('/ai/execute', {
        actions: msg.actions.map((a) => ({ tool: a.tool, args: a.args, summary: a.summary })),
        conversation_id: conversation?.id,
        message_id: msg.id > 0 ? msg.id : undefined,
      });
      const result = r.data;
      setMessages((prev) => prev.map((m) => (m.id === msg.id
        ? { ...m, executed: { applied: result.applied || [], failed: result.failed || [] } }
        : m)));
      if ((result.failed || []).length === 0) message.success(t('aiAssistant.executeSuccess'));
      else message.warning(t('aiAssistant.executePartial'));
    } catch {
      message.error(t('aiAssistant.executeFailed'));
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async () => {
    setHistoryOpen((v) => !v);
    try {
      const r = await api.get('/ai/conversations', { params: { product_id: productId } });
      setConversations(r.data.conversations || []);
    } catch { /* ignore */ }
  };

  if (!status?.enabled) {
    // AI 未启用时不显示浮窗，避免占屏。
    return null;
  }

  return (
    <>
      {!open && (
        <Tooltip title={t('aiFloating.openHint')} placement="left">
          <button
            type="button"
            className="ai-fab"
            onClick={openPanel}
            aria-label={t('aiFloating.openHint')}
          >
            <RobotOutlined />
          </button>
        </Tooltip>
      )}

      {open && (
        <div className="ai-panel" role="dialog" aria-label={t('aiAssistant.pageTitle', 'AI Assistant')}>
          <div className="ai-panel-head">
            <div className="ai-panel-title">
              <RobotOutlined />
              <Text strong>{status.model || t('aiAssistant.pageTitle')}</Text>
              {productId > 0 && <span className="ai-context-chip">产品 #{productId}</span>}
            </div>
            <div className="ai-panel-actions">
              <Tooltip title={t('aiFloating.newChat')}>
                <Button type="text" size="small" icon={<PlusOutlined />} onClick={startNew} />
              </Tooltip>
              <Tooltip title={t('aiFloating.history')}>
                <Badge count={memories.length} size="small" offset={[-2, 2]}>
                  <Button type="text" size="small" icon={<HistoryOutlined />} onClick={openHistory} />
                </Badge>
              </Tooltip>
              <Tooltip title={t('aiFloating.close')}>
                <Button type="text" size="small" icon={<CloseOutlined />} onClick={() => setOpen(false)} />
              </Tooltip>
            </div>
          </div>

          {historyOpen && (
            <div className="ai-history">
              {conversations.length === 0 ? (
                <Text type="secondary">{t('aiFloating.noHistory')}</Text>
              ) : conversations.map((c) => (
                <div
                  key={c.id}
                  className={`ai-history-item ${conversation?.id === c.id ? 'active' : ''}`}
                  onClick={() => { loadConversation(c.id); setHistoryOpen(false); }}
                >
                  <span className="ai-history-title">{c.title}</span>
                  <DeleteOutlined
                    className="ai-history-del"
                    onClick={async (e) => {
                      e.stopPropagation();
                      try {
                        await api.delete(`/ai/conversations/${c.id}`);
                        setConversations((prev) => prev.filter((x) => x.id !== c.id));
                        if (conversation?.id === c.id) startNew();
                      } catch { message.error(t('aiFloating.deleteFailed')); }
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {memories.length > 0 && (
            <div className="ai-memory-strip">
              <BulbOutlined />
              <Text className="ai-memory-text" ellipsis={{ tooltip: memories.map((m) => m.content).join('；') }}>
                {t('aiFloating.memoryCount', { count: memories.length })}
              </Text>
            </div>
          )}

          <div className="ai-panel-body">
            {loadingConv ? <Spin /> : messages.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t('aiFloating.emptyHint')}
              />
            ) : messages.map((m, i) => (
              <div key={`${m.id}-${i}`} className={`ai-msg ai-msg-${m.role}`}>
                <div className="ai-bubble">{m.content}</div>
                {m.warnings && m.warnings.length > 0 && (
                  <div className="ai-warn">{m.warnings.join('；')}</div>
                )}
                {m.role === 'assistant' && m.content && (
                  <button
                    type="button"
                    className="ai-remember"
                    onClick={async () => {
                      try {
                        await api.post('/ai/memories', {
                          content: m.content.slice(0, 200),
                          kind: 'fact',
                          product_id: productId || 0,
                        });
                        message.success(t('aiFloating.remembered'));
                        const r = await api.get('/ai/memories', { params: { product_id: productId } });
                        setMemories(r.data.memories || []);
                      } catch { message.error(t('aiFloating.deleteFailed')); }
                    }}
                  >
                    {t('aiFloating.rememberThis')}
                  </button>
                )}
                {m.actions.length > 0 && !m.executed && (
                  <div className="ai-actions">
                    <Text type="secondary">{t('aiAssistant.actionsTitle')}</Text>
                    {m.actions.map((a, idx) => (
                      <div key={idx} className="ai-action-row">
                        <Text>{a.summary || a.tool}</Text>
                      </div>
                    ))}
                    <Space>
                      <Button size="small" type="primary" loading={busy} onClick={() => execute(m)}>
                        {t('aiAssistant.authorizeAndRun')}
                      </Button>
                      <Button size="small" danger onClick={() => {
                        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, actions: [] } : x)));
                      }}>
                        {t('aiAssistant.dismiss')}
                      </Button>
                    </Space>
                  </div>
                )}
                {m.executed && (
                  <div className="ai-executed">
                    {m.executed.applied.map((a, idx) => <div key={`a${idx}`} className="ai-executed-ok">✓ {a.detail}</div>)}
                    {m.executed.failed.map((a, idx) => <div key={`f${idx}`} className="ai-executed-fail">✗ {a.detail}</div>)}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="ai-panel-input">
            <Popover
              trigger="click"
              content={memories.length === 0 ? <Text type="secondary">{t('aiFloating.noMemory')}</Text> : (
                <div style={{ maxWidth: 260 }}>
                  {memories.map((m) => (
                    <div key={m.id} className="ai-memory-row">
                      <Text ellipsis>{m.content}</Text>
                      <Button type="link" size="small" onClick={async () => {
                        try {
                          await api.delete(`/ai/memories/${m.id}`);
                          setMemories((prev) => prev.filter((x) => x.id !== m.id));
                        } catch { message.error(t('aiFloating.deleteFailed')); }
                      }}>
                        <DeleteOutlined />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            >
              <Tooltip title={t('aiFloating.memory')}>
                <Button type="text" icon={<BulbOutlined />} />
              </Tooltip>
            </Popover>
            <TextArea
              className="ai-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('aiAssistant.inputPlaceholder')}
              autoSize={{ minRows: 1, maxRows: 4 }}
              onPressEnter={(e) => {
                if (!e.shiftKey) { e.preventDefault(); send(); }
              }}
            />
            <Button type="primary" icon={<SendOutlined />} loading={busy} onClick={send} />
          </div>
        </div>
      )}
    </>
  );
};

// safeJSON 解析后端存成字符串的 JSON 字段（空串/非法值退化为默认值）。
function safeJSON<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

export default AIFloatingAssistant;
