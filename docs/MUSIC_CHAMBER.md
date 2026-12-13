# Hudební komnata

V citadele otevři **Hudební komnatu**. Playlist zahrnuje syntetické motivy FORGE, nainstalované nahrávky a vlastní importy. Vybraná skladba má autora, délku, kategorii, licenci a přiřazené lokace. Hudební ukázka trvá nejvýše 15 sekund a respektuje ztlumení, hlasitost a režim soustředění. Spuštění ukázky pozastaví hlavní přehrávač a zavření knihovny ukázku ihned ukončí.

V části **Přehrávání a lokace** můžeš omezit listování na oblíbené, změnit skladbu pro konkrétní lokaci nebo dát v adaptivním režimu přednost níže uvedeným nahrávkám. Výslovné přiřazení má přednost. Stávající vlastní volba pro Rockstar se převede na přiřazení ke stejné aréně. Vlastní skladby zůstávají v IndexedDB konkrétního účtu a prohlížeče. Přenos nastavení mezi prohlížeči vyžaduje znovu importovat hudbu. Délku dodává lokální přehrávač. Autor, kategorie a licence vlastního souboru se zadávají ručně.

Příkaz `pnpm exec tsx scripts/install-soundtrack.ts` stáhne plné MP3 z oficiálního webu autora do `apps/web/public/soundtrack/`. Soubory jsou ignorované Gitem a existující soubor se nepřepisuje. Pro instalaci vybraných skladeb přidej za příkaz názvy souborů bez přípony. Web při běžném přehrávání používá jen místní soubory. V produkčním buildu skladby fungují, pokud byly nainstalovány před sestavením. [Použití Buckleyho produkční hudby](https://www.scottbuckley.com.au/library/using-this-music/)

## Licencovaný soundtrack

Každou skladbu složil Scott Buckley. Aplikace načítá původní plnou MP3 bez úprav a uvádí zdroj a licenci přímo v knihovně. Při dalším použití uveď název skladby, autora, odkaz na originál a licenci. [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

| Lokace | Skladba | Typ | Místní soubor | Zdroj |
| --- | --- | --- | --- | --- |
| Obsidiánová citadela | Ascension | Filmový orchestr | `ascension.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/ascension/) |
| Mystic Sanctuary | The Old Ones | Temný ambient | `the-old-ones.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/the-old-ones/) |
| Warrior | Monomyth – The Call | Orchestr a perkuse | `the-call.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/the-call/) |
| Arcane Workshop | Monomyth – The Vision | Ambient a smyčce | `the-vision.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/the-vision/) |
| Rockstar | Contagion | Temný rock | `contagion.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/contagion/) |
| Sovereign | Monomyth – The Rise | Epický orchestr | `the-rise.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/the-rise/) |
| Discipline | Hymn to the Dawn | Klidný ambient | `hymn-to-the-dawn.mp3` | [Stránka skladby](https://www.scottbuckley.com.au/library/hymn-to-the-dawn/) |

První sada pokrývá sedm lokací. Victory, Legendary a RED ALERT používají stávající syntetické efekty FORGE. Kvalitativní poslech nahrávek, případná hudba ASIRU pro Rockstar a případné nahrazení těchto tří efektů nahrávkami zůstávají otevřené.
