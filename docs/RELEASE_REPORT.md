# FORGE Immortal Realms · release report

11. prosince 2026 · lokální release `immortal-realms-2026-12-11`

## Výchozí stav a synchronizace

`main` začínal na `a80eeb258ef1b0ef77ea2912ba0fca0bf68cfa9b`, shodně s živou `origin/main`. Existoval funkční základ postav, arén, questů, check-inů, protivníků a XP ledgeru. Lokální strom obsahoval 25 změněných sledovaných souborů a rozpracovanou kampaň, Hearthstone adaptér, design i QA. Výchozí práce je v commitu `1e9e59b`. Dva ZIP archivy zůstaly lokálně. Výchozí build, typecheck a 39 testů s izolovanou QA prošly. Lint nejdřív zastavily uvozovky v Hearthstone modulech. Sprint je opravil spolu s chybějícím připojením izolované QA v CI.

GitHub API potvrdilo, že `zdenekdejcmar/FORGE` je veřejný, bez zapnutých GitHub Pages, domovské URL a záznamů deploymentu. Při závěrečné kontrole dál ukazoval na `a80eeb2`. Podmínka soukromého vzdáleného úložiště zůstává nesplněná. Lokální checkpointy nemají vzdálenou kopii. Samostatnou hostovanou webovou verzi se nepodařilo doložit. Webová aplikace v tomto repozitáři sdílí zdrojový kód s API a používá vlastní lokaci PostgreSQL podle nastavení. Git přenáší zdroj a dokumentaci. Zálohy PostgreSQL přenášejí data.

První kontrola osmi revizí hledala známé tokeny a cesty citlivých souborů. Porovnání s efektivními přihlašovacími hodnotami našlo shodu mezi osobním podpisovým klíčem JWT a veřejnou vývojovou šablonou. Lokální klíč byl nahrazen unikátním a ostatní položky prostředí byly ověřeny proti původnímu stavu. Následná kontrola 286 textových Git objektů našla nula shod s efektivním klíčem JWT a hodnotami osobního Blizzard klienta. Příští start vyžaduje nové přihlášení. PostgreSQL Compose publikuje port pouze na `127.0.0.1:5432`. Po restartu zůstal připojen stejný datový svazek a počáteční záznamy Asiru prošly kontrolou. Testovací účty vznikly v izolované QA databázi. Rozsah kontroly historie byl omezený na zvolené vzory, cesty a aktuální hodnoty.

## Funkce a stav

| Modul | Stav | Ověřený rozsah |
| --- | --- | --- |
| Secure Foundation | COMPLETE | Lokální checkpoint, kontrola stavu a zálohovaná PostgreSQL s izolovanou obnovou |
| GitHub synchronizace | BLOCKED | Nakonfigurovaný remote je veřejný |
| Postava, questy a XP | COMPLETE | Atomické připsání, level up, odkazy ze statistik na historii |
| Warrior rekordy | COMPLETE | 75 / 100 / 150 kg, total 325 kg, bez domyšlených dat. Detail, opravy, graf a událost achievementu při skutečném překonání |
| Soukromý Mystic tracker a milníky | COMPLETE | Přesný začátek, korekce, potvrzení resetu, soukromá historie a šest unikátních odznaků na účet |
| Denní check-in | COMPLETE | Požadované oblasti, denní mise, energie, soukromá reflexe, historie a uzavření dne |
| Mystic | COMPLETE | Sny, symboly, emoce, lucidita, meditace, reflexe a tracker |
| Warrior | COMPLETE | Tréninkové cviky, série, opakování, váhy, tělesná hmotnost, regenerace a grafy |
| Developer | COMPLETE | Kompetence, předpoklady Skill Tree, doložené výstupy, projekty, profesní cíle a freelance |
| Rockstar | COMPLETE | ASIRU, Rockstar Arc, videa, náměty, hudební projekty a ruční analytika s grafy podle období |
| Sovereign | COMPLETE | Soukromé příjmy, výdaje, rozpočty, rezervy, cíle a bydlení podle měn |
| Discipline | COMPLETE | Rutiny, spánek, hygiena, režim, pořádek, závazky a přístup k check-inům |
| Audio engine a hudba | COMPLETE | Pět původních hudebních profilů, efekty, import oprávněných souborů, playlist, hlasitosti, mute, focus a plynulá navigace |
| Hearthstone panel | COMPLETE | Zachovaná cache, diagnostika a funkční serverový dotaz v živé službě |
| Hearthstone audio adaptér | BLOCKED | Nepodařilo se doložit oficiální zdroj s oprávněním pro přehrávání ve FORGE |
| Férový protivník | COMPLETE | 1 HP, navázaný quest započítá jedno vítězství. Ruční potvrzení zůstává pro samostatnou akci |
| Inventář a herní odezva | COMPLETE | Odemčení, nasazení a uložení výbavy, karty achievementů, animace, přeskočení a reduced motion |
| Kronika a historie XP | COMPLETE | Dnešek, posledních sedm kalendářních dní a celá historie, kategorie a aréna questu |
| Vyhledávání a klávesnice | COMPLETE | Ctrl+K, rychlé akce, questy, arény, Warrior rekordy a názvy záznamů Developer a Rockstar |
| Privacy Mode a export | COMPLETE | Skryté soukromé panely, oddělené odpovědi, souhrnný AI Markdown a explicitní JSON export |
| Záloha a obnova | COMPLETE | Dva osobní PostgreSQL archivy, každý ověřený obnovou v odděleném kontejneru bez sítě |
| Sedmidenní uživatelský playtest | NOT STARTED | Doporučený scénář je uveden níže |
| Nasazená samostatná webová verze | NOT STARTED | Ve zdrojích a metadatech GitHub nebyla potvrzena |

