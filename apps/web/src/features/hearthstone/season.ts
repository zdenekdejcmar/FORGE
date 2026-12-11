const patchNotes = 'https://hearthstone.blizzard.com/en-us/news/24316976/an-early-look-at-patch-372-battlegrounds-season-15-2v2-tavern-brawl-and-more';

type SeasonEvent = {
  title: string;
  startsOn: string;
  endsOn?: string;
  source: string;
};

export const blackEmpire: { title: string; releasedOn: string; source: string; events: SeasonEvent[] } = {
  title: 'Reign of the Black Empire',
  releasedOn: '2026-10-20',
  source: 'https://hearthstone.blizzard.com/en-us/news/24304163/reign-of-the-black-empire-is-now-live',
  events: [
    { title: "Battle of Y’Shaarj", startsOn: '2026-12-01', endsOn: '2026-12-22', source: patchNotes },
    { title: 'Celestial Yogg-Saron', startsOn: '2026-12-01', endsOn: '2026-12-29', source: patchNotes },
    { title: 'Battlegrounds Season 15 · Warped Empire', startsOn: '2026-12-01', source: patchNotes },
    { title: '2v2 Tavern Brawl', startsOn: '2026-12-09', endsOn: '2026-12-23', source: patchNotes },
    { title: 'Winter Veil', startsOn: '2026-12-22', endsOn: '2026-12-29', source: patchNotes },
  ],
};

const eventDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });

export function getEventStatus(event: SeasonEvent, now: Date) {
  const today = eventDate.format(now);
  if (today < event.startsOn) return 'Upcoming';
  if (!event.endsOn) return 'Launch date';
  if (today > event.endsOn) return 'Ended';
  return today === event.endsOn ? 'Ends today' : 'Active';
}

export const seasonArtwork = {
  image: 'https://bnetcmsus-a.akamaihd.net/cms/blog_header/mh/MHK201PIAOSW1789247875681.jpg',
  source: 'https://hearthstone.blizzard.com/en-gb/news/24297200',
};

export function isArchivedSeason(now: Date) {
  return blackEmpire.events.every((event) => !event.endsOn || getEventStatus(event, now) === 'Ended');
}
