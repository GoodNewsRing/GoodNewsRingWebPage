import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import CronEditor from './CronEditor';

describe('CronEditor', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  const props = () => ({
    visible: true,
    onOk: vi.fn(),
    onCancel: vi.fn(),
  });

  test('renders nothing when hidden', () => {
    renderWithI18n(<CronEditor visible={false} onOk={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.queryByText('编辑定时任务执行周期')).toBeNull();
  });

  test('shows the visual editor with the default preset', async () => {
    renderWithI18n(<CronEditor {...props()} />);
    await waitFor(() => expect(screen.getByText('编辑定时任务执行周期')).toBeInTheDocument());
    expect(screen.getByText('快速预设')).toBeInTheDocument();
    // 默认值是 '0 0 * * * *'，对应每小时预设。
    expect(screen.getByText('可视化编辑')).toBeInTheDocument();
    expect(screen.getByText('手动输入')).toBeInTheDocument();
    expect(screen.getByText('执行周期预览')).toBeInTheDocument();
    expect(screen.getByText('0 0 * * * *')).toBeInTheDocument();
  });

  test('uses a custom title', () => {
    renderWithI18n(<CronEditor {...props()} title="Pick a schedule" />);
    expect(screen.getByText('Pick a schedule')).toBeInTheDocument();
  });

  test('custom cron expression exposes the editable fields', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 5 * * * *" />);
    for (const label of ['秒 (0-59)', '分钟 (0-59)', '小时 (0-23)', '日期 (1-31)', '月份 (1-12)', '星期 (0-6, 0=周日)']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  test('choosing a preset updates the expression preview', async () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 5 * * * *" />);
    // 打开预设下拉。
    const select = document.querySelector('.cron-visual-editor .ant-select-selector')!;
    fireEvent.mouseDown(select);
    const option = (await screen.findAllByText('每30秒')).find(
      (el) => el.closest('.ant-select-item-option'),
    )!;
    fireEvent.click(option);
    // 预设不再是 custom，自定义输入字段隐藏。
    expect(screen.getAllByText('*/30 * * * * *').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('秒 (0-59)')).toBeNull();
  });

  test('switching to manual input edits the expression', async () => {
    renderWithI18n(<CronEditor {...props()} />);
    fireEvent.click(screen.getByText('手动输入'));
    await waitFor(() => expect(screen.getByText('Cron表达式')).toBeInTheDocument());
    const input = screen.getByPlaceholderText('秒 分 时 日 月 周') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '*/15 * * * * *' } });
    expect(screen.getByText('*/15 * * * * *')).toBeInTheDocument();
  });

  test('typing a preset value manually resets the preset type', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 0 * * * *" />);
    fireEvent.click(screen.getByText('手动输入'));
    const input = screen.getByPlaceholderText('秒 分 时 日 月 周');
    fireEvent.change(input, { target: { value: '0 5 * * * *' } });
    fireEvent.click(screen.getByText('可视化编辑'));
    // 回到可视化后 preset 已变为自定义，能看到六个输入框。
    expect(screen.getByText('秒 (0-59)')).toBeInTheDocument();
  });

  test('confirm calls onOk with the current expression', () => {
    const p = props();
    renderWithI18n(<CronEditor {...p} initialValue="0 0 2 * * *" />);
    // antd 未配置中文 locale 时按钮为 Cancel/OK。
    const okButton = Array.from(document.querySelectorAll('button')).find(
      (b) => /^(确定|OK)$/.test((b.textContent ?? '').trim()),
    )!;
    fireEvent.click(okButton);
    expect(p.onOk).toHaveBeenCalledWith('0 0 2 * * *');
  });

  test('cancel calls onCancel', () => {
    const p = props();
    renderWithI18n(<CronEditor {...p} />);
    const cancelButton = Array.from(document.querySelectorAll('button')).find(
      (b) => /^(取消|Cancel)$/.test((b.textContent ?? '').trim()),
    )!;
    fireEvent.click(cancelButton);
    expect(p.onCancel).toHaveBeenCalled();
  });

  test('editing each visual field rebuilds the expression', () => {
    // 非预设值才会展开六个可视化输入框。
    renderWithI18n(<CronEditor {...props()} initialValue="0 5 * * * *" />);
    const inputs = Array.from(document.querySelectorAll('.cron-editor input')) as HTMLInputElement[];
    // 第 0 个是预设下拉的搜索框，其后依次是秒、分、时、日、月、星期。
    expect(inputs).toHaveLength(7);
    fireEvent.change(inputs[1], { target: { value: '30' } });
    fireEvent.change(inputs[2], { target: { value: '5' } });
    fireEvent.change(inputs[3], { target: { value: '2' } });
    fireEvent.change(inputs[4], { target: { value: '1' } });
    fireEvent.change(inputs[5], { target: { value: '6' } });
    fireEvent.change(inputs[6], { target: { value: '1' } });
    expect(screen.getAllByText('30 5 2 1 6 1').length).toBeGreaterThanOrEqual(1);
  });

  test('editing the minute field directly updates the expression', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 5 * * * *" />);
    const minuteInput = screen.getByPlaceholderText('0 or * or */5') as HTMLInputElement;
    fireEvent.change(minuteInput, { target: { value: '7' } });
    expect(screen.getAllByText('0 7 * * * *').length).toBeGreaterThanOrEqual(1);
  });

  test('choosing the custom preset option keeps the manual fields', async () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 5 * * * *" />);
    const select = document.querySelector('.cron-visual-editor .ant-select-selector')!;
    fireEvent.mouseDown(select);
    const customOption = (await screen.findAllByText('自定义')).find(
      (el) => el.closest('.ant-select-item-option'),
    )!;
    fireEvent.click(customOption);
    expect(screen.getByText('秒 (0-59)')).toBeInTheDocument();
  });

  test('manual input with an invalid length falls back to the default parts', () => {
    renderWithI18n(<CronEditor {...props()} />);
    fireEvent.click(screen.getByText('手动输入'));
    const input = screen.getByPlaceholderText('秒 分 时 日 月 周');
    fireEvent.change(input, { target: { value: 'bad' } });
    // 预览里 6 段缺失，按默认 parts 拼接描述。
    expect(screen.getByText('执行周期预览')).toBeInTheDocument();
  });

  test('describes every-second and every-n-second expressions', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="* 0 2 * * *" />);
    expect(document.querySelector('.cron-preview')?.textContent).toContain('每秒');
    document.body.innerHTML = '';
    renderWithI18n(<CronEditor {...props()} initialValue="*/30 0 2 * * *" />);
    expect(document.querySelector('.cron-preview')?.textContent).toContain('每30秒');
  });

  test('weekday out of range is not described', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="0 0 2 * * 9" />);
    expect(document.querySelector('.cron-preview')?.textContent).toContain('2点');
    expect(document.querySelector('.cron-preview')?.textContent).not.toContain('星期');
  });

  test('describes complex expressions', () => {
    renderWithI18n(<CronEditor {...props()} initialValue="*/5 */10 */6 */2 3 0" />);
    // 预览描述应拼接出「每N秒/分/时/天/月/星期几」等内容。
    const preview = document.querySelector('.cron-preview')!;
    expect(preview.textContent).toContain('执行时间');
    expect(preview.textContent).toContain('星期');
  });
});
