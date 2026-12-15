export const connectedSyncAttemptsMigration = `
ALTER TABLE realm_connections ADD COLUMN IF NOT EXISTS last_sync_attempt timestamptz;
`;
