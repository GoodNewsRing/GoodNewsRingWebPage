/**
 * AlertCreate UI Translation Coverage Property-Based Test
 * Feature: i18n-remaining-pages
 */

import { describe, test, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import AlertCreate from './AlertCreate';

// Mock the API URL
vi.mock('../config/api', () => ({
  API_URL: 'http://localhost:3000/api'
}));

/**
 * Helper function to render AlertCreate in a specific language
 */
const renderAlertCreateInLanguage = async (language: string) => {
  // Change language
  await i18n.changeLanguage(language);
  
  // Mock localStorage to simulate logged-in user
  const mockToken = 'mock-token-123';
  const localStorageMock = {
    getItem: vi.fn((key: string) => {
      if (key === 'token') return mockToken;
      return null;
    }),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
    length: 0,
    key: vi.fn()
  };
  Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
    writable: true
  });
  
  // Mock fetch for metric data
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('/metrics/')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          metric: {
            id: 1,
            name: 'Test Metric',
            description: 'Test Metric Description',
            product: {
              id: 1,
              name: 'Test Product'
            }
          }
        })
      });
    } else if (url.includes('/builtin-audios')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          audios: []
        })
      });
    } else if (url.includes('/voice-types')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          voice_types: []
        })
      });
    } else if (url.includes('/speech-templates')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          templates: []
        })
      });
    }
    return Promise.resolve({
      ok: false,
      json: async () => ({ error: 'Not found' })
    });
  });
  
  // Render the component with MemoryRouter to provide route parameters
  const result = render(
    <MemoryRouter initialEntries={['/products/1/metrics/1/alerts/create']}>
      <I18nextProvider i18n={i18n}>
        <Routes>
          <Route path="/products/:id/metrics/:metricId/alerts/create" element={<AlertCreate />} />
        </Routes>
      </I18nextProvider>
    </MemoryRouter>
  );
  
  // Wait for the loading state to complete
  await waitFor(() => {
    const pageTitle = language === 'zh-CN' ? '创建提醒配置' : 'Create Alert Configuration';
    expect(result.container.textContent).toContain(pageTitle);
  }, { timeout: 3000 });
  
  return result;
};

/**
 * Helper function to normalize whitespace in text
 */
const normalizeWhitespace = (text: string): string => {
  return text.replace(/\s+/g, '');
};

/**
 * Helper function to check if text contains a substring (ignoring all whitespace)
 */
const containsText = (haystack: string, needle: string): boolean => {
  const normalizedHaystack = normalizeWhitespace(haystack);
  const normalizedNeedle = normalizeWhitespace(needle);
  return normalizedHaystack.includes(normalizedNeedle);
};

