# FORGE App · handoff

FORGE App je osobní RPG v monorepu pnpm. React v `apps/web` volá Fastify API v `apps/api`; PostgreSQL schéma a aditivní migrace leží v `packages/db`. Doménové výpočty a definice jsou v `packages/domain`.

Začni v [PROJECT_STATE.md](PROJECT_STATE.md), [ROADMAP.md](ROADMAP.md) a [README.md](../README.md). Ověř nové skutečnosti přes kód a testy. XP přidává existující ledger. Warrior ukládá achievement současně s výkonem. Mystic ukládá milník jednou na účet a odměňuje ho soukromou kartou bez XP. Běžné denní API vylučuje soukromou reflexi a hodnotu soukromé disciplíny. Citlivé údaje nepatří do handoffu ani do obecné kroniky.

Repozitář `origin` je veřejný. Lokální checkpointy a zálohy vyžadují soukromý cíl před synchronizací. Soubory prostředí a uživatelská data zůstávají lokální.

Arény sdílejí validovaný model deníku a vlastní pole. Mystic a Sovereign mají výslovně otevíraná rozhraní. Kronika čte historii z existujících tabulek a povolených projekcí. Ctrl+K hledá questy, arény, silové rekordy a názvy vybraných záznamů Developer a Rockstar. Ruční Markdown přenáší jen souhrnné počty a XP. Úplný vlastnický JSON je samostatný potvrzený požadavek bez hesel, autentizačních tokenů a externích klíčů.

Odezva je v `features/audio`. Hudba je syntetizovaná v prohlížeči a hudební soubory uživatele jsou v IndexedDB. Při dokončení propojeného questu se XP, quest completion a protivník mění v jedné transakci. Ověř nové zdroje audia podle [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md).

Lokální release checkpoint je `immortal-realms-2026-12-11`. Výbava se odemyká z ledgeru nebo historie silových rekordů a její volba se ukládá v `character_equipment`. Při navazování otevři [RELEASE_REPORT.md](RELEASE_REPORT.md) a použij izolovanou QA databázi. Při revitalizaci osobního prostředí použij kroky z README a ověř místo zálohy s vlastníkem projektu.
