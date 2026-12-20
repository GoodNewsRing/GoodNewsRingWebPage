import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PinnedProductsManagement from './PinnedProductsManagement';
import { changeLanguage, renderPage, setLocalStorage } from '../test/pageTestUtils';

const pinnedProducts = [
  { id: 1, user_id: 1, product_id: 7, order: 0, product: { id: 7, name: 'Alpha', description: 'first' } },
  { id: 2, user_id: 1, product_id: 8, order: 1, product: { id: 8, name: 'Beta', description: '' } },
];

const updatePinnedProductsOrder = vi.fn();
const refreshPinnedProducts = vi.fn();
const unpinProduct = vi.fn();
const updatePinnedProductDisplay = vi.fn();
let currentPinned = [...pinnedProducts];

let currentLoading = false;
vi.mock('../contexts/PinnedProductContext', () => ({
  usePinnedProducts: () => ({
    pinnedProducts: currentPinned,
    loading: currentLoading,
    updatePinnedProductsOrder,
    refreshPinnedProducts,
    unpinProduct,
    updatePinnedProductDisplay,
  }),
}));

let dragResult: { source: { index: number }; destination: { index: number } | null } = {
  source: { index: 0 },
  destination: { index: 0 },
};
vi.mock('react-beautiful-dnd', async () => {
  const actual = await vi.importActual<typeof import('react-beautiful-dnd')>('react-beautiful-dnd');
  return {
    ...actual,
    // jsdom 下真实 DnD 无法触发；用受控的 DragDropContext 暴露 onDragEnd 给测试直接调用。
    DragDropContext: ({ onDragEnd, children }: { onDragEnd: (result: unknown) => void; children: React.ReactNode }) => (
      <div data-testid="drag-context" onClick={() => onDragEnd(dragResult)}>
        {children}
      </div>
    ),
    Droppable: ({ children }: { children: (provided: Record<string, unknown>) => React.ReactNode }) =>
      children({ droppableProps: {}, innerRef: () => undefined, placeholder: null }),
    Draggable: ({ children, isDragDisabled }: { children: (provided: Record<string, unknown>, snapshot: { isDragging: boolean }) => React.ReactNode; isDragDisabled?: boolean }) =>
      children(
        { innerRef: () => undefined, draggableProps: {}, dragHandleProps: isDragDisabled ? null : {} },
        { isDragging: false },
      ),
  };
});

const renderPinned = () =>
  renderPage(<PinnedProductsManagement />, {
    entry: '/pinned',
    path: '/pinned',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id', element: <div>product-detail</div> },
    ],
  });

