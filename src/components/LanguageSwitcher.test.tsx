import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import LanguageSwitcher from './LanguageSwitcher';
import i18n from '../i18n';

describe('LanguageSwitcher', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('shows the current language label', () => {
    renderWithI18n(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: /中文/ })).toBeInTheDocument();
  });

  test('switches language, stores the preference and emits an event', async () => {
    const setItem = vi.spyOn(window.localStorage, 'setItem');
    const changeLanguage = vi.spyOn(i18n, 'changeLanguage');
    const listener = vi.fn();
    window.addEventListener('languageChange', listener);
    const user = userEvent.setup();

    renderWithI18n(<LanguageSwitcher />);
    await user.click(screen.getByRole('button', { name: /中文/ }));
    await user.click(await screen.findByText('English'));

    expect(changeLanguage).toHaveBeenCalledWith('en-US');
    expect(setItem).toHaveBeenCalledWith('language', 'en-US');
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener('languageChange', listener);
    changeLanguage.mockRestore();
    setItem.mockRestore();
  });

  test('falls back to the first language when the active one is unknown', async () => {
    await i18n.changeLanguage('fr-FR');
    renderWithI18n(<LanguageSwitcher />);
    // 找不到匹配项时回落到中文条目。
    expect(screen.getByRole('button', { name: /中文/ })).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
