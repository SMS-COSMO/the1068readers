import { router } from '../trpc';
import { contentRouter } from './content';
import { postRouter } from './post';
import { reviewRouter } from './review';
import { statsRouter } from './stats';
import { timeRouter } from './time';
import { userRouter } from './user';
import { blockWordsRouter } from './words';

export const appRouter = router({
  user: userRouter,
  post: postRouter,
  review: reviewRouter,
  content: contentRouter,
  time: timeRouter,
  stats: statsRouter,
  blockWords: blockWordsRouter,
});

export type AppRouter = typeof appRouter;
