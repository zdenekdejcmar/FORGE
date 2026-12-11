# Stav projektu

## The Living World

Asiru má po aditivní migraci 65 osobních šablon a mapování šesti arén. Ráno a večer lze uložit nezávisle. Soukromá historie zahrnuje Síň vítězství, bestiář a týdenní raid. Odměny zůstávají v dosavadní progresi.

Herní přehrávač umí změnu motivů mezi lokacemi. K postavě přibyly originální obrázky, kosmetické vrstvy a grafické odměny. Externí WoW katalog používá volitelný Battle.net klient. Sociální účty čekají na autorizaci. [Závěrečný report](RELEASE_REPORT.md)

## Obsidian UI · 11. 12. 2026

Lokální tag `obsidian-ui-2026-12-11` pokračuje z `9a054c2`. Implementace `2349b30` přidala navigační shell, informační architekturu, Dnešní cestu, originální art arén, profil, statistiky, trofeje a Connected Realms. Všechny klíčové funkce mají globální vstup nebo přímou akci v aréně. Typografie a navigace byly ověřeny v Chromium na pěti šířkách.

Databázové schéma se neměnilo. V osobním profilu Asiru je po ověřené záloze nastavena třída Gnostik. Samostatné uložení mise ponechává stávající veřejné i soukromé hodnoty denního záznamu. Odpovědi vyhledávání a souhrnů využívají dosavadní povolené projekce.

Blizzard je provozní integrace. YouTube OAuth nebyl v dostupném projektu dohledán, Instagram a Discord mají plánované informační karty. GitHub zůstal veřejný a release je lokální. Přesná QA, stav modulů a rozměry screenshotů jsou v [release reportu](RELEASE_REPORT.md).

## Archiv · Immortal Realms

Stav k 11. 12. 2026. Modulární monolit tvoří React/Vite, Fastify a PostgreSQL/Drizzle. `origin/main` byl ověřen na `a80eeb258ef1b0ef77ea2912ba0fca0bf68cfa9b`. GitHub API potvrdilo veřejnou viditelnost a vypnuté GitHub Pages. Lokální výchozí checkpoint je `1e9e59b`. Samostatné hostování nebylo v konfiguraci projektu ani metadatech GitHub potvrzeno.

| Modul | Stav |
| --- | --- |
| Přihlášení, postava, questy, XP ledger, nastavování kampaně | COMPLETE |
| Warrior rekordy, historie, grafy a achievementy | COMPLETE |
| Mystic tracker a šest soukromých milníků | COMPLETE |
| Denní check-in, historie a uzavření dne | COMPLETE |
| Šest specializovaných arén | COMPLETE |
| Audio engine a přehrávač | COMPLETE |
| Férový protivník a odměny za quest | COMPLETE |
| Inventář, výbava a herní odezva | COMPLETE |
| Kronika a historie odměn | COMPLETE |
| Globální hledání, příkazy a export vlastních dat | COMPLETE |
| Privacy Mode a oddělené soukromé odpovědi | COMPLETE |
| Lokální záloha a izolovaný restore | COMPLETE |
| Soukromá vzdálená záloha | BLOCKED |

Před změnami prošel build, typecheck a 39 testů s izolovanou QA databází. Dvě pravidla pro uvozovky v Hearthstone modulech a chybějící QA proměnná v CI byly opraveny. Osm výchozích revizí prošlo kontrolou cest a vzorů běžných přístupových tokenů, AWS klíčů a privátních klíčů bez shod. Kontrola nepokrývá libovolný tajný text nebo osobní obsah. Vývojové ZIP archivy zůstaly lokálně mimo checkpoint.

Osobní záloha před migrací vznikla jako `forge-phase00-4b295890a4b7.dump` v `%LOCALAPPDATA%\FORGE\Backups`. PostgreSQL 16 ji obnovil v kontejneru bez sítě a ověřil základní tabulky i kampaň.

Arény mají deníky a statistiky podle období. Počítají skladbu tréninku z jednotlivých cviků, doklady dovedností ze zapsaných výstupů a grafy Rockstar z ručně spárovaných názvů videí. Deníky Mystic a Sovereign vyžadují otevření. Silové záznamy Asiru byly vloženy do jediného potvrzeného osobního profilu bez dat dosažení.

Propojený protivník má jeden HP a prohraje po zápisu skutečného dokončení questu. Samostatnou konkrétní akci lze potvrdit ručně. Odměna protivníka a dokončeného questu se zapisují společně. Inventář ukazuje odemčené odměny a sbírku rekordových achievementů. Nasazený titul, emblém nebo rámeček se uloží k účtu a zobrazí na dashboardu.

Kronika používá časové pásmo kampaně. Týdenní přehled pokrývá sedm kalendářních dní včetně dneška. Vyhledávání pokrývá navigaci, questy, uživatelské arény, Warrior rekordy a názvy záznamů Developer a Rockstar. Soukromý deník, tracker a podrobnosti check-inů mají samostatná rozhraní s `Cache-Control: no-store`. Privacy Mode je volba prohlížeče podle účtu. GitHub API nevrátilo žádný záznam nasazení.
