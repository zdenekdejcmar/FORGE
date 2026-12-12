# FORGE

**Living Kingdom** rozšiřuje Daily Hunt, postavu, audio a kroniku. Na existující instalaci Cinematic Soul po ověření databáze a záloze spusť `pnpm db:migrate --living-kingdom-only`. [Release report](docs/LIVING_KINGDOM_RELEASE.md)

**Cinematic Soul** je dostupný v **Nastavení → Cinematic Experience**. Filmařský preset je volitelný. Integrace podporují samostatné sloty YouTube EN a CZ. [Rozsah checkpointu](docs/RELEASE_REPORT.md), [návod k autorizaci](docs/CONNECTED_REALMS.md)

> Turn real-world goals into quests, skills and measurable character progression.

FORGE is a personal progression RPG built around the loop: real-world action -> quest completion -> XP transaction -> arena progression -> character progression.

## Product concept

Obsidian UI zpřístupňuje herní smyčku přes Domů, Dnešní cestu a výrazné grafické arény. Postava, Výbava, Achievementy, Statistiky, Kronika a Integrace mají vlastní vstup v navigaci.

Dnešní cesta odvozuje další akci z uloženého check-inu, mise, dokončených questů a deníku. Ctrl+K propojuje navigaci s hledáním v dostupných záznamech. Nastavení otevírá průvodce a souhlas se sezonní výzdobou. Na mobilu se ostatní sekce otevírají přes **Další**. Release a screenshoty jsou v [RELEASE_REPORT.md](docs/RELEASE_REPORT.md).

## Stack

- React + Vite + TypeScript
- Fastify + TypeScript
- PostgreSQL + Drizzle ORM
- pnpm workspaces
- Vitest + Testing Library

## Repository structure

- apps/web: React frontend
- apps/api: Fastify backend
- packages/domain: framework-independent domain logic
- packages/db: migration and seed tooling
- packages/validation: Zod schemas
- docs: ADRs and architecture notes

## Osobní lokální start

### The Living World

Z existující instalace Dragon Ascension použij ověřenou zálohu a spusť `pnpm db:migrate --living-world-only`. Osobní katalog inicializuje pouze vlastník ověřené databáze příkazem `pnpm --dir packages/db db:personal-world --apply-asiru`. Čistá instalace použije `pnpm db:migrate` a vlastní profil. Po migraci spusť `pnpm run doctor`, restartuj `pnpm dev` a otevři `http://localhost:5173`. Z Domů otevřeš Daily Hunt a z Arén osobní šablony. Přehrávač mění motiv podle lokace po zahájení přehrávání. [Daily Hunt](docs/DAILY_HUNT.md), [audio](docs/AUDIO_SYSTEM.md), [RED ALERT](docs/RED_ALERT.md)

V kořeni ForgeWoW použij existující osobní `.env`. Při první instalaci vytvoř soubor z `.env.example` a nastav unikátní podpisový klíč `JWT_SECRET` vygenerovaný například příkazem `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. API i databázové příkazy čtou podle priority prostředí procesu, `apps/api/.env` a kořenový `.env`. Osobní Blizzard klient patří do ignorovaného souboru v `apps/api`.

```powershell
pnpm install
docker compose up -d postgres
pnpm run doctor
pnpm dev
```

Otevři `http://localhost:5173`. Port API je standardně 3001. Pokud ho změníš přes `PORT`, nastav odpovídající veřejnou `VITE_API_BASE_URL` v `apps/web/.env` nebo v prostředí spouštění webu. Pokud doctor ohlásí chybějící schéma, řiď se doporučeným migračním příkazem až po ověření vybrané databáze. Pro již existující schéma postav použij `pnpm db:migrate --campaign-only`. `pnpm db:seed` patří do oddělené vývojové databáze.

Po změně podpisového klíče vyžaduje stará neplatná relace běžné opětovné přihlášení.

### Dragon Ascension

Pro aktualizaci funkční instalace Obsidian UI spusť po ověřené záloze `pnpm db:migrate --ascension-identity-only` a `pnpm db:migrate --connected-realms-only` a obnov procesy `pnpm dev`. Nová databáze používá všechny migrace přes `pnpm db:migrate`. Přípravu oprávnění jednotlivých služeb popisuje [Connected Realms](docs/CONNECTED_REALMS.md).

## Immortal Realms

Po ověření osobní databáze a vytvoření zálohy spusť chybějící aditivní migrace v pořadí `pnpm db:migrate --living-character-only`, `pnpm db:migrate --realms-only`, `pnpm db:migrate --equipment-only`. Pro prázdnou databázi použij `pnpm db:migrate`. Dashboard zpřístupňuje silové rekordy, soukromý Mystic tracker, historii check-inů a šest specializovaných arén. Mystic používá přesné okamžiky a milník počítá po uplynutí příslušného počtu 24hodinových dnů. Oprava dříve zapsaného silového výkonu aktualizuje aktuální maximum a zachová udělené achievementy jako záznamy minulých událostí.

## Záloha PostgreSQL a obnova

Pro lokální Compose databázi `forge` spusť z kořene `powershell -NoProfile -File scripts/backup-postgres.ps1`. Skript uloží archiv do uživatelského adresáře `%LOCALAPPDATA%\FORGE\Backups`, obnoví jej do nového kontejneru bez sítě a vypíše SHA-256. Pro PostgreSQL mimo Compose použij `pg_dump -Fc -f` s ověřeným osobním připojením.

