import { Hono } from 'hono/quick'
import type { ApiEnvironment } from './shared'
import { githubWebhookResponse } from '#/server/github/webhook-response'
import { giteaWebhookResponse } from '#/server/gitea/webhook-response'

const router = new Hono<ApiEnvironment>()

router.post('/api/webhook/github', (context) =>
  githubWebhookResponse(context.req.raw, context.env.getServices()),
)

router.post('/api/webhook/gitea', (context) =>
  giteaWebhookResponse(context.req.raw, context.env.getServices()),
)

export default router
