import React from 'react';
import { Card, Row, Col, Statistic, Typography, Space, Button } from 'antd';
import { PlusOutlined, TrophyOutlined, RiseOutlined, TeamOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;

const Dashboard: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>仪表板</Title>
        <p style={{ color: '#666' }}>欢迎来到捷音坊，让每一个产品增长都值得庆祝！</p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="我的产品"
              value={0}
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#3f8600' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="活跃指标"
              value={0}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="团队成员"
              value={0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="本月增长"
              value={0}
              suffix="%"
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title="最近活动"
            extra={<Button type="link">查看全部</Button>}
          >
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
              暂无活动记录
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="快速操作">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                创建新产品
              </Button>
              <Button
                icon={<RiseOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                添加指标
              </Button>
              <Button
                icon={<TeamOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                邀请成员
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
