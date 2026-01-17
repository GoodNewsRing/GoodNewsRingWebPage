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
} from '@ant-design/icons';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import { PinnedProduct } from '../services/pinnedProductService';
import './PinnedProductsManagement.css';

const { Title, Text } = Typography;

const PinnedProductsManagement: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pinnedProducts, loading, updatePinnedProductsOrder, refreshPinnedProducts, unpinProduct } = usePinnedProducts();
  const [localPinnedProducts, setLocalPinnedProducts] = useState<PinnedProduct[]>([]);
  const [updating, setUpdating] = useState(false);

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
                                <Text strong className="product-name">
                                  {pinnedProduct.product.name}
                                </Text>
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
                                <Tooltip title={t('pinnedProducts.viewDetails')}>
                                  <Button
                                    type="text"
                                    icon={<EyeOutlined />}
                                    onClick={() => handleViewProduct(pinnedProduct.product_id)}
                                  />
                                </Tooltip>
                                <Tooltip title={t('pinnedProducts.unpin')}>
                                  <Button
                                    type="text"
                                    danger
                                    icon={<DeleteOutlined />}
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
    </div>
  );
};

export default PinnedProductsManagement;
