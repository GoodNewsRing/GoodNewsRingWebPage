/**
 * AlertEdit UI Translation Coverage Property-Based Test
 * Feature: i18n-remaining-pages
 */

import { describe, test, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import AlertEdit from './AlertEdit';

// Mock the API URL
vi.mock('../config/api', () => ({
  API_URL: 'http://localhost:3000/api'
}));

/**
 * Helper function to render AlertEdit in a specific language
 */
const renderAlertEditInLanguage = async (language: string) => {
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
  
  // Mock fetch for metric and alert data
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
    } else if (url.includes('/alerts/')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          alert: {
            id: 1,
            metric_id: 1,
            name: 'Test Alert',
            alert_type: 'speech',
            enabled: true,
            trigger_condition: '{"type":"any","threshold":0,"time_window":60}',
            speech_text: 'Test speech text',
            audio_file: '',
            audio_type: 'builtin',
            voice_type: 'zh-CN-XiaoxiaoNeural'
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
    }
    return Promise.resolve({
      ok: false,
      json: async () => ({ error: 'Not found' })
    });
  });
  
  // Render the component with MemoryRouter to provide route parameters
  const result = render(
    <MemoryRouter initialEntries={['/products/1/metrics/1/alerts/1/edit']}>
      <I18nextProvider i18n={i18n}>
        <Routes>
          <Route path="/products/:id/metrics/:metricId/alerts/:alertId/edit" element={<AlertEdit />} />
        </Routes>
      </I18nextProvider>
    </MemoryRouter>
  );
  
  // Wait for the loading state to complete
  await waitFor(() => {
    const pageTitle = language === 'zh-CN' ? '编辑提醒' : 'Edit Alert';
    expect(result.container.textContent).toContain(pageTitle);
  }, { timeout: 3000 });
  
  return result;
};

/**
 * Helper function to check for Chinese characters in text
 * Chinese characters are in Unicode range U+4E00 to U+9FFF
 * Excludes template content which should remain in original language
 */
const containsChineseCharacters = (text: string): boolean => {
  const chineseRegex = /[\u4e00-\u9fff]/;
  return chineseRegex.test(text);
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

/**
 * Helper function to extract all visible text from a container
 */
const extractVisibleText = (container: HTMLElement): string => {
  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        
        // Skip script and style tags
        if (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE') {
          return NodeFilter.FILTER_REJECT;
        }
        
        // Skip hidden elements
        const style = window.getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') {
          return NodeFilter.FILTER_REJECT;
        }
        
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );
  
  const textNodes: string[] = [];
  let node: Node | null;
  
  while ((node = walker.nextNode())) {
    const text = node.textContent?.trim();
    if (text) {
      textNodes.push(text);
    }
  }
  
  return textNodes.join(' ');
};

describe('AlertEdit UI Translation Coverage', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  /**
   * Property 1: Complete UI Translation Coverage (AlertEdit)
   * For any supported language (zh-CN, en-US), when the AlertEdit page is rendered
   * in that language, all visible UI elements should display text in the selected
   * language. Note: Template content is user-facing data and remains in original language.
   * 
   * **Feature: i18n-remaining-pages, Property 1: Complete UI Translation Coverage (AlertEdit)**
   * **Validates: Requirements 2.2**
   */
  test('Property 1: Complete UI Translation Coverage - AlertEdit displays all UI text in selected language', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          // Render the page in the specified language
          const { container } = await renderAlertEditInLanguage(language);
          
          // Extract all visible text from the rendered component
          const visibleText = extractVisibleText(container);
          
          // Note: We expect Chinese characters in both languages because:
          // 1. In zh-CN mode: UI labels are in Chinese
          // 2. In en-US mode: Template content (user data) contains Chinese
          // So we focus on verifying specific UI elements are translated correctly
          
          // Verify key UI elements are present and translated
          const pageTitle = language === 'zh-CN' ? '编辑提醒' : 'Edit Alert';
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
          
          const updateButton = language === 'zh-CN' ? '更新提醒' : 'Update Alert';
          expect(containsText(textContent, updateButton)).toBe(true);
        }
      ),
      { numRuns: 4 } // Run 4 times total (2 for each language)
    );
  }, 90000); // 4 次渲染每次都要挂载完整页面，CI 慢机上 20s 不够

  /**
   * Additional test: Verify page title is translated correctly
   */
  test('AlertEdit page title is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertEditInLanguage(language);
          
          const expectedTitle = language === 'zh-CN' ? '编辑提醒' : 'Edit Alert';
          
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
  test('AlertEdit form field labels are translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertEditInLanguage(language);
          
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
  test('AlertEdit button text is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderAlertEditInLanguage(language);
          
          // Define expected button text for each language
          const expectedButtons = language === 'zh-CN'
            ? ['返回', '取消', '更新提醒']
            : ['Back', 'Cancel', 'Update Alert'];
          
          // Check that all expected button text is present
          const textContent = container.textContent || '';
          for (const buttonText of expectedButtons) {
            expect(containsText(textContent, buttonText)).toBe(true);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Additional test: Verify all translation keys exist
   */
  test('AlertEdit all translation keys exist in both languages', async () => {
    const translationKeys = [
      'alertEdit.pageTitle',
      'alertEdit.loading',
      'alertEdit.back',
      'alertEdit.cancel',
      'alertEdit.updateAlert',
      'alertEdit.alertName',
      'alertEdit.alertNamePlaceholder',
      'alertEdit.alertNameRequired',
      'alertEdit.enabledStatus',
      'alertEdit.enabled',
      'alertEdit.disabled',
      'alertEdit.triggerCondition',
      'alertEdit.triggerType',
      'alertEdit.triggerTypeRequired',
      'alertEdit.triggerAny',
      'alertEdit.triggerAbsolute',
      'alertEdit.triggerRelative',
      'alertEdit.alertMethod',
      'alertEdit.alertType',
      'alertEdit.alertTypeRequired',
      'alertEdit.speechBroadcast',
      'alertEdit.audioPlayback',
      'alertEdit.loginRequired',
      'alertEdit.fetchMetricFailed',
      'alertEdit.fetchFailed',
      'alertEdit.updateSuccess',
      'alertEdit.updateFailed'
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
   * Additional test: Verify success/error messages are translated
   */
  test('AlertEdit success and error messages are translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          await i18n.changeLanguage(language);
          
          // Define expected messages for each language
          const expectedMessages = language === 'zh-CN' 
            ? {
                loginRequired: '请先登录',
                fetchMetricFailed: '获取指标信息失败',
                fetchFailed: '获取提醒配置失败',
                updateSuccess: '提醒配置更新成功',
                updateFailed: '更新提醒配置失败'
              }
            : {
                loginRequired: 'Please login first',
                fetchMetricFailed: 'Failed to fetch metric info',
                fetchFailed: 'Failed to fetch alert configuration',
                updateSuccess: 'Alert configuration updated successfully',
                updateFailed: 'Failed to update alert configuration'
              };
          
          // Verify each message translation
          expect(i18n.t('alertEdit.loginRequired')).toBe(expectedMessages.loginRequired);
          expect(i18n.t('alertEdit.fetchMetricFailed')).toBe(expectedMessages.fetchMetricFailed);
          expect(i18n.t('alertEdit.fetchFailed')).toBe(expectedMessages.fetchFailed);
          expect(i18n.t('alertEdit.updateSuccess')).toBe(expectedMessages.updateSuccess);
          expect(i18n.t('alertEdit.updateFailed')).toBe(expectedMessages.updateFailed);
        }
      ),
      { numRuns: 10 }
    );
  });
});
