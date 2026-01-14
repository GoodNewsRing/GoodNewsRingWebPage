/**
 * 格式化使用时长
 * @param milliseconds 毫秒数
 * @returns 格式化后的时长字符串
 */
export const formatUsageDuration = (milliseconds: number): string => {
  if (milliseconds < 0) return '0秒';
  
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    const remainingHours = hours % 24;
    if (remainingHours > 0) {
      return `${days}天${remainingHours}小时`;
    }
    return `${days}天`;
  }

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    if (remainingMinutes > 0) {
      return `${hours}小时${remainingMinutes}分钟`;
    }
    return `${hours}小时`;
  }

  if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    if (remainingSeconds > 0) {
      return `${minutes}分钟${remainingSeconds}秒`;
    }
    return `${minutes}分钟`;
  }

  return `${seconds}秒`;
};

/**
 * 格式化使用时长（简短版本）
 * @param milliseconds 毫秒数
 * @returns 格式化后的简短时长字符串
 */
export const formatUsageDurationShort = (milliseconds: number): string => {
  if (milliseconds < 0) return '0s';
  
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d`;
  }

  if (hours > 0) {
    return `${hours}h`;
  }

  if (minutes > 0) {
    return `${minutes}m`;
  }

  return `${seconds}s`;
};

/**
 * 格式化相对时间
 * @param dateString ISO 日期字符串
 * @returns 相对时间字符串
 */
export const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 30) {
    return date.toLocaleDateString();
  }

  if (days > 0) {
    return `${days}天前`;
  }

  if (hours > 0) {
    return `${hours}小时前`;
  }

  if (minutes > 0) {
    return `${minutes}分钟前`;
  }

  return '刚刚';
};

export default formatUsageDuration;
