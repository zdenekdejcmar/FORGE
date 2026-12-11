import type { FastifyPluginAsync } from 'fastify';
import { config } from '../../config/env.js';
import { createHearthstoneAdapter } from './card.js';

const hearthstoneRoutes: FastifyPluginAsync = async (app) => {
  const featuredCard = createHearthstoneAdapter(
    config.blizzardClientId,
    config.blizzardClientSecret,
    fetch,
    (diagnostic) => app.log.warn({ ...diagnostic, integration: 'hearthstone' }, 'Hearthstone refresh unavailable'),
  );
  app.get('/featured-card', { preHandler: [app.authenticate] }, () => featuredCard());
  app.post('/refresh', { preHandler: [app.authenticate] }, () => featuredCard(true));
};

export default hearthstoneRoutes;
