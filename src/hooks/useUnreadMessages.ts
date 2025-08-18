import { useState, useEffect } from 'react';
import { apiService } from '../services/api';

export const useUnreadMessages = () => {
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchUnreadCount = async () => {
    try {
      setLoading(true);
      const response = await apiService.getUnreadMessageCount();
      setUnreadCount(response.count || 0);
    } catch (error) {
      console.error('Failed to fetch unread message count:', error);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    
    // 设置定时器，每30秒刷新一次未读消息数量
    const interval = setInterval(fetchUnreadCount, 30000);
    
    return () => clearInterval(interval);
  }, []);

  return {
    unreadCount,
    loading,
    refreshUnreadCount: fetchUnreadCount
  };
};
