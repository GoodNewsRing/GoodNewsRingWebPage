import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import KeyValueEditor from './KeyValueEditor';

describe('KeyValueEditor', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('initialises from the value object', () => {
    const { container } = renderWithI18n(
      <KeyValueEditor value={{ Authorization: 'Bearer x', 'Content-Type': 'json' }} />,
    );
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(2);
    const keyInputs = screen.getAllByPlaceholderText('Key') as HTMLInputElement[];
    expect(keyInputs[0].value).toBe('Authorization');
    expect(keyInputs[1].value).toBe('Content-Type');
  });

  test('shows one empty pair when there is no value', () => {
    const { container } = renderWithI18n(<KeyValueEditor />);
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(1);
  });

  test('renders the title and description', async () => {
    renderWithI18n(<KeyValueEditor title="Headers" description="Meta info" />);
    expect(screen.getByText('Headers')).toBeInTheDocument();
    expect(screen.getByText('Meta info')).toBeInTheDocument();
  });

  test('adds a pair on click', () => {
    const onChange = vi.fn();
    const { container } = renderWithI18n(<KeyValueEditor onChange={onChange} />);
    fireEvent.click(screen.getByText('添加键值对'));
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(2);
  });

  test('updates the emitted object on key/value input', () => {
    const onChange = vi.fn();
    renderWithI18n(<KeyValueEditor onChange={onChange} />);
    const keyInputs = screen.getAllByPlaceholderText('Key');
    const valueInputs = screen.getAllByPlaceholderText('Value');
    fireEvent.change(keyInputs[0], { target: { value: '  X  ' } });
    fireEvent.change(valueInputs[0], { target: { value: '  Y  ' } });
    expect(onChange).toHaveBeenLastCalledWith({ X: 'Y' });
  });

  test('does not emit pairs missing a key or value', () => {
    const onChange = vi.fn();
    renderWithI18n(<KeyValueEditor onChange={onChange} />);
    fireEvent.change(screen.getAllByPlaceholderText('Key')[0], { target: { value: 'K' } });
    expect(onChange).toHaveBeenLastCalledWith({});
  });

  test('delete button is disabled for the only pair and removes extra pairs', () => {
    const onChange = vi.fn();
    const { container } = renderWithI18n(<KeyValueEditor onChange={onChange} />);
    // 单条时删除按钮被禁用。
    expect(screen.getByRole('button', { hidden: true, name: /delete/i })).toBeDisabled();
    fireEvent.click(screen.getByText('添加键值对'));
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(2);
    const deleteButtons = container.querySelectorAll('.delete-button');
    fireEvent.click(deleteButtons[1]);
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(1);
    expect(onChange).toHaveBeenLastCalledWith({});
  });

  test('deleting every pair keeps one blank row', () => {
    const { container } = renderWithI18n(<KeyValueEditor value={{ A: '1' }} />);
    const deleteButtons = container.querySelectorAll('.delete-button');
    fireEvent.click(deleteButtons[0]);
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(1);
  });

  test('hides the header when no title is given', () => {
    const { container } = renderWithI18n(<KeyValueEditor title="" />);
    expect(container.querySelector('.key-value-editor-header')).toBeNull();
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(1);
  });

  test('deleting the last remaining pair via callback keeps one row', () => {
    const onChange = vi.fn();
    const { container } = renderWithI18n(<KeyValueEditor onChange={onChange} />);
    fireEvent.click(screen.getByText('添加键值对'));
    const deleteButtons = container.querySelectorAll('.delete-button');
    fireEvent.click(deleteButtons[0]);
    fireEvent.click(deleteButtons[1]);
    expect(container.querySelectorAll('.key-value-pair-card')).toHaveLength(1);
    expect(onChange).toHaveBeenCalledWith({});
  });

  test('editing a second pair leaves the first untouched', () => {
    const onChange = vi.fn();
    renderWithI18n(<KeyValueEditor onChange={onChange} />);
    fireEvent.click(screen.getByText('添加键值对'));
    const keyInputs = screen.getAllByPlaceholderText('Key');
    const valueInputs = screen.getAllByPlaceholderText('Value');
    fireEvent.change(keyInputs[0], { target: { value: 'A' } });
    fireEvent.change(valueInputs[0], { target: { value: '1' } });
    fireEvent.change(keyInputs[1], { target: { value: 'B' } });
    fireEvent.change(valueInputs[1], { target: { value: '2' } });
    expect(onChange).toHaveBeenLastCalledWith({ A: '1', B: '2' });
  });

  test('localizes the add button in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<KeyValueEditor />);
    expect(screen.getByText('Add Key-Value Pair')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
