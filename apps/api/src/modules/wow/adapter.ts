import { z } from 'zod';
import { requestBattlenetToken } from '../hearthstone/card.js';

export const gameKinds = ['item','item-media','appearance','creature','creature-media','achievement','achievement-media'] as const;
export type GameKind = typeof gameKinds[number];
export const profileKinds = ['profile','character-media','equipment'] as const;
export type ProfileKind = typeof profileKinds[number];
export type WowConfig = {
  clientId: string; clientSecret: string; region: 'us'|'eu'; locale: 'en_US'|'en_GB';
  character?: { realm: string; name: string };
};
type Entry = { id?:number; name?:string; level?:number; description?:string; assets:string[]; relatedIds:number[]; equipment:string[] };
type Result = { state:'CONNECTED'|'NOT_CONFIGURED'|'NOT_FOUND'|'INSUFFICIENT_PERMISSIONS'|'RATE_LIMITED'|'ERROR';
  source:'blizzard-wow'; fetchedAt?:string; cached?:boolean; data?:Entry };
const paths: Record<GameKind,string> = {
  item:'item', 'item-media':'media/item', appearance:'item-appearance', creature:'creature',
  'creature-media':'media/creature-display', achievement:'achievement','achievement-media':'media/achievement',
};
const entity = z.object({
  id:z.number().int().optional(), name:z.string().optional(), level:z.number().int().optional(), description:z.string().optional(),
  assets:z.array(z.object({value:z.string()})).optional(),
  appearances:z.array(z.object({id:z.number().int()})).optional(),
  creature_displays:z.array(z.object({id:z.number().int()})).optional(),
  equipped_items:z.array(z.object({name:z.string().optional()})).optional(),
});

export function createWowAdapter(config: WowConfig | undefined, fetcher: typeof fetch = fetch) {
  const cache = new Map<string,{ at:number; data:Entry }>();
  const pending = new Map<string,Promise<Result>>();
  let token: { value:string; until:number } | undefined;
  let login: ReturnType<typeof requestBattlenetToken> | undefined;
  let retryAfter = 0;
  type State = Result['state'];
  const result = (state: State, extra: Partial<Result> = {}): Result => ({source:'blizzard-wow',state,...extra});

  function cooldown(header?: string | null, until?:number) {
    const seconds = Number(header);
    const date = header ? Date.parse(header) : NaN;
    retryAfter = until ?? (header && Number.isFinite(seconds) ? Date.now() + seconds * 1000
      : Number.isFinite(date) && date > Date.now() ? date : Date.now() + 60000);
  }

  async function load(path: string, ns: 'static'|'profile'): Promise<Result> {
    if (!config) return result('NOT_CONFIGURED');
    try {
      if (!token || token.until <= Date.now()) {
        login ??= requestBattlenetToken(config.clientId,config.clientSecret,fetcher).finally(() => {login = undefined;});
        const acquired = await login;
        if (!acquired.ok) {
          if (acquired.failure.httpStatus === 429) { cooldown(null,acquired.retryAt); return result('RATE_LIMITED'); }
          return result(acquired.failure.httpStatus === 401 || acquired.failure.httpStatus === 403 ? 'INSUFFICIENT_PERMISSIONS' : 'ERROR');
        }
        token = {value:acquired.data.access_token,until:Date.now() + Math.max(0,acquired.data.expires_in - 30) * 1000};
      }
      const query = new URLSearchParams({namespace:ns + '-' + config.region, locale:config.locale});
      const response = await fetcher('https://' + config.region + '.api.blizzard.com' + path + '?' + query, {
        headers:{Authorization:'Bearer ' + token.value},redirect:'error',signal:AbortSignal.timeout(5000),
      });
      if (response.status === 429) { cooldown(response.headers.get('Retry-After')); return result('RATE_LIMITED'); }
      if (response.status === 401) token = undefined;
      if (response.status === 401 || response.status === 403) return result('INSUFFICIENT_PERMISSIONS');
      if (response.status === 404) return result('NOT_FOUND');
      if (!response.ok) return result('ERROR');
      const raw = entity.parse(await response.json());
      const data: Entry = {
        id:raw.id,name:raw.name,level:raw.level,description:raw.description?.slice(0,1800),
        assets:(raw.assets ?? []).flatMap(({value}) => {
          if (!URL.canParse(value)) return [];
          const url = new URL(value);
          const official = ['render.worldofwarcraft.com','render-eu.worldofwarcraft.com','render-us.worldofwarcraft.com'].includes(url.hostname);
          return official && url.protocol === 'https:' && !url.search && !url.hash && !url.username && !url.password ? [url.href] : [];
        }).slice(0,4),
        relatedIds:(raw.appearances ?? raw.creature_displays ?? []).slice(0,12).map(({id}) => id),
        equipment:(raw.equipped_items ?? []).flatMap(({name}) => name ?? []).slice(0,25),
      };
      const at = Date.now();
      if (cache.size >= 100) {
        const older = cache.keys().next().value;
        if (older) cache.delete(older);
      }
      cache.set(path,{at,data});
      return result('CONNECTED',{data,fetchedAt:new Date(at).toISOString(),cached:false});
    } catch { return result('ERROR'); }
  }

  function lookup(path: string, ns: 'static'|'profile', refresh: boolean) {
    const stored = cache.get(path);
    const cached = stored && Date.now() - stored.at < (ns === 'profile' ? 300000 : 1800000)
      ? {data:stored.data,fetchedAt:new Date(stored.at).toISOString(),cached:true} : undefined;
    if (Date.now() < retryAfter) return Promise.resolve(result('RATE_LIMITED',cached));
    if (!refresh && cached) return Promise.resolve(result('CONNECTED',cached));
    const current = pending.get(path);
    if (current) return current;
    const request = load(path,ns).then((value) => value.state === 'CONNECTED' ? value : {...value,...cached})
      .finally(() => pending.delete(path));
    pending.set(path,request);
    return request;
  }

  return {
    game(kind: GameKind,id: number,refresh = false) { return lookup('/data/wow/' + paths[kind] + '/' + id,'static',refresh); },
    profile(kind: ProfileKind,refresh = false) {
      if (!config?.character) return Promise.resolve(result('NOT_CONFIGURED'));
      const {realm,name} = config.character;
      return lookup('/profile/wow/character/' + encodeURIComponent(realm) + '/' + encodeURIComponent(name)
        + (kind === 'profile' ? '' : '/' + kind),'profile',refresh);
    },
  };
}
