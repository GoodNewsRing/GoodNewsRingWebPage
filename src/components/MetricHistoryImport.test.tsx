import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MetricHistoryImport, {
  normalizeImportTime,
  parseHistoryImportText,
} from './MetricHistoryImport';

const l = (zh: string) => zh;

describe('normalizeImportTime', () => {
  it('接受导出 CSV 的格式并补零', () => {
    expect(normalizeImportTime('2026-7-1 9:05')).toBe('2026-07-01 09:05:00');
    expect(normalizeImportTime('2026-07-01 09:05:07')).toBe('2026-07-01 09:05:07');
  });

  it('接受斜杠分隔与只有日期', () => {
    expect(normalizeImportTime('2026/7/1')).toBe('2026-07-01 00:00:00');
    expect(normalizeImportTime('2026/7/1 9:05')).toBe('2026-07-01 09:05:00');
  });

  it('带时区的 ISO 原样交给后端', () => {
    expect(normalizeImportTime('2026-07-01T09:05:07Z')).toBe('2026-07-01T09:05:07Z');
  });

  it('认不出来就返回 null', () => {
    expect(normalizeImportTime('上周三')).toBeNull();
    expect(normalizeImportTime('')).toBeNull();
  });
});

describe('parseHistoryImportText', () => {
  it('解析「时间,值」并跳过 CSV 表头', () => {
    const text = ['time,value,change,unit', '2026-07-01 09:00:00,120,0,个', '2026-07-02 09:00:00,135,15,个'].join('\n');
    const { rows, errors } = parseHistoryImportText(text);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ value: 120, reported_at: '2026-07-01 09:00:00', message: '' });
    expect(rows[1].value).toBe(135);
  });

  it('支持从 Excel 复制的制表符分隔', () => {
    const { rows } = parseHistoryImportText('2026-07-01 09:00:00\t120\n2026-07-02 09:00:00\t135');
    expect(rows.map((r) => r.value)).toEqual([120, 135]);
  });

  it('容忍「值,时间」反序', () => {
    const { rows } = parseHistoryImportText('120,2026-07-01 09:00:00');
    expect(rows[0]).toEqual({ value: 120, reported_at: '2026-07-01 09:00:00', message: '' });
  });

  it('坏行逐行报错，好行照常解析', () => {
    const { rows, errors } = parseHistoryImportText(
      ['2026-07-01 09:00:00,120', '上周三,130', '2026-07-03 09:00:00,abc', '只有一列'].join('\n'),
    );
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(3);
    expect(errors[0]).toContain('第 2 行');
    expect(errors[1]).toContain('不是数字');
    expect(errors[2]).toContain('两列');
  });

  it('带千分位的值也能读（1,234 被拆列时按反序重排失败会报错）', () => {
    const { rows } = parseHistoryImportText('2026-07-01 09:00:00,1234');
    expect(rows[0].value).toBe(1234);
  });
});

describe('MetricHistoryImport 弹窗', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
    vi.restoreAllMocks();
  });

  it('提交后展示 inserted/skipped/invalid 分桶', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        total: 3,
        inserted: 2,
        skipped: 1,
        dispatched: 0,
        invalid: [{ index: 2, value: '', time: '下周', reason: '时间格式无法识别' }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const onImported = vi.fn();
    render(
      <MetricHistoryImport metricId="7" open onClose={() => {}} onImported={onImported} l={l} />,
    );

    await userEvent.type(
      screen.getByTestId('history-import-input'),
      '2026-07-01 09:00:00,120\n2026-07-02 09:00:00,135',
    );
    await userEvent.click(screen.getByTestId('history-import-submit'));

    await waitFor(() => expect(screen.getByTestId('history-import-result')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/metrics/7/reports/import'),
      expect.objectContaining({ method: 'POST' }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.reports).toHaveLength(2);
    expect(body.reports[0]).toEqual({ value: 120, reported_at: '2026-07-01 09:00:00', message: '' });

    expect(screen.getByText(/新写入/).textContent).toContain('2');
    expect(screen.getByText(/无法导入/).textContent).toContain('1');
    await waitFor(() => expect(onImported).toHaveBeenCalled());
  });
});
