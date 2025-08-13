import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Space, Empty, Modal, Form, Input, message, Spin } from 'antd';
import { PlusOutlined, AppstoreOutlined, DashboardOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;
const { TextArea } = Input;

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
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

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

  // 创建产品
  const handleCreateProduct = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch('http://localhost:58306/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: values.name,
          description: values.description,
          github_repo: values.githubRepo || '',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        message.success('产品创建成功！');
        setIsModalVisible(false);
        form.resetFields();
        // 跳转到产品详情页面
        navigate(`/products/${data.product.id}`);
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '创建产品失败，请重试');
      }
    } catch (error) {
      console.error('创建产品失败:', error);
      message.error('创建产品失败，请重试');
    }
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
          onClick={() => setIsModalVisible(true)}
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
                    onClick={() => setIsModalVisible(true)}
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
                  <p style={{ fontSize: '12px', color: '#999' }}>
                    GitHub: {product.github_repo}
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

      <Modal
        title="创建新产品"
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateProduct}
        >
          <Form.Item
            name="name"
            label="产品名称"
            rules={[{ required: true, message: '请输入产品名称' }]}
          >
            <Input placeholder="输入产品名称" />
          </Form.Item>

          <Form.Item
            name="description"
            label="产品描述"
            rules={[{ required: true, message: '请输入产品描述' }]}
          >
            <TextArea
              rows={4}
              placeholder="描述您的产品..."
            />
          </Form.Item>

          <Form.Item
            name="githubRepo"
            label="GitHub 仓库 (可选)"
          >
            <Input placeholder="https://github.com/username/repo" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setIsModalVisible(false);
                form.resetFields();
              }}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                创建
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Products;
