import { Router } from 'express';
import { ScheduleTitleSchema, WatchPlanQuerySchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { WatchPlanService } from './watch-plan.service.ts';

export function watchPlanRouter(watchPlan: WatchPlanService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { months } = validate(WatchPlanQuerySchema, req.query);
    res.json(await watchPlan.plan(currentUserId(req), months));
  });

  router.put('/items', async (req, res) => {
    const input = validate(ScheduleTitleSchema, req.body);
    res.json(await watchPlan.schedule(currentUserId(req), input));
  });

  router.post('/auto-place', async (req, res) => {
    const { months } = validate(WatchPlanQuerySchema, req.query);
    res.json(await watchPlan.autoPlace(currentUserId(req), months));
  });

  return router;
}
