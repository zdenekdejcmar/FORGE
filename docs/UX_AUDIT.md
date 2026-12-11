# UX audit · Obsidian UI

Výchozí checkpoint `obsidian-ui-baseline-2026-12-11` ukazuje na `9a054c2`. Strom byl čistý. Výchozí testy 43/43 prošly. Izolovaná vizuální sada pořídila 32 screenshotů se syntetickými účty při výchozím zoomu na pěti viewports. [Výchozí dashboard](../.tmp/obsidian-visual/before/1920x1080/dashboard.png) · [Výchozí mobilní arény](../.tmp/obsidian-visual/before/375x812/areny.png)

| Oblast | Výchozí pozorování |
| --- | --- |
| Orientace | Domů existovalo jako lokální odkaz Dashboard na některých stránkách. Aktuální sekce a hierarchie cest chyběly. Hledání a soukromí už fungovaly v globální liště. |
| Dashboard a šířka | CSS počítalo vnitřní odsazení na šířku 1260 px, i když má viewport 1920 px. Kontextový sloupec měl až 350 px. Hodnoty rekordů používaly 1,2 rem a barvu odkazu stejně jako jejich popisky. |
| Denní cesta | Check-in, mise, protivník a reflexe měly funkční dílčí cesty. Další krok se neodvozoval z uloženého dne a deník byl až v kronice. |
| Arény a soukromí | Šest funkčních deníků používalo na vstupu pouze textové karty s barevným okrajem. Mystic a Sovereign správně otevíraly soukromá data až na vyžádání. |
| Profil a odměny | Údaje postavy byly v hero a atributech dashboardu. Výbava fungovala, achievementy se zobrazovaly spolu s inventářem. |
| Questy a formuláře | Vytváření a dokončování questů fungovalo. Některé obrazovky kombinovaly anglické a české instrukce, panely s různým účelem vypadaly podobně. |
| Nastavení a integrace | Kampaň byla v rozbalovacím panelu dashboardu. Hearthstone vracel stav a cache. Pro YouTube, Instagram ani Discord nebyl nalezen provozní adaptér ani OAuth v dostupné historii. |
| Mobil a audio | Přehrávač se při navigaci zachoval. Spodní fixní audio lišta zabrala na 375 px dva řádky, mobilní navigace chyběla. |

## Nápravy a vizuální kontrola

- Sdílený sidebar a mobilní záložky značkují současnou sekci. Domů a značka FORGE vedou na dashboard. Drobečkové odkazy pomáhají v arénách a vrstvách statistik.
- Dashboard používá širší pracovní obsah a obrázek draka zůstává v hero. Rekordy dostaly výraznější hodnoty a vlastní dlouhodobý detail. Po vizuální kontrole byla upravena ořezová pozice draka a přidán skok na Dnešní cestu přímo z hero.
- Hero arén a atlas mají šest samostatných ilustrací. QA čeká na dekódování obrázků před full-page snímkem, protože mimo viewport Chromium odkládá lazy-loading.
- Připnuté horní ovládací prvky a kompaktní přehrávač zůstávají dostupné při scrollování. Mobilní audit zachycuje navigaci, nabídku Další a ovládání hlasitosti. Hlavní mobilní obrazovky prošly kontrolou šířky 375 px.
- Connected Realms, nové detaily postavy, statistik a achievementů mají vlastní trasy. Odvozené odměny bez evidovaného okamžiku odemčení mají stav a podmínku. Historické datum se zobrazuje u zaznamenaných událostí.
- Během ověřování se kontrolovaly barvy, zarovnání, velikosti tlačítek, čitelnost, návrat Domů a dostupnost akcí ve všech pěti viewports. Zbývá uživatelský poslech a ovládání na fyzickém telefonu, a obnovení YouTube integrace v samostatném sprintu.

[Výchozí přehled desktopu](../.tmp/obsidian-visual/before-1920x1080-overview.jpg) · [Nový přehled desktopu](../.tmp/obsidian-visual/after-1920x1080-overview.jpg) · [Výchozí mobil](../.tmp/obsidian-visual/before-375x812-overview.jpg) · [Nový mobil](../.tmp/obsidian-visual/after-375x812-overview.jpg)
