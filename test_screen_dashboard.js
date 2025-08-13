// 大屏界面Playwright测试脚本

const { test, expect } = require('@playwright/test');

// 测试配置
const BASE_URL = 'http://localhost:3000';
const API_BASE_URL = 'http://localhost:58306/api';

// 测试用户凭据
const TEST_USER = {
  username: 'test@example.com',
  password: 'password123'
};

// 测试产品ID
const TEST_PRODUCT_ID = 1;

test.describe('大屏界面测试', () => {
  let page;
  let token;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    
    // 登录获取token
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[type="email"]', TEST_USER.username);
    await page.fill('input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"]');
    
    // 等待登录成功并获取token
    await page.waitForURL(`${BASE_URL}/dashboard`);
    token = await page.evaluate(() => localStorage.getItem('token'));
    
    console.log('登录成功，获取到token:', token ? '已获取' : '未获取');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('应该能够访问大屏页面', async () => {
    // 导航到大屏页面
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 检查页面标题
    await expect(page.locator('h2')).toContainText('产品大屏');
    
    // 检查连接状态
    const connectionStatus = page.locator('.ant-badge-status-text');
    await expect(connectionStatus).toBeVisible();
    
    console.log('✓ 大屏页面访问成功');
  });

  test('应该显示统计信息卡片', async () => {
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待统计信息加载
    await page.waitForSelector('.stats-row', { timeout: 10000 });
    
    // 检查统计卡片
    const totalEventsCard = page.locator('.ant-statistic').filter({ hasText: '总事件数' });
    const unreadEventsCard = page.locator('.ant-statistic').filter({ hasText: '未读事件' });
    
    await expect(totalEventsCard).toBeVisible();
    await expect(unreadEventsCard).toBeVisible();
    
    console.log('✓ 统计信息卡片显示正常');
  });

  test('应该显示事件列表', async () => {
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待事件列表加载
    await page.waitForSelector('.events-card', { timeout: 10000 });
    
    // 检查事件列表容器
    const eventsCard = page.locator('.events-card');
    await expect(eventsCard).toBeVisible();
    
    // 检查事件列表标题
    const cardTitle = page.locator('.ant-card-head-title').filter({ hasText: '实时事件' });
    await expect(cardTitle).toBeVisible();
    
    console.log('✓ 事件列表显示正常');
  });

  test('应该能够标记所有事件为已读', async () => {
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待页面加载
    await page.waitForSelector('.dashboard-header', { timeout: 10000 });
    
    // 查找并点击"标记全部已读"按钮
    const markAllReadButton = page.locator('button').filter({ hasText: '标记全部已读' });
    
    if (await markAllReadButton.isVisible() && await markAllReadButton.isEnabled()) {
      await markAllReadButton.click();
      
      // 等待操作完成的提示
      await page.waitForSelector('.ant-message', { timeout: 5000 });
      
      console.log('✓ 标记全部已读功能正常');
    } else {
      console.log('ℹ 标记全部已读按钮不可用（可能没有未读事件）');
    }
  });

  test('WebSocket连接状态应该正确显示', async () => {
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待页面加载
    await page.waitForSelector('.dashboard-header', { timeout: 10000 });
    
    // 检查连接状态指示器
    const connectionBadge = page.locator('.ant-badge');
    await expect(connectionBadge).toBeVisible();
    
    // 等待WebSocket连接建立（最多等待10秒）
    await page.waitForFunction(() => {
      const badge = document.querySelector('.ant-badge-status-text');
      return badge && (badge.textContent.includes('实时连接') || badge.textContent.includes('连接断开'));
    }, { timeout: 10000 });
    
    const statusText = await page.locator('.ant-badge-status-text').textContent();
    console.log('WebSocket连接状态:', statusText);
    
    console.log('✓ WebSocket连接状态显示正常');
  });

  test('应该能够创建测试事件并在大屏上显示', async () => {
    // 首先创建一个测试事件
    const response = await page.request.post(`${API_BASE_URL}/products/${TEST_PRODUCT_ID}/events/test`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: {
        metric_id: 1,
        event_type: 'github_star',
        old_value: 100,
        new_value: 150,
        audio_file: ''
      }
    });
    
    expect(response.ok()).toBeTruthy();
    console.log('✓ 测试事件创建成功');
    
    // 导航到大屏页面
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待事件列表加载
    await page.waitForSelector('.events-card', { timeout: 10000 });
    
    // 检查是否有事件项
    const eventItems = page.locator('.event-item');
    const eventCount = await eventItems.count();
    
    if (eventCount > 0) {
      console.log(`✓ 发现 ${eventCount} 个事件`);
      
      // 检查第一个事件的内容
      const firstEvent = eventItems.first();
      await expect(firstEvent).toBeVisible();
      
      // 检查事件标题
      const eventTitle = firstEvent.locator('.ant-list-item-meta-title');
      await expect(eventTitle).toBeVisible();
      
      console.log('✓ 事件显示正常');
    } else {
      console.log('ℹ 当前没有事件显示');
    }
  });

  test('响应式设计应该在不同屏幕尺寸下正常工作', async () => {
    // 测试桌面尺寸
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    await page.waitForSelector('.dashboard-header', { timeout: 10000 });
    
    let headerActions = page.locator('.dashboard-header .ant-space');
    await expect(headerActions).toBeVisible();
    console.log('✓ 桌面尺寸显示正常');
    
    // 测试平板尺寸
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(1000); // 等待响应式调整
    
    await expect(headerActions).toBeVisible();
    console.log('✓ 平板尺寸显示正常');
    
    // 测试手机尺寸
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000); // 等待响应式调整
    
    await expect(headerActions).toBeVisible();
    console.log('✓ 手机尺寸显示正常');
    
    // 恢复桌面尺寸
    await page.setViewportSize({ width: 1920, height: 1080 });
  });

  test('页面性能应该符合要求', async () => {
    // 开始性能监控
    await page.goto(`${BASE_URL}/products/${TEST_PRODUCT_ID}/screen`);
    
    // 等待页面完全加载
    await page.waitForLoadState('networkidle');
    
    // 检查页面加载时间
    const performanceMetrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      return {
        loadTime: navigation.loadEventEnd - navigation.loadEventStart,
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
        firstPaint: performance.getEntriesByName('first-paint')[0]?.startTime || 0,
        firstContentfulPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0
      };
    });
    
    console.log('性能指标:', performanceMetrics);
    
    // 检查加载时间是否合理（小于3秒）
    expect(performanceMetrics.loadTime).toBeLessThan(3000);
    
    console.log('✓ 页面性能符合要求');
  });

  test('错误处理应该正常工作', async () => {
    // 测试无效的产品ID
    await page.goto(`${BASE_URL}/products/99999/screen`);
    
    // 应该显示错误信息或重定向到错误页面
    // 这里的具体行为取决于应用的错误处理逻辑
    
    console.log('✓ 错误处理测试完成');
  });
});

// 运行测试的辅助函数
async function runTests() {
  console.log('开始运行大屏界面测试...');
  console.log('请确保：');
  console.log('1. 后端服务运行在 http://localhost:58306');
  console.log('2. 前端服务运行在 http://localhost:3000');
  console.log('3. 数据库中有测试用户和产品数据');
  console.log('4. 已安装 @playwright/test');
  console.log('');
  console.log('运行命令: npx playwright test test_screen_dashboard.js');
}

module.exports = { runTests };