## PostgreSQL a obnova

- `003-living-character` přidala `warrior_performances`, `warrior_records`, `mystic_periods` a `mystic_milestones`.
- `004-realms` přidala validovaný deník `realm_entries`.
- `005-equipment` přidala `character_equipment`. Kandidáty ověřila aplikace nad prázdnou QA databází i aditivními aktualizacemi. Osobní migrace proběhly po výchozí záloze.
- Základní hodnoty byly vloženy jen do místního osobního profilu Asiru. Podobně pojmenovaný testovací účet se lišil přesným názvem a používal testovací e-mailovou doménu. Hodnoty se vkládají bez historických dat a bez odměny. Historické odměny zůstávají zapsané v ledgeru.
- Výchozí archiv `%LOCALAPPDATA%\FORGE\Backups\forge-phase00-4b295890a4b7.dump`, SHA-256 `7A7BF7A405F18AFBF5C53B83F8EF1AED0592972A7A4E26CA42076DF9541CE59B`.
- Release archiv `%LOCALAPPDATA%\FORGE\Backups\forge-88e2041d1178.dump`, SHA-256 `9630436C2A0E466D0C85B104EA31B99C2EC2DE470DD3AC61919FAFB10FDAD8A9`.

Nový archiv vytvoří `powershell -NoProfile -File scripts/backup-postgres.ps1`. Zahrnuje PostgreSQL data a ověřuje návrat obnovou do samostatného kontejneru bez sítě. Pro ruční obnovu připrav novou PostgreSQL 16 databázi a spusť `pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d <izolovana_databaze> <archiv>`. Pro ověření nastav nové připojení v oddělené instanci aplikace. Osobní připojení přepínej až po kontrole schématu a záznamů. Importované hudební soubory mají vlastní lokální knihovnu prohlížeče. Podrobnosti jsou v [README.md](../README.md) a [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md).

## Ověření a screenshoty

Build, lint, typecheck, 43 unit a integračních testů a sedm scénářů Playwright Chromium prošly nad izolovanou databází. Testy pokryly obnovu relace, desktop a mobilní dashboard, idempotenci XP a milníků, persistenci po restartu API a PostgreSQL, oddělení účtů a soukromých odpovědí, audio import, mute, focus, reduced motion, nasazení výbavy a ruční export bez soukromých hodnot.

- [Dashboard 1440 px](../test-results/forge-flow-Obsidian-Dragon-74357-and-daily-mission-at-1440px-chromium/dashboard.png)
- [Dashboard 375 px](../test-results/forge-flow-Obsidian-Dragon-e0460--and-daily-mission-at-375px-chromium/dashboard.png)
- [Dashboard se syntetickými rekordy](../test-results/living-character-Warrior-r-130a7-rvive-navigation-and-reload-chromium/dashboard-records.png)
- [Warrior detail a historie](../test-results/living-character-Warrior-r-130a7-rvive-navigation-and-reload-chromium/warrior.png)
- [Kronika s filtrem a Privacy Mode](../test-results/chronicle-chronicle-Ctrl-K-Privacy-Mode-and-manual-export-chromium/chronicle.png)
- [Kronika 375 px](../test-results/chronicle-chronicle-Ctrl-K-Privacy-Mode-and-manual-export-chromium/chronicle-mobile.png)

