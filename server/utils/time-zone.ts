import { timeZone } from '~~/constants';

/**
 * 服务端的“当前时间”与日期分桶统一按北京时间算，不依赖进程所在时区。
 * 输出格式固定为 en-GB + h23，避免 am/pm 与 24 点歧义。
 */
const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const dateKeyFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

export interface TimeZoneClock {
  /** 星期几，周一为 1，周日为 7 */
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** 取某个时刻在北京时间的星期与时钟 */
export function getTimeZoneClock(date: Date): TimeZoneClock {
  const parts = clockFormatter.formatToParts(date);
  const read = (type: string) => Number(parts.find(part => part.type === type)?.value);
  const year = read('year');
  const month = read('month');
  const dayOfMonth = read('day');

  return {
    // 用 UTC 构造同一天再取星期，避免再受本机时区影响；周日归一为 7
    day: new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay() || 7,
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

/** 按北京时间把时刻归到某一天，用于后台按日统计的日期键 */
export function toTimeZoneDateKey(date: Date): string {
  return dateKeyFormatter.format(date);
}
