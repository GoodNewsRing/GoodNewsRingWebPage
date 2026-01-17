import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import ProductCreate from './ProductCreate';
import '../i18n';
import i18n from 'i18next';

// Helper to render component with router
const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('ProductCreate - i18n Property Tests', () => {
  beforeEach(async () => {
    // Ensure i18n is initialized
    await i18n.changeLanguage('zh-CN');
  });

  /**
   * Property 1: Complete UI Translation Coverage
   * 
   * **Validates: Requirements 3.1**
   * 
   * This property verifies that all user-visible text in the ProductCreate page
   * is properly translated and no hardcoded Chinese text remains in the UI.
   */
  it('Property 1: Complete UI Translation Coverage - all visible text uses translation keys', async () => {
    // Test in Chinese
    await i18n.changeLanguage('zh-CN');
    const { container: containerZh, unmount: unmountZh } = renderWithRouter(<ProductCreate />);
    
    // Verify page title is translated
    expect(screen.getByText(/创建新产品/)).toBeInTheDocument();
    
    // Verify form labels are translated
    expect(screen.getByText(/产品名称/)).toBeInTheDocument();
    expect(screen.getByText(/产品描述/)).toBeInTheDocument();
    
    // Verify button text is translated
    expect(screen.getByText('返回')).toBeInTheDocument();
    expect(screen.getByText('取 消')).toBeInTheDocument();
    expect(screen.getByText('创建产品')).toBeInTheDocument();
    
    // Verify placeholder text is translated
    const nameInput = screen.getByPlaceholderText(/输入产品名称/);
    expect(nameInput).toBeInTheDocument();
    
    const descInput = screen.getByPlaceholderText(/详细描述您的产品/);
    expect(descInput).toBeInTheDocument();
    
    // Save HTML before unmounting
    const htmlZh = containerZh.innerHTML;
    
    // Unmount before testing English
    unmountZh();
    
    // Test in English
    await i18n.changeLanguage('en-US');
    const { container: containerEn } = renderWithRouter(<ProductCreate />);
    
    // Verify page title is translated to English
    expect(screen.getByText(/Create New Product/)).toBeInTheDocument();
    
    // Verify form labels are translated to English
    expect(screen.getByText(/Product Name/)).toBeInTheDocument();
    expect(screen.getByText(/Product Description/)).toBeInTheDocument();
    
    // Verify button text is translated to English
    expect(screen.getByText('Back')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
    expect(screen.getByText('Create Product')).toBeInTheDocument();
    
    // Save HTML for comparison
    const htmlEn = containerEn.innerHTML;
    
    // Verify no hardcoded Chinese characters in rendered output
    
    // Check that Chinese version has Chinese text
    expect(htmlZh).toMatch(/创建新产品/);
    
    // Check that English version doesn't have Chinese text (except in data attributes or hidden elements)
    // We allow Chinese in data attributes, class names, etc., but not in visible text
    const visibleTextEn = containerEn.textContent || '';
    const chineseCharPattern = /[\u4e00-\u9fa5]/;
    
    // The visible text in English mode should not contain Chinese characters
    // (except for any user-generated content, which we don't have in this test)
    const hasChineseInVisibleText = chineseCharPattern.test(visibleTextEn);
    expect(hasChineseInVisibleText).toBe(false);
  });

  it('should have all translation keys defined in both languages', () => {
    const requiredKeys = [
      'products.createNew',
      'products.name',
      'products.namePlaceholder',
      'products.nameRequired',
      'products.nameMinLength',
      'products.nameMaxLength',
      'products.descriptionOptional',
      'products.descriptionPlaceholder',
      'products.homepageOptional',
      'products.homepagePlaceholder',
      'products.homepageInvalid',
      'products.githubRepoOptional',
      'products.githubRepoPlaceholder',
      'products.githubRepoInvalid',
      'products.githubRepoTooltip',
      'products.autoCreateMetrics',
      'products.create',
      'products.createSuccess',
      'products.createFailed',
      'products.loginRequired',
      'common.back',
      'common.cancel'
    ];

    // Check Chinese translations
    requiredKeys.forEach(key => {
      const translation = i18n.t(key, { lng: 'zh-CN' });
      expect(translation).not.toBe(key); // Should not return the key itself
      expect(translation).toBeTruthy();
    });

    // Check English translations
    requiredKeys.forEach(key => {
      const translation = i18n.t(key, { lng: 'en-US' });
      expect(translation).not.toBe(key); // Should not return the key itself
      expect(translation).toBeTruthy();
    });
  });

  it('should render form validation messages in current language', async () => {
    // This test verifies that validation messages are properly translated
    // We check that the validation rule messages use translation keys
    
    await i18n.changeLanguage('zh-CN');
    renderWithRouter(<ProductCreate />);
    
    // Verify validation messages are defined in Chinese
    expect(i18n.t('products.nameRequired', { lng: 'zh-CN' })).toBe('请输入产品名称');
    expect(i18n.t('products.nameMinLength', { lng: 'zh-CN' })).toBe('产品名称至少2个字符');
    expect(i18n.t('products.nameMaxLength', { lng: 'zh-CN' })).toBe('产品名称不能超过100个字符');
    
    // Verify validation messages are defined in English
    expect(i18n.t('products.nameRequired', { lng: 'en-US' })).toBe('Please enter product name');
    expect(i18n.t('products.nameMinLength', { lng: 'en-US' })).toBe('Product name must be at least 2 characters');
    expect(i18n.t('products.nameMaxLength', { lng: 'en-US' })).toBe('Product name cannot exceed 100 characters');
  });
});
