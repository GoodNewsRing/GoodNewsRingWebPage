import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Button,
  Typography,
  Space,
  message,
  Empty,
  Spin,
  Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined,
  DragOutlined,
  EyeOutlined,
  DeleteOutlined,
  AppstoreOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import { PinnedProduct } from '../services/pinnedProductService';
import { renderPinIcon } from '../components/PinIconPicker';
import PinDisplayModal from '../components/PinDisplayModal';
import './PinnedProductsManagement.css';

const { Title, Text } = Typography;

const PinnedProductsManagement: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pinnedProducts, loading, updatePinnedProductsOrder, refreshPinnedProducts, unpinProduct, updatePinnedProductDisplay } = usePinnedProducts();
  const [localPinnedProducts, setLocalPinnedProducts] = useState<PinnedProduct[]>([]);
  const [updating, setUpdating] = useState(false);

  // 编辑展示设置的弹窗状态
  const [displayModalOpen, setDisplayModalOpen] = useState(false);
  const [editingPin, setEditingPin] = useState<PinnedProduct | null>(null);
  const [savingDisplay, setSavingDisplay] = useState(false);

  useEffect(() => {
    setLocalPinnedProducts([...pinnedProducts]);
  }, [pinnedProducts]);

  // 返回产品列表
  const handleBack = () => {
    navigate('/products');
  };

  // 处理拖拽结束
  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) {
      return;
    }

    const items = Array.from(localPinnedProducts);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    // 更新本地状态
    setLocalPinnedProducts(items);

    // 准备更新数据
    const productOrders = items.map((item, index) => ({
      product_id: item.product_id,
      order: index,
    }));

    try {
      setUpdating(true);
      await updatePinnedProductsOrder(productOrders);
      message.success(t('pinnedProducts.orderUpdateSuccess'));
    } catch (error: any) {
      message.error(error.message || t('pinnedProducts.orderUpdateFailed'));
      // 恢复原始顺序
      setLocalPinnedProducts([...pinnedProducts]);
    } finally {
      setUpdating(false);
    }
  };

  // 查看产品详情
  const handleViewProduct = (productId: number) => {
    navigate(`/products/${productId}`);
  };

  // 取消pin产品
  const handleUnpinProduct = async (productId: number) => {
    try {
      await unpinProduct(productId);
      message.success(t('pinnedProducts.unpinSuccess'));
      await refreshPinnedProducts();
    } catch (error: any) {
      message.error(error.message || t('pinnedProducts.unpinFailed'));
    }
  };

  // 打开「编辑导航栏展示」弹窗
  const openDisplayModal = (pin: PinnedProduct) => {
    setEditingPin(pin);
    setDisplayModalOpen(true);
  };

  // 保存展示设置（表单校验与颜色格式转换都在 PinDisplayModal 里完成）
  const handleSaveDisplay = async (display: { alias: string; icon: string; color: string }) => {
    if (!editingPin) return;
    setSavingDisplay(true);
    try {
      await updatePinnedProductDisplay(editingPin.product_id, display);
      message.success(t('pinnedProducts.displaySaveSuccess'));
      setDisplayModalOpen(false);
      setEditingPin(null);
    } catch (error: any) {
      message.error(error.message || t('pinnedProducts.displaySaveFailed'));
    } finally {
      setSavingDisplay(false);
    }
  };

  if (loading) {
    return (
      <div className="pinned-management-loading">
        <Spin size="large" />
        <p>{t('pinnedProducts.loading')}</p>
      </div>
    );
  }

  return (
    <div className="pinned-management">
      <div className="pinned-management-header">
        <div className="header-left">
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={handleBack}
            className="back-button"
          >
            {t('pinnedProducts.back')}
          </Button>
          <div className="header-info">
            <Title level={2} className="page-title">{t('pinnedProducts.pageTitle')}</Title>
            <Text type="secondary">{t('pinnedProducts.pageDescription')}</Text>
          </div>
        </div>
      </div>

      <Card className="management-card">
        {localPinnedProducts.length === 0 ? (
          <Empty
            description={t('pinnedProducts.emptyDescription')}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          >
            <Button type="primary" icon={<AppstoreOutlined />} onClick={handleBack}>
              {t('pinnedProducts.goToProductList')}
            </Button>
          </Empty>
        ) : (
          <div className="pinned-products-list">
            <div className="list-header">
              <Text strong>{t('pinnedProducts.pinnedCount', { count: localPinnedProducts.length })}</Text>
              <Text type="secondary">{t('pinnedProducts.dragTip')}</Text>
            </div>
            
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="pinned-products">
                {(provided) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="droppable-list"
                  >
                    {localPinnedProducts.map((pinnedProduct, index) => (
                      <Draggable
                        key={pinnedProduct.product_id}
                        draggableId={pinnedProduct.product_id.toString()}
                        index={index}
                        isDragDisabled={updating}
                      >
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`draggable-item ${snapshot.isDragging ? 'dragging' : ''}`}
                          >
                            <div className="drag-handle" {...provided.dragHandleProps}>
                              <DragOutlined />
                            </div>
                            <div className="product-info">
                              <div className="product-main">
                                <div className="product-title-row">
                                  <span
                                    className="product-pin-icon"
                                    style={pinnedProduct.color ? { color: pinnedProduct.color } : undefined}
                                  >
                                    {renderPinIcon(pinnedProduct.icon)}
                                  </span>
                                  <Text strong className="product-name">
                                    {pinnedProduct.alias?.trim() || pinnedProduct.product.name}
                                  </Text>
                                  {/* 设置了简称时把产品原名附在后面，避免对不上号 */}
                                  {pinnedProduct.alias?.trim() && (
                                    <Text type="secondary" className="product-alias-source">
                                      {pinnedProduct.product.name}
                                    </Text>
                                  )}
                                </div>
                                <Text type="secondary" className="product-desc">
                                  {pinnedProduct.product.description || t('pinnedProducts.noDescription')}
                                </Text>
                              </div>
                              <div className="product-meta">
                                <Text type="secondary" className="order-info">
                                  {t('pinnedProducts.orderLabel', { order: index + 1 })}
                                </Text>
                              </div>
                            </div>
                            <div className="product-actions">
                              <Space>
                                <Tooltip title={t('pinnedProducts.editDisplay')}>
                                  <Button
                                    type="text"
                                    icon={<EditOutlined />}
                                    aria-label={t('pinnedProducts.editDisplay')}
                                    onClick={() => openDisplayModal(pinnedProduct)}
                                  />
                                </Tooltip>
                                <Tooltip title={t('pinnedProducts.viewDetails')}>
                                  <Button
                                    type="text"
                                    icon={<EyeOutlined />}
                                    aria-label={t('pinnedProducts.viewDetails')}
                                    onClick={() => handleViewProduct(pinnedProduct.product_id)}
                                  />
                                </Tooltip>
                                <Tooltip title={t('pinnedProducts.unpin')}>
                                  <Button
                                    type="text"
                                    danger
                                    icon={<DeleteOutlined />}
                                    aria-label={t('pinnedProducts.unpin')}
                                    onClick={() => handleUnpinProduct(pinnedProduct.product_id)}
                                  />
                                </Tooltip>
                              </Space>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          </div>
        )}
      </Card>

      <PinDisplayModal
        pin={editingPin}
        open={displayModalOpen}
        saving={savingDisplay}
        onCancel={() => {
          setDisplayModalOpen(false);
          setEditingPin(null);
        }}
        onSubmit={handleSaveDisplay}
      />
    </div>
  );
};

export default PinnedProductsManagement;
