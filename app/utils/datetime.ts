import { timeZone } from '~~/constants';

/**
 * 客户端与服务端统一按北京时间展示与换算。
 * 所有格式化器都在 Intl 上固定 timeZone，不依赖设备或进程所在时区。
 */

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  /** 周一为 1，周日为 7 */
  weekday: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const pad = (value: number) => String(value).padStart(2, '0');

/** 取某个时刻在北京时间的年、月、日、星期与时分秒 */
export function getZonedParts(value: Date | number | string): ZonedParts {
  const date = value instanceof Date ? value : new Date(value);
  const parts = partsFormatter.formatToParts(date);
  const read = (type: string) => Number(parts.find(part => part.type === type)?.value);
  const year = read('year');
  const month = read('month');
  const day = read('day');

  return {
    year,
    month,
    day,
    // 用 UTC 构造同一天再取星期，避免再受本机时区影响；周日归一为 7
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7,
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

/** 2026/12/11 19:30:00 */
export function formatDateTime(value: Date | number | string): string {
  const p = getZonedParts(value);
  return `${p.year}/${p.month}/${p.day} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

/** 2026/12/11 */
export function formatDate(value: Date | number | string): string {
  const p = getZonedParts(value);
  return `${p.year}/${p.month}/${p.day}`;
}

/** 19:30 */
export function formatTime(value: Date | number | string): string {
  const p = getZonedParts(value);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** 把北京时间的墙上时间换算成真实时刻 */
function fromZonedWallTime(wall: Omit<ZonedParts, 'weekday'>): Date {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const p = getZonedParts(new Date(guess));
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess;
  return new Date(guess - offset);
}

/** 把某个时刻换成「本地字段等于北京时间」的 Date，供日期选择器显示 */
export function toPickerDate(value: Date | number | string): Date {
  const p = getZonedParts(value);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** 把日期选择器里选的本地时间当作北京时间，换回真实时刻 */
export function fromPickerDate(value: Date): Date {
  return fromZonedWallTime({
    year: value.getFullYear(),
    month: value.getMonth() + 1,
    day: value.getDate(),
    hour: value.getHours(),
    minute: value.getMinutes(),
    second: value.getSeconds(),
  });
}
