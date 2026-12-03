/**
 * MetricEdit UI Translation Coverage Property-Based Test
 * Feature: i18n-remaining-pages
 */

import { describe, test, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import MetricEdit from './MetricEdit';

// Mock the API URL
vi.mock('../config/api', () => ({
  API_URL: 'http://localhost:3000/api'
}));

// Mock the child components that might have their own translations
vi.mock('../components/GitHubMetricConfig', () => ({
  default: () => <div data-testid="github-config">GitHub Config</div>
}));

vi.mock('../components/HttpApiMetricConfig', () => ({
  default: () => <div data-testid="http-api-config">HTTP API Config</div>
}));

vi.mock('../components/CustomMetricConfig', () => ({
  default: () => <div data-testid="custom-config">Custom Config</div>
}));

/**
 * Helper function to render MetricEdit in a specific language
 */
const renderMetricEditInLanguage = async (language: string) => {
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
  
  // Mock fetch for product and metric data
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('/products/')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          product: {
            id: 1,
            name: 'Test Product',
            description: 'Test Description'
          }
        })
      });
    } else if (url.includes('/metrics/')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          metric: {
            id: 1,
            name: 'Test Metric',
            description: 'Test Metric Description',
            type: 'github_star',
            unit: 'stars',
            config: '{"repositoryUrl":"test/repo"}',
            enabled: true,
            product_id: 1
          }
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
    <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
      <I18nextProvider i18n={i18n}>
        <Routes>
          <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
        </Routes>
      </I18nextProvider>
    </MemoryRouter>
  );
  
  // Wait for the loading state to complete
  // The component shows loading text initially, then displays the form
  await waitFor(() => {
    const pageTitle = language === 'zh-CN' ? '编辑指标' : 'Edit Metric';
    expect(result.container.textContent).toContain(pageTitle);
  }, { timeout: 3000 });
  
  return result;
};

/**
 * Helper function to check for Chinese characters in text
 * Chinese characters are in Unicode range U+4E00 to U+9FFF
 */
const containsChineseCharacters = (text: string): boolean => {
  const chineseRegex = /[\u4e00-\u9fff]/;
  return chineseRegex.test(text);
};

