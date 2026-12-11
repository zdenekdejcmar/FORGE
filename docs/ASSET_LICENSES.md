# Asset manifest

| Soubor nebo skupina | Původ | Použití |
| --- | --- | --- |
| `art/living-world/asiru-portrait.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Výchozí podobizna v hero, Postavě a Inventáři. |
| `art/living-world/dragon-wallpaper.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Domů, přihlášení a atmosférické pozadí Daily Hunt. |
| `art/living-world/creature-atlas.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Šest stabilních portrétů bestiáře v mřížce 3 × 2. |
| `art/living-world/equipment-atlas.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Čtyři ilustrace předmětů a trofejí v mřížce 2 × 2. |
| `art/{mystic,warrior,developer,rockstar,sovereign,discipline}.jpg` | Originální ImageGen ilustrace Obsidian UI, viz Design System | Místní hero a tapety šesti arén. |
| `fonts/cormorant-garamond` | Google Fonts · SIL Open Font License 1.1 | Místní WOFF2 Latin a Latin Extended. Licenční text je přiložen. |
| Syntéza a rozhraní audio | Implementace FORGE | Hudební a vítězné motivy vznikají lokálně. |
| WoW a Hearthstone | Volitelná serverová integrace Battle.net | Reference na média z povoleného oficiálního hostitele a krátká mezipaměť metadat v paměti. |
| Vlastní avatar, banner a audio | Uživatel | Vlastní odkazy nebo místní audio import. Práva k použití zůstávají odpovědností vlastníka souboru. |

Nové generované obrázky jsou komprimované JPEG v [adresáři aplikace](../apps/web/public/art/living-world/). Celkem zabírají přibližně 1,04 MB. Atlas se načítá až při vykreslení karty. Původní `obsidian-dragon.jpg` s nedoloženým původem je archivovaný ve výchozím Git checkpointu mimo aktuální veřejný balíček.

## Zadání generací

- **Portrét:** vertikální originální Asiru, celý gnostický učenec v obsidiánovém plášti od bot po kapuci, starozlaté rytiny, burgundská podšívka, fialové světlo v levé ruce, klidný výraz, vzdálená gotická síň, volný okraj po stranách.
- **Bestiář:** mřížka 3 × 2 s oddělenými portréty v pořadí mosazný golem, fialový stín, zelený sliz, modrý runový konstrukt, ledový elementál a originální rudě osvětlený obsidiánový drak.
- **Tapeta:** široká gotická architektura se zlatým ornamentem, tlumená levá strana pro text, vlastní obsidiánový drak a vínově fialová atmosféra v pravé třetině.
- **Výbava:** čtvercový atlas 2 × 2 se stříbrným ohnivým přívěskem, antickým rámem, bronzovým emblémem štítu a zlatým dračím medailonem. Každá položka je vystředěná.

Všechny čtyři generace použily vestavěný nástroj ImageGen a původní FORGE motivy bez přebírání herních postav, značek, písma a chráněných modelů. Před veřejnou distribucí posuď práva k použití podle konkrétního balíčku. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/), [Blizzard API Terms](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use)

Čistý provoz používá vypnuté `FORGE_WOW_ENABLED`, prázdné Blizzard credentials a vypnutou sezónní výzdobu v Nastavení. Řešení pro komerční edici může z distribuce vyřadit i konfigurační panely a volitelné adaptéry.
