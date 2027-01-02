import React, { useState } from 'react';
import { Modal, Input, Button, message, Alert, Space, Typography } from 'antd';
import { API_URL } from '../config/api';
import './MetricHistoryImport.css';

const { Text } = Typography;

export interface HistoryImportRow {
  value: number;
  reported_at: string;
  message?: string;
}

export interface HistoryImportInvalid {
  index: number;
  value: string;
  time: string;
  reason: string;
}

export interface HistoryImportResult {
  total: number;
  inserted: number;
  skipped: number;
  dispatched: number;
  invalid: HistoryImportInvalid[];
}

/** 时间归一：接受 `2027-01-02 15:04:05`、`2027/1/2 15:04`、`2027-01-02`。 */
export function normalizeImportTime(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  const slash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  const m = iso || slash;
  if (!m) {
    // ISO 8601 带时区（如 2027-01-02T15:04:05Z）直接原样交给后端
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/.test(s)) return s;
    return null;
  }
  const [, y, mo, d, hh, mm, ss] = m;
  const pad = (v?: string) => (v ? v.padStart(2, '0') : '00');
  return `${y}-${pad(mo)}-${pad(d)} ${pad(hh)}:${pad(mm) || '00'}:${pad(ss)}`;
}

/**
 * 把用户粘贴的文本解析成导入行。
 * 每行 `时间,值` 或 `时间,值,说明`，逗号 / 制表符 / 分号分隔（从 Excel 复制出来是制表符）。
 * 表头行（含「时间」/「time」/含「value」）自动跳过，省得用户手动删。
 * 返回可直接提交的行与逐行解析错误，后者不阻断前者。
 */
export function parseHistoryImportText(text: string): {
  rows: HistoryImportRow[];
  errors: string[];
} {
  const rows: HistoryImportRow[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, lineIndex) => {
    const raw = line.trim();
    if (!raw) return;
    // 表头：导出 CSV 的表头是 time,value,change,unit
    if (/^(time|时间)\s*,/i.test(raw) || /time\s*,\s*value/i.test(raw)) return;

    const parts = raw.split(/[,\t;]/).map((p) => p.trim());
    if (parts.length < 2) {
      errors.push(`第 ${lineIndex + 1} 行：至少要有时间与值两列`);
      return;
    }
    let timePart: string;
    let valuePart: string;
    const normalizedFirst = normalizeImportTime(parts[0]);
    if (normalizedFirst) {
      timePart = normalizedFirst;
      valuePart = parts[1];
    } else {
      // 容忍「值,时间」顺序（很多表格是把指标放第一列）
      const normalizedSecond = normalizeImportTime(parts[1]);
      if (!normalizedSecond) {
        errors.push(`第 ${lineIndex + 1} 行：认不出时间「${parts[0]}」`);
        return;
      }
      timePart = normalizedSecond;
      valuePart = parts[0];
    }
    const numeric = valuePart.replace(/,/g, '');
    const value = Number(numeric);
    if (!numeric || Number.isNaN(value)) {
      errors.push(`第 ${lineIndex + 1} 行：值「${valuePart}」不是数字`);
      return;
    }
    // 导出 CSV 的列序是 time,value,change,unit —— 第 3、4 列是派生量与单位，
    // 不是说明。第三列是纯数字就按导出形态处理（说明从第 5 列起），
    // 否则第三列本身就是用户写的说明。这样「原样导出再原样导入」不会把
    // change / 单位当成说明写进记录里。
    const rest = parts.slice(2);
    let note: string;
    if (rest.length > 0 && /^-?\d+(\.\d+)?$/.test(rest[0].replace(/,/g, ''))) {
      note = rest.slice(2).join(' ');
    } else {
      note = rest.join(' ');
    }
    rows.push({ value, reported_at: timePart, message: note });
  });
  return { rows, errors };
}

interface Props {
  metricId: string;
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  l: (zh: string, en: string) => string;
}

/**
 * 历史数据导入：把用户从别的工具/表格里带出来的历史曲线接进这条指标。
 * 导入的历史行只落库、不触发提醒与外部通知，只有晚于现有最新值的那几条才分发，
 * 所以文案里要说清这一点，否则用户会担心「一导入就响半年」。
 */
const MetricHistoryImport: React.FC<Props> = ({ metricId, open, onClose, onImported, l }) => {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<HistoryImportResult | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);

  const handleImport = async () => {
    const parsed = parseHistoryImportText(text);
    setParseErrors(parsed.errors);
    if (parsed.rows.length === 0) {
      message.warning(l('没有可导入的数据行', 'No importable rows found'));
      return;
    }
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/metrics/${metricId}/reports/import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports: parsed.rows }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(body || `HTTP ${res.status}`);
      }
      const data: HistoryImportResult = await res.json();
      setResult(data);
      if (data.inserted > 0) onImported();
    } catch (err) {
      message.error(
        l('导入失败：', 'Import failed: ') + (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const close = () => {
    setResult(null);
    setParseErrors([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={l('导入历史数据', 'Import history')}
      onCancel={close}
      width={680}
      footer={[
        <Button key="cancel" onClick={close}>
          {l('关闭', 'Close')}
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleImport} data-testid="history-import-submit">
          {l('开始导入', 'Import')}
        </Button>,
      ]}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message={l(
          '历史数据只补曲线，不会触发提醒',
          'History rows only fill the curve — they never fire alerts',
        )}
        description={l(
          '每行「时间,值」或「时间,值,说明」，可直接从导出 CSV 或表格复制。导入的历史行只入库并计算变化量，不建事件、不发通知；只有时间晚于现有最新值的那几条会照常分发。重复提交同样数据会被跳过。',
          'One row per line: "time,value" or "time,value,note". Paste straight from an exported CSV or spreadsheet. Historic rows are stored and diffed without firing events or notifications; only rows newer than the current latest value dispatch normally. Re-submitting the same data is skipped.',
        )}
      />
      <Input.TextArea
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={l(
          '2026-07-01 09:00:00,120\n2026-07-02 09:00:00,135\n2026-07-03 09:00:00,141',
          '2026-07-01 09:00:00,120\n2026-07-02 09:00:00,135\n2026-07-03 09:00:00,141',
        )}
        data-testid="history-import-input"
      />
      {parseErrors.length > 0 && (
        <Alert
          type="warning"
          style={{ marginTop: 12 }}
          message={l('这些行没被识别，其余行照常提交', 'Some lines were not recognized; others still submit')}
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {parseErrors.slice(0, 8).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          }
        />
      )}
      {result && (
        <div style={{ marginTop: 12 }} data-testid="history-import-result">
          <Space size="large" wrap>
            <Text strong>{l('新写入 ', 'Inserted ')}{result.inserted}</Text>
            <Text type="secondary">{l('跳过重复 ', 'Skipped ')}{result.skipped}</Text>
            <Text type="secondary">{l('实时分发 ', 'Dispatched ')}{result.dispatched}</Text>
            <Text type={result.invalid.length > 0 ? 'danger' : 'secondary'}>
              {l('无法导入 ', 'Invalid ')}{result.invalid.length}
            </Text>
          </Space>
          {result.invalid.length > 0 && (
            <ul style={{ marginTop: 8, paddingLeft: 18 }}>
              {result.invalid.slice(0, 10).map((inv) => (
                <li key={inv.index}>
                  {l('第 ', 'Row ')}
                  {inv.index + 1}
                  {l(' 行：', ': ')}
                  {inv.reason}
                  {inv.time ? `（${inv.time}）` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
};

export default MetricHistoryImport;
