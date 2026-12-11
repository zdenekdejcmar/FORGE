# FORGE App · handoff

## Obsidian UI

Aktuální lokální tag je `obsidian-ui-2026-12-11`. Výchozí checkpoint je `9a054c2` a implementace redesignu je v `2349b30`. Při navazování otevři [UX audit](UX_AUDIT.md), [design system](DESIGN_SYSTEM.md) a [release report](RELEASE_REPORT.md). Sdílený frontendový shell je v `apps/web/src/features/shell`. Navigaci a rychlé akce upravuj v `navigation.ts`, vizuální tokeny v `obsidian.css`. Nové originální ilustrace arén leží v `apps/web/public/art`.

Dnešní cesta skládá skutečný denní záznam, připnutý quest, dokončení questů, stav protivníka a datum deníku. Částečný zápis pouze `questId` do existujícího denního API ponechá veřejné a soukromé údaje. Soukromé deníky se načítají výslovným otevřením. Privacy Mode zavře otevřený tracker a soukromé panely, včetně při přechodu přes rychlé akce.

Connected Realms používá existující serverový Blizzard adaptér. Aktuální lokální zdroje, Git historie ani šablona konfigurace nedoložily obnovitelný YouTube OAuth. Instagram a Discord zůstávají plánované. Změny na vzdálený veřejný remote byly podmíněny soukromou viditelností a release zůstává místní.

Vizualizaci opakuje `e2e/obsidian-visual.spec.ts` s `FORGE_VISUAL_STAGE=after` a izolovanou QA databází. Pozice v navigaci, denní průchod a ochrana soukromí mají samostatné scénáře. Pro fyzický telefon a osobní workflow použij praktický playtest v release reportu.

## Archiv · Immortal Realms

FORGE App je osobní RPG v monorepu pnpm. React v `apps/web` volá Fastify API v `apps/api`; PostgreSQL schéma a aditivní migrace leží v `packages/db`. Doménové výpočty a definice jsou v `packages/domain`.

Začni v [PROJECT_STATE.md](PROJECT_STATE.md), [ROADMAP.md](ROADMAP.md) a [README.md](../README.md). Ověř nové skutečnosti přes kód a testy. XP přidává existující ledger. Warrior ukládá achievement současně s výkonem. Mystic ukládá milník jednou na účet a odměňuje ho soukromou kartou bez XP. Běžné denní API vylučuje soukromou reflexi a hodnotu soukromé disciplíny. Citlivé údaje nepatří do handoffu ani do obecné kroniky.

Repozitář `origin` je veřejný. Lokální checkpointy a zálohy vyžadují soukromý cíl před synchronizací. Soubory prostředí a uživatelská data zůstávají lokální.

Arény sdílejí validovaný model deníku a vlastní pole. Mystic a Sovereign mají výslovně otevíraná rozhraní. Kronika čte historii z existujících tabulek a povolených projekcí. Ctrl+K hledá questy, arény, silové rekordy a názvy vybraných záznamů Developer a Rockstar. Ruční Markdown přenáší jen souhrnné počty a XP. Úplný vlastnický JSON je samostatný potvrzený požadavek bez hesel, autentizačních tokenů a externích klíčů.

Odezva je v `features/audio`. Hudba je syntetizovaná v prohlížeči a hudební soubory uživatele jsou v IndexedDB. Při dokončení propojeného questu se XP, quest completion a protivník mění v jedné transakci. Ověř nové zdroje audia podle [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md).

Lokální release checkpoint je `immortal-realms-2026-12-11`. Výbava se odemyká z ledgeru nebo historie silových rekordů a její volba se ukládá v `character_equipment`. Při navazování otevři [RELEASE_REPORT.md](RELEASE_REPORT.md) a použij izolovanou QA databázi. Při revitalizaci osobního prostředí použij kroky z README a ověř místo zálohy s vlastníkem projektu.