Screenshoty zachycují lokální QA účty. QA dashboard ověřuje fallback při nedostupné sezonní ilustraci. Samostatné volání existujícího Blizzard adaptéru s osobní konfigurací vrátilo `source=blizzard` a `status=fresh`.

## Audio a známé hranice

Hudba a efekty pocházejí z originálního kódu FORGE. Oprávnění k souborům z lokálního importu spravuje uživatel. Blizzard oznámil API karet. Oprávnění pro přehrávání hudby v samostatné aplikaci nebylo doloženo. [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md), [podmínky Blizzard Developer API](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use), [Blizzard Video Policy](https://www.blizzard.com/en-gb/legal/687de033-8e0a-4d0f-beda-b48712cb387f/blizzard-video-policy).

Desktop a mobilní rozvržení byly ověřeny v Chromium. Fyzický telefon, Safari a subjektivní poslech zůstávají součástí osobního playtestu. Data o YouTube a financích se zapisují ručně. Záznamy metrik YouTube se v grafu seskupují podle zadaného názvu videa. Privacy Mode je ovládání zobrazení ve FORGE. Soukromý JSON archiv obsahuje skutečná data účtu a patří do chráněného lokálního úložiště. Přenos hudební knihovny mezi prohlížeči vyžaduje dostupné vlastní audio soubory.

## Spuštění a checkpointy

V kořeni ForgeWoW spusť:

```powershell
pnpm.cmd install --frozen-lockfile
docker compose up -d --wait postgres
pnpm.cmd run doctor
pnpm.cmd dev
```

Web otevři na `http://localhost:5173`, API běží na portu 3001. Na tomto počítači je osobní schéma aktuální. Pro prázdnou databázi spusť po ověření cíle `pnpm.cmd db:migrate` před `doctor`. Podrobnosti ke starším instalacím a QA jsou v [README.md](../README.md).

| Checkpoint | Git |
| --- | --- |
| Výchozí stav vzdálené větve | `a80eeb2` |
| Výchozí lokální práce | `1e9e59b` |
| Living Character | `a622ff2` |
| Living Realms | `b77833f` |
| Immersive Experience | `71222af` |
| Chronicle & Intelligence | `7ea8db1` |
| Finální lokální release | `immortal-realms-2026-12-11` |

## Sedmidenní playtest

1. Přihlas se jako Asiru. Ověř postavu, dnešní misi a 325 kg na dashboardu.
2. Dokonči skutečný quest navázaný na protivníka. Po obnovení ověř jedno připsání za quest, případnou odměnu protivníka a 0 HP.
3. Ulož běžný check-in a vyzkoušej jeho soukromou část. Mystic otevři podle potřeby. Rozhodni, jestli znáš přesný začátek, před jeho zadáním.
4. Zapiš skutečný výstup v jedné aréně. Porovnej historii a graf v různých obdobích. Testovací silové rekordy zadávej v QA.
5. Vyzkoušej dva hudební profily, změnu stránky, mute a focus. Ověř ovládání na telefonu.
6. Vyhledej quest přes Ctrl+K. Stáhni týdenní Markdown, zkontroluj jeho obsah a ověř, že Privacy Mode zavře soukromé panely.
7. Vytvoř lokální archiv s ověřením obnovy. Projdi tření při každodenních akcích, případné chyby a aktuální výsledky.

Přenosný podklad pro webové vlákno FORGE App je v [AI_HANDOFF.md](AI_HANDOFF.md).

## Rejstřík změněných souborů

Změny proti výchozí větvi `a80eeb2`. A přidáno, M upraveno, D odstraněno, R přejmenováno.

```text
M	.github/workflows/ci.yml
M	.gitignore
A	AGENTS.md
A	CHANGELOG.md
M	README.md
M	apps/api/src/app.ts
A	apps/api/src/config/env.test.ts
M	apps/api/src/config/env.ts
A	apps/api/src/modules/campaign/day.ts
A	apps/api/src/modules/campaign/routes.ts
M	apps/api/src/modules/character/routes.ts
A	apps/api/src/modules/chronicle/export.ts
A	apps/api/src/modules/chronicle/routes.ts
M	apps/api/src/modules/daily/routes.ts
A	apps/api/src/modules/fairEnemies/rewards.ts
M	apps/api/src/modules/fairEnemies/routes.ts
A	apps/api/src/modules/hearthstone/card.test.ts
A	apps/api/src/modules/hearthstone/card.ts
A	apps/api/src/modules/hearthstone/routes.ts
A	apps/api/src/modules/integration/campaign.integration.test.ts
A	apps/api/src/modules/integration/chronicle.integration.test.ts
A	apps/api/src/modules/integration/living-character.integration.test.ts
A	apps/api/src/modules/integration/realms.integration.test.ts
M	apps/api/src/modules/journal/routes.ts
A	apps/api/src/modules/mystic/routes.ts
M	apps/api/src/modules/quests/routes.ts
A	apps/api/src/modules/realms/routes.ts
A	apps/api/src/modules/warrior/routes.ts
M	apps/api/src/plugins/db.ts
M	apps/api/src/shared/http/error-handler.ts
A	apps/web/public/art/obsidian-dragon.jpg
M	apps/web/src/App.tsx
A	apps/web/src/features/audio/ForgeAudio.tsx
A	apps/web/src/features/audio/audio.css
A	apps/web/src/features/audio/library.ts
A	apps/web/src/features/audio/synthesis.ts
M	apps/web/src/features/auth/AuthContext.tsx
M	apps/web/src/features/auth/RegisterPage.tsx
M	apps/web/src/features/character/ArenasPage.tsx
A	apps/web/src/features/character/CampaignSettingsForm.tsx
M	apps/web/src/features/character/CreateFairEnemy.tsx
M	apps/web/src/features/character/DailyCheckin.tsx
M	apps/web/src/features/character/DashboardPage.tsx
A	apps/web/src/features/character/black-empire.css
A	apps/web/src/features/character/checkin-labels.ts
A	apps/web/src/features/hearthstone/SeasonPanel.test.tsx
A	apps/web/src/features/hearthstone/SeasonPanel.tsx
A	apps/web/src/features/hearthstone/season.test.ts
A	apps/web/src/features/hearthstone/season.ts
A	apps/web/src/features/journal/ChroniclePage.tsx
A	apps/web/src/features/journal/ForgeTools.tsx
D	apps/web/src/features/journal/JournalPage.tsx
A	apps/web/src/features/journal/PrivateJournal.tsx
A	apps/web/src/features/journal/chronicle.css
A	apps/web/src/features/living/CheckinHistory.tsx
A	apps/web/src/features/living/InventoryPage.tsx
A	apps/web/src/features/living/MysticTracker.tsx
A	apps/web/src/features/living/RealmPage.tsx
A	apps/web/src/features/living/RealmStats.tsx
A	apps/web/src/features/living/WarriorPage.tsx
A	apps/web/src/features/living/living.css
M	apps/web/src/features/quests/QuestsPage.tsx
A	apps/web/src/features/quests/useQuestCompletion.ts
M	apps/web/src/lib/api.ts
M	apps/web/src/main.tsx
M	apps/web/tsconfig.json
M	apps/web/vite.config.ts
M	docker-compose.yml
A	docs/AI_HANDOFF.md
A	docs/AUDIO_SYSTEM.md
A	docs/DESIGN_SYSTEM.md
A	docs/PRODUCT_VISION.md
A	docs/PROJECT_STATE.md
A	docs/ROADMAP.md
A	e2e/character-recovery.spec.ts
A	e2e/chronicle.spec.ts
M	e2e/forge-flow.spec.ts
A	e2e/immersive.spec.ts
A	e2e/living-character.spec.ts
M	e2e/sprint02.spec.ts
M	package.json
M	packages/db/package.json
A	packages/db/src/doctor.ts
A	packages/db/src/environment.ts
M	packages/db/src/migrate.ts
A	packages/db/src/migrations/002-campaign.ts
A	packages/db/src/migrations/003-living-character.ts
A	packages/db/src/migrations/004-realms.ts
M	packages/db/src/schema.ts
M	packages/db/src/seed.ts
A	packages/domain/src/campaign.test.ts
A	packages/domain/src/campaign.ts
A	packages/domain/src/chronicle.ts
M	packages/domain/src/index.ts
A	packages/domain/src/living-character.ts
A	packages/domain/src/realms.ts
A	packages/validation/src/hearthstone.ts
M	packages/validation/src/index.ts
M	playwright.config.ts
A	scripts/backup-postgres.ps1
A	scripts/qa-environment.ts
A	scripts/test.ts
A	apps/api/src/modules/character/equipment.ts
A	apps/web/src/features/living/useInventory.ts
A	docs/RELEASE_REPORT.md
A	packages/db/src/migrations/005-equipment.ts
A	packages/domain/src/equipment.ts
```
