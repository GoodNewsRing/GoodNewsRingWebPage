import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Space, Empty, message, Spin } from 'antd';
import { PlusOutlined, AppstoreOutlined, DashboardOutlined, EditOutlined, GithubOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
  created_at: string;
  owner_id: number;
}

const Products: React.FC = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  // 获取产品列表
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch('http://localhost:58306/api/products', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      } else {
        message.error('获取产品列表失败');
      }
    } catch (error) {
      console.error('获取产品列表失败:', error);
      message.error('获取产品列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 跳转到创建产品页面
  const handleCreateProduct = () => {
    navigate('/products/create');
  };

  // 组件加载时获取产品列表
  useEffect(() => {
    fetchProducts();
  }, []);

  return (
    <div>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2}>产品管理</Title>
          <p style={{ color: '#666' }}>管理您的产品和量化指标</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleCreateProduct}
        >
          创建产品
        </Button>
      </div>

      <Spin spinning={loading}>
        {products.length === 0 ? (
          <Card>
            <Empty
              image={<AppstoreOutlined style={{ fontSize: '64px', color: '#d9d9d9' }} />}
              description={
                <Space direction="vertical">
                  <span>还没有产品</span>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleCreateProduct}
                  >
                    创建第一个产品
                  </Button>
                </Space>
              }
            />
          </Card>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {products.map((product) => (
              <Card
                key={product.id}
                title={product.name}
                extra={
                  <Space>
                    <Button
                      type="primary"
                      icon={<DashboardOutlined />}
                      onClick={() => navigate(`/products/${product.id}/dashboard`)}
                    >
                      大屏监控
                    </Button>
                    <Button
                      icon={<EditOutlined />}
                      onClick={() => navigate(`/products/${product.id}/edit`)}
                    >
                      编辑
                    </Button>
                    <Button
                      type="link"
                      onClick={() => navigate(`/products/${product.id}`)}
                    >
                      查看详情
                    </Button>
                  </Space>
                }
                style={{ height: 'fit-content' }}
              >
                <p style={{ color: '#666', marginBottom: '12px' }}>{product.description}</p>
                {product.github_repo && (
                  <p style={{ fontSize: '12px', color: '#999', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <GithubOutlined /> {product.github_repo}
                  </p>
                )}
                <p style={{ fontSize: '12px', color: '#999', marginBottom: 0 }}>
                  创建时间: {new Date(product.created_at).toLocaleDateString()}
                </p>
              </Card>
            ))}
          </div>
        )}
      </Spin>
    </div>
  );
};

export default Products;
