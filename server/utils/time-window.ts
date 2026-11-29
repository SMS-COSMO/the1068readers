import { db } from '../db';

/**
 * 判断给定时刻是否落在任一启用中的投稿开放时间内。
 * repeats 为真时只比较星期几与时分秒并忽略日期，周日归一为 7；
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
      const dhms = (d: Date) => ({
        d: d.getDay() === 0 ? 7 : d.getDay(),
        h: d.getHours(),
        m: d.getMinutes(),
        s: d.getSeconds(),
      });
      const date2num = (d: ReturnType<typeof dhms>) => d.d * 1000000 + d.h * 10000 + d.m * 100 + d.s;

      const start = dhms(time.startAt);
      const end = dhms(time.endAt);
      const current = dhms(t);

      if ((start.d < end.d && (current.d < start.d || end.d < current.d)) || (start.d > end.d && current.d < start.d))
        continue;
      if (start.d === end.d && (date2num(current) < date2num(start) || date2num(current) > date2num(end)))
        continue;
      if (current.d === start.d && date2num(current) < date2num(start))
        continue;
      if (current.d === end.d && date2num(current) > date2num(end))
        continue;
    }
    return true;
  }
  return false;
}
