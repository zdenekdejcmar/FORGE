type NarrativeEvent =
  | { kind: 'morning'; targets: number }
  | { kind: 'evening'; results: number }
  | { kind: 'chapter' }
  | { kind: 'campaign' };

export function gameMaster(event: NarrativeEvent): string {
  switch (event.kind) {
    case 'morning':
      return event.targets === 0 ? 'U vstupu do síně čeká prázdná stránka pro dnešní záměr.'
        : `Ranní plán je zapsaný v knize Výhně. Cíle v plánu · ${event.targets}.`;
    case 'evening':
      return event.results === 0 ? 'Večerní zápis je uložený bez výsledků střetu.'
        : `Kronikář zaznamenal závěr dne. Uložené výsledky · ${event.results}.`;
    case 'chapter':
      return 'Kronikář uzavřel kapitolu a založil její doklad do kroniky kampaně.';
    case 'campaign':
      return 'Poslední kapitola je doložená. Výprava končí a její průběh zůstává v komnatě kampaní.';
  }
}
