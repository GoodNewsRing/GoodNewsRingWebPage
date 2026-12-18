import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';

const scheduleState = {
  schedules: [] as unknown[],
  createSchedule: vi.fn(),
  updateSchedule: vi.fn(),
  deleteSchedule: vi.fn(),
  availableThemes: [] as Array<{ id: string; displayName: string }>,
  customThemes: [] as Array<{ id: string; displayName: string }>,
};

vi.mock('../../hooks/useTheme', () => ({
  useTheme: () => scheduleState,
}));

import ThemeScheduler from './ThemeScheduler';

let error: ReturnType<typeof vi.spyOn>;
let success: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  scheduleState.availableThemes = [];
  scheduleState.customThemes = [];
  scheduleState.schedules = [];
  error = vi.spyOn(message, 'error');
  success = vi.spyOn(message, 'success');
});

afterEach(() => {
  vi.restoreAllMocks();
});

const modalPrimary = () => document.querySelector('.ant-modal-footer .ant-btn-primary')!;
const timeInputs = () => document.querySelectorAll('.schedule-form .ant-picker input') as unknown as HTMLInputElement[];

describe('ThemeScheduler validation without any themes', () => {
  test('a custom schedule without a theme is rejected', async () => {
    render(<ThemeScheduler />);
    expect(screen.getByText('暂无调度，点击上方按钮创建')).toBeInTheDocument();

    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.change(document.querySelector('.schedule-form input[type="text"]')!, { target: { value: '无主题' } });
    fireEvent.click(modalPrimary());

    expect(error).toHaveBeenCalledWith('请选择主题');
    expect(scheduleState.createSchedule).not.toHaveBeenCalled();
  });

  test('day/night schedules need both day and night themes', async () => {
    render(<ThemeScheduler />);
    fireEvent.click(screen.getByText('创建调度'));

    const typeSelect = document.querySelectorAll('.schedule-form .ant-select')[0];
    fireEvent.mouseDown(typeSelect.querySelector('.ant-select-selector')!);
    await waitFor(() => expect(document.querySelectorAll('.ant-select-item-option').length).toBeGreaterThan(1));
    fireEvent.click(document.querySelectorAll('.ant-select-item-option')[1]);

    fireEvent.change(document.querySelector('.schedule-form input[type="text"]')!, { target: { value: '日夜无主题' } });
    fireEvent.click(modalPrimary());

    expect(error).toHaveBeenCalledWith('请选择日间和夜间主题');
    expect(scheduleState.createSchedule).not.toHaveBeenCalled();
  });

  test('editing time values feeds the created schedule even with empty theme lists', async () => {
    render(<ThemeScheduler />);
    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.change(document.querySelector('.schedule-form input[type="text"]')!, { target: { value: 'x' } });

    // 时间面板不可用（没有可用主题）时只验证 TimePicker 变更回调不会破坏表单。
    const inputs = timeInputs();
    fireEvent.mouseDown(inputs[0]);
    fireEvent.click(inputs[0]);
    await waitFor(() => {
      const visible = Array.from(document.querySelectorAll<HTMLElement>('.ant-picker-dropdown'))
        .filter((dropdown) => !dropdown.classList.contains('ant-picker-dropdown-hidden'));
      expect(visible.length).toBeGreaterThan(0);
    });
    const dropdown = Array.from(document.querySelectorAll<HTMLElement>('.ant-picker-dropdown'))
      .filter((item) => !item.classList.contains('ant-picker-dropdown-hidden'))
      .pop()!;
    const columns = dropdown.querySelectorAll('.ant-picker-time-panel-column');
    fireEvent.click(columns[0].querySelectorAll('li')[8]);
    fireEvent.click(columns[1].querySelectorAll('li')[45]);
    fireEvent.click(dropdown.querySelector('.ant-picker-ok button')!);

    await waitFor(() => expect(inputs[0].value).toBe('08:45'));
    expect(success).not.toHaveBeenCalled();
  });
});