Pro ruční obnovu si připrav nový prázdný PostgreSQL 16, oddělený od aktivní databáze. Do něj importuj archiv pomocí `pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d <izolovana_databaze> <cesta_k_archivu>`. Použij přihlašovací údaje vlastníka nové databáze. Po ověření schématu a dat přesměruj izolovanou instanci FORGE na tuto databázi a proveď playtest před případným přepnutím. Archiv obsahuje osobní data a hashe přihlášení. Uchovávej jej v soukromém lokálním umístění s omezeným přístupem.

Přehled současných funkcí je v [PROJECT_STATE.md](docs/PROJECT_STATE.md), předání práce v [AI_HANDOFF.md](docs/AI_HANDOFF.md).

Přihlášený přehrávač zůstává dostupný při navigaci. Pod názvem skladby najdeš playlist, import, hlasitosti a režim soustředění. Ovládání a původ hudby jsou v [AUDIO_SYSTEM.md](docs/AUDIO_SYSTEM.md).

Kronika propojuje dokončení questů, ledger XP, rekordy, protivníky a uzavřené dny. Nabízí denní, sedmidenní a celkový přehled. Ctrl+K nebo tlačítko **Hledat** otevře navigaci a hledání questů, arén, silových rekordů a názvů záznamů Developer a Rockstar. **Režim soukromí** skryje otevřené soukromé panely a pozastaví přístup k úplnému exportu v aktuálním prohlížeči.

Z kroniky můžeš ručně stáhnout týdenní Markdown s počty a XP, běžný JSON export nebo výslovně potvrzený úplný export. Soukromé texty a tracker patří jen do úplného exportu. JSON slouží k přenosu čitelných dat. Při obnově celé databáze použij PostgreSQL archiv.

V inventáři vyber **Nasadit** u odemčeného titulu, rámečku nebo emblému. Volba se ukládá k účtu a zobrazí se na dashboardu.

## Oddělené QA

`pnpm test` a `pnpm exec playwright test` používají explicitní `FORGE_QA_DATABASE_URL` přidělenou izolované databázi, kterou předem migruj a pro scénář zrození vybav syntetickým seedem. QA procesy vynechají osobní soubory prostředí, mají syntetický podpisový klíč a nepoužívají Blizzard credentials. Playwright spouští vlastní web na 15173 a API na 13001.

## API docs

The API exposes Swagger at `/docs` when the server is running.

## Current scope

- Authentication and identity
- Character creation
- Arena lifecycle
- Quest creation and completion
- Idempotent XP rewards
- Journal entry flow
- Progression views and dashboard

## Obsidian Dragon

V dashboardu zvol **Nastavení kampaně** pro fázi, motiv, časové pásmo a oblíbené oblasti.

The authenticated `GET/PUT /me/life-phase` stores one settings record per account. The personal phase day counts calendar days in Europe/Prague. A checkpoint is a date for review. The daily and opponent endpoints use the saved check-in time zone for new requests. Existing day keys and rebirth history are preserved. **Rychlý check-in** can remember an existing quest, optional domain states, a subjective energy note, a private reflection and one archetype label. The optional opponent pairs a named obstacle with a concrete action. Saving settings, a check-in or an opponent earns zero XP. Quest completion and the existing day and opponent resolution rules keep their respective awards.

The additive campaign migration creates `campaign_settings` and adds optional columns to `daily_checkins` and `fair_enemies`. It changes no legacy records.

## Hearthstone Game Data and season

Set personal `BLIZZARD_CLIENT_ID` and `BLIZZARD_CLIENT_SECRET` in the ignored `apps/api/.env` file for the API dev process and restart it. Use a personal OAuth client from the [Battle.net Developer Portal](https://develop.battle.net/). The server exchanges them at `oauth.battle.net` and fetches card 131851 from the EU Game Data API using a Bearer header. A response with `source: "blizzard"` and `status: "fresh"` demonstrates a successful server fetch. A fallback or test fixture gives its own source and status.

`GET /hearthstone/featured-card` stays authenticated. Public card metadata and an approved HTTPS image URL are returned with the source, freshness, and fetch timestamp. The server shares concurrent refreshes. Successful data stays fresh for ten minutes and remains available as stale after failures. A built-in catalogue entry covers the period before a successful fetch. Valid upstream `Retry-After` seconds or HTTP dates gate subsequent requests, including during OAuth. Without a usable header the cooldown is one minute. OAuth tokens remain server-side and expire 30 seconds before the reported expiry for reuse. Card HTTP 401 clears the token. Logs include only the failed stage, reason and optional HTTP status.

Season dates were checked on 2026-12-10 against [Blizzard's patch 37.2 announcement](https://hearthstone.blizzard.com/en-us/news/24315645) and [full patch notes](https://hearthstone.blizzard.com/en-gb/news/24316976). The schedule uses Pacific calendar dates and expires timed events. Its artwork is credited and served from [Blizzard's expansion announcement](https://hearthstone.blizzard.com/en-gb/news/24297200). The dragon is an original generated illustration for FORGE. The official interactive API documentation was unavailable in the review environment. The implementation uses the existing verified route contract and documented HTTP behavior for [Retry-After](https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3) and [HTTP 429](https://www.rfc-editor.org/rfc/rfc6585#section-4).

## Roadmap

- ROCKSTAR: creative projects, a self-authored origin story and community feedback.
- WARRIOR: separate workout, record and recovery history.
- SOVEREIGN: private budgeting, career options and freelance work with distinct expected and received amounts.
- MYSTIC / SHADOW: voluntary reflection and a private Safety Alarm Point with explicit data controls before implementation.
- Golden Execution: manually accepted personal quests with clear, respectful actions.

## Non-goals

- social systems
- guilds or leaderboards
- AI recommendations
- admin panels
- file uploads

## License

License TBD.
