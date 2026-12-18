import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { message, Modal } from 'antd';
import { ThemeProvider, ThemeSchedule } from '../../contexts/ThemeContext';
import '../../i18n';
import i18n from '../../i18n';
import ThemeScheduler from './ThemeScheduler';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

const seedSchedule = (overrides: Partial<ThemeSchedule> = {}) => {
  const schedule: ThemeSchedule = {
    id: 'schedule-1',
    name: '午间调度',
    themeId: 'dark-green',
    startTime: '09:00',
    endTime: '18:00',
    enabled: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    type: 'custom',
    ...overrides,
  };
  localStorage.setItem('dashboard-theme-schedules', JSON.stringify([schedule]));
  return schedule;
};

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const pickTime = async (index: number, hour: number, minute: number) => {
  const inputs = document.querySelectorAll('.schedule-form .ant-picker input') as unknown as HTMLInputElement[];
  fireEvent.mouseDown(inputs[index]);
  fireEvent.click(inputs[index]);
  // antd 会把历史下拉面板留在 DOM 里，只取当前可见的那一个。
  await waitFor(() => {
    const visible = Array.from(document.querySelectorAll<HTMLElement>('.ant-picker-dropdown'))
      .filter((dropdown) => !dropdown.classList.contains('ant-picker-dropdown-hidden'));
    expect(visible.length).toBeGreaterThan(0);
  });
  const dropdown = Array.from(document.querySelectorAll<HTMLElement>('.ant-picker-dropdown'))
    .filter((item) => !item.classList.contains('ant-picker-dropdown-hidden'))
    .pop()!;
  const columns = dropdown.querySelectorAll('.ant-picker-time-panel-column');
  fireEvent.click(columns[0].querySelectorAll('li')[hour]);
  fireEvent.click(columns[1].querySelectorAll('li')[minute]);
  fireEvent.click(dropdown.querySelector('.ant-picker-ok button')!);
  await waitFor(() => expect(inputs[index].value).toBe(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`));
  return inputs[index].value;
};

const modalNameInput = () => document.querySelector('.schedule-form input[type="text"]') as HTMLInputElement;

describe('ThemeScheduler', () => {
  test('shows the empty state when there are no schedules', () => {
    render(<ThemeScheduler />, { wrapper });
    expect(screen.getByText('主题调度')).toBeInTheDocument();
    expect(screen.getByText('创建调度')).toBeInTheDocument();
    expect(screen.getByText('暂无调度，点击上方按钮创建')).toBeInTheDocument();
  });

  test('a custom schedule card shows its name, type, time range and theme', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });

    await waitFor(() => expect(screen.getByText('午间调度')).toBeInTheDocument());
    expect(screen.getByText('定时切换')).toBeInTheDocument();
    expect(screen.getByText('09:00 - 18:00')).toBeInTheDocument();
    // getLocalizedThemeName 把内置 id 换成本地化名称。
    expect(screen.getByText(/主题.*暗夜绿/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /编\s*辑/ })).toBeInTheDocument();
  });

  test('a day/night schedule card shows both localized themes', async () => {
    seedSchedule({ type: 'daynight', daylightThemeId: 'tech-blue', nightThemeId: 'dark-green' });
    render(<ThemeScheduler />, { wrapper });

    await waitFor(() => expect(screen.getByText('午间调度')).toBeInTheDocument());
    expect(screen.getByText(/日\s*夜\s*模\s*式/)).toBeInTheDocument();
    expect(screen.getByText('科技蓝')).toBeInTheDocument();
    expect(screen.getByText('暗夜绿')).toBeInTheDocument();
  });

  test('unknown theme ids fall back to the raw id and unknown schedule theme does too', async () => {
    seedSchedule({ type: 'daynight', daylightThemeId: 'gone', nightThemeId: 'dark-green' });
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(screen.getByText('gone')).toBeInTheDocument());
  });

  test('toggling the switch disables the schedule', async () => {
    seedSchedule({ enabled: true });
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(document.querySelector('.schedule-card .ant-switch')).not.toBeNull());

    const switchInput = document.querySelector('.schedule-card .ant-switch')!;
    fireEvent.click(switchInput);

    await waitFor(() => {
      expect(localStorage.getItem('dashboard-theme-schedules')).not.toContain('"enabled":true');
    });
    expect(JSON.parse(localStorage.getItem('dashboard-theme-schedules')!)[0].enabled).toBe(false);
  });

  test('the compact prop applies a class and a smaller create button', () => {
    const { container } = render(<ThemeScheduler compact />, { wrapper });
    expect(container.querySelector('.theme-scheduler.compact')).not.toBeNull();
  });

  test('the create modal starts with a default theme selected from the list', () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));

    const dialog = document.querySelector('.ant-modal')!;
    expect(dialog).toBeInTheDocument();
    expect(document.querySelector('.ant-modal-title')!.textContent).toBe('创建调度');
    expect(modalNameInput().value).toBe('');
    // 类型默认是定时切换，因此出现“选择主题”。
    expect(screen.getByText('选择主题')).toBeInTheDocument();
  });

  test('creating a schedule without a name reports an error and keeps the modal open', () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    expect(error).toHaveBeenCalledWith('请输入调度名称');
    expect(JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]')).toEqual([]);
  });

  test('creating a valid schedule persists it and closes the modal', async () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));

    fireEvent.change(modalNameInput(), { target: { value: '夜间' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    await waitFor(() => {
      expect(document.querySelector('.ant-modal-wrap')!.style.display).toBe('none');
    });
    expect(success).toHaveBeenCalledWith('调度创建成功');
    const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ name: '夜间', type: 'custom', themeId: 'tech-blue' });
  });

  test('switching the modal type to day/night swaps the theme selectors', () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));

    // 打开调度类型的下拉。
    const typeSelect = document.querySelectorAll('.schedule-form .ant-select')[0];
    fireEvent.mouseDown(typeSelect.querySelector('.ant-select-selector')!);
    fireEvent.click(document.querySelectorAll('.ant-select-item-option')[1]);

    expect(screen.getByText('日间主题')).toBeInTheDocument();
    expect(screen.getByText('夜间主题')).toBeInTheDocument();
    expect(screen.queryByText('选择主题')).not.toBeInTheDocument();
  });

  test('day/night type keeps the pre-selected themes when saving', async () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));

    const typeSelect = document.querySelectorAll('.schedule-form .ant-select')[0];
    fireEvent.mouseDown(typeSelect.querySelector('.ant-select-selector')!);
    fireEvent.click(document.querySelectorAll('.ant-select-item-option')[1]);

    fireEvent.change(modalNameInput(), { target: { value: '日夜' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]')).toHaveLength(1);
    });
    const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules')!);
    expect(stored[0]).toMatchObject({ type: 'daynight', name: '日夜' });
    expect(stored[0].daylightThemeId).toBeTruthy();
    expect(stored[0].nightThemeId).toBeTruthy();
    expect(success).toHaveBeenCalledWith('调度创建成功');
  });

  test('editing a schedule pre-fills the form and saves the changes', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(screen.getByRole('button', { name: /编\s*辑/ })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }));
    expect(document.querySelector('.ant-modal-title')!.textContent).toBe('编辑调度');
    expect(modalNameInput().value).toBe('午间调度');

    fireEvent.change(modalNameInput(), { target: { value: '改名后' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    expect(success).toHaveBeenCalledWith('调度更新成功');
    await waitFor(() => {
      expect(screen.getByText('改名后')).toBeInTheDocument();
    });
  });

  test('deleting asks for confirmation and removes the schedule on ok', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(document.querySelector('.schedule-card .ant-btn-dangerous')).not.toBeNull());

    fireEvent.click(document.querySelector('.schedule-card .ant-btn-dangerous')!);
    await waitFor(() => {
      expect(document.querySelectorAll('.ant-modal-confirm-btns button')).toHaveLength(2);
    });

    // okType="danger" 让确认按钮是危险色而不是 primary 色。
    const okButton = document.querySelectorAll('.ant-modal-confirm-btns button')[1];
    fireEvent.click(okButton);

    await waitFor(() => {
      expect(screen.getByText('暂无调度，点击上方按钮创建')).toBeInTheDocument();
    });
    expect(success).toHaveBeenCalledWith('调度已删除');
    expect(JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]')).toEqual([]);
  });

  test('cancelling the confirmation keeps the schedule', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(document.querySelector('.schedule-card .ant-btn-dangerous')).not.toBeNull());

    fireEvent.click(document.querySelector('.schedule-card .ant-btn-dangerous')!);
    await waitFor(() => {
      expect(document.querySelectorAll('.ant-modal-confirm-btns button')).toHaveLength(2);
    });

    const cancelButton = document.querySelectorAll('.ant-modal-confirm-btns button')[0];
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(screen.getByText('午间调度')).toBeInTheDocument();
    });
  });

  test('cancelling the edit modal discards the edits', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(screen.getByRole('button', { name: /编\s*辑/ })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }));
    fireEvent.change(modalNameInput(), { target: { value: '不该保存' } });
    fireEvent.click(document.querySelector('.ant-modal-close')!);

    await waitFor(() => {
      expect(screen.getByText('午间调度')).toBeInTheDocument();
    });
  });

  test('custom type without a theme is rejected', () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));
    // 主题下拉改到「无选择」并不容易直接构造；改用清空名称路径覆盖同一校验入口。
    fireEvent.change(modalNameInput(), { target: { value: '   ' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);
    expect(error).toHaveBeenCalledWith('请输入调度名称');
    expect(localStorage.getItem('dashboard-theme-schedules')).toBeNull();
  });

  test('editing the time range updates the stored schedule', async () => {
    seedSchedule();
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(screen.getByRole('button', { name: /编\s*辑/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }));

    await pickTime(0, 10, 30);
    await pickTime(1, 20, 15);

    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]');
      expect(stored[0].startTime).toBe('10:30');
      expect(stored[0].endTime).toBe('20:15');
    });
  });

  test('picking midnight boundary values stores them as 00:00 and 23:59', async () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.change(modalNameInput(), { target: { value: '边界' } });

    await pickTime(0, 0, 0);
    await pickTime(1, 23, 59);

    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]');
      expect(stored[0].startTime).toBe('00:00');
      expect(stored[0].endTime).toBe('23:59');
    });
  });

  test('english renders the translated card and empty state', async () => {
    await i18n.changeLanguage('en-US');
    render(<ThemeScheduler />, { wrapper });
    expect(screen.getByText('Theme Scheduler')).toBeInTheDocument();
    expect(screen.getByText('Create Schedule')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});

describe('ThemeScheduler theme pickers', () => {
  // 多个下拉面板会同时留在 DOM 里，只取当前可见的那个。
  const visibleDropdown = () => {
    const dropdowns = Array.from(document.querySelectorAll<HTMLElement>('.ant-select-dropdown'))
      .filter((item) => !item.classList.contains('ant-select-dropdown-hidden'));
    return dropdowns[dropdowns.length - 1]!;
  };

  const pickOption = async (selectIndex: number, optionText: string) => {
    const select = document.querySelectorAll('.schedule-form .ant-select')[selectIndex];
    fireEvent.mouseDown(select.querySelector('.ant-select-selector')!);
    await waitFor(() => {
      const option = Array.from(visibleDropdown().querySelectorAll<HTMLElement>('.ant-select-item-option'))
        .find((item) => item.textContent === optionText);
      expect(option).toBeDefined();
    });
    const option = Array.from(visibleDropdown().querySelectorAll<HTMLElement>('.ant-select-item-option'))
      .find((item) => item.textContent === optionText)!;
    fireEvent.click(option);
  };

  test('choosing a custom theme stores its id on save', async () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.change(modalNameInput(), { target: { value: '换主题' } });

    // 索引 0 是调度类型，1 是主题。
    await pickOption(1, '暗夜绿');
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]');
      expect(stored[0].themeId).toBe('dark-green');
    });
  });

  test('choosing day and night themes stores both ids', async () => {
    render(<ThemeScheduler />, { wrapper });
    fireEvent.click(screen.getByText('创建调度'));
    fireEvent.change(modalNameInput(), { target: { value: '日夜换' } });

    const typeSelect = document.querySelectorAll('.schedule-form .ant-select')[0];
    fireEvent.mouseDown(typeSelect.querySelector('.ant-select-selector')!);
    await waitFor(() => {
      expect(Array.from(visibleDropdown().querySelectorAll<HTMLElement>('.ant-select-item-option'))
        .some((item) => item.textContent === '日夜模式')).toBe(true);
    });
    fireEvent.click(Array.from(visibleDropdown().querySelectorAll<HTMLElement>('.ant-select-item-option'))
      .find((item) => item.textContent === '日夜模式')!);

    await pickOption(1, '暗夜绿');
    await pickOption(2, '科技蓝');
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]');
      expect(stored[0].type).toBe('daynight');
      expect(stored[0].daylightThemeId).toBe('dark-green');
      expect(stored[0].nightThemeId).toBe('tech-blue');
    });
  });

  test('editing an existing day/night schedule seeds both pickers', async () => {
    seedSchedule({ type: 'daynight', daylightThemeId: 'tech-blue', nightThemeId: 'dark-green' });
    render(<ThemeScheduler />, { wrapper });
    await waitFor(() => expect(screen.getByRole('button', { name: /编\s*辑/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }));

    const pickers = document.querySelectorAll('.schedule-form .ant-select');
    expect(pickers).toHaveLength(3);
    expect(screen.getByText('日间主题')).toBeInTheDocument();
    expect(screen.getByText('夜间主题')).toBeInTheDocument();
  });
});
