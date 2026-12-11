# Daily Hunt

Z Domů nebo z Rychlých akcí otevři **Daily Hunt**. **Ranní plán** má hlavní a dvě vedlejší pozice. Vyber dostupný quest nebo aktivitu z osobního katalogu, zkus další návrh nebo napiš vlastní překážku. Ke každé zapsané pozici zadej ověřitelnou podmínku vítězství. Aréna a quest jsou volitelné. **Přiřadit podle textu** použije česká a anglická klíčová slova, arénu a obtížnost. **Navrhnout jinou kreaturu** nabídne další variantu a výběr lze změnit ručně.

Ve **Večerních výsledcích** zapiš skutečné výsledky, vděčnost a podle potřeby reflexi, ponaučení nebo pocit ze dne. Záznam může odkazovat na ranní záměr a dokončený quest. Zapsané výsledky mohou být jiné a užitečný záznam může mít jen jedno vítězství nebo samotnou vděčnost. Questový ledger připisuje odměnu při dokončení questu.

**Síň a bestiář** čte soukromé záznamy účtu. Síň seskupuje skutečné výsledky podle dne. Bestiář sčítá večerní vítězství a ranní setkání, ukazuje první a poslední výskyt v načtené historii a odkazuje na původní záznamy. Historické rozhraní načítá posledních 400 ranních a večerních částí. Opakování stejné kreatury označuje překážku, se kterou se potkáváš opakovaně.

**Týdenní raid** používá pondělí místního týdne jako klíč. Uloží jednu zvládnutelnou výzvu s podmínkou dokončení a ručně nastaveným stavem. Splnění denních záměrů není podmínkou.

## Uložení a soukromí

Migrace `008-living-world` ukládá jednotlivé části v samostatných řádcích s datem, časovým pásmem a revizí. Každý záznam kreatury používá stabilní ID a zdroj. Opakovaný identický požadavek vrátí stejnou revizi. Souběžná odlišná úprava končí konfliktem s možností načíst novější kopii. Uloženou hodnotu nemění nový průchod párovacím algoritmem.

Privacy Mode zavře rozhraní Daily Hunt. Soukromé API vyžaduje přihlášení a posílá `Cache-Control: no-store`. Běžný export, vyhledávání a veřejné statistiky data Hunt vynechávají. Úplný vlastnický export vyžaduje výslovný souhlas a pak může zahrnout Hunt i šablony.

## Osobní katalog

**Arény → Osobní šablony** nabízí oblasti, projekty, rutiny a návrhy questů. Šablona může předvyplnit formulář, skutečný quest vznikne až po uložení. Mystic šablony otevírají jeho soukromou arénu. Šablonu lze upravit, archivovat nebo odebrat. **Obnovit chybějící šablony** doplní odebrané doporučené položky a zachová vlastní úpravy i archivované položky.

Obsluha inicializace pracuje s jediným potvrzeným osobním profilem. [Spuštění projektu](../README.md)
