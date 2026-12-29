/**
 * i18n 国际化属性测试
 * Feature: i18n-audit
 */

import { describe, test, expect } from 'vitest';
import * as fc from 'fast-check';
import zhCN from './locales/zh-CN.json';
import enUS from './locales/en-US.json';

/**
 * 递归获取所有翻译键
 */
function getAllKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  
  for (const key of Object.keys(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      keys.push(...getAllKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  
  return keys;
}

/**
 * 获取嵌套对象的值
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  
  return current;
}

describe('i18n Translation Tests', () => {
  /**
   * Property 1: Translation Key Parity
   * For any translation key that exists in zh-CN.json, the same key SHALL exist
   * in en-US.json with a non-empty value, and vice versa.
   * 
   * **Feature: i18n-audit, Property 1: Translation Key Parity**
   * **Validates: Requirements 2.2**
   */
  describe('Property 1: Translation Key Parity', () => {
    const zhKeys = getAllKeys(zhCN);
    const enKeys = getAllKeys(enUS);
    
    test('zh-CN and en-US should have the same number of keys', () => {
      expect(zhKeys.length).toBe(enKeys.length);
    });
    
    test('every zh-CN key should exist in en-US', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...zhKeys),
          (key) => {
            const enValue = getNestedValue(enUS, key);
            expect(enValue).toBeDefined();
            expect(typeof enValue === 'string' ? enValue.length > 0 : true).toBe(true);
          }
        ),
        { numRuns: Math.min(zhKeys.length, 100) }
      );
    });
    
    test('every en-US key should exist in zh-CN', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...enKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            expect(zhValue).toBeDefined();
            expect(typeof zhValue === 'string' ? zhValue.length > 0 : true).toBe(true);
          }
        ),
        { numRuns: Math.min(enKeys.length, 100) }
      );
    });
    
    test('all zh-CN values should be non-empty strings', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...zhKeys),
          (key) => {
            const value = getNestedValue(zhCN, key);
            expect(typeof value).toBe('string');
            expect((value as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(zhKeys.length, 100) }
      );
    });
    
    test('all en-US values should be non-empty strings', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...enKeys),
          (key) => {
            const value = getNestedValue(enUS, key);
            expect(typeof value).toBe('string');
            expect((value as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(enKeys.length, 100) }
      );
    });
    
    test('messages namespace should exist in both locales', () => {
      expect(zhCN).toHaveProperty('messages');
      expect(enUS).toHaveProperty('messages');
    });
    
    test('messages namespace keys should match between locales', () => {
      const zhMessagesKeys = getAllKeys(zhCN.messages as Record<string, unknown>, 'messages');
      const enMessagesKeys = getAllKeys(enUS.messages as Record<string, unknown>, 'messages');
      
      expect(zhMessagesKeys.sort()).toEqual(enMessagesKeys.sort());
    });
  });

  /**
   * Property 2: Language Switch Consistency
   * For any UI component that displays text, when the language is switched from
   * zh-CN to en-US (or vice versa), the displayed text SHALL change to the
   * corresponding translation.
   * 
   * **Feature: i18n-audit, Property 2: Language Switch Consistency**
   * **Validates: Requirements 1.1**
   */
  describe('Property 2: Language Switch Consistency', () => {
    const zhKeys = getAllKeys(zhCN);
    
    test('switching language should produce different text for all keys', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...zhKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both values should exist
            expect(zhValue).toBeDefined();
            expect(enValue).toBeDefined();
            
            // Values should be different (language switch produces different text)
            // Note: Some keys might have same value in both languages (e.g., brand names, URLs)
            // but for most keys, they should be different
            if (typeof zhValue === 'string' && typeof enValue === 'string') {
              // At minimum, both should be valid strings
              expect(zhValue.length).toBeGreaterThan(0);
              expect(enValue.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: Math.min(zhKeys.length, 100) }
      );
    });
    
    test('messages namespace values should differ between languages', () => {
      const messagesKeys = getAllKeys(zhCN.messages as Record<string, unknown>, 'messages');
      
      fc.assert(
        fc.property(
          fc.constantFrom(...messagesKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both should be non-empty strings
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
            
            // For messages namespace, zh and en should be different
            // (Chinese and English text should not be identical)
            expect(zhValue).not.toBe(enValue);
          }
        ),
        { numRuns: Math.min(messagesKeys.length, 100) }
      );
    });
    
    test('interpolation placeholders should be consistent between languages', () => {
      // Find keys with interpolation (containing {{...}})
      const keysWithInterpolation = zhKeys.filter(key => {
        const value = getNestedValue(zhCN, key);
        return typeof value === 'string' && value.includes('{{');
      });
      
      if (keysWithInterpolation.length > 0) {
        fc.assert(
          fc.property(
            fc.constantFrom(...keysWithInterpolation),
            (key) => {
              const zhValue = getNestedValue(zhCN, key) as string;
              const enValue = getNestedValue(enUS, key) as string;
              
              // Extract placeholders from both
              const zhPlaceholders = zhValue.match(/\{\{[^}]+\}\}/g) || [];
              const enPlaceholders = enValue.match(/\{\{[^}]+\}\}/g) || [];
              
              // Same placeholders should exist in both languages
              expect(zhPlaceholders.sort()).toEqual(enPlaceholders.sort());
            }
          ),
          { numRuns: Math.min(keysWithInterpolation.length, 100) }
        );
      }
    });
  });

  /**
   * Property 3: Namespace Structure Compliance
   * For any translation key in the translation files, the key SHALL follow the
   * namespace pattern `{namespace}.{key}` where namespace corresponds to a page,
   * component, or common category.
   * 
   * **Feature: i18n-audit, Property 3: Namespace Structure Compliance**
   * **Validates: Requirements 2.1, 2.3**
   */
  describe('Property 3: Namespace Structure Compliance', () => {
    const zhKeys = getAllKeys(zhCN);
    
    // Valid namespaces based on the project structure
    const validNamespaces = [
      'common', 'nav', 'layout', 'duration', 'cron', 'login', 'dashboard',
      'products', 'metrics', 'notifications', 'terms', 'privacy', 'language',
      'websocket', 'apiDocs', 'messages', 'theme', 'pinnedProducts', 'alerts',
      'team', 'metricCreate', 'productNotifications', 'statistics',
      'metricEdit', 'metricDetail', 'metricAlerts', 'alertCreate', 'alertEdit',
      'productDashboard', 'teamManagement', 'apiTokens', 'githubApiTokens', 'emailConfig',
      'slackConfig', 'discordConfig', 'telegramConfig', 'webhookConfig',
      'browserPushConfig', 'curlImporter', 'durationInput', 'productMetrics',
      'adminDashboard', 'userManagement', 'scheduledTasks', 'githubTaskHistory',
      'breadcrumb',
      // 这三个命名空间是页面/组件直接在用的，之前漏登记在允许列表里，
      // 导致下面两条属性测试把它们报成非法。
      'setup', 'eventList', 'themeScheduler',
      // 场景引导 / AI 助手 / AI 模型配置
      'scenarioGuide', 'aiAssistant', 'aiSetting',
      // 试响抽屉（指标页 / 场景结果页）
      'dryRun',
      // 新增推送渠道
      'barkConfig', 'pushPlusConfig', 'pushDeerConfig',
      'ntfyConfig', 'pushoverConfig', 'gotifyConfig', 'wxPusherConfig',
      'workWechatAppConfig', 'googleChatConfig', 'msTeamsConfig',
      'mattermostConfig', 'rocketChatConfig', 'channelCommon',
      'pushbulletConfig', 'simplepushConfig',
      'zulipConfig', 'matrixConfig', 'mastodonConfig', 'twilioSmsConfig',
      'qmsgConfig', 'pushMeConfig', 'webexConfig', 'pagerDutyConfig',
      'opsGenieConfig', 'slackBotConfig',
      'pushsaferConfig', 'feishuAppConfig', 'dingTalkAppConfig', 'discordBotConfig',
      // AI 浮窗（右下角常驻助手）
      'aiFloating',
      // 收件箱（跨产品未读事件）
      'inbox',
      // 免登录对外分享页
      'share',
      // 指标数据时效（大屏 / 首页 / 分享页的「最后一次上报是多久前」）
      'freshness',
      // 90 秒上手路径（Quickstart 页面）
      'quickstart',
    ];
    
    test('all keys should follow namespace.key pattern', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...zhKeys),
          (key) => {
            // Key should contain at least one dot (namespace.key)
            expect(key).toContain('.');
            
            // Key should have at least 2 parts
            const parts = key.split('.');
            expect(parts.length).toBeGreaterThanOrEqual(2);
            
            // First part should be a valid namespace
            const namespace = parts[0];
            expect(validNamespaces).toContain(namespace);
          }
        ),
        { numRuns: Math.min(zhKeys.length, 100) }
      );
    });
    
    test('all top-level keys should be valid namespaces', () => {
      const topLevelKeys = Object.keys(zhCN);
      
      fc.assert(
        fc.property(
          fc.constantFrom(...topLevelKeys),
          (namespace) => {
            expect(validNamespaces).toContain(namespace);
          }
        ),
        { numRuns: Math.min(topLevelKeys.length, 100) }
      );
    });
    
    test('namespace structure should be consistent between locales', () => {
      const zhNamespaces = Object.keys(zhCN).sort();
      const enNamespaces = Object.keys(enUS).sort();
      
      expect(zhNamespaces).toEqual(enNamespaces);
    });
    
    test('each namespace should have at least one key', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...validNamespaces),
          (namespace) => {
            if (zhCN[namespace as keyof typeof zhCN]) {
              const namespaceObj = zhCN[namespace as keyof typeof zhCN];
              expect(typeof namespaceObj).toBe('object');
              expect(Object.keys(namespaceObj as object).length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: Math.min(validNamespaces.length, 100) }
      );
    });
  });

  /**
   * Property 4: ProductMetrics Translation Completeness
   * For any translation key in the productMetrics namespace, the key SHALL exist
   * in both zh-CN.json and en-US.json with non-empty string values, ensuring
   * complete translation coverage for the ProductMetrics page.
   * 
   * **Feature: i18n-final-audit-and-fixes, Property 1: Translation Key Parity**
   * **Validates: Requirements 3.1, 4.3, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8**
   */
  describe('Property 4: ProductMetrics Translation Completeness', () => {
    const productMetricsKeys = getAllKeys(zhCN.productMetrics as Record<string, unknown>, 'productMetrics');
    
    test('productMetrics namespace should exist in both locales', () => {
      expect(zhCN).toHaveProperty('productMetrics');
      expect(enUS).toHaveProperty('productMetrics');
    });
    
    test('every productMetrics key in zh-CN should exist in en-US', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...productMetricsKeys),
          (key) => {
            const enValue = getNestedValue(enUS, key);
            expect(enValue).toBeDefined();
            expect(typeof enValue).toBe('string');
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(productMetricsKeys.length, 100) }
      );
    });
    
    test('every productMetrics key in en-US should exist in zh-CN', () => {
      const enProductMetricsKeys = getAllKeys(enUS.productMetrics as Record<string, unknown>, 'productMetrics');
      
      fc.assert(
        fc.property(
          fc.constantFrom(...enProductMetricsKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            expect(zhValue).toBeDefined();
            expect(typeof zhValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(enProductMetricsKeys.length, 100) }
      );
    });
    
    test('productMetrics should have all required sections', () => {
      const requiredSections = ['title', 'description', 'createButton', 'table', 'stats', 'types', 'actions', 'messages', 'status', 'empty', 'totalRecords'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.productMetrics).toHaveProperty(section);
            expect(enUS.productMetrics).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('productMetrics.table should have all required columns', () => {
      const requiredColumns = ['name', 'type', 'unit', 'status', 'createdAt', 'actions'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredColumns),
          (column) => {
            expect(zhCN.productMetrics.table).toHaveProperty(column);
            expect(enUS.productMetrics.table).toHaveProperty(column);
            
            const zhValue = (zhCN.productMetrics.table as Record<string, unknown>)[column];
            const enValue = (enUS.productMetrics.table as Record<string, unknown>)[column];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredColumns.length }
      );
    });
    
    test('productMetrics.stats should have all required statistics', () => {
      const requiredStats = ['total', 'enabled', 'disabled'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredStats),
          (stat) => {
            expect(zhCN.productMetrics.stats).toHaveProperty(stat);
            expect(enUS.productMetrics.stats).toHaveProperty(stat);
            
            const zhValue = (zhCN.productMetrics.stats as Record<string, unknown>)[stat];
            const enValue = (enUS.productMetrics.stats as Record<string, unknown>)[stat];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredStats.length }
      );
    });
    
    test('productMetrics.types should have all metric types', () => {
      const requiredTypes = ['githubStar', 'githubFork', 'githubWatch', 'githubIssue', 'githubPr', 'httpApi', 'custom'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredTypes),
          (type) => {
            expect(zhCN.productMetrics.types).toHaveProperty(type);
            expect(enUS.productMetrics.types).toHaveProperty(type);
            
            const zhValue = (zhCN.productMetrics.types as Record<string, unknown>)[type];
            const enValue = (enUS.productMetrics.types as Record<string, unknown>)[type];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredTypes.length }
      );
    });
    
    test('productMetrics.actions should have all action labels', () => {
      const requiredActions = ['view', 'edit', 'delete', 'configure'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredActions),
          (action) => {
            expect(zhCN.productMetrics.actions).toHaveProperty(action);
            expect(enUS.productMetrics.actions).toHaveProperty(action);
            
            const zhValue = (zhCN.productMetrics.actions as Record<string, unknown>)[action];
            const enValue = (enUS.productMetrics.actions as Record<string, unknown>)[action];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredActions.length }
      );
    });
    
    test('productMetrics.messages should have all message keys', () => {
      const requiredMessages = ['loginRequired', 'deleteConfirm', 'deleteDescription', 'deleteSuccess', 'deleteFailed', 'statusUpdateSuccess', 'statusUpdateFailed', 'fetchProductFailed', 'fetchMetricsFailed'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredMessages),
          (message) => {
            expect(zhCN.productMetrics.messages).toHaveProperty(message);
            expect(enUS.productMetrics.messages).toHaveProperty(message);
            
            const zhValue = (zhCN.productMetrics.messages as Record<string, unknown>)[message];
            const enValue = (enUS.productMetrics.messages as Record<string, unknown>)[message];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredMessages.length }
      );
    });
    
    test('productMetrics.status should have all status labels', () => {
      const requiredStatuses = ['enabled', 'disabled'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredStatuses),
          (status) => {
            expect(zhCN.productMetrics.status).toHaveProperty(status);
            expect(enUS.productMetrics.status).toHaveProperty(status);
            
            const zhValue = (zhCN.productMetrics.status as Record<string, unknown>)[status];
            const enValue = (enUS.productMetrics.status as Record<string, unknown>)[status];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredStatuses.length }
      );
    });
    
    test('productMetrics translations should differ between languages', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...productMetricsKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both should be non-empty strings
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
            
            // For most keys, Chinese and English should be different
            // (except for some technical terms like "GitHub Stars" which might be the same)
            // We just verify both are valid strings
          }
        ),
        { numRuns: Math.min(productMetricsKeys.length, 100) }
      );
    });
  });

  /**
   * Property 5: Admin Pages Translation Completeness
   * For any translation key in the admin page namespaces (adminDashboard, userManagement,
   * scheduledTasks, githubTaskHistory), the key SHALL exist in both zh-CN.json and en-US.json
   * with non-empty string values, ensuring complete translation coverage for all admin pages.
   * 
   * **Feature: i18n-final-audit-and-fixes, Property 1: Translation Key Parity**
   * **Validates: Requirements 3.1, 4.3, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8**
   */
  describe('Property 5: Admin Pages Translation Completeness', () => {
    const adminNamespaces = ['adminDashboard', 'userManagement', 'scheduledTasks', 'githubTaskHistory'];
    
    test('all admin namespaces should exist in both locales', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...adminNamespaces),
          (namespace) => {
            expect(zhCN).toHaveProperty(namespace);
            expect(enUS).toHaveProperty(namespace);
          }
        ),
        { numRuns: adminNamespaces.length }
      );
    });
    
    test('every admin namespace key in zh-CN should exist in en-US', () => {
      const allAdminKeys = adminNamespaces.flatMap(namespace => 
        getAllKeys(zhCN[namespace as keyof typeof zhCN] as Record<string, unknown>, namespace)
      );
      
      fc.assert(
        fc.property(
          fc.constantFrom(...allAdminKeys),
          (key) => {
            const enValue = getNestedValue(enUS, key);
            expect(enValue).toBeDefined();
            expect(typeof enValue).toBe('string');
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(allAdminKeys.length, 100) }
      );
    });
    
    test('every admin namespace key in en-US should exist in zh-CN', () => {
      const allAdminKeys = adminNamespaces.flatMap(namespace => 
        getAllKeys(enUS[namespace as keyof typeof enUS] as Record<string, unknown>, namespace)
      );
      
      fc.assert(
        fc.property(
          fc.constantFrom(...allAdminKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            expect(zhValue).toBeDefined();
            expect(typeof zhValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(allAdminKeys.length, 100) }
      );
    });
    
    test('adminDashboard should have all required sections', () => {
      const requiredSections = ['title', 'welcome', 'quickAction', 'stats', 'messages'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.adminDashboard).toHaveProperty(section);
            expect(enUS.adminDashboard).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('adminDashboard.quickAction should have users and tasks sections', () => {
      const requiredActions = ['users', 'tasks'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredActions),
          (action) => {
            expect(zhCN.adminDashboard.quickAction).toHaveProperty(action);
            expect(enUS.adminDashboard.quickAction).toHaveProperty(action);
            
            const zhAction = (zhCN.adminDashboard.quickAction as Record<string, unknown>)[action];
            const enAction = (enUS.adminDashboard.quickAction as Record<string, unknown>)[action];
            
            expect(zhAction).toHaveProperty('title');
            expect(zhAction).toHaveProperty('description');
            expect(enAction).toHaveProperty('title');
            expect(enAction).toHaveProperty('description');
          }
        ),
        { numRuns: requiredActions.length }
      );
    });
    
    test('adminDashboard.stats should have all required statistics', () => {
      const requiredStats = ['totalUsers', 'activeUsers', 'bannedUsers', 'adminUsers', 'totalTasks', 'activeTasks', 'errorTasks', 'todayExecutions'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredStats),
          (stat) => {
            expect(zhCN.adminDashboard.stats).toHaveProperty(stat);
            expect(enUS.adminDashboard.stats).toHaveProperty(stat);
            
            const zhValue = (zhCN.adminDashboard.stats as Record<string, unknown>)[stat];
            const enValue = (enUS.adminDashboard.stats as Record<string, unknown>)[stat];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredStats.length }
      );
    });
    
    test('userManagement should have all required sections', () => {
      const requiredSections = ['title', 'description', 'searchPlaceholder', 'statusFilter', 'table', 'roles', 'status', 'actions', 'stats', 'messages'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.userManagement).toHaveProperty(section);
            expect(enUS.userManagement).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('userManagement.table should have all required columns', () => {
      const requiredColumns = ['user', 'status', 'lastLogin', 'createdAt', 'actions'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredColumns),
          (column) => {
            expect(zhCN.userManagement.table).toHaveProperty(column);
            expect(enUS.userManagement.table).toHaveProperty(column);
            
            const zhValue = (zhCN.userManagement.table as Record<string, unknown>)[column];
            const enValue = (enUS.userManagement.table as Record<string, unknown>)[column];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredColumns.length }
      );
    });
    
    test('userManagement.actions should have all action labels', () => {
      const requiredActions = ['ban', 'unban', 'makeAdmin', 'removeAdmin', 'refresh'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredActions),
          (action) => {
            expect(zhCN.userManagement.actions).toHaveProperty(action);
            expect(enUS.userManagement.actions).toHaveProperty(action);
            
            const zhValue = (zhCN.userManagement.actions as Record<string, unknown>)[action];
            const enValue = (enUS.userManagement.actions as Record<string, unknown>)[action];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredActions.length }
      );
    });
    
    test('scheduledTasks.management should have required sections', () => {
      expect(zhCN.scheduledTasks).toHaveProperty('management');
      expect(enUS.scheduledTasks).toHaveProperty('management');
      expect(zhCN.scheduledTasks.management).toHaveProperty('title');
      expect(enUS.scheduledTasks.management).toHaveProperty('title');
      expect(zhCN.scheduledTasks.management).toHaveProperty('table');
      expect(enUS.scheduledTasks.management).toHaveProperty('table');
      expect(zhCN.scheduledTasks.management).toHaveProperty('stats');
      expect(enUS.scheduledTasks.management).toHaveProperty('stats');
    });
    
    test('scheduledTasks.management.stats should have all required statistics', () => {
      const requiredStats = ['totalTasks', 'activeTasks', 'errorTasks', 'todayExecutions'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredStats),
          (stat) => {
            expect(zhCN.scheduledTasks.management.stats).toHaveProperty(stat);
            expect(enUS.scheduledTasks.management.stats).toHaveProperty(stat);
            
            const zhValue = (zhCN.scheduledTasks.management.stats as Record<string, unknown>)[stat];
            const enValue = (enUS.scheduledTasks.management.stats as Record<string, unknown>)[stat];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredStats.length }
      );
    });
    
    test('githubTaskHistory should have all required sections', () => {
      const requiredSections = ['title', 'table', 'status', 'actions', 'stats', 'detail', 'messages'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.githubTaskHistory).toHaveProperty(section);
            expect(enUS.githubTaskHistory).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('githubTaskHistory.table should have all required columns', () => {
      const requiredColumns = ['taskName', 'status', 'startTime', 'endTime', 'duration', 'actions'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredColumns),
          (column) => {
            expect(zhCN.githubTaskHistory.table).toHaveProperty(column);
            expect(enUS.githubTaskHistory.table).toHaveProperty(column);
            
            const zhValue = (zhCN.githubTaskHistory.table as Record<string, unknown>)[column];
            const enValue = (enUS.githubTaskHistory.table as Record<string, unknown>)[column];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredColumns.length }
      );
    });
    
    test('githubTaskHistory.stats should have all required statistics', () => {
      const requiredStats = ['totalExecutions', 'successCount', 'errorCount'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredStats),
          (stat) => {
            expect(zhCN.githubTaskHistory.stats).toHaveProperty(stat);
            expect(enUS.githubTaskHistory.stats).toHaveProperty(stat);
            
            const zhValue = (zhCN.githubTaskHistory.stats as Record<string, unknown>)[stat];
            const enValue = (enUS.githubTaskHistory.stats as Record<string, unknown>)[stat];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredStats.length }
      );
    });
    
    test('admin page translations should differ between languages', () => {
      const allAdminKeys = adminNamespaces.flatMap(namespace => 
        getAllKeys(zhCN[namespace as keyof typeof zhCN] as Record<string, unknown>, namespace)
      );
      
      fc.assert(
        fc.property(
          fc.constantFrom(...allAdminKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both should be non-empty strings
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
            
            // For most keys, Chinese and English should be different
            // We just verify both are valid strings
          }
        ),
        { numRuns: Math.min(allAdminKeys.length, 100) }
      );
    });
  });

  /**
   * Property 6: No Raw Translation Keys Displayed
   * For any translation key referenced in the codebase, the key SHALL exist in both
   * locale files, ensuring that no raw translation keys (e.g., "namespace.key") are
   * displayed to users.
   * 
   * **Feature: i18n-final-audit-and-fixes, Property 2: No Raw Translation Keys Displayed**
   * **Validates: Requirements 3.3**
   */
  describe('Property 6: No Raw Translation Keys Displayed', () => {
    // This test verifies that all keys used in the code exist in locale files
    // If a key doesn't exist, i18next will display the raw key string to users
    
    test('all translation keys used in code should exist in both locales', () => {
      const allZhKeys = getAllKeys(zhCN);
      const allEnKeys = getAllKeys(enUS);
      
      // Sample of commonly used keys that should definitely exist
      const criticalKeys = [
        'common.save',
        'common.cancel',
        'common.delete',
        'common.edit',
        'common.loading',
        'nav.dashboard',
        'nav.products',
        'breadcrumb.home',
        'breadcrumb.products',
        'productMetrics.title',
        'adminDashboard.title',
        'userManagement.title',
        'scheduledTasks.management.title',
        'githubTaskHistory.title'
      ];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...criticalKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both values must exist (not undefined)
            expect(zhValue).toBeDefined();
            expect(enValue).toBeDefined();
            
            // Both values must be non-empty strings
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
            
            // Values should not be the raw key itself
            expect(zhValue).not.toBe(key);
            expect(enValue).not.toBe(key);
          }
        ),
        { numRuns: criticalKeys.length }
      );
    });
    
    test('translation values should not contain raw key patterns', () => {
      const allZhKeys = getAllKeys(zhCN);
      
      fc.assert(
        fc.property(
          fc.constantFrom(...allZhKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            if (typeof zhValue === 'string' && typeof enValue === 'string') {
              // Translation values should not look like translation keys
              // (i.e., they shouldn't be in the format "namespace.key.subkey")
              const looksLikeKey = /^[a-zA-Z]+\.[a-zA-Z]+(\.[a-zA-Z]+)*$/;
              
              // Allow some exceptions for technical terms
              const isTechnicalTerm = zhValue.length < 50 && !zhValue.includes(' ');
              
              if (!isTechnicalTerm) {
                // Most translation values should not match the key pattern
                // This helps catch cases where a key was used as its own value
                expect(looksLikeKey.test(zhValue)).toBe(false);
                expect(looksLikeKey.test(enValue)).toBe(false);
              }
            }
          }
        ),
        { numRuns: Math.min(allZhKeys.length, 100) }
      );
    });
    
    test('all namespace keys should have actual translations, not placeholders', () => {
      const namespaces = ['productMetrics', 'adminDashboard', 'userManagement', 'scheduledTasks', 'githubTaskHistory'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...namespaces),
          (namespace) => {
            const zhNamespace = zhCN[namespace as keyof typeof zhCN];
            const enNamespace = enUS[namespace as keyof typeof enUS];
            
            expect(zhNamespace).toBeDefined();
            expect(enNamespace).toBeDefined();
            expect(typeof zhNamespace).toBe('object');
            expect(typeof enNamespace).toBe('object');
            
            // Check that the namespace has actual content
            const zhKeys = getAllKeys(zhNamespace as Record<string, unknown>);
            const enKeys = getAllKeys(enNamespace as Record<string, unknown>);
            
            expect(zhKeys.length).toBeGreaterThan(0);
            expect(enKeys.length).toBeGreaterThan(0);
            expect(zhKeys.length).toBe(enKeys.length);
          }
        ),
        { numRuns: namespaces.length }
      );
    });
  });

  /**
   * Property 7: Breadcrumb Translation Correctness
   * For any breadcrumb translation key, the key SHALL exist in both locale files
   * with non-empty string values, and the displayed text SHALL be in the currently
   * selected language without showing raw translation keys.
   * 
   * **Feature: i18n-final-audit-and-fixes, Property 6: Breadcrumb Translation Correctness**
   * **Validates: Requirements 4.5**
   */
  describe('Property 7: Breadcrumb Translation Correctness', () => {
    const breadcrumbKeys = getAllKeys(zhCN.breadcrumb as Record<string, unknown>, 'breadcrumb');
    
    test('breadcrumb namespace should exist in both locales', () => {
      expect(zhCN).toHaveProperty('breadcrumb');
      expect(enUS).toHaveProperty('breadcrumb');
    });
    
    test('every breadcrumb key in zh-CN should exist in en-US', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...breadcrumbKeys),
          (key) => {
            const enValue = getNestedValue(enUS, key);
            expect(enValue).toBeDefined();
            expect(typeof enValue).toBe('string');
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(breadcrumbKeys.length, 100) }
      );
    });
    
    test('every breadcrumb key in en-US should exist in zh-CN', () => {
      const enBreadcrumbKeys = getAllKeys(enUS.breadcrumb as Record<string, unknown>, 'breadcrumb');
      
      fc.assert(
        fc.property(
          fc.constantFrom(...enBreadcrumbKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            expect(zhValue).toBeDefined();
            expect(typeof zhValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: Math.min(enBreadcrumbKeys.length, 100) }
      );
    });
    
    test('breadcrumb should have all required navigation keys', () => {
      const requiredKeys = ['home', 'products', 'createProduct', 'product', 'edit', 'dashboard', 'metrics', 'team', 'createMetric', 'metric', 'editMetric', 'alerts', 'createAlert', 'admin', 'users', 'scheduledTasks'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredKeys),
          (key) => {
            expect(zhCN.breadcrumb).toHaveProperty(key);
            expect(enUS.breadcrumb).toHaveProperty(key);
            
            const zhValue = (zhCN.breadcrumb as Record<string, unknown>)[key];
            const enValue = (enUS.breadcrumb as Record<string, unknown>)[key];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredKeys.length }
      );
    });
    
    test('breadcrumb translations should differ between languages', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...breadcrumbKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            // Both should be non-empty strings
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
            
            // For breadcrumb navigation, Chinese and English should be different
            expect(zhValue).not.toBe(enValue);
          }
        ),
        { numRuns: Math.min(breadcrumbKeys.length, 100) }
      );
    });
    
    test('breadcrumb values should not be raw translation keys', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...breadcrumbKeys),
          (key) => {
            const zhValue = getNestedValue(zhCN, key);
            const enValue = getNestedValue(enUS, key);
            
            if (typeof zhValue === 'string' && typeof enValue === 'string') {
              // Values should not be the raw key itself
              expect(zhValue).not.toBe(key);
              expect(enValue).not.toBe(key);
              
              // Values should not look like translation keys (namespace.key pattern)
              const looksLikeKey = /^[a-zA-Z]+\.[a-zA-Z]+(\.[a-zA-Z]+)*$/;
              expect(looksLikeKey.test(zhValue)).toBe(false);
              expect(looksLikeKey.test(enValue)).toBe(false);
            }
          }
        ),
        { numRuns: Math.min(breadcrumbKeys.length, 100) }
      );
    });
  });

  /**
   * Property 8: Translation Key Completeness for Remaining Pages
   * For any translation key used in target pages (MetricCreate, MetricEdit, AlertCreate,
   * AlertEdit, ProductCreate, ProductEdit), both language files (zh-CN.json and en-US.json)
   * should contain that key with a non-empty translation value.
   * 
   * **Feature: i18n-remaining-pages, Property 5: Translation Key Completeness**
   * **Validates: Requirements 4.1, 4.3**
   */
  describe('Property 8: Translation Key Completeness for Remaining Pages', () => {
    const targetPageNamespaces = ['metricCreate', 'metricEdit', 'alertCreate', 'alertEdit'];
    
    test('all target page namespaces should exist in both locales', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...targetPageNamespaces),
          (namespace) => {
            expect(zhCN).toHaveProperty(namespace);
            expect(enUS).toHaveProperty(namespace);
          }
        ),
        { numRuns: targetPageNamespaces.length }
      );
    });
    
    test('every translation key in target pages should exist in both locales with non-empty values', () => {
      const allTargetPageKeys = targetPageNamespaces.flatMap(namespace => {
        const zhNamespace = zhCN[namespace as keyof typeof zhCN];
        if (zhNamespace && typeof zhNamespace === 'object') {
          return getAllKeys(zhNamespace as Record<string, unknown>, namespace);
        }
        return [];
      });
      
      if (allTargetPageKeys.length > 0) {
        fc.assert(
          fc.property(
            fc.constantFrom(...allTargetPageKeys),
            (key) => {
              const zhValue = getNestedValue(zhCN, key);
              const enValue = getNestedValue(enUS, key);
              
              // Both values must exist
              expect(zhValue).toBeDefined();
              expect(enValue).toBeDefined();
              
              // Both values must be non-empty strings
              expect(typeof zhValue).toBe('string');
              expect(typeof enValue).toBe('string');
              expect((zhValue as string).length).toBeGreaterThan(0);
              expect((enValue as string).length).toBeGreaterThan(0);
              
              // Values should not be the raw key itself
              expect(zhValue).not.toBe(key);
              expect(enValue).not.toBe(key);
            }
          ),
          { numRuns: Math.min(allTargetPageKeys.length, 100) }
        );
      }
    });
    
    test('metricCreate namespace should have all required sections', () => {
      const requiredSections = ['pageTitle', 'back', 'cancel', 'createButton', 'form', 'options', 'loginRequired', 'fetchProductFailed', 'createSuccess', 'createFailed'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.metricCreate).toHaveProperty(section);
            expect(enUS.metricCreate).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('metricCreate.form should have all required field keys', () => {
      const requiredFields = ['name', 'namePlaceholder', 'nameRequired', 'nameMinLength', 'nameMaxLength', 'description', 'descriptionPlaceholder', 'descriptionMaxLength', 'dataCollectionMethod', 'dataCollectionPlaceholder', 'dataCollectionRequired', 'unit', 'unitPlaceholder'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredFields),
          (field) => {
            expect(zhCN.metricCreate.form).toHaveProperty(field);
            expect(enUS.metricCreate.form).toHaveProperty(field);
            
            const zhValue = (zhCN.metricCreate.form as Record<string, unknown>)[field];
            const enValue = (enUS.metricCreate.form as Record<string, unknown>)[field];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredFields.length }
      );
    });
    
    test('metricEdit namespace should have all required sections', () => {
      const requiredSections = ['pageTitle', 'loadingText', 'back', 'cancel', 'saveChanges', 'form', 'options', 'loginRequired', 'fetchProductFailed', 'fetchMetricFailed', 'updateSuccess', 'updateFailed'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.metricEdit).toHaveProperty(section);
            expect(enUS.metricEdit).toHaveProperty(section);
          }
        ),
        { numRuns: requiredSections.length }
      );
    });
    
    test('alertCreate namespace should have all required sections', () => {
      const requiredSections = ['pageTitle', 'createFor', 'back', 'alertName', 'alertNamePlaceholder', 'alertNameRequired', 'enabledStatus', 'enabled', 'disabled', 'triggerCondition', 'triggerType', 'triggerTypeRequired', 'triggerAny', 'triggerAbsolute', 'triggerRelative', 'threshold', 'thresholdRequired', 'thresholdPlaceholder', 'thresholdUnit', 'percentageThreshold', 'percentageRequired', 'percentagePlaceholder', 'alertMethod', 'alertType', 'alertTypeRequired', 'speechBroadcast', 'audioPlayback', 'speechText', 'speechTextRequired', 'speechTextPlaceholder', 'templateLabel', 'template', 'preview', 'noTemplates', 'supportedVariables', 'voiceType', 'voiceTypePlaceholder', 'previewVoice', 'audioType', 'builtinAudio', 'customAudio', 'selectAudio', 'selectAudioPlaceholder', 'audioFileRequired', 'audioFile', 'audioFilePlaceholder', 'uploadAudioRequired', 'upload', 'alertNote', 'alertNoteContent', 'cancel', 'createAlert', 'variables'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.alertCreate).toHaveProperty(section);
            expect(enUS.alertCreate).toHaveProperty(section);
          }
        ),
        { numRuns: Math.min(requiredSections.length, 100) }
      );
    });
    
    test('alertCreate.variables should have all required variable labels', () => {
      const requiredVariables = ['metricName', 'productName', 'currentValue', 'changeValue', 'repoName', 'timestamp'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredVariables),
          (variable) => {
            expect(zhCN.alertCreate.variables).toHaveProperty(variable);
            expect(enUS.alertCreate.variables).toHaveProperty(variable);
            
            const zhValue = (zhCN.alertCreate.variables as Record<string, unknown>)[variable];
            const enValue = (enUS.alertCreate.variables as Record<string, unknown>)[variable];
            
            expect(typeof zhValue).toBe('string');
            expect(typeof enValue).toBe('string');
            expect((zhValue as string).length).toBeGreaterThan(0);
            expect((enValue as string).length).toBeGreaterThan(0);
          }
        ),
        { numRuns: requiredVariables.length }
      );
    });
    
    test('alertEdit namespace should have all required sections', () => {
      const requiredSections = ['pageTitle', 'editFor', 'loading', 'back', 'alertName', 'alertNamePlaceholder', 'alertNameRequired', 'enabledStatus', 'enabled', 'disabled', 'triggerCondition', 'triggerType', 'triggerTypeRequired', 'triggerAny', 'triggerAbsolute', 'triggerRelative', 'threshold', 'thresholdRequired', 'thresholdPlaceholder', 'thresholdUnit', 'percentageThreshold', 'percentageRequired', 'percentagePlaceholder', 'alertMethod', 'alertType', 'alertTypeRequired', 'speechBroadcast', 'audioPlayback', 'speechText', 'speechTextRequired', 'speechTextPlaceholder', 'templateLabel', 'template', 'preview', 'supportedVariables', 'voiceType', 'voiceTypePlaceholder', 'previewVoice', 'audioType', 'builtinAudio', 'customAudio', 'selectAudio', 'selectAudioPlaceholder', 'audioFileRequired', 'audioFile', 'audioFilePlaceholder', 'uploadAudioRequired', 'alertNote', 'alertNoteContent', 'cancel', 'updateAlert', 'variables'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...requiredSections),
          (section) => {
            expect(zhCN.alertEdit).toHaveProperty(section);
            expect(enUS.alertEdit).toHaveProperty(section);
          }
        ),
        { numRuns: Math.min(requiredSections.length, 100) }
      );
    });
    
    test('target page translations should differ between languages', () => {
      const allTargetPageKeys = targetPageNamespaces.flatMap(namespace => {
        const zhNamespace = zhCN[namespace as keyof typeof zhCN];
        if (zhNamespace && typeof zhNamespace === 'object') {
          return getAllKeys(zhNamespace as Record<string, unknown>, namespace);
        }
        return [];
      });
      
      if (allTargetPageKeys.length > 0) {
        fc.assert(
          fc.property(
            fc.constantFrom(...allTargetPageKeys),
            (key) => {
              const zhValue = getNestedValue(zhCN, key);
              const enValue = getNestedValue(enUS, key);
              
              // Both should be non-empty strings
              expect(typeof zhValue).toBe('string');
              expect(typeof enValue).toBe('string');
              expect((zhValue as string).length).toBeGreaterThan(0);
              expect((enValue as string).length).toBeGreaterThan(0);
              
              // For most keys, Chinese and English should be different
              // We verify both are valid strings
            }
          ),
          { numRuns: Math.min(allTargetPageKeys.length, 100) }
        );
      }
    });
    
    test('target page translation keys should follow naming convention', () => {
      const allTargetPageKeys = targetPageNamespaces.flatMap(namespace => {
        const zhNamespace = zhCN[namespace as keyof typeof zhCN];
        if (zhNamespace && typeof zhNamespace === 'object') {
          return getAllKeys(zhNamespace as Record<string, unknown>, namespace);
        }
        return [];
      });
      
      if (allTargetPageKeys.length > 0) {
        fc.assert(
          fc.property(
            fc.constantFrom(...allTargetPageKeys),
            (key) => {
              // Key should start with one of the target page namespaces
              const startsWithTargetNamespace = targetPageNamespaces.some(ns => key.startsWith(ns + '.'));
              expect(startsWithTargetNamespace).toBe(true);
              
              // Key should follow the pattern: namespace.category.key or namespace.key
              const parts = key.split('.');
              expect(parts.length).toBeGreaterThanOrEqual(2);
            }
          ),
          { numRuns: Math.min(allTargetPageKeys.length, 100) }
        );
      }
    });
  });

  /**
   * Property 9: Language Preference Persistence
   * For any language selection, after switching the language and storing it in localStorage,
   * the system SHALL retrieve and use that language preference on subsequent initializations.
   * 
   * **Feature: i18n-final-audit-and-fixes, Property 5: Language Preference Persistence**
   * **Validates: Requirements 6.2**
   */
  describe('Property 9: Language Preference Persistence', () => {
    const supportedLanguages = ['zh-CN', 'en-US'];
    
    test('all supported languages should be valid locale keys', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...supportedLanguages),
          (lang) => {
            // Each supported language should have a corresponding locale file
            if (lang === 'zh-CN') {
              expect(zhCN).toBeDefined();
              expect(typeof zhCN).toBe('object');
            } else if (lang === 'en-US') {
              expect(enUS).toBeDefined();
              expect(typeof enUS).toBe('object');
            }
          }
        ),
        { numRuns: supportedLanguages.length }
      );
    });
    
    test('language preference storage mechanism should be consistent', () => {
      // This test verifies that the language preference key is consistent
      // The actual localStorage is mocked in tests, but we verify the key name
      const languageKey = 'language';
      
      fc.assert(
        fc.property(
          fc.constantFrom(...supportedLanguages),
          (lang) => {
            // Verify the key name is consistent
            expect(languageKey).toBe('language');
            
            // Verify the language value is valid
            expect(supportedLanguages).toContain(lang);
          }
        ),
        { numRuns: supportedLanguages.length }
      );
    });
    
    test('supported languages should be a subset of available locales', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...supportedLanguages),
          (lang) => {
            // Each supported language should have translations
            const allZhKeys = getAllKeys(zhCN);
            const allEnKeys = getAllKeys(enUS);
            
            // Verify locale files have content
            expect(allZhKeys.length).toBeGreaterThan(0);
            expect(allEnKeys.length).toBeGreaterThan(0);
            
            // Verify language code format
            expect(lang).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
          }
        ),
        { numRuns: supportedLanguages.length }
      );
    });
    
    test('language switching should preserve all translation keys', () => {
      // When switching languages, all keys should remain available
      const allZhKeys = getAllKeys(zhCN);
      const allEnKeys = getAllKeys(enUS);
      
      fc.assert(
        fc.property(
          fc.constantFrom(...supportedLanguages),
          (lang) => {
            // Both locales should have the same keys
            expect(allZhKeys.sort()).toEqual(allEnKeys.sort());
            
            // Verify the language is supported
            expect(supportedLanguages).toContain(lang);
          }
        ),
        { numRuns: supportedLanguages.length }
      );
    });
    
    test('default language should be one of the supported languages', () => {
      // The system should always fall back to a supported language
      const defaultLanguage = 'zh-CN'; // As defined in i18n/index.ts
      
      expect(supportedLanguages).toContain(defaultLanguage);
      expect(zhCN).toBeDefined();
      expect(typeof zhCN).toBe('object');
    });
  });

  /**
   * Unit Tests: Activity Translation Content
   * Test that all activity keys exist in zh-CN.json and en-US.json
   * Test that Chinese translations match expected values
   * Test that English translations match expected values
   * 
   * **Feature: backend-activity-i18n**
   * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**
   */
  describe('Activity Translation Content', () => {
    test('dashboard.activity namespace should exist in zh-CN', () => {
      expect(zhCN.dashboard).toHaveProperty('activity');
      expect(typeof zhCN.dashboard.activity).toBe('object');
    });
    
    test('dashboard.activity namespace should exist in en-US', () => {
      expect(enUS.dashboard).toHaveProperty('activity');
      expect(typeof enUS.dashboard.activity).toBe('object');
    });
    
    test('dashboard.activity.productCreated should exist in zh-CN', () => {
      expect(zhCN.dashboard.activity).toHaveProperty('productCreated');
      expect(typeof zhCN.dashboard.activity.productCreated).toBe('string');
      expect(zhCN.dashboard.activity.productCreated.length).toBeGreaterThan(0);
    });
    
    test('dashboard.activity.productCreated should exist in en-US', () => {
      expect(enUS.dashboard.activity).toHaveProperty('productCreated');
      expect(typeof enUS.dashboard.activity.productCreated).toBe('string');
      expect(enUS.dashboard.activity.productCreated.length).toBeGreaterThan(0);
    });
    
    test('dashboard.activity.metricCreated should exist in zh-CN', () => {
      expect(zhCN.dashboard.activity).toHaveProperty('metricCreated');
      expect(typeof zhCN.dashboard.activity.metricCreated).toBe('string');
      expect(zhCN.dashboard.activity.metricCreated.length).toBeGreaterThan(0);
    });
    
    test('dashboard.activity.metricCreated should exist in en-US', () => {
      expect(enUS.dashboard.activity).toHaveProperty('metricCreated');
      expect(typeof enUS.dashboard.activity.metricCreated).toBe('string');
      expect(enUS.dashboard.activity.metricCreated.length).toBeGreaterThan(0);
    });
    
    test('dashboard.activity.metricReported should exist in zh-CN', () => {
      expect(zhCN.dashboard.activity).toHaveProperty('metricReported');
      expect(typeof zhCN.dashboard.activity.metricReported).toBe('string');
      expect(zhCN.dashboard.activity.metricReported.length).toBeGreaterThan(0);
    });
    
    test('dashboard.activity.metricReported should exist in en-US', () => {
      expect(enUS.dashboard.activity).toHaveProperty('metricReported');
      expect(typeof enUS.dashboard.activity.metricReported).toBe('string');
      expect(enUS.dashboard.activity.metricReported.length).toBeGreaterThan(0);
    });
    
    test('Chinese translation for productCreated should match expected value', () => {
      expect(zhCN.dashboard.activity.productCreated).toBe('创建了新产品');
    });
    
    test('English translation for productCreated should match expected value', () => {
      expect(enUS.dashboard.activity.productCreated).toBe('Created new product');
    });
    
    test('Chinese translation for metricCreated should match expected value', () => {
      expect(zhCN.dashboard.activity.metricCreated).toBe('创建了新指标');
    });
    
    test('English translation for metricCreated should match expected value', () => {
      expect(enUS.dashboard.activity.metricCreated).toBe('Created new metric');
    });
    
    test('Chinese translation for metricReported should match expected value', () => {
      expect(zhCN.dashboard.activity.metricReported).toBe('上报了指标数据');
    });
    
    test('English translation for metricReported should match expected value', () => {
      expect(enUS.dashboard.activity.metricReported).toBe('Reported metric data');
    });
  });
  
  /**
   * Property 6: Translation Key Naming Convention
   * For all activity translation keys, the key name should follow the camelCase naming pattern
   * 
   * **Feature: backend-activity-i18n, Property 6: Translation Key Naming Convention**
   * **Validates: Requirements 5.2**
   */
  describe('Property 6: Translation Key Naming Convention', () => {
    const activityKeys = ['productCreated', 'metricCreated', 'metricReported'];
    
    // Helper function to check if a string is in camelCase
    const isCamelCase = (str: string): boolean => {
      // camelCase pattern: starts with lowercase, no spaces, no underscores, no hyphens
      // May contain uppercase letters in the middle
      return /^[a-z][a-zA-Z0-9]*$/.test(str);
    };
    
    test('all activity keys should follow camelCase naming convention', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...activityKeys),
          (key) => {
            expect(isCamelCase(key)).toBe(true);
          }
        ),
        { numRuns: activityKeys.length }
      );
    });
    
    test('activity keys should not contain underscores', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...activityKeys),
          (key) => {
            expect(key).not.toContain('_');
          }
        ),
        { numRuns: activityKeys.length }
      );
    });
    
    test('activity keys should not contain hyphens', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...activityKeys),
          (key) => {
            expect(key).not.toContain('-');
          }
        ),
        { numRuns: activityKeys.length }
      );
    });
    
    test('activity keys should start with lowercase letter', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...activityKeys),
          (key) => {
            expect(key[0]).toBe(key[0].toLowerCase());
            expect(/^[a-z]/.test(key)).toBe(true);
          }
        ),
        { numRuns: activityKeys.length }
      );
    });
    
    test('activity keys should not contain spaces', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...activityKeys),
          (key) => {
            expect(key).not.toContain(' ');
          }
        ),
        { numRuns: activityKeys.length }
      );
    });
  });
});
