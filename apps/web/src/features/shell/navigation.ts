export const navigation = [
  { path: '/', title: 'Domů', icon: 'home' },
  { path: '/quests', title: 'Questy', icon: 'quest' },
  { path: '/arenas', title: 'Arény', icon: 'arena' },
  { path: '/character', title: 'Postava', icon: 'character' },
  { path: '/inventory', title: 'Výbava', icon: 'inventory' },
  { path: '/achievements', title: 'Achievementy', icon: 'trophy' },
  { path: '/stats', title: 'Statistiky', icon: 'stats' },
  { path: '/journal', title: 'Kronika', icon: 'journal' },
  { path: '/integrations', title: 'Integrace', icon: 'integrations' },
  { path: '/settings', title: 'Nastavení', icon: 'settings' },
] as const;

export const quickActions = [
  { title: 'Nový quest', path: '/quests?new=1', icon: 'quest' },
  { title: 'Denní check-in', path: '/#daily-checkin-heading', icon: 'check' },
  { title: 'Zapsat silový výkon', path: '/warrior/bench#vykon', icon: 'weight' },
  { title: 'Zaznamenat trénink', path: '/realms/warrior?new=exercise#zaznam', icon: 'arena' },
  { title: 'Zapsat sen', path: '/realms/mystic?new=dream', icon: 'moon' },
  { title: 'Přidat reflexi', path: '/journal?open=private#denik', icon: 'journal' },
  { title: 'Zaznamenat výdaj', path: '/realms/sovereign?new=expense', icon: 'inventory' },
  { title: 'Přidat obsahový projekt', path: '/realms/rockstar?new=content#zaznam', icon: 'trophy' },
  { title: 'Zaznamenat technický výstup', path: '/realms/developer?new=output#zaznam', icon: 'integrations' },
] as const;
