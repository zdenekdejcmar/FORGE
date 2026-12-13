import { forgeEnvironment } from '../packages/db/src/environment.ts';
import { inspectInstagramServerToken, InstagramInspectionError, instagramMetaError, instagramServerContext, instagramServerInput } from '../apps/api/src/modules/connected-realms/instagram-server.ts';
import { ProviderError } from '../apps/api/src/modules/connected-realms/providers.ts';
import { encryptionKey, seal } from '../apps/api/src/modules/connected-realms/security.ts';

let stage = 'configuration';
let http: number | undefined;
let graphError: ReturnType<typeof instagramMetaError>;

async function main() {
  if (process.stdin.isTTY || process.stdout.isTTY) throw new Error('Use the masked local setup dialog');
  const env = forgeEnvironment();
  const ownerEmail = env.FORGE_CONNECTED_OWNER_EMAIL?.trim().toLowerCase();
  const key = encryptionKey(env.FORGE_INTEGRATION_KEY);
  const version = env.FORGE_INSTAGRAM_API_VERSION;
  if (!ownerEmail || !key || !version || !/^v\d{1,2}\.\d$/.test(version)) throw new Error('Missing local configuration');

  stage = 'input';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const input = instagramServerInput.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  const checkedFetch: typeof fetch = async (target, options) => {
    const request = new URL(String(target));
    if (request.origin !== 'https://graph.facebook.com') throw new Error('Unexpected request host');
    const path = request.pathname;
    stage = path.endsWith('/debug_token') ? 'Meta token inspection' : path.endsWith('/insights') ? 'Instagram insights' :
      path.endsWith('/media') ? 'Instagram media' : 'Instagram profile';
    http = undefined;
    graphError = undefined;
    const response = await fetch(request, options);
    http = response.status;
    graphError = instagramMetaError(await response.clone().json().catch(() => undefined));
    return response;
  };
  const { credentials, snapshot, scopes, inspection } = await inspectInstagramServerToken(input, version, checkedFetch);
  const report = {
    username: snapshot.accountName, accountId: snapshot.accountId, scopes, expiresAt: credentials.expiresAt,
    dataAccessExpiresAt: credentials.dataAccessExpiresAt, metrics: snapshot.metrics, advisory: snapshot.advisory, inspection,
  };
  // The dialog captures stdout in a private pipe and writes the ciphertext to the ignored environment file.
  process.stdout.write(JSON.stringify({ report, sealed: seal(key, instagramServerContext(ownerEmail), JSON.stringify(credentials)) }));
}

main().catch((error: unknown) => {
  process.stdout.write(JSON.stringify({ error: error instanceof ProviderError ? error.status : 'ERROR', stage, http, graphError,
    ...(error instanceof InstagramInspectionError ? { reason: error.reason, inspection: error.inspection } : {}),
  }));
  process.exitCode = 1;
});