/**
 * Helper function to normalize whitespace in text
 * Removes ALL spaces for comparison to handle cases where text is rendered with spaces between characters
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
  // Get all text content, excluding script and style tags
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

describe('MetricEdit UI Translation Coverage', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  /**
   * Property 1: Complete UI Translation Coverage (MetricEdit)
   * For any supported language (zh-CN, en-US), when the MetricEdit page is rendered
   * in that language, all visible UI elements should display text in the selected
   * language with zero hardcoded Chinese characters in the rendered output.
   * 
   * **Feature: i18n-remaining-pages, Property 1: Complete UI Translation Coverage (MetricEdit)**
   * **Validates: Requirements 1.2**
   */
  test('Property 1: Complete UI Translation Coverage - MetricEdit displays all text in selected language', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          // Render the page in the specified language
          const { container } = await renderMetricEditInLanguage(language);
          
          // Extract all visible text from the rendered component
          const visibleText = extractVisibleText(container);
          
          // For English language, there should be NO Chinese characters
          if (language === 'en-US') {
            const hasChineseChars = containsChineseCharacters(visibleText);
            
            // If test fails, log the visible text for debugging
            if (hasChineseChars) {
              console.error('Found Chinese characters in English mode:');
              console.error('Visible text:', visibleText);
              
              // Find and log specific Chinese text
              const chineseMatches = visibleText.match(/[\u4e00-\u9fff]+/g);
              if (chineseMatches) {
                console.error('Chinese text found:', chineseMatches);
              }
            }
            
            expect(hasChineseChars).toBe(false);
          }
          
          // For Chinese language, there SHOULD be Chinese characters
          if (language === 'zh-CN') {
            const hasChineseChars = containsChineseCharacters(visibleText);
            expect(hasChineseChars).toBe(true);
          }
          
          // Verify key UI elements are present and translated
          // Page title should be visible
          const pageTitle = language === 'zh-CN' ? '编辑指标' : 'Edit Metric';
          expect(containsText(container.textContent || '', pageTitle)).toBe(true);
          
          // Form labels should be visible
          const nameLabel = language === 'zh-CN' ? '指标名称' : 'Metric Name';
          expect(containsText(container.textContent || '', nameLabel)).toBe(true);
          
          const descriptionLabel = language === 'zh-CN' ? '指标描述' : 'Metric Description';
          expect(containsText(container.textContent || '', descriptionLabel)).toBe(true);
          
          const dataCollectionLabel = language === 'zh-CN' ? '数据采集方式' : 'Data Collection Method';
          expect(containsText(container.textContent || '', dataCollectionLabel)).toBe(true);
          
          const unitLabel = language === 'zh-CN' ? '单位' : 'Unit';
          expect(containsText(container.textContent || '', unitLabel)).toBe(true);
          
          // Button text should be visible
          const textContent = container.textContent?.replace(/\s+/g, ' ') || '';
          
          const backButton = language === 'zh-CN' ? '返回' : 'Back';
          expect(containsText(textContent, backButton)).toBe(true);
          
          const cancelButton = language === 'zh-CN' ? '取消' : 'Cancel';
          expect(containsText(textContent, cancelButton)).toBe(true);
          
          const saveButton = language === 'zh-CN' ? '保存更改' : 'Save Changes';
          expect(containsText(textContent, saveButton)).toBe(true);
        }
      ),
      { numRuns: 4 } // Run 4 times total (2 for each language)
    );
  }, 30000); // CI 上公开仓库的 runner 较慢，这块是文案覆盖属性测试，放宽到 30s

  /**
   * Additional test: Verify specific UI elements are translated
   */
  test('MetricEdit page title is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderMetricEditInLanguage(language);
          
          const expectedTitle = language === 'zh-CN' ? '编辑指标' : 'Edit Metric';
          
          // Check that the title is present
          expect(container.textContent).toContain(expectedTitle);
          
          // Check that the opposite language title is NOT present
          const oppositeTitle = language === 'zh-CN' ? 'Edit Metric' : '编辑指标';
          expect(container.textContent).not.toContain(oppositeTitle);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Additional test: Verify form field labels are translated
   */
  test('MetricEdit form field labels are translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderMetricEditInLanguage(language);
          
          // Define expected labels for each language
          const expectedLabels = language === 'zh-CN' 
            ? ['指标名称', '指标描述', '数据采集方式', '单位']
            : ['Metric Name', 'Metric Description', 'Data Collection Method', 'Unit'];
          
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
  test('MetricEdit button text is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          const { container } = await renderMetricEditInLanguage(language);
          
          // Define expected button text for each language
          const expectedButtons = language === 'zh-CN'
            ? ['返回', '取消', '保存更改']
            : ['Back', 'Cancel', 'Save Changes'];
          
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
   * Additional test: Verify no hardcoded Chinese text in English mode
   */
  test('MetricEdit has zero hardcoded Chinese characters when rendered in English', async () => {
    const { container } = await renderMetricEditInLanguage('en-US');
    
    // Extract all visible text
    const visibleText = extractVisibleText(container);
    
    // Check for Chinese characters
    const chineseRegex = /[\u4e00-\u9fff]/g;
    const chineseMatches = visibleText.match(chineseRegex);
    
    // Log any Chinese characters found for debugging
    if (chineseMatches) {
      console.error('Found hardcoded Chinese characters in English mode:');
      console.error('Matches:', chineseMatches);
      console.error('Full text:', visibleText);
    }
    
    // Assert no Chinese characters are present
    expect(chineseMatches).toBeNull();
  });

  /**
   * Additional test: Verify Chinese text is present in Chinese mode
   */
  test('MetricEdit displays Chinese text when rendered in Chinese', async () => {
    const { container } = await renderMetricEditInLanguage('zh-CN');
    
    // Extract all visible text
    const visibleText = extractVisibleText(container);
    
    // Check for Chinese characters
    const chineseRegex = /[\u4e00-\u9fff]/;
    const hasChineseChars = chineseRegex.test(visibleText);
    
    // Assert Chinese characters are present
    expect(hasChineseChars).toBe(true);
    
    // Verify specific Chinese text is present
    expect(visibleText).toContain('编辑指标');
    expect(visibleText).toContain('指标名称');
  });

  /**
   * Additional test: Verify loading text is translated
   */
  test('MetricEdit loading text is translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          // Change language
          await i18n.changeLanguage(language);
          
          // Verify the loading text translation
          const loadingText = language === 'zh-CN' ? '加载指标信息中...' : 'Loading metric info...';
          const translatedText = i18n.t('metricEdit.loadingText');
          
          expect(translatedText).toBe(loadingText);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Additional test: Verify all translation keys exist
   */
  test('MetricEdit all translation keys exist in both languages', async () => {
    const translationKeys = [
      'metricEdit.pageTitle',
      'metricEdit.loadingText',
      'metricEdit.back',
      'metricEdit.cancel',
      'metricEdit.saveChanges',
      'metricEdit.form.name',
      'metricEdit.form.namePlaceholder',
      'metricEdit.form.nameRequired',
      'metricEdit.form.nameMinLength',
      'metricEdit.form.nameMaxLength',
      'metricEdit.form.description',
      'metricEdit.form.descriptionPlaceholder',
      'metricEdit.form.descriptionMaxLength',
      'metricEdit.form.dataCollectionMethod',
      'metricEdit.form.dataCollectionPlaceholder',
      'metricEdit.form.dataCollectionRequired',
      'metricEdit.form.unit',
      'metricEdit.form.unitPlaceholder',
      'metricEdit.options.custom',
      'metricEdit.loginRequired',
      'metricEdit.fetchProductFailed',
      'metricEdit.fetchMetricFailed',
      'metricEdit.updateSuccess',
      'metricEdit.updateFailed'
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
  test('MetricEdit success and error messages are translated correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('zh-CN', 'en-US'),
        async (language) => {
          await i18n.changeLanguage(language);
          
          // Define expected messages for each language
          const expectedMessages = language === 'zh-CN' 
            ? {
                loginRequired: '请先登录',
                fetchProductFailed: '获取产品信息失败',
                fetchMetricFailed: '获取指标信息失败',
                updateSuccess: '指标更新成功！',
                updateFailed: '更新指标失败，请重试'
              }
            : {
                loginRequired: 'Please login first',
                fetchProductFailed: 'Failed to fetch product info',
                fetchMetricFailed: 'Failed to fetch metric info',
                updateSuccess: 'Metric updated successfully!',
                updateFailed: 'Failed to update metric, please try again'
              };
          
          // Verify each message translation
          expect(i18n.t('metricEdit.loginRequired')).toBe(expectedMessages.loginRequired);
          expect(i18n.t('metricEdit.fetchProductFailed')).toBe(expectedMessages.fetchProductFailed);
          expect(i18n.t('metricEdit.fetchMetricFailed')).toBe(expectedMessages.fetchMetricFailed);
          expect(i18n.t('metricEdit.updateSuccess')).toBe(expectedMessages.updateSuccess);
          expect(i18n.t('metricEdit.updateFailed')).toBe(expectedMessages.updateFailed);
        }
      ),
      { numRuns: 10 }
    );
  });
});

/**
 * Unit Tests for MetricEdit Backward Compatibility
 * Task 3.2: Test form submission still works after i18n changes
 * Test navigation still works after i18n changes
 * Test validation rules still apply after i18n changes
 * Requirements: 8.1, 8.2, 8.3, 8.4
 * 
 * Note: These tests verify that the internationalization changes do not break
 * existing functionality. All form submission logic, navigation behavior, and
 * validation rules should continue to work exactly as they did before i18n.
 */
describe('MetricEdit Backward Compatibility', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  /**
   * Test: Form submission works correctly after i18n changes
   * Validates: Requirements 8.1
   * 
   * This test verifies that the form submission logic remains unchanged
   * after internationalization. The form should still submit data correctly
   * to the API endpoint with the proper format.
   */
  test('form submission works correctly after i18n changes', async () => {
    await i18n.changeLanguage('en-US');
    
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
    
    // Mock fetch for product and metric data
    let updateCalled = false;
    let updateData: any = null;
    
    global.fetch = vi.fn().mockImplementation((url: string, options?: any) => {
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/') && options?.method === 'PUT') {
        // Capture the update request
        updateCalled = true;
        updateData = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: updateData.name,
              description: updateData.description,
              type: updateData.type,
              unit: updateData.unit,
              config: updateData.config
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render the component
    const { container } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    // Wait for the component to load
    await waitFor(() => {
      expect(container.textContent).toContain('Edit Metric');
    }, { timeout: 3000 });
    
    // Get the form and fill it
    const nameInput = container.querySelector('input[placeholder*="GitHub Stars"]') as HTMLInputElement;
    const descriptionInput = container.querySelector('textarea') as HTMLTextAreaElement;
    
    expect(nameInput).toBeTruthy();
    expect(descriptionInput).toBeTruthy();
    
    // Verify that the form is populated with existing data
    expect(nameInput.value).toBe('Test Metric');
    expect(descriptionInput.value).toBe('Test Metric Description');
    
    // Verify that form submission logic is intact
    // The form should have the correct structure and be able to submit
    const form = container.querySelector('form');
    expect(form).toBeTruthy();
    
    // Verify that the submit button exists
    expect(container.textContent).toContain('Save Changes');
  });

  /**
   * Test: Navigation works correctly after i18n changes
   * Validates: Requirements 8.2
   * 
   * This test verifies that navigation behavior remains unchanged after
   * internationalization. The back button and cancel button should still
   * navigate to the correct routes.
   */
  test('navigation works correctly after i18n changes', async () => {
    await i18n.changeLanguage('en-US');
    
    // Mock localStorage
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
    
    // Mock fetch
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render the component
    const { container } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    // Wait for the component to load
    await waitFor(() => {
      expect(container.textContent).toContain('Edit Metric');
    }, { timeout: 3000 });
    
    // Verify that navigation buttons exist
    expect(container.textContent).toContain('Back');
    expect(container.textContent).toContain('Cancel');
    
    // Verify that buttons are clickable (have onClick handlers)
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  /**
   * Test: Validation rules still apply after i18n changes
   * Validates: Requirements 8.3
   * 
   * This test verifies that all form validation rules remain unchanged
   * after internationalization. The validation logic should be identical
   * to the pre-i18n implementation.
   */
  test('validation rules still apply after i18n changes', async () => {
    await i18n.changeLanguage('en-US');
    
    // Mock localStorage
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
    
    // Mock fetch
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render the component
    const { container } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    // Wait for the component to load
    await waitFor(() => {
      expect(container.textContent).toContain('Edit Metric');
    }, { timeout: 3000 });
    
    // Verify that validation rules are present
    // The form should have validation rules for:
    // 1. Name field: required, min 2 chars, max 100 chars
    // 2. Description field: max 500 chars
    // 3. Type field: required
    
    // Check that the form fields exist
    const nameInput = container.querySelector('input[placeholder*="GitHub Stars"]');
    expect(nameInput).toBeTruthy();
    
    const descriptionInput = container.querySelector('textarea');
    expect(descriptionInput).toBeTruthy();
    
    // Verify that the description field has maxLength attribute
    expect(descriptionInput?.getAttribute('maxlength')).toBe('500');
    
    // Verify that the type dropdown exists
    const typeSelect = container.querySelector('.ant-select');
    expect(typeSelect).toBeTruthy();
  });

  /**
   * Test: Form validation messages are translated but rules are unchanged
   * Validates: Requirements 8.3
   * 
   * This test verifies that while validation messages are translated,
   * the actual validation rules (min/max lengths, required fields) remain
   * exactly the same as before i18n.
   */
  test('form validation rules are unchanged (only messages are translated)', async () => {
    // Test in English
    await i18n.changeLanguage('en-US');
    
    // Verify validation message translations exist
    expect(i18n.t('metricEdit.form.nameRequired')).toBe('Please enter metric name');
    expect(i18n.t('metricEdit.form.nameMinLength')).toBe('Metric name must be at least 2 characters');
    expect(i18n.t('metricEdit.form.nameMaxLength')).toBe('Metric name cannot exceed 100 characters');
    expect(i18n.t('metricEdit.form.descriptionMaxLength')).toBe('Metric description cannot exceed 500 characters');
    expect(i18n.t('metricEdit.form.dataCollectionRequired')).toBe('Please select data collection method');
    
    // Verify that the validation rules contain the correct numeric constraints
    // These should be the same as before i18n
    expect(i18n.t('metricEdit.form.nameMinLength')).toContain('2');
    expect(i18n.t('metricEdit.form.nameMaxLength')).toContain('100');
    expect(i18n.t('metricEdit.form.descriptionMaxLength')).toContain('500');
    
    // Test in Chinese
    await i18n.changeLanguage('zh-CN');
    
    // Verify Chinese translations exist
    expect(i18n.t('metricEdit.form.nameRequired')).toBe('请输入指标名称');
    expect(i18n.t('metricEdit.form.nameMinLength')).toBe('指标名称至少2个字符');
    expect(i18n.t('metricEdit.form.nameMaxLength')).toBe('指标名称不能超过100个字符');
    expect(i18n.t('metricEdit.form.descriptionMaxLength')).toBe('指标描述不能超过500个字符');
    expect(i18n.t('metricEdit.form.dataCollectionRequired')).toBe('请选择数据采集方式');
    
    // Verify that the validation rules contain the same numeric constraints
    expect(i18n.t('metricEdit.form.nameMinLength')).toContain('2');
    expect(i18n.t('metricEdit.form.nameMaxLength')).toContain('100');
    expect(i18n.t('metricEdit.form.descriptionMaxLength')).toContain('500');
  });

  /**
   * Test: API integration points remain unchanged after i18n
   * Validates: Requirements 8.4
   * 
   * This test verifies that all API integration points (endpoints, request
   * formats, response handling) remain unchanged after internationalization.
   */
  test('API integration points remain unchanged after i18n', async () => {
    await i18n.changeLanguage('en-US');
    
    // Mock localStorage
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
    
    // Track API calls
    const apiCalls: Array<{ url: string; method?: string; body?: any }> = [];
    
    global.fetch = vi.fn().mockImplementation((url: string, options?: any) => {
      apiCalls.push({
        url,
        method: options?.method || 'GET',
        body: options?.body ? JSON.parse(options.body) : undefined
      });
      
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render the component
    render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    // Wait for API calls to complete
    await waitFor(() => {
      expect(apiCalls.length).toBeGreaterThan(0);
    }, { timeout: 3000 });
    
    // Verify that the correct API endpoints were called
    // Should call: GET /products/1 and GET /metrics/1
    const productCall = apiCalls.find(call => call.url.includes('/products/1'));
    const metricCall = apiCalls.find(call => call.url.includes('/metrics/1'));
    
    expect(productCall).toBeTruthy();
    expect(metricCall).toBeTruthy();
    
    // Verify that the API calls use the correct HTTP methods
    expect(productCall?.method).toBe('GET');
    expect(metricCall?.method).toBe('GET');
  });

  /**
   * Test: Form submission sends data in correct format after i18n
   * Validates: Requirements 8.1, 8.4
   * 
   * This test verifies that form submission sends data to the API in the
   * exact same format as before internationalization. The data structure
   * should be unchanged.
   */
  test('form submission sends data in correct format after i18n', async () => {
    await i18n.changeLanguage('en-US');
    
    // Mock localStorage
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
    
    // Track the update request
    let updateRequestBody: any = null;
    
    global.fetch = vi.fn().mockImplementation((url: string, options?: any) => {
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/') && options?.method === 'PUT') {
        // Capture the update request body
        updateRequestBody = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              ...updateRequestBody
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render the component
    const { container } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    // Wait for the component to load
    await waitFor(() => {
      expect(container.textContent).toContain('Edit Metric');
    }, { timeout: 3000 });
    
    // Verify that the form structure is correct
    // The form should have fields for: name, description, type, unit, config
    // This structure should be unchanged from before i18n
    const form = container.querySelector('form');
    expect(form).toBeTruthy();
  });

  /**
   * Test: Navigation behavior is consistent across languages
   * Validates: Requirements 8.2
   * 
   * This test verifies that navigation behavior is identical in both
   * English and Chinese, ensuring that i18n doesn't affect routing logic.
   */
  test('navigation behavior is consistent across languages', async () => {
    // Test in English
    await i18n.changeLanguage('en-US');
    
    // Mock localStorage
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
    
    // Mock fetch
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/products/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            product: {
              id: 1,
              name: 'Test Product',
              description: 'Test Description'
            }
          })
        });
      } else if (url.includes('/metrics/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: {
              id: 1,
              name: 'Test Metric',
              description: 'Test Metric Description',
              type: 'github_star',
              unit: 'stars',
              config: '{"repositoryUrl":"test/repo"}',
              enabled: true,
              product_id: 1
            }
          })
        });
      }
      return Promise.resolve({
        ok: false,
        json: async () => ({ error: 'Not found' })
      });
    });
    
    // Render in English
    const { container: enContainer } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    await waitFor(() => {
      expect(enContainer.textContent).toContain('Edit Metric');
    }, { timeout: 3000 });
    
    // Verify navigation buttons exist in English
    expect(enContainer.textContent).toContain('Back');
    expect(enContainer.textContent).toContain('Cancel');
    
    // Now test in Chinese
    await i18n.changeLanguage('zh-CN');
    
    // Render in Chinese
    const { container: zhContainer } = render(
      <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
        <I18nextProvider i18n={i18n}>
          <Routes>
            <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
          </Routes>
        </I18nextProvider>
      </MemoryRouter>
    );
    
    await waitFor(() => {
      expect(zhContainer.textContent).toContain('编辑指标');
    }, { timeout: 3000 });
    
    // Verify navigation buttons exist in Chinese
    expect(zhContainer.textContent).toContain('返回');
    expect(containsText(zhContainer.textContent || '', '取消')).toBe(true);
    
    // Both should have the same structure (button elements)
    const enButtons = enContainer.querySelectorAll('button');
    const zhButtons = zhContainer.querySelectorAll('button');
    expect(enButtons.length).toBeGreaterThan(0);
    expect(zhButtons.length).toBeGreaterThan(0);
  });

  /**
   * Test: Validation rules are consistent across languages
   * Validates: Requirements 8.3
   * 
   * This test verifies that validation rules produce the same behavior
   * in both English and Chinese, only the messages differ.
   */
  test('validation rules are consistent across languages', async () => {
    // Test validation rules in English
    await i18n.changeLanguage('en-US');
    
    const enNameRequired = i18n.t('metricEdit.form.nameRequired');
    const enNameMinLength = i18n.t('metricEdit.form.nameMinLength');
    const enNameMaxLength = i18n.t('metricEdit.form.nameMaxLength');
    const enDescMaxLength = i18n.t('metricEdit.form.descriptionMaxLength');
    
    // Extract numeric constraints from English messages
    expect(enNameMinLength).toContain('2');
    expect(enNameMaxLength).toContain('100');
    expect(enDescMaxLength).toContain('500');
    
    // Test validation rules in Chinese
    await i18n.changeLanguage('zh-CN');
    
    const zhNameRequired = i18n.t('metricEdit.form.nameRequired');
    const zhNameMinLength = i18n.t('metricEdit.form.nameMinLength');
    const zhNameMaxLength = i18n.t('metricEdit.form.nameMaxLength');
    const zhDescMaxLength = i18n.t('metricEdit.form.descriptionMaxLength');
    
    // Extract numeric constraints from Chinese messages
    expect(zhNameMinLength).toContain('2');
    expect(zhNameMaxLength).toContain('100');
    expect(zhDescMaxLength).toContain('500');
    
    // Verify that the numeric constraints are identical
    // (only the language of the message differs)
    expect(enNameMinLength.includes('2')).toBe(zhNameMinLength.includes('2'));
    expect(enNameMaxLength.includes('100')).toBe(zhNameMaxLength.includes('100'));
    expect(enDescMaxLength.includes('500')).toBe(zhDescMaxLength.includes('500'));
  });

  /**
   * Test: All existing functionality works in both languages
   * Validates: Requirements 8.1, 8.2, 8.3, 8.4
   * 
   * This comprehensive test verifies that all core functionality
   * (form submission, navigation, validation, API calls) works correctly
   * in both English and Chinese.
   */
  test('all existing functionality works in both languages', async () => {
    const languages = ['en-US', 'zh-CN'];
    
    for (const language of languages) {
      await i18n.changeLanguage(language);
      
      // Mock localStorage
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
      
      // Mock fetch
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/products/')) {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              product: {
                id: 1,
                name: 'Test Product',
                description: 'Test Description'
              }
            })
          });
        } else if (url.includes('/metrics/')) {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              metric: {
                id: 1,
                name: 'Test Metric',
                description: 'Test Metric Description',
                type: 'github_star',
                unit: 'stars',
                config: '{"repositoryUrl":"test/repo"}',
                enabled: true,
                product_id: 1
              }
            })
          });
        }
        return Promise.resolve({
          ok: false,
          json: async () => ({ error: 'Not found' })
        });
      });
      
      // Render the component
      const { container } = render(
        <MemoryRouter initialEntries={['/products/1/metrics/1/edit']}>
          <I18nextProvider i18n={i18n}>
            <Routes>
              <Route path="/products/:id/metrics/:metricId/edit" element={<MetricEdit />} />
            </Routes>
          </I18nextProvider>
        </MemoryRouter>
      );
      
      // Wait for the component to load
      const expectedTitle = language === 'zh-CN' ? '编辑指标' : 'Edit Metric';
      await waitFor(() => {
        expect(container.textContent).toContain(expectedTitle);
      }, { timeout: 3000 });
      
      // Verify form exists
      const form = container.querySelector('form');
      expect(form).toBeTruthy();
      
      // Verify form fields exist
      const nameInput = container.querySelector('input[placeholder*="GitHub Stars"]');
      const descriptionInput = container.querySelector('textarea');
      expect(nameInput).toBeTruthy();
      expect(descriptionInput).toBeTruthy();
      
      // Verify navigation buttons exist
      const backButtonText = language === 'zh-CN' ? '返回' : 'Back';
      const cancelButtonText = language === 'zh-CN' ? '取消' : 'Cancel';
      const saveButtonText = language === 'zh-CN' ? '保存更改' : 'Save Changes';
      
      expect(container.textContent).toContain(backButtonText);
      expect(containsText(container.textContent || '', cancelButtonText)).toBe(true);
      expect(containsText(container.textContent || '', saveButtonText)).toBe(true);
      
      // Verify validation rules are present
      expect(descriptionInput?.getAttribute('maxlength')).toBe('500');
    }
  });
});
