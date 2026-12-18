import { beforeEach, describe, expect, test } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import PreviewBar from './PreviewBar';

const props = () => ({
  themeName: 'Cyberpunk',
  onConfirm: vi.fn(),
  onCancel: vi.fn(),
});

describe('PreviewBar', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('shows the theme name and buttons in Chinese', () => {
    renderWithI18n(<PreviewBar {...props()} />);
    expect(screen.getByText(/正在预览主题/)).toBeInTheDocument();
    expect(screen.getByText('Cyberpunk')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /应用主题/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /取消/ })).toBeInTheDocument();
  });

  test('localizes copy in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<PreviewBar {...props()} />);
    expect(screen.getByText(/Previewing theme/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Apply Theme/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancel/ })).toBeInTheDocument();
  });

  test('calls confirm and cancel callbacks', async () => {
    const p = props();
    const user = userEvent.setup();
    renderWithI18n(<PreviewBar {...p} />);
    await user.click(screen.getByRole('button', { name: /应用主题/ }));
    await user.click(screen.getByRole('button', { name: /取消/ }));
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
    expect(p.onCancel).toHaveBeenCalledTimes(1);
  });
});