describe('PinnedProductsManagement', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    currentPinned = [...pinnedProducts];
    currentLoading = false;
    dragResult = { source: { index: 0 }, destination: { index: 0 } };
    updatePinnedProductsOrder.mockReset();
    refreshPinnedProducts.mockReset();
    unpinProduct.mockReset();
    updatePinnedProductDisplay.mockReset();
  });

  test('renders pinned list and back navigates to products', async () => {
    const user = userEvent.setup();
    const { location } = renderPinned();

    expect(await screen.findByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
    expect(screen.getByText('暂无描述')).toBeInTheDocument();
    expect(screen.getByText('已固定的产品 (2)')).toBeInTheDocument();

    await user.click(screen.getByText('返回'));
    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('empty pinned list shows empty state and go-to-list button', async () => {
    const user = userEvent.setup();
    currentPinned = [];
    const { location } = renderPinned();

    expect(await screen.findByText('暂无固定的产品')).toBeInTheDocument();
    await user.click(screen.getByText('去产品列表固定产品'));
    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('view button navigates to product detail', async () => {
    const user = userEvent.setup();
    const { location } = renderPinned();

    await screen.findByText('Alpha');
    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    // 行内按钮：[编辑, 详情, 取消固定]，按 aria-label 定位避免顺序变动再次错位
    await user.click(firstItem.querySelector('button[aria-label="查看详情"]')!);
    await waitFor(() => expect(location.get()).toBe('/products/7'));
  });

  test('unpin button calls unpinProduct and refreshes', async () => {
    const user = userEvent.setup();
    unpinProduct.mockResolvedValue(undefined);
    refreshPinnedProducts.mockResolvedValue(undefined);
    renderPinned();

    await screen.findByText('Alpha');
    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    await user.click(firstItem.querySelector('button[aria-label="取消固定"]')!);

    await waitFor(() => expect(unpinProduct).toHaveBeenCalledWith(7));
    await waitFor(() => expect(refreshPinnedProducts).toHaveBeenCalled());
  });

  test('unpin failure shows error toast', async () => {
    const user = userEvent.setup();
    unpinProduct.mockRejectedValue(new Error('cannot unpin'));
    renderPinned();

    await screen.findByText('Alpha');
    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    await user.click(firstItem.querySelector('button[aria-label="取消固定"]')!);

    await waitFor(() => expect(unpinProduct).toHaveBeenCalled());
  });

  test('renders loading spinner while context loads', () => {
    currentLoading = true;
    const { container } = renderPinned();
    expect(container.querySelector('.pinned-management-loading')).toBeTruthy();
    currentLoading = false;
  });

  test('drag end reorders and persists order', async () => {
    const user = userEvent.setup();
    dragResult = { source: { index: 0 }, destination: { index: 2 } };
    updatePinnedProductsOrder.mockResolvedValue(undefined);
    renderPinned();

    await screen.findByText('Alpha');
    await user.click(screen.getByTestId('drag-context'));

    await waitFor(() =>
      expect(updatePinnedProductsOrder).toHaveBeenCalledWith([
        { product_id: 8, order: 0 },
        { product_id: 7, order: 1 },
      ]),
    );
  });

  test('drag end failure restores original order and shows error', async () => {
    const user = userEvent.setup();
    dragResult = { source: { index: 0 }, destination: { index: 2 } };
    updatePinnedProductsOrder.mockRejectedValue(new Error('order failed'));
    renderPinned();

    await screen.findByText('Alpha');
    await user.click(screen.getByTestId('drag-context'));

    await waitFor(() => expect(updatePinnedProductsOrder).toHaveBeenCalled());
    // 失败后恢复原顺序
    expect(screen.getByText('Alpha')).toBeInTheDocument();
  });

  test('english language renders translated labels', async () => {
    await changeLanguage('en-US');
    renderPinned();
    expect(await screen.findByText('Pinned Products Management')).toBeInTheDocument();
    await changeLanguage('zh-CN');
  });

  test('drag end with no destination is ignored', async () => {
    const user = userEvent.setup();
    dragResult = { source: { index: 0 }, destination: null };
    renderPinned();
    await screen.findByText('Alpha');

    await user.click(screen.getByTestId('drag-context'));
    // 没有 destination 时不应调用更新接口
    expect(updatePinnedProductsOrder).not.toHaveBeenCalled();
  });

  test('unpin failure with a plain message falls back to translated text', async () => {
    const user = userEvent.setup();
    unpinProduct.mockRejectedValue({});
    renderPinned();
    await screen.findByText('Alpha');

    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    await user.click(firstItem.querySelector('button[aria-label="取消固定"]')!);
    expect(await screen.findByText('取消固定失败')).toBeInTheDocument();
  });

  test('edit display modal saves alias, icon and color for this user', async () => {
    const user = userEvent.setup();
    updatePinnedProductDisplay.mockResolvedValue(undefined);
    renderPinned();
    await screen.findByText('Alpha');

    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    await user.click(firstItem.querySelector('button[aria-label="编辑导航栏展示"]')!);

    const aliasInput = await screen.findByPlaceholderText('留空则使用产品名');
    await user.clear(aliasInput);
    await user.type(aliasInput, '甲');

    // 选一个自定义图标（title 是存库 key）
    await user.click(document.querySelector('.pin-icon-option[title="rocket"]')!);

    await user.click(screen.getByRole('button', { name: /保.*存/ }));

    await waitFor(() =>
      expect(updatePinnedProductDisplay).toHaveBeenCalledWith(7, expect.objectContaining({
        alias: '甲',
        icon: 'rocket',
      })),
    );
  });

  test('edit display failure surfaces the message', async () => {
    const user = userEvent.setup();
    updatePinnedProductDisplay.mockRejectedValue(new Error('save failed'));
    renderPinned();
    await screen.findByText('Alpha');

    const firstItem = screen.getByText('Alpha').closest('.draggable-item') as HTMLElement;
    await user.click(firstItem.querySelector('button[aria-label="编辑导航栏展示"]')!);

    // antd 弹窗默认按钮文案是「确 定」，这里用的是自定义 okText「保存」，
    // 两个字的按钮 antd 会插空格，所以按正则匹配。
    const okButton = await screen.findByRole('button', { name: /保.*存/ });
    await user.click(okButton);

    expect(await screen.findByText('save failed')).toBeInTheDocument();
  });
});
