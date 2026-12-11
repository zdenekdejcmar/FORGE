# FORGE App · handoff

FORGE App je osobní RPG v monorepu pnpm. React v `apps/web` volá Fastify API v `apps/api`; PostgreSQL schéma a aditivní migrace leží v `packages/db`. Doménové výpočty a definice jsou v `packages/domain`.

Začni v [PROJECT_STATE.md](PROJECT_STATE.md), [ROADMAP.md](ROADMAP.md) a [README.md](../README.md). Ověř nové skutečnosti přes kód a testy. XP přidává existující ledger. Warrior ukládá achievement současně s výkonem. Mystic ukládá milník jednou na účet a odměňuje ho soukromou kartou bez XP. Běžné denní API vylučuje soukromou reflexi a hodnotu soukromé disciplíny. Citlivé údaje nepatří do handoffu ani do obecné kroniky.

Repozitář `origin` je veřejný. Lokální checkpointy a zálohy vyžadují soukromý cíl před synchronizací. Soubory prostředí a uživatelská data zůstávají lokální.
