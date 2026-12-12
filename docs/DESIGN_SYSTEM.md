# Golden Blade · Obsidian UI

## Cinematic Soul

Sdílené povrchy používají Ancient Gold, Blood Ruby, Mystic Amethyst, Royal Emerald, Arcane Sapphire, Obsidian Steel, Crimson Garnet a Molten Bronze. `cinematic.css` kombinuje gradient, broušený kov, osvětlenou hranu a lokální akcent. Rubín označuje RED ALERT. Osm materiálů sdílí světelnou geometrii a hranice panelů.

Nastavení nabízí ilustraci lokace, Síň za svitu měsíce a rytý obsidián. Day & Night přidává tón podle místního času. Filmařský preset je volitelný. Kompozice zůstávají čitelné i s vypnutou dekorací. SVG ornamenty a ambientní vrstva pozastavují pohyb mimo zorné pole, mimo aktivní záložku a při RED ALERT. Ovládání v aplikaci může pohyb omezit a respektuje také `prefers-reduced-motion`.

## The Living World

Lokace používají vlastní tapetu a místní barevný povrch. Čitelnost mezi panely chrání krycí gradient. Nastavení výrazu je v Rychlých akcích pod názvem **Pozadí lokací**. Nadpisy a hodnoty používají Golden Blade. Výchozí portrét je společný pro Domů, Postavu a Inventář. Rám a emblém jsou volitelné vrstvy kosmetiky.

Bestiář používá šest polí v jednom atlasu, předměty používají druhý atlas. Rarita má barevnou i textovou indikaci a obsah je ovladatelný bez pohybu. Symbol Mystic je volitelný lokální prvek. [Asset manifest](ASSET_LICENSES.md), [Character Viewer](CHARACTER_RENDERER.md)

FORGE používá obsidiánové pozadí, vínové povrchy, fialové stíny a antické zlato pro navigační hierarchii, herní hodnoty a hlavní akce. Obrázek Obsidiánového draka zůstává motivem profilu. Šest lokálních ilustrací rozlišuje atmosféru arén.

## Typografie, plocha a kontrast

- Nadpisy používají Cormorant Garamond (600–700) s Georgií jako náhradou. Latin a Latin Extended jsou dva místní WOFF2 soubory v `apps/web/public/fonts/cormorant-garamond` a pokrývají českou diakritiku. Licence SIL Open Font License 1.1 je ve stejném adresáři. Běžný text používá systémový bezpatkový řez a výchozích 16 px. [Cormorant Garamond v Google Fonts](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond), [OFL](../apps/web/public/fonts/cormorant-garamond/OFL.txt)
- Jemný vrstvený metalický gradient mají tlačítka a ukazatele postupu. Hero nadpis a velká čísla používají světlou zlatou výplň, trofeje zachovávají slovní označení rarity. Karta Mystic má fialový rámeček a textový stav odhalení. Arény používají vlastní barevnou linku nad původní ilustrací.
- Desktop má levý rail 232 px a pracovní prostor s horní lištou. Zúžený rail má 74 px. Kontext dashboardu se od šířky 1280 px řadí do jedné obsahové oblasti. Navigace se při šířce do 1000 px přesouvá dolů. Připnuté horní ovládání soukromí zůstává dostupné.
- Obsidian UI má pro základní plnou barvu běžného textu kontrast 14,43:1, pro sekundární 9,10:1, aktivní navigaci 9,58:1 a pole 15,98:1. Golden Blade používá nejtmavší krok primárního tlačítka přibližně `#b48a4d` po překryvu. Kontrast vůči popisku `#241710` zůstává nad 5:1. Krycí gradient odděluje text od ilustrací. Režim vynucených barev zobrazí nadpis a hodnoty plnou systémovou barvou.
- Focus má třípixelový obrys. Ovládací prvky v navigaci a přehrávači cílí na nejméně 44 px. Mobilní lišty zohledňují safe area. Přechody respektují `prefers-reduced-motion`.

## Komponenty a stavy

`features/shell/ui.tsx` poskytuje `ActionButton`, `ActionLink`, `SectionHeading`, `Meter` a vlastní SVG ikony. `AppShell` sdílí navigaci, popisky kompaktních ikon, drobečkovou navigaci a nativní dialogy rychlých akcí. Významové karty tvoří živé komponenty questů, rekordů, arén, trofejí a integrací. Formuláře ponechávají nativní ovládání. Tlačítka rozlišují hlavní akci, sekundární akci, čekání a nepřístupný stav. Barevné zvýraznění má textový ekvivalent nebo přístupný popisek.

## Originální ilustrace

Arény používají lokální soubory `apps/web/public/art/{mystic,warrior,developer,rockstar,sovereign,discipline}.jpg`. Obrázky vznikly vestavěným nástrojem ImageGen v samostatných generacích a byly zakódovány jako JPEG. Stávající `obsidian-dragon.jpg` zůstal ve své původní podobě.

Společná část promptu byla „Use case stylized-concept. Original premium dark fantasy environment illustration for FORGE RPG arena artwork. Scene: [scéna]. Wide landscape painting, focal point near center, rich realistic textures and cinematic lighting, strong accent colors, deeply shadowed corners, highly polished painterly game environment concept art. No lettering, no typography, no borders, no logos, no characters.“

| Soubor | Scéna |
| --- | --- |
| mystic.jpg | silver moon through ruined violet gothic sanctuary, soft lilac fog, moonlit reflective pool |
| warrior.jpg | dark steel medieval forge training hall, intense amber fire and red sparks, ancient heavy anvils |
| developer.jpg | gothic arcane workshop, luminous ice-blue rune machinery and a stone workbench, blue night |
| rockstar.jpg | black gothic concert stage, crimson spotlights and smoke, lone unbranded electric guitar silhouette |
| sovereign.jpg | emerald citadel, ornate antique gold treasury doors, green-lit gothic arches |
| discipline.jpg | obsidian monastery cloister, copper lanterns, dark polished stone, restrained warm light |
