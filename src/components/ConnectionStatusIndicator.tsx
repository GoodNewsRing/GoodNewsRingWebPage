/**
 * 连接状态指示器组件
 * 显示 WebSocket 连接状态、重连信息和手动重连按钮
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ConnectionStatus } from '../hooks/useWebSocket';
import './ConnectionStatusIndicator.css';

export interface ConnectionStatusIndicatorProps {
  status: ConnectionStatus;
  reconnectAttempt?: number;
  nextRetryIn?: number | null;
  onReconnect?: () => void;
  compact?: boolean;
  showDetails?: boolean;
}

export const ConnectionStatusIndicator: React.FC<ConnectionStatusIndicatorProps> = ({
  status,
  reconnectAttempt = 0,
  nextRetryIn = null,
  onReconnect,
  compact = false,
  showDetails = true,
}) => {
  const { t } = useTranslation();

  // 格式化剩余时间
  const formatRetryTime = (ms: number | null): string => {
    if (ms === null || ms <= 0) return '';
    const seconds = Math.ceil(ms / 1000);
    return `${seconds}s`;
  };

  // 获取状态配置
  const getStatusConfig = () => {
    switch (status) {
      case 'connected':
        return {
          icon: '✓',
          label: t('websocket.status.connected', '已连接'),
          hint: t('websocket.status.healthy', '实时连接稳定'),
          className: 'status-connected',
        };
      case 'connecting':
        return {
          icon: '◐',
          label: t('websocket.status.connecting', '连接中...'),
          hint: t('websocket.status.connectingHint', '正在建立实时连接'),
          className: 'status-connecting',
        };
      case 'reconnecting':
        return {
          icon: '◐',
          label: t('websocket.status.reconnecting', '重连中...'),
          hint: t('websocket.status.reconnectingHint', '自动恢复中'),
          className: 'status-reconnecting',
        };
      case 'disconnected':
      default:
        return {
          icon: '!',
          label: t('websocket.status.disconnected', '已断开'),
          hint: t('websocket.status.disconnectedHint', '实时连接不可用'),
          className: 'status-disconnected',
        };
    }
  };

  const statusConfig = getStatusConfig();

  if (compact) {
    return (
      <div 
        className={`connection-status-indicator compact ${statusConfig.className}`}
        title={statusConfig.label}
      >
        <span className="status-icon compact-dot" />
      </div>
    );
  }

  return (
    <div className={`connection-status-indicator ${statusConfig.className}`}>
      <div className="status-main">
        <span className="status-icon-badge">
          <span className="status-icon">{statusConfig.icon}</span>
        </span>
        <div className="status-text">
          <span className="status-label">{statusConfig.label}</span>
          <span className="status-hint">{statusConfig.hint}</span>
        </div>
      </div>

      {showDetails && status === 'reconnecting' && (
        <div className="status-details">
          {reconnectAttempt > 0 && (
            <span className="retry-attempt">
              {t('websocket.retryAttempt', '重试 #{{count}}', { count: reconnectAttempt })}
            </span>
          )}
          {nextRetryIn !== null && nextRetryIn > 0 && (
            <span className="retry-countdown">
              {t('websocket.retryIn', '{{time}} 后重试', { time: formatRetryTime(nextRetryIn) })}
            </span>
          )}
        </div>
      )}

      {status === 'disconnected' && onReconnect && (
        <button 
          className="reconnect-button"
          onClick={onReconnect}
          title={t('websocket.reconnect', '重新连接')}
        >
          {t('websocket.reconnect', '重新连接')}
        </button>
      )}

      {status === 'reconnecting' && onReconnect && (
        <button 
          className="reconnect-button reconnect-now"
          onClick={onReconnect}
          title={t('websocket.reconnectNow', '立即重连')}
        >
          {t('websocket.reconnectNow', '立即重连')}
        </button>
      )}
    </div>
  );
};

export default ConnectionStatusIndicator;
