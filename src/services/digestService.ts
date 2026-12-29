import { API_BASE_URL } from '../config/api';

/**
 * 每日摘要的两个前端动作：一键开启、昨日摘要预览。
 *
 * 为什么不在页面里直接写 fetch：这两个接口都被建议卡与摘要预览入口共用，
 * 错误信息要能原样给用户看（后端返回的{"error": "..."}里有「没有启用渠道」这类
 * 可 actionable 的原话），集中一处解析才不会一边 TOAST 一边静默。
 */

export interface DigestEnableResult {
  product_id: number;
  /** 本次真正打开的渠道数（幂等：已经开着的不会重复算） */
  enabled: number;
  /** 之前就已经开着摘要的渠道数 */
  already_on: number;
  /** 打开后的每日发送时刻（HH:MM） */
  digest_time: string;
}

export interface DigestStaleLine {
  metric_id: number;
  name: string;
  /** 与体检/建议同一套机器码：never_reported / pull_failing / silent_gap */
  reason: 'never_reported' | 'pull_failing' | 'silent_gap' | string;
  unit?: string;
  age_hours: number | null;
  fix_path: string;
  note: string;
}

export interface DigestPreview {
  product_id: number;
  product_name: string;
  title: string;
  content: string;
  grown_metrics: number;
  dropped_metrics: number;
  triggered_events: number;
  suppressed_events: number;
  broken_channels: number;
  milestones_crossed: number;
  /** 昨天没有新数据的指标数（其中可能是断流，不能读成「昨天什么都没发生」） */
  stale_metrics?: number;
  stale?: DigestStaleLine[];
  /** 本次发送写下的 trigger=digest 独立记录数 */
  digest_records?: number;
}

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
  'Content-Type': 'application/json',
});

/** 统一把非 2xx 响应转成带后端原话的 Error，避免上游只能看到「请求失败」。 */
const unwrap = async <T>(res: Response): Promise<T> => {
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = typeof body?.error === 'string' ? body.error : '';
    } catch {
      detail = '';
    }
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
};

/** POST /api/products/:id/digest/enable —— 把该产品所有启用渠道打开每日摘要（幂等）。 */
export const enableDigest = async (productId: number): Promise<DigestEnableResult> => {
  const res = await fetch(`${API_BASE_URL}/api/products/${productId}/digest/enable`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const body = await unwrap<{ digest: DigestEnableResult }>(res);
  return body.digest;
};

/** GET /api/products/:id/digest/preview —— 生成（不发送）该产品的昨日摘要。 */
export const previewDigest = async (productId: number): Promise<DigestPreview> => {
  const res = await fetch(`${API_BASE_URL}/api/products/${productId}/digest/preview`, {
    headers: authHeaders(),
  });
  const body = await unwrap<{ digest: DigestPreview }>(res);
  return body.digest;
};
