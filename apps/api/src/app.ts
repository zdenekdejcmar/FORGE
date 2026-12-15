import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config } from './config/env.js';
import campaignRoutes from './modules/campaign/routes.js';
import projectRoutes from './modules/campaign/projects.js';
import hearthstoneRoutes from './modules/hearthstone/routes.js';
import connectedRealmRoutes, { type ConnectedRealmOptions } from './modules/connected-realms/routes.js';
import huntRoutes from './modules/hunt/routes.js';
import encounterRoutes from './modules/hunt/encounters.js';
import weeklyRaidRoutes from './modules/hunt/weekly-raids.js';
import personalRoutes from './modules/hunt/personal-routes.js';
import wowRoutes from './modules/wow/routes.js';
import warriorRoutes from './modules/warrior/routes.js';
import treasuryRoutes from './modules/realms/treasury.js';
import mysticRoutes from './modules/mystic/routes.js';
import realmRoutes from './modules/realms/routes.js';
import talentRoutes from './modules/realms/talents.js';
import chronicleRoutes from './modules/chronicle/routes.js';
import exportRoutes from './modules/chronicle/export.js';
import equipmentRoutes from './modules/character/equipment.js';
import authPlugin from './plugins/auth.js';
import dbPlugin from './plugins/db.js';
import swaggerPlugin from './plugins/swagger.js';
import { setupErrorHandler } from './shared/http/error-handler.js';
import authRoutes from './modules/auth/routes.js';
import characterRoutes from './modules/character/routes.js';
import personalAchievementRoutes from './modules/character/achievements.js';
import eraRoutes from './modules/character/eras.js';
import arenaRoutes from './modules/arenas/routes.js';
import questRoutes from './modules/quests/routes.js';
import progressionRoutes from './modules/progression/routes.js';
import journalRoutes from './modules/journal/routes.js';
import attributeRoutes from './modules/attributes/routes.js';
import dailyRoutes from './modules/daily/routes.js';
import rebirthRoutes from './modules/rebirths/routes.js';
import fairRoutes from './modules/fairEnemies/routes.js';

export async function buildApp(connectedRealmOptions?: ConnectedRealmOptions) {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'production' ? {
      serializers: { req: (request) => ({ method: request.method, url: request.url?.split('?')[0] }) },
    } : false,
  });

  await app.register(cors, {
    origin: config.nodeEnv === 'production' ? config.webOrigins : true,
    credentials: true,
  });

  await app.register(dbPlugin);
  await app.register(authPlugin);
  await app.register(swaggerPlugin);

  app.register(authRoutes, { prefix: '/auth' });
  app.register(characterRoutes, { prefix: '/character' });
  app.register(eraRoutes, { prefix: '/character/eras' });
  app.register(equipmentRoutes, { prefix: '/inventory' });
  app.register(arenaRoutes, { prefix: '/arenas' });
  app.register(questRoutes, { prefix: '/quests' });
  app.register(progressionRoutes, { prefix: '/progress' });
  app.register(journalRoutes, { prefix: '/journal' });
  app.register(attributeRoutes, { prefix: '/attributes' });
  app.register(dailyRoutes, { prefix: '/daily' });
  app.register(rebirthRoutes, { prefix: '/rebirths' });
  app.register(fairRoutes, { prefix: '/fair-enemies' });

  app.register(hearthstoneRoutes, { prefix: '/hearthstone' });
  app.register(connectedRealmRoutes, { ...connectedRealmOptions, prefix: '/connected-realms' });
  app.register(huntRoutes, { prefix: '/private/hunt' });
  app.register(encounterRoutes, { prefix: '/private/encounters' });
  app.register(personalAchievementRoutes, { prefix: '/private/achievements' });
  app.register(weeklyRaidRoutes, { prefix: '/private/weekly-raids' });
  app.register(personalRoutes, { prefix: '/private/world' });
  app.register(wowRoutes, { prefix: '/wow' });

  app.register(campaignRoutes, { prefix: '/me' });
  app.register(projectRoutes, { prefix: '/private/campaigns' });
  app.register(warriorRoutes, { prefix: '/warrior' });
  app.register(treasuryRoutes, { prefix: '/private/treasury' });
  app.register(mysticRoutes, { prefix: '/private/mystic' });
  app.register(realmRoutes, { prefix: '/realms', private: false });
  app.register(realmRoutes, { prefix: '/private/realms', private: true });
  app.register(talentRoutes, { prefix: '/private/talents' });
  app.register(chronicleRoutes, { prefix: '/chronicle' });
  app.register(exportRoutes, { prefix: '/chronicle', private: false });
  app.register(exportRoutes, { prefix: '/private', private: true });

  setupErrorHandler(app);

  return app;
}
