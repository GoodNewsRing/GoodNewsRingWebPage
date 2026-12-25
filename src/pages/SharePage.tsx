import React, { useEffect, useState } from 'react';
import { Card, Empty, Result, Spin, Statistic, Tag, Typography, Progress, Space, Button } from 'antd';
import { FireOutlined, RiseOutlined, FallOutlined, LinkOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import './SharePage.css';

const { Title, Text, Paragraph } = Typography;

interface ShareMetric {
  name: string;
  unit: string;
  value: number;
  change: number;
  change_percent_7d?: number;
  target_value?: number;
  progress_percent?: number;
  remaining?: number;
  updated_at?: string;
}

interface ShareMilestone {
  metric_name: string;
  value: number;
  at?: string;
}

interface ShareSnapshot {
  product: {
    id: number;
    name: string;
    description?: string;
    github_repo?: string;
    homepage_url?: string;
  };
  metrics: ShareMetric[];
  today_milestones: ShareMilestone[];
  generated_at: string;
}

interface ShareProductIdProps {
  productId: string;
}

const formatNumber = (value: number) => {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

/**
 * 对外分享页：免登录、只读。
 *
 * 它存在的意义不是「再做一个大屏」，而是让老板/客户打开一条链接就能回答
 * 「这个产品现在怎么样」。所以信息只有三块：做到了多少、一周涨了多少、
 * 今天有没有高光；不出现成员、渠道、密钥，也没有任何写操作入口。
 */
const SharePage: React.FC<ShareProductIdProps> = ({ productId }) => {
  const { t } = useTranslation();
  const [snapshot, setSnapshot] = useState<ShareSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`${API_URL}/products/${productId}/share`, {
          headers: { 'Content-Type': 'application/json' },
        });
        if (res.status === 404) {
          if (!cancelled) setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelled) setSnapshot(data.snapshot);
      } catch (error) {
        console.error('Failed to load share snapshot:', error);
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    if (productId) load();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="share-page share-page-loading">
        <Spin size="large" />
      </div>
    );
  }

  if (notFound || !snapshot) {
    return (
      <div className="share-page">
        <Result
          status="404"
          title={t('share.notFoundTitle')}
          subTitle={t('share.notFoundSubtitle')}
        />
      </div>
    );
  }

  const metrics = snapshot.metrics || [];
  const milestones = snapshot.today_milestones || [];
  const hasData = metrics.some((m) => m.value > 0);

  return (
    <div className="share-page">
      <header className="share-header">
        <Space direction="vertical" size={4}>
          <Text className="share-eyebrow">
            <LinkOutlined /> {t('share.badge')}
          </Text>
          <Title level={2} className="share-title">{snapshot.product.name}</Title>
          {snapshot.product.description && (
            <Paragraph className="share-subtitle">{snapshot.product.description}</Paragraph>
          )}
        </Space>
      </header>

      {milestones.length > 0 && (
        <Card className="share-milestones" variant="borderless">
          <Space wrap size={12}>
            <FireOutlined className="share-milestone-icon" />
            {milestones.map((m, idx) => (
              <Tag color="gold" key={`${m.metric_name}-${idx}`} className="share-milestone-tag">
                {t('share.milestoneHit', { metric: m.metric_name, value: formatNumber(m.value) })}
              </Tag>
            ))}
          </Space>
        </Card>
      )}

      {!hasData && metrics.length === 0 ? (
        <Card variant="borderless" className="share-empty">
          <Empty description={t('share.emptyNoMetrics')} />
        </Card>
      ) : (
        <div className="share-metrics">
          {metrics.map((m) => {
            const dir = m.change > 0 ? 'up' : m.change < 0 ? 'down' : 'flat';
            const pct = m.change_percent_7d;
            return (
              <Card key={m.name} className="share-metric-card" variant="borderless">
                <Text className="share-metric-name">{m.name}</Text>
                <Statistic
                  value={m.value}
                  formatter={(value) => formatNumber(Number(value))}
                  valueStyle={{ color: '#1f1f1f', fontSize: 30, fontWeight: 600 }}
                  suffix={m.unit ? <span className="share-metric-unit">{m.unit}</span> : undefined}
                />
                {pct !== undefined && pct !== null && (
                  <Text className={`share-metric-trend share-trend-${dir}`}>
                    {dir === 'up' ? <RiseOutlined /> : dir === 'down' ? <FallOutlined /> : null}
                    {t('share.sevenDayChange', { percent: pct > 0 ? `+${pct.toFixed(1)}` : pct.toFixed(1) })}
                  </Text>
                )}
                {m.target_value && m.target_value > 0 ? (
                  <div className="share-metric-target">
                    <Progress
                      percent={Math.round(m.progress_percent || 0)}
                      showInfo={false}
                      strokeColor="#52c41a"
                    />
                    <Text type="secondary" className="share-metric-target-text">
                      {m.remaining && m.remaining > 0
                        ? t('share.toTarget', { target: formatNumber(m.target_value), remaining: formatNumber(m.remaining) })
                        : t('share.targetReached', { target: formatNumber(m.target_value) })}
                    </Text>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {snapshot.product.github_repo && (
        <div className="share-footer">
          <Button
            type="link"
            icon={<LinkOutlined />}
            href={`https://${snapshot.product.github_repo.replace(/^https?:\/\//, '')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {snapshot.product.github_repo}
          </Button>
        </div>
      )}
    </div>
  );
};

export default SharePage;
