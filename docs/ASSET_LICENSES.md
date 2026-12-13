# Asset manifest

| Soubor nebo skupina | Původ | Použití |
| --- | --- | --- |
| `art/living-world/asiru-portrait.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Výchozí podobizna v hero, Postavě a Inventáři. |
| `art/living-world/dragon-wallpaper.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Domů, přihlášení a atmosférické pozadí Daily Hunt. |
| `art/living-world/moonrise.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Alternativní tapeta Síň za svitu měsíce, JPEG 193 kB. |
| `art/living-world/living-kingdom.jpg` | Originální krajina vytvořená vestavěným ImageGen | Celoobrazovková citadela v pozadí hlavních obrazovek, JPEG 366 kB. |
| `art/living-world/ascension-sidebar.jpg` | Originální obsidiánový sloup se zlaceným dračím reliéfem, vytvořený vestavěným ImageGen pro FORGE | Vertikální pozadí levé navigace, JPEG 158 kB. Autentizované panely používají nad obrazem kontrastní vrstvu. |
| `features/living/characterRig.ts` | Původní procedurální geometrie FORGE a animované kloubní skupiny. Three.js pod licencí MIT. | Komorní 3D postava, dráček, náhrdelník a štít. Bez převzatého herního modelu nebo osobní fotografie. |
| `art/living-world/kingdom-bestiary.jpg` | Originální atlas vytvořený vestavěným ImageGen | Šestnáct ručně přiřazených polí pro nové protivníky a společníky. |
| Mystic emblémy a vrstvy postavy | Originální SVG a CSS FORGE | Sedm kreslených pečetí, vrstva bronzového štítu, náhrdelník Strážce výhně a aura vybaveného titulu. |
| `art/living-world/creature-atlas.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Šest stabilních portrétů bestiáře v mřížce 3 × 2. |
| `art/living-world/equipment-atlas.jpg` | Originální kompozice FORGE vytvořená vestavěným ImageGen | Čtyři ilustrace předmětů a trofejí v mřížce 2 × 2. |
| `art/{mystic,warrior,developer,rockstar,sovereign,discipline}.jpg` | Originální ImageGen ilustrace Obsidian UI, viz Design System | Místní hero a tapety šesti arén. |
| `fonts/cormorant-garamond` | Google Fonts · SIL Open Font License 1.1 | Místní WOFF2 Latin a Latin Extended. Licenční text je přiložen. |
| Syntéza a rozhraní audio | Implementace FORGE | Hudební a vítězné motivy vznikají lokálně. |
| WoW a Hearthstone | Volitelná serverová integrace Battle.net | Reference na média z povoleného oficiálního hostitele a krátká mezipaměť metadat v paměti. |
| Vlastní avatar, banner a audio | Uživatel | Vlastní odkazy nebo místní audio import. Práva k použití zůstávají odpovědností vlastníka souboru. |

Nové generované obrázky jsou komprimované JPEG v [adresáři aplikace](../apps/web/public/art/living-world/). Atlas se načítá při vykreslení karty. Původní `obsidian-dragon.jpg` s nedoloženým původem je archivovaný ve výchozím Git checkpointu mimo aktuální veřejný balíček. Volitelná WoW galerie vykresluje schválené URL Battle.net pro předměty, achievementy a kreatury. Oblíbené položky ukládají identifikátory a případný veřejný zobrazovaný název. Kresby FORGE, profil postavy a původní bestiář zůstávají samostatné.

## Zadání generací

- **Portrét:** vertikální originální Asiru, celý gnostický učenec v obsidiánovém plášti od bot po kapuci, starozlaté rytiny, burgundská podšívka, fialové světlo v levé ruce, klidný výraz, vzdálená gotická síň, volný okraj po stranách.
- **Bestiář:** mřížka 3 × 2 s oddělenými portréty v pořadí mosazný golem, fialový stín, zelený sliz, modrý runový konstrukt, ledový elementál a originální rudě osvětlený obsidiánový drak.
- **Tapeta:** široká gotická architektura se zlatým ornamentem, tlumená levá strana pro text, vlastní obsidiánový drak a vínově fialová atmosféra v pravé třetině.
- **Výbava:** čtvercový atlas 2 × 2 se stříbrným ohnivým přívěskem, antickým rámem, bronzovým emblémem štítu a zlatým dračím medailonem. Každá položka je vystředěná.

- **Síň za svitu měsíce:** `Use case: stylized-concept. Original FORGE cinematic dark fantasy alternate wallpaper, glossy obsidian scriptorium at moonrise. 16:9 horizontal landscape, architectural gothic vaults and dark lacquered black stone, antique embossed bronze pillars, amethyst colored sky, silver moonlight shines through distant arch on far right, smoky plum shadows, faint warm lamps, dark simple negative space across left and middle for UI. Rather than any branded game aesthetic, physical oil-painted painterly atmosphere, lush dark tones, architectural composition. No text, numbers, UI or recognizable franchises.`
- **Living Kingdom:** `Use case: stylized-concept. Asset type: original full-screen 16:9 environmental illustration behind the FORGE personal fantasy application. An imposing medieval obsidian citadel, viewed from within an open ravine at dawn, enormous black basalt buttresses at the sides and winding fire-lit stone lanes descending through the foreground toward a distant citadel, subtle reflective mineral textures, towering golden clouds framing the skyline and volumetric mist winding around dark red peaks, bronze lanterns, dark evergreen silhouettes. Landscape, filigreed architectural silhouettes prominent at both wings, diagonal perspective visible across the entire frame on desktop and a distinct citadel silhouette in the center that survives a portrait crop. Detailed traditional dark fantasy environment concept painting, rich amber and charcoal, terracotta, smoky plum only in shadow, deeper tonal field behind future HUD text while preserving naturally bright visual details. No figures, letters, text, interface, logos, signatures, or recognizable franchise architecture. Full bleed.`
- **Atlas Living Kingdom:** šestnáct originálních temně laděných medailonů v mřížce 4 × 4, dvanáct protivníků a čtyři společníci. Mapování jednotlivých buněk je v `CreatureCard.tsx` a `CompanionPortrait.tsx`.

Generace použily vestavěný nástroj ImageGen a původní motivy FORGE. Podmínky externích zdrojů jsou uvedené u jejich licencí. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/), [Blizzard API Terms](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use)

Čistý provoz používá vypnuté `FORGE_WOW_ENABLED`, prázdné Blizzard credentials a vypnutou sezónní výzdobu v Nastavení. Řešení pro komerční edici může z distribuce vyřadit i konfigurační panely a volitelné adaptéry.
