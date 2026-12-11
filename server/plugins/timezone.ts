import process from 'node:process';
import { timeZone } from '~~/constants';

/**
 * 进程时区固定为北京时间。
 * 业务判断（开放时间的星期/时分、按日统计）本身走 server/utils/time-zone.ts 的显式时区，
 * 这里主要让日志里的本地时间、Date 的 getHours 等也统一成北京时间。
 */
export default defineNitroPlugin(() => {
  process.env.TZ = timeZone;
});
