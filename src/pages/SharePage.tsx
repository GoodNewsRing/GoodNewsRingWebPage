import React, { useEffect, useState } from 'react';
import { Card, Empty, Result, Spin, Statistic, Tag, Typography, Progress, Space, Button, message } from 'antd';
import { FireOutlined, RiseOutlined, FallOutlined, LinkOutlined, CopyOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL, API_URL } from '../config/api';
import TrendLine from '../components/TrendLine';
import type { SharePoint } from '../components/TrendLine';
import { type MetricFreshness, freshnessAgeText } from '../utils/freshness';
import './SharePage.css';

const { Title, Text, Paragraph } = Typography;

interface ShareWeekCompare {
  has_baseline: boolean;
  last_week: number;
  current: number;
  /** 无基准或基准为 0 时为 null —— 此时前端不能显示百分比。 */
  percent: number | null;
}

interface ShareMetric {
  name: string;
  unit: string;
  value: number;
  change: number;
  change_percent_7d?: number;
  /** 和上周同日比：外人一眼要看的是这个。老后端没这个字段时为 undefined。 */
  week_compare?: ShareWeekCompare | null;
  target_value?: number;
  progress_percent?: number;
  remaining?: number;
  updated_at?: string;
  /** 数据时效：公开页上必须让读的人知道这个数字是几点的（后端算好 24h 阈值）。 */
  freshness?: MetricFreshness;
  /** 近 30 天按天聚合的走势点（升序）；后端没对此时为 undefined。 */
  points?: SharePoint[];
}

interface ShareMilestone {
  metric_name: string;
  value: number;
  at?: string;
}

/** 整页顶部结论：后端只给机器码 + 计数，句子按 code 本地化（与首页同一套口径）。 */
interface ShareSummary {
  code: string;
  params?: { metrics?: number; up?: number; down?: number };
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
  summary?: ShareSummary | null;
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

/** 从 params 里取一个计数：后端给 JSON 数字，缺省回落 0。 */
const toNum = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : 0;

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

  /**
   * 单个指标的「比上周同日」句子。三种情况必须区分：
   *   - 无基准（上周同日没数据）→ 明说没有数据，绝不显示 0%；
   *   - 基准为 0（percent=null 但 has_baseline=true）→ 同样不给百分比；
   *   - 有百分比 → 带方向符号；取整为 0 时显示「基本持平」。
   */
  const weekCompareText = (wc?: ShareWeekCompare | null): string | null => {
    if (!wc) return null;
    if (!wc.has_baseline || wc.percent === null || wc.percent === undefined) {
      return t('share.weekNoBaseline');
    }
    if (Math.round(wc.percent * 10) === 0) return t('share.weekFlat');
    return t('share.weekChange', { percent: wc.percent > 0 ? `+${wc.percent.toFixed(1)}` : wc.percent.toFixed(1) });
  };

  /** 整页顶部一句话：后端给 code，句子在这里拼（数字由 params 决定，不在这里重新统计）。 */
  const summaryText = (): string | null => {
    const s = snapshot.summary;
    if (!s || !s.code) return null;
    const p = s.params || {};
    switch (s.code) {
      case 'all_up':
        return t('share.summaryAllUp', { count: toNum(p.metrics) });
      case 'all_down':
        return t('share.summaryAllDown', { count: toNum(p.metrics) });
      case 'mixed':
        if (toNum(p.up) === 0 && toNum(p.down) === 0) {
          return t('share.summaryFlat', { count: toNum(p.metrics) });
        }
        return t('share.summaryMixed', { count: toNum(p.metrics), up: toNum(p.up), down: toNum(p.down) });
      case 'no_baseline':
        return t('share.summaryNoBaseline');
      default:
        return null;
    }
  };

  const summary = summaryText();

  /** badge 地址：后端的公开 SVG（与页面所在前端不同域时用 API 基址，别拼相对路径）。 */
  const badgeLink = () => `${API_BASE_URL}/api/products/${snapshot.product.id}/share/badge.svg`;

  /** 当前分享页的完整地址（转发给别人时直接复制，不用让对方向你要链接）。 */
  const pageLink = () => (typeof window !== 'undefined' ? window.location.href.split('#')[0] : '');

  const copyPageLink = async () => {
    try {
      await navigator.clipboard.writeText(pageLink());
      message.success(t('share.linkCopied'));
    } catch {
      message.error(t('share.copyFailed'));
    }
  };

