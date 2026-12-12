export const rotationModes = ['session', 'refresh', 'daily', 'favorites', 'fixed'] as const;
export type Rotation = typeof rotationModes[number];

export const symbols = [
  {id:'forge', name:'Pečeť FORGE', meaning:'Kruh a otevřené oko připomínají vědomou pozornost.', color:'#e4b779'},
  {id:'ouroboros', name:'Ouroboros', meaning:'Had v kruhu připomíná návrat a obnovu.', color:'#bde4ce'},
  {id:'abraxas', name:'Abraxas', meaning:'Gnostický motiv připomíná napětí a soužití protikladů.', color:'#d5b9ef'},
  {id:'caduceus', name:'Caduceus', meaning:'Okřídlená hůl se dvěma hady odkazuje na Herma a cestu mezi světy.', color:'#f0c98e'},
  {id:'asclepius', name:'Asklépiova hůl', meaning:'Hůl s jedním hadem je tradičním znakem lékařství.', color:'#b9d1e5'},
  {id:'sun', name:'Mystic Sun', meaning:'Slunce připomíná obnovu světla a začátek dne.', color:'#ffd79b'},
  {id:'dragon', name:'Obsidian Dragon Seal', meaning:'Dračí pečeť FORGE připomíná sílu budovanou v tichu.', color:'#f1ad94'},
] as const;
export type SymbolId = typeof symbols[number]['id'];
export const symbolIds = symbols.map(({id}) => id);
export const wallpapers = ['realm','moonrise','steel'] as const;
export type Wallpaper = typeof wallpapers[number];
export const wallpaperLabels: Record<Wallpaper,string> = {realm:'Ilustrace lokace',moonrise:'Síň za svitu měsíce',steel:'Síň obsidiánového draka'};

export function dayAtmosphere(hour: number) {
  if (hour < 5 || hour >= 22) return 'night';
  if (hour < 10) return 'morning';
  return hour < 18 ? 'day' : 'evening';
}

export function rotationChoice<T extends string>(choices: readonly T[], seed: number, previous?: string | null): T {
  const alternatives = choices.filter((choice) => choice !== previous);
  const available = alternatives.length ? alternatives : choices;
  return available[Math.abs(seed) % available.length];
}

export function calendarIndex(now: Date) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}