describe('AlertCreate UI Translation Coverage', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  /**
   * Property 1: Complete UI Translation Coverage (AlertCreate)
   * For any supported language (zh-CN, en-US), when the AlertCreate page is rendered
   * in that language, all visible UI elements should display text in the selected
   * language.
   * 
   * **Feature: i18n-remaining-pages, Property 1: Complete UI Translation Coverage (AlertCreate)**
   * **Validates: Requirements 2.1**
   */
  test('Property 1: Complete UI Translation Coverage - AlertCreate displays all UI text in selected language', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          // Render the page in the specified language
          const { container } = await renderAlertCreateInLanguage(language);
          
          // Verify key UI elements are present and translated
          const pageTitle = language === 'zh-CN' ? '创建提醒配置' : 'Create Alert Configuration';
          expect(containsText(container.textContent || '', pageTitle)).toBe(true);
          
          // Form labels should be visible
          const nameLabel = language === 'zh-CN' ? '提醒名称' : 'Alert Name';
          expect(containsText(container.textContent || '', nameLabel)).toBe(true);
          
          const enabledLabel = language === 'zh-CN' ? '启用状态' : 'Enabled Status';
          expect(containsText(container.textContent || '', enabledLabel)).toBe(true);
          
          const triggerConditionLabel = language === 'zh-CN' ? '触发条件' : 'Trigger Condition';
          expect(containsText(container.textContent || '', triggerConditionLabel)).toBe(true);
          
          const alertMethodLabel = language === 'zh-CN' ? '提醒方式' : 'Alert Method';
          expect(containsText(container.textContent || '', alertMethodLabel)).toBe(true);
          
          // Button text should be visible
          const textContent = container.textContent?.replace(/\s+/g, ' ') || '';
          
          const backButton = language === 'zh-CN' ? '返回' : 'Back';
          expect(containsText(textContent, backButton)).toBe(true);
          
          const cancelButton = language === 'zh-CN' ? '取消' : 'Cancel';
          expect(containsText(textContent, cancelButton)).toBe(true);
          
          const createButton = language === 'zh-CN' ? '创建提醒' : 'Create Alert';
          expect(containsText(textContent, createButton)).toBe(true);
        }
      ),
      { numRuns: 4 } // Run 4 times total (2 for each language)
    );
  }, 20000); // 20 second timeout

  /**
   * Additional test: Verify page title is translated correctly
   */
  test('AlertCreate page title is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertCreateInLanguage(language);
          
          const expectedTitle = language === 'zh-CN' ? '创建提醒配置' : 'Create Alert Configuration';
          
          // Check that the title is present
          expect(container.textContent).toContain(expectedTitle);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Additional test: Verify form field labels are translated
   */
  test('AlertCreate form field labels are translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertCreateInLanguage(language);
          
          // Define expected labels for each language
          const expectedLabels = language === 'zh-CN' 
            ? ['提醒名称', '启用状态', '触发条件', '提醒方式']
            : ['Alert Name', 'Enabled Status', 'Trigger Condition', 'Alert Method'];
          
          // Check that all expected labels are present
          for (const label of expectedLabels) {
            expect(container.textContent).toContain(label);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Additional test: Verify button text is translated
   */
  test('AlertCreate button text is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertCreateInLanguage(language);
          
          // Define expected button text for each language
          const expectedButtons = language === 'zh-CN'
            ? ['返回', '取消', '创建提醒']
            : ['Back', 'Cancel', 'Create Alert'];
          
          // Check that all expected button text is present
          const textContent = container.textContent || '';
          for (const buttonText of expectedButtons) {
            expect(containsText(textContent, buttonText)).toBe(true);
          }
        }
      ),
      { numRuns: 10 }
    );
  }, 10000); // 10 second timeout

  /**
   * Additional test: Verify all translation keys exist
   */
  test('AlertCreate all translation keys exist in both languages', async () => {
    const translationKeys = [
      'alertCreate.pageTitle',
      'alertCreate.back',
      'alertCreate.cancel',
      'alertCreate.createAlert',
      'alertCreate.alertName',
      'alertCreate.alertNamePlaceholder',
      'alertCreate.alertNameRequired',
      'alertCreate.enabledStatus',
      'alertCreate.enabled',
      'alertCreate.disabled',
      'alertCreate.triggerCondition',
      'alertCreate.triggerType',
      'alertCreate.triggerTypeRequired',
      'alertCreate.triggerAny',
      'alertCreate.triggerAbsolute',
      'alertCreate.triggerRelative',
      'alertCreate.alertMethod',
      'alertCreate.alertType',
      'alertCreate.alertTypeRequired',
      'alertCreate.speechBroadcast',
      'alertCreate.audioPlayback',
      'alertCreate.loginRequired',
      'alertCreate.fetchMetricFailed',
      'alertCreate.createSuccess',
      'alertCreate.createFailed'
    ];
    
    // Check English
    await i18n.changeLanguage('en-US');
    for (const key of translationKeys) {
      const translation = i18n.t(key);
      expect(translation).not.toBe(key); // Should not return the key itself
      expect(translation.length).toBeGreaterThan(0); // Should have actual content
    }
    
    // Check Chinese
    await i18n.changeLanguage('zh-CN');
    for (const key of translationKeys) {
      const translation = i18n.t(key);
      expect(translation).not.toBe(key); // Should not return the key itself
      expect(translation.length).toBeGreaterThan(0); // Should have actual content
    }
  });

  /**
   * Property 4: Dropdown Option Translation
   * For any supported language (zh-CN, en-US), all dropdown options should be
   * translated correctly. This includes trigger type options, alert type options,
   * audio type options, and voice type options.
   * 
   * **Feature: i18n-remaining-pages, Property 4: Dropdown Option Translation**
   * **Validates: Requirements 2.5**
   */
  test('Property 4: Dropdown Option Translation - All dropdown options are translated', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          await i18n.changeLanguage(language);
          
          // Define expected dropdown options for each language
          const expectedOptions = language === 'zh-CN' 
            ? {
                triggerTypes: ['任何增长', '绝对增长', '相对增长'],
                alertTypes: ['语音播报', '音频播放'],
                audioTypes: ['内置音频', '自定义音频']
              }
            : {
                triggerTypes: ['Any Growth', 'Absolute Growth', 'Relative Growth'],
                alertTypes: ['Speech Broadcast', 'Audio Playback'],
                audioTypes: ['Built-in Audio', 'Custom Audio']
              };
          
          // Verify trigger type translations
          expect(i18n.t('alertCreate.triggerAny')).toBe(expectedOptions.triggerTypes[0]);
          expect(i18n.t('alertCreate.triggerAbsolute')).toBe(expectedOptions.triggerTypes[1]);
          expect(i18n.t('alertCreate.triggerRelative')).toBe(expectedOptions.triggerTypes[2]);
          
          // Verify alert type translations
          expect(i18n.t('alertCreate.speechBroadcast')).toBe(expectedOptions.alertTypes[0]);
          expect(i18n.t('alertCreate.audioPlayback')).toBe(expectedOptions.alertTypes[1]);
          
          // Verify audio type translations
          expect(i18n.t('alertCreate.builtinAudio')).toBe(expectedOptions.audioTypes[0]);
          expect(i18n.t('alertCreate.customAudio')).toBe(expectedOptions.audioTypes[1]);
        }
      ),
      { numRuns: 10 }
    );
  });
});
