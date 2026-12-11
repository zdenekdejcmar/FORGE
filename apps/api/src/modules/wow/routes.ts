import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { forgeEnvironment } from '../../../../../packages/db/src/environment.js';
import { config } from '../../config/env.js';
import { createWowAdapter, gameKinds, profileKinds } from './adapter.js';

const wowRoutes: FastifyPluginAsync = async (app) => {
  const env = forgeEnvironment();
  const owner = env.FORGE_WOW_OWNER_EMAIL?.trim().toLowerCase();
  const region = env.FORGE_WOW_REGION === 'us' ? 'us' : 'eu';
  const realm = env.FORGE_WOW_REALM?.trim().toLowerCase();
  const name = env.FORGE_WOW_CHARACTER?.trim().toLowerCase();
  const enabled = !!(env.FORGE_WOW_ENABLED === '1' && owner && config.jwtSecret.length >= 24
    && config.blizzardClientId && config.blizzardClientSecret);
  const character = realm && /^[a-z0-9-]{1,60}$/.test(realm) && name && /^[\p{L}\p{M}-]{1,40}$/u.test(name)
    ? {realm,name} : undefined;
  const adapter = createWowAdapter(enabled ? {clientId:config.blizzardClientId!, clientSecret:config.blizzardClientSecret!,
    region, locale:region === 'us' ? 'en_US' : 'en_GB', character} : undefined);
  app.addHook('onRequest', async (_request,reply) => { reply.header('Cache-Control','no-store'); });
  app.addHook('preHandler',app.authenticate);
  const message = {state:'NOT_CONFIGURED', source:'blizzard-wow'};
  const refresh = z.object({refresh:z.enum(['1']).optional()});
  app.get('/',async (request) => ({ enabled:enabled && request.user!.email.toLowerCase() === owner, profileConfigured:!!character && request.user!.email.toLowerCase() === owner }));
  app.get('/game/:kind/:id',async (request) => {
    if (!enabled || request.user!.email.toLowerCase() !== owner) return message;
    const {kind,id} = z.object({kind:z.enum(gameKinds),id:z.coerce.number().int().positive().max(999999999)}).parse(request.params);
    return adapter.game(kind,id,refresh.parse(request.query).refresh === '1');
  });
  app.get('/profile/:kind',async (request) => {
    if (!enabled || request.user!.email.toLowerCase() !== owner) return message;
    const {kind} = z.object({kind:z.enum(profileKinds)}).parse(request.params);
    return adapter.profile(kind,refresh.parse(request.query).refresh === '1');
  });
};
export default wowRoutes;
