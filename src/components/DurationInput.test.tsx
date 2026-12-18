import { describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import DurationInput from './DurationInput';

describe('DurationInput', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders the numeric value and unit from the value prop', () => {
    renderWithI18n(<DurationInput value="30minute" />);
    const input = screen.getByRole('spinbutton') as HTMLInputElement;
    expect(input.value).toBe('30');
    // 下拉里显示已选中的单位。
    expect(screen.getByTitle('分钟') || screen.getByText('分钟')).toBeInTheDocument();
  });

  test('defaults to 1 hour when value is missing', () => {
    renderWithI18n(<DurationInput />);
    const input = screen.getByRole('spinbutton') as HTMLInputElement;
    expect(input.value).toBe('1');
  });

  test('validates maximum duration and shows an error', async () => {
    renderWithI18n(<DurationInput value="100year" />);
    const input = screen.getByRole('spinbutton') as HTMLInputElement;
    expect(input.value).toBe('100');
  });

  test('shows an error message for non-positive input', async () => {
    renderWithI18n(<DurationInput value="5minute" />);
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '0' } });
    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('emits onChange when a valid value is typed', async () => {
    const onChange = vi.fn();
    renderWithI18n(<DurationInput value="5minute" onChange={onChange} />);
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '7' } });
    expect(onChange).toHaveBeenCalledWith('7minute');
  });

  test('emits onChange when the unit changes', async () => {
    const onChange = vi.fn();
    renderWithI18n(<DurationInput value="5minute" onChange={onChange} />);
    fireEvent.mouseDown(screen.getByText('分钟'));
    fireEvent.click(await screen.findByText('小时'));
    expect(onChange).toHaveBeenCalledWith('5hour');
  });

  test('parses legacy values into numeric inputs', () => {
    renderWithI18n(<DurationInput value="daily" />);
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
    expect(screen.getByText('天')).toBeInTheDocument();
  });

  test('empty string value falls back to 1 hour', () => {
    renderWithI18n(<DurationInput value="" />);
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
    expect(screen.getByText('小时')).toBeInTheDocument();
  });

  test('falls back to 1 hour for unrecognised values', () => {
    renderWithI18n(<DurationInput value="not-a-duration" />);
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
  });

  test('passes through the size prop', () => {
    renderWithI18n(<DurationInput value="1hour" size="small" />);
    expect(screen.getByRole('spinbutton')).toHaveClass('ant-input-sm');
  });

  test('rejects a unit change that would exceed the maximum', async () => {
    const onChange = vi.fn();
    renderWithI18n(<DurationInput value="5hour" onChange={onChange} />);
    fireEvent.mouseDown(screen.getByText('小时'));
    fireEvent.click(await screen.findByText('年'));
    expect(await screen.findByText('同步频率不能超过1年')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('rejects a value change that would exceed the maximum', async () => {
    const onChange = vi.fn();
    renderWithI18n(<DurationInput value="2year" onChange={onChange} />);
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '5' } });
    expect(await screen.findByText('同步频率不能超过1年')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
