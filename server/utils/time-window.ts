import type { TimeZoneClock } from './time-zone';
import { db } from '../db';
import { getTimeZoneClock } from './time-zone';

/**
 * 判断给定时刻是否落在任一启用中的投稿开放时间内。
 * repeats 为真时只比较星期几与时分秒并忽略日期，周日归一为 7；
 * 星期与时钟统一按北京时间（constants 的 timeZone）计算，不跟随服务器时区。
 * 任一窗口命中即视为开放。
 */
export async function fitsInTime(t: Date) {
  const list = await db.query.times.findMany({
    columns: {
      isActive: true,
      startAt: true,
      endAt: true,
      repeats: true,
    },
  });

  for (const time of list) {
    if (!time.isActive)
      continue;
    if (!time.repeats) {
      if (t < time.startAt || time.endAt < t)
        continue;
    } else {
      const date2num = (d: TimeZoneClock) => d.day * 1000000 + d.hour * 10000 + d.minute * 100 + d.second;

      const start = getTimeZoneClock(time.startAt);
      const end = getTimeZoneClock(time.endAt);
      const current = getTimeZoneClock(t);

      if ((start.day < end.day && (current.day < start.day || end.day < current.day)) || (start.day > end.day && current.day < start.day))
        continue;
      if (start.day === end.day && (date2num(current) < date2num(start) || date2num(current) > date2num(end)))
        continue;
      if (current.day === start.day && date2num(current) < date2num(start))
        continue;
      if (current.day === end.day && date2num(current) > date2num(end))
        continue;
    }
    return true;
  }
  return false;
}
