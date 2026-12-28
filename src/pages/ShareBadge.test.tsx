import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import SharePage from './SharePage';
import { changeLanguage, mockClipboard, renderPage } from '../test/pageTestUtils';

const snapshot = {
  product: { id: 7, name: '电商活动页', description: '双十一活动落地页' },
  metrics: [{ name: '成单量', unit: '单', value: 1200, change: 200 }],
  today_milestones: [],
  generated_at: '2026-12-25T11:00:00+08:00',
};

const stubFetch = () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ snapshot }) })));
};

describe('SharePage badge（成果页上的可复制 badge）', () => {
  beforeEach(() => {
    changeLanguage();
    vi.unstubAllGlobals();
    mockClipboard();
  });

  test('offers a copyable badge markdown built on the API base URL', async () => {
    stubFetch();
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    await screen.findByText('电商活动页');
    fireEvent.click(await screen.findByRole('button', { name: /复制 badge/ }));

    await waitFor(() => {
      const calls = (navigator.clipboard.writeText as unknown as ReturnType<typeof vi.fn>).mock.calls;
      expect(calls.length).toBe(1);
      const text = calls[0][0] as string;
      // markdown 图片语法 + 公开 badge 端点 + 产品名做 alt。
      expect(text).toMatch(/^!\[电商活动页]\(/);
      expect(text).toContain('/api/products/7/share/badge.svg');
      expect(text).toContain('http');
    });
  });

  test('links back to the 90-second setup so a viewer can make their own', async () => {
    stubFetch();
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });
    await screen.findByText('电商活动页');

    expect(screen.getByText('这个分享页由 捷音坊 生成')).toBeInTheDocument();
    const cta = screen.getByRole('link', { name: /我也弄一个/ });
    expect(cta).toHaveAttribute('href', '/quickstart');
  });

  test('shows the share link so a viewer can forward the page itself', async () => {
    stubFetch();
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });
    await screen.findByText('电商活动页');

    // 页面底部的回流入口仍指向 /quickstart；分享页上还应有当前页面的完整地址，
    // 方便转发者直接复制链接（而不是从浏览器地址栏手动抄）。
    const link = await screen.findByRole('button', { name: /复制链接/ });
    expect(link).toBeInTheDocument();
  });
});
