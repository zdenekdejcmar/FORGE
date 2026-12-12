# FORGE App · handoff

## The Living World

Navazuje na `c4f26d5` a `the-living-world-baseline-2026-12-11`. Současné změny mají aditivní migraci `008-living-world`. Osobní katalog je svázaný s povoleným účtem, zachovává mapování arén a upravené šablony a vzniká explicitním CLI.

Daily Hunt je v `apps/api/src/modules/hunt` a `apps/web/src/features/hunt`. Stav kreatur je oddělený od zdroje obrázku. Odměnu za dokončení questu vlastní existující questová transakce. RED ALERT nemá API pro citlivý text. Audio na úrovni účtu zachovává přehrávač při výměně route. Výchozí vizuál a kosmetické vrstvy jsou v modulu living, nepovinné WoW dotazy v `apps/api/src/modules/wow`. [Daily Hunt](DAILY_HUNT.md), [asset manifest](ASSET_LICENSES.md), [QA a předání](RELEASE_REPORT.md)

## Dragon Ascension

Výchozí checkpoint `dragon-ascension-baseline-2026-12-11` ukazuje na `eeb3a3b`. Commit `6122a63` opravuje proklik při stejné kotvě a přidává viditelný soukromý Mystic. Pracuj s aditivními migracemi `006-ascension-identity` a `007-connected-realms`. Osobní data zůstávají v PostgreSQL. Soukromé reflexe éry patří do výslovného načtení nebo úplného exportu. Při resetu Mystic zůstávají achievementy a XP ledger.

`apps/api/src/modules/connected-realms` obsahuje OAuth, adaptéry a uložené snímky pro `youtube` (EN), `youtube-cz`, Instagram a Discord. `apps/web/src/features/cinematic` spravuje lokální kosmetiku odděleně od herních API. Průvodce integracemi je v [Connected Realms](CONNECTED_REALMS.md). Spouštěj testy proti `FORGE_QA_DATABASE_URL`, pro screenshoty nastav `FORGE_VISUAL_STAGE=after` a `FORGE_VISUAL_DIR=.tmp/cinematic-soul-visual`. Rozsah ověření, stav služeb a záloh obsahuje [release report](RELEASE_REPORT.md).

## Archiv · Obsidian UI

Lokální tag `obsidian-ui-2026-12-11` má výchozí checkpoint `9a054c2` a implementaci redesignu v `2349b30`. Sdílený frontendový shell je v `apps/web/src/features/shell`. Navigaci a rychlé akce upravuj v `navigation.ts`, vizuální tokeny v `obsidian.css`. Originální ilustrace arén leží v `apps/web/public/art`. [UX audit](UX_AUDIT.md), [design system](DESIGN_SYSTEM.md)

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
