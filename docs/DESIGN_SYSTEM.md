# Obsidian UI

FORGE používá obsidiánové pozadí, vínové povrchy, fialové stíny a antické zlato pro navigační hierarchii, herní hodnoty a hlavní akce. Obrázek Obsidiánového draka zůstává motivem profilu. Šest lokálních ilustrací rozlišuje atmosféru arén.

## Typografie, plocha a kontrast

- Nadpisy a hlavní číselné hodnoty používají systémovou Georgii se serifovou náhradou. Běžný text má výchozích 16 px a systémový bezpatkový fallback s českými znaky. Názvy arén používají zavedené anglické názvy a české akce.
- Desktop má levý rail 232 px a pracovní prostor s horní lištou. Zúžený rail má 74 px. Kontext dashboardu se od šířky 1280 px řadí do jedné obsahové oblasti. Navigace se při šířce do 1000 px přesouvá dolů. Připnuté horní ovládání soukromí zůstává dostupné.
- Základní kontrast vypočtený z barevných tokenů dosáhl 14,43:1 pro text na povrchu, 9,10:1 pro sekundární text, 9,58:1 pro aktivní navigaci, 7,69:1 pro primární tlačítko a 15,98:1 pro pole. Krycí gradient odděluje text od obrazů. Úplná certifikace WCAG nebyla součástí ověření.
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