  const copyBadgeLink = async () => {
    try {
      await navigator.clipboard.writeText(`![${snapshot.product.name}](${badgeLink()})`);
      message.success(t('share.badgeCopied'));
    } catch {
      message.error(t('share.copyFailed'));
    }
  };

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
          {/* 整页结论：外人打开链接先看到这一句，再决定要不要看下面的卡片。
              没有可下结论的数据（no_baseline）时也照样给一句，而不是留白。 */}
          {summary && (
            <Text className="share-summary">{summary}</Text>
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
            const week = m.week_compare;
            const weekText = weekCompareText(week);
            const weekDir = week && week.percent !== null && week.percent !== undefined
              ? (week.percent > 0 ? 'up' : week.percent < 0 ? 'down' : 'flat')
              : 'flat';
            return (
              <Card key={m.name} className="share-metric-card" variant="borderless">
                <Text className="share-metric-name">{m.name}</Text>
                <Statistic
                  value={m.value}
                  formatter={(value) => formatNumber(Number(value))}
                  valueStyle={{ color: '#1f1f1f', fontSize: 30, fontWeight: 600 }}
                  suffix={m.unit ? <span className="share-metric-unit">{m.unit}</span> : undefined}
                />
                {/* 对外人诚实：数字是几点的，比数字本身先要说清楚。
                    过期时换成警示色——看的人有权知道这不是今天的数据。 */}
                {freshnessAgeText(m.freshness, t) && (
                  <Text className={`share-metric-freshness${m.freshness?.stale ? ' stale' : ''}`}>
                    {m.freshness?.level === 'never' ? t('freshness.neverHint') : freshnessAgeText(m.freshness, t)}
                  </Text>
                )}
                {/* 和上周同日比：把上周的值也写出来，外人才能自己判断「+25% 是从多少到多少」。 */}
                {weekText && (
                  <Text className={`share-metric-week share-trend-${weekDir}`}>
                    {weekDir === 'up' ? <RiseOutlined /> : weekDir === 'down' ? <FallOutlined /> : null}
                    {weekText}
                  </Text>
                )}
                {pct !== undefined && pct !== null && (
                  <Text className={`share-metric-trend share-trend-${dir}`}>
                    {dir === 'up' ? <RiseOutlined /> : dir === 'down' ? <FallOutlined /> : null}
                    {/* 取整后 ±0.0% 不显示成「0%」：那会被读成「一点没涨」。 */}
                    {Math.round(pct * 10) === 0
                      ? t('share.sevenDayFlat')
                      : t('share.sevenDayChange', { percent: pct > 0 ? `+${pct.toFixed(1)}` : pct.toFixed(1) })}
                  </Text>
                )}
                {/* 走势折线：分享页回答的是「这几天在涨还是跌」，一句 7 天变化不够，线能一眼说明。
                    有点才渲染：0 点什么都不显示（卡片已经被 0 分占满），1 点时由 TrendLine
                    给一句「数据还不够画走势」——一个点画成线会被误读成「持平」。 */}
                {(m.points?.length ?? 0) >= 1 && (
                  <TrendLine
                    points={m.points || []}
                    unit={m.unit}
                    caption={t('share.trendCaption')}
                    emptyText={t('share.trendEmpty')}
                  />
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

      <div className="share-footer">
        {snapshot.product.github_repo && (
          <Button
            type="link"
            icon={<LinkOutlined />}
            href={`https://${snapshot.product.github_repo.replace(/^https?:\/\//, '')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {snapshot.product.github_repo}
          </Button>
        )}
        {/* 署名 + 回流入口：分享页会被转到群/朋友圈，看到的人最可能问「这是什么、我怎么也弄一个」。
            把 badge 地址做成可复制链接（同一个 badge 端点，README 里能用），并给一条直达上手页的路。 */}
        <div className="share-made-with">
          <Text type="secondary" className="share-signature">{t('share.madeWith')}</Text>
          <Button
            type="link"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => copyPageLink()}
          >
            {t('share.copyLink')}
          </Button>
          <Button
            type="link"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => copyBadgeLink()}
          >
            {t('share.copyBadge')}
          </Button>
          <Button type="link" size="small" href="/quickstart">
            {t('share.makeYours')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SharePage;
