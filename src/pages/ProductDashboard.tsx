import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Statistic, Typography, Button, message, Spin, Space } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined, SoundOutlined, MutedOutlined, TrophyOutlined, FireOutlined, StarOutlined, BugOutlined } from '@ant-design/icons';
import MetricChart from '../components/MetricChart';
import PieChart from '../components/PieChart';
import BarChart from '../components/BarChart';
import GaugeChart from '../components/GaugeChart';
import StatisticsPanel from '../components/StatisticsPanel';
import { getMetricColor, generateRecentData } from '../utils/mockData';
import './ProductDashboard.css';

const { Title, Text } = Typography;

interface Metric {
  id: number;
  name: string;
  value: number;
  unit: string;
  change: number;
  changeType: 'increase' | 'decrease';
}

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
  created_at: string;
  owner_id: number;
}

const ProductDashboard: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [loading, setLoading] = useState(true);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const speechSynthesisRef = useRef<SpeechSynthesis | null>(null);

  // 初始化语音合成
  useEffect(() => {
    if ('speechSynthesis' in window) {
      speechSynthesisRef.current = window.speechSynthesis;
    } else {
      message.warning('您的浏览器不支持语音合成功能');
      setIsVoiceEnabled(false);
    }
  }, []);

  // 获取产品信息
  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
      } else {
        message.error('获取产品信息失败');
        navigate('/products');
      }
    } catch (error) {
      console.error('获取产品信息失败:', error);
      message.error('获取产品信息失败');
      navigate('/products');
    }
  };

  // 语音播报功能
  const speakMessage = (text: string) => {
    if (!isVoiceEnabled || !speechSynthesisRef.current) return;

    // 停止当前播放的语音
    speechSynthesisRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    // 设置语音参数
    utterance.lang = 'zh-CN'; // 中文
    utterance.rate = 1; // 语速
    utterance.pitch = 1; // 音调
    utterance.volume = 1; // 音量

    // 尝试选择中文语音
    const voices = speechSynthesisRef.current.getVoices();
    const chineseVoice = voices.find(voice => 
      voice.lang.includes('zh') || voice.name.includes('Chinese')
    );
    if (chineseVoice) {
      utterance.voice = chineseVoice;
    }

    speechSynthesisRef.current.speak(utterance);
  };

  // 建立WebSocket连接
  const connectWebSocket = () => {
    if (!id) return;

    const token = localStorage.getItem('token');
    const wsUrl = `ws://localhost:58306/ws/products/${id}?token=${encodeURIComponent(token || '')}`;
    
    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      console.log('WebSocket连接已建立');
      setIsConnected(true);
      message.success('实时连接已建立');
    };

    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleMetricUpdate(data);
      } catch (error) {
        console.error('解析WebSocket消息失败:', error);
      }
    };

    wsRef.current.onclose = () => {
      console.log('WebSocket连接已关闭');
      setIsConnected(false);
      message.warning('实时连接已断开');
      
      // 尝试重连
      setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.CLOSED) {
          connectWebSocket();
        }
      }, 5000);
    };

    wsRef.current.onerror = (error) => {
      console.error('WebSocket连接错误:', error);
      setIsConnected(false);
      message.error('实时连接失败');
    };
  };

  // 处理指标更新
  const handleMetricUpdate = (data: any) => {
    const { metric_name, new_value, change } = data;

    console.log('收到指标更新:', data);

    // 指标名称映射
    const metricNameMap: { [key: string]: string } = {
      'github_stars': 'GitHub Stars',
      'github_forks': 'GitHub Forks',
      'issues': 'Issues',
      'pull_requests': 'Pull Requests'
    };

    const displayName = metricNameMap[metric_name] || metric_name;

    // 更新指标数据
    setMetrics(prevMetrics => {
      const updatedMetrics = [...prevMetrics];
      const metricIndex = updatedMetrics.findIndex(m => m.name === displayName);

      if (metricIndex >= 0) {
        updatedMetrics[metricIndex] = {
          ...updatedMetrics[metricIndex],
          value: new_value,
          change: change,
          changeType: change > 0 ? 'increase' : 'decrease'
        };
        console.log('指标已更新:', updatedMetrics[metricIndex]);
      } else {
        console.log('未找到匹配的指标:', displayName, '可用指标:', prevMetrics.map(m => m.name));
      }

      return updatedMetrics;
    });

    // 语音播报
    if (isVoiceEnabled && product) {
      let message = '';
      if (metric_name === 'github_stars') {
        if (change > 0) {
          message = `项目${product.name}增加了${change}个star，大吉大利，今晚吃鸡！`;
        } else if (change < 0) {
          message = `项目${product.name}减少了${Math.abs(change)}个star`;
        }
      } else {
        if (change > 0) {
          message = `${metric_name}增加了${change}，恭喜恭喜！`;
        } else if (change < 0) {
          message = `${metric_name}减少了${Math.abs(change)}`;
        }
      }
      
      if (message) {
        speakMessage(message);
      }
    }
  };

  // 组件挂载时获取数据并建立连接
  useEffect(() => {
    const initDashboard = async () => {
      setLoading(true);
      await fetchProduct();
      
      // 模拟初始指标数据
      setMetrics([
        { id: 1, name: 'GitHub Stars', value: 128, unit: '个', change: 0, changeType: 'increase' },
        { id: 2, name: 'GitHub Forks', value: 45, unit: '个', change: 0, changeType: 'increase' },
        { id: 3, name: 'Issues', value: 12, unit: '个', change: 0, changeType: 'decrease' },
        { id: 4, name: 'Pull Requests', value: 8, unit: '个', change: 0, changeType: 'increase' },
      ]);
      
      setLoading(false);
      connectWebSocket();
    };

    initDashboard();

    // 清理函数
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (speechSynthesisRef.current) {
        speechSynthesisRef.current.cancel();
      }
    };
  }, [id]);

  // 切换语音开关
  const toggleVoice = () => {
    setIsVoiceEnabled(!isVoiceEnabled);
    if (!isVoiceEnabled) {
      speakMessage('语音播报已开启');
    } else {
      speechSynthesisRef.current?.cancel();
    }
  };

  // 测试语音功能
  const testVoice = () => {
    if (product) {
      speakMessage(`欢迎来到${product.name}的实时监控大屏！`);
    }
  };

  if (loading) {
    return (
      <div className="product-dashboard-loading">
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-dashboard-error">
        <Title level={3}>产品不存在</Title>
        <Button onClick={() => navigate('/products')}>返回产品列表</Button>
      </div>
    );
  }

  return (
    <div className="product-dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <Title level={2}>{product.name} - 实时监控大屏</Title>
          <Text type="secondary">{product.description}</Text>
        </div>
        <div className="header-controls">
          <Space>
            <Button 
              icon={isVoiceEnabled ? <SoundOutlined /> : <MutedOutlined />}
              onClick={toggleVoice}
              type={isVoiceEnabled ? 'primary' : 'default'}
            >
              {isVoiceEnabled ? '语音开启' : '语音关闭'}
            </Button>
            <Button onClick={testVoice} disabled={!isVoiceEnabled}>
              测试语音
            </Button>
            <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
              <span className="status-dot"></span>
              {isConnected ? '实时连接' : '连接断开'}
            </div>
          </Space>
        </div>
      </div>

      <Row gutter={[24, 24]} className="metrics-grid">
        {metrics.map((metric) => (
          <Col xs={24} sm={12} lg={6} key={metric.id}>
            <Card className="metric-card">
              <Statistic
                title={metric.name}
                value={metric.value}
                suffix={metric.unit}
                valueStyle={{
                  color: metric.changeType === 'increase' ? '#3f8600' : '#cf1322',
                  fontSize: '2rem',
                  fontWeight: 'bold'
                }}
                prefix={
                  metric.change !== 0 ? (
                    metric.changeType === 'increase' ?
                      <ArrowUpOutlined /> :
                      <ArrowDownOutlined />
                  ) : null
                }
              />
              {metric.change !== 0 && (
                <div className={`change-indicator ${metric.changeType}`}>
                  {metric.changeType === 'increase' ? '+' : ''}{metric.change}
                </div>
              )}
            </Card>
          </Col>
        ))}
      </Row>

      {/* 图表区域标题 */}
      <div className="charts-section-title">
        <Title level={3}>指标趋势分析</Title>
        <Text>最近7天的数据变化趋势</Text>
      </div>

      {/* 折线图区域 */}
      <Row gutter={[24, 24]} className="charts-section">
        {metrics.map((metric) => (
          <Col xs={24} lg={12} key={`chart-${metric.id}`}>
            <MetricChart
              title={`${metric.name} 趋势`}
              data={generateRecentData(metric.name)}
              unit={metric.unit}
              color={getMetricColor(metric.name)}
              height={280}
            />
          </Col>
        ))}
      </Row>

      {/* 增强图表区域 */}
      <div className="charts-section-title" style={{ marginTop: '48px' }}>
        <Title level={3}>数据分析大屏</Title>
        <Text>多维度数据可视化分析</Text>
      </div>

      <Row gutter={[24, 24]} className="charts-section">
        {/* 饼图 - 指标分布 */}
        <Col xs={24} lg={12}>
          <PieChart
            title="指标分布占比"
            data={metrics.map(metric => ({
              name: metric.name,
              value: metric.value,
              color: getMetricColor(metric.name)
            }))}
            height={320}
          />
        </Col>

        {/* 柱状图 - 指标对比 */}
        <Col xs={24} lg={12}>
          <BarChart
            title="指标数值对比"
            data={metrics.map(metric => ({
              name: metric.name,
              value: metric.value,
              color: getMetricColor(metric.name)
            }))}
            height={320}
          />
        </Col>

        {/* 仪表盘 - GitHub Stars */}
        <Col xs={24} lg={8}>
          <GaugeChart
            title="GitHub Stars 热度"
            value={metrics.find(m => m.name === 'GitHub Stars')?.value || 0}
            max={200}
            unit="个"
            color="#f39c12"
            height={280}
          />
        </Col>

        {/* 仪表盘 - GitHub Forks */}
        <Col xs={24} lg={8}>
          <GaugeChart
            title="GitHub Forks 活跃度"
            value={metrics.find(m => m.name === 'GitHub Forks')?.value || 0}
            max={100}
            unit="个"
            color="#3498db"
            height={280}
          />
        </Col>

        {/* 仪表盘 - Issues */}
        <Col xs={24} lg={8}>
          <GaugeChart
            title="Issues 处理率"
            value={metrics.find(m => m.name === 'Issues')?.value || 0}
            max={50}
            unit="个"
            color="#e74c3c"
            height={280}
          />
        </Col>

        {/* 统计面板 */}
        <Col xs={24}>
          <StatisticsPanel
            title="项目综合统计"
            statistics={[
              {
                title: 'GitHub Stars',
                value: metrics.find(m => m.name === 'GitHub Stars')?.value || 0,
                unit: '个',
                change: metrics.find(m => m.name === 'GitHub Stars')?.change || 0,
                changeType: metrics.find(m => m.name === 'GitHub Stars')?.changeType || 'increase',
                color: '#f39c12',
                icon: <StarOutlined />
              },
              {
                title: 'GitHub Forks',
                value: metrics.find(m => m.name === 'GitHub Forks')?.value || 0,
                unit: '个',
                change: metrics.find(m => m.name === 'GitHub Forks')?.change || 0,
                changeType: metrics.find(m => m.name === 'GitHub Forks')?.changeType || 'increase',
                color: '#3498db',
                icon: <TrophyOutlined />
              },
              {
                title: 'Issues',
                value: metrics.find(m => m.name === 'Issues')?.value || 0,
                unit: '个',
                change: metrics.find(m => m.name === 'Issues')?.change || 0,
                changeType: metrics.find(m => m.name === 'Issues')?.changeType || 'decrease',
                color: '#e74c3c',
                icon: <BugOutlined />
              },
              {
                title: 'Pull Requests',
                value: metrics.find(m => m.name === 'Pull Requests')?.value || 0,
                unit: '个',
                change: metrics.find(m => m.name === 'Pull Requests')?.change || 0,
                changeType: metrics.find(m => m.name === 'Pull Requests')?.changeType || 'increase',
                color: '#2ecc71',
                icon: <FireOutlined />
              }
            ]}
          />
        </Col>
      </Row>

      <div className="dashboard-footer">
        <Text type="secondary">
          最后更新: {new Date().toLocaleString()}
          {product.github_repo && (
            <>
              {' | '}
              <a href={product.github_repo} target="_blank" rel="noopener noreferrer">
                GitHub 仓库
              </a>
            </>
          )}
        </Text>
      </div>
    </div>
  );
};

export default ProductDashboard;
