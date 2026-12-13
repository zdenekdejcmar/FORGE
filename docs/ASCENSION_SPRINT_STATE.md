# ASCENSION OF THE DRAGON

## Recovery

- Baseline `b108da7` (`connected-realms-complete-2026-12-13`). The pre-sprint personal PostgreSQL dump was restored into a separate verification instance. The dump remains outside Git.
- The local recovery ref is `ascension-of-the-dragon-checkpoint-2026-12-13`. Use `git rev-parse HEAD` to identify the checked-out revision.
- Development uses an isolated PostgreSQL instance named `forge_ascension_qa`. Use `FORGE_QA_DATABASE_URL` for tests. Keep dumps, credentials, personal queries and QA captures outside Git.
- The sprint has introduced no database migration. The existing connected realms adapters and credentials have been left in place.
- Read-only personal audit found three morning slots on both 12 December (revision 2) and 13 December 2026 (revision 1), in `Europe/Prague`. The historic disappearance was not reproduced. No personal data was restored or rewritten.
- Final dump `forge-c5754d9fefa5.dump` was restored in a network-isolated container. Restored users, XP ledger, equipment, connection records and the 13 December Daily Hunt matched the source.

## Implementation state

| Priority | Feature | State |
| --- | --- | --- |
| P0 | Character Chamber and dashboard portrait | Original procedural 3D rig, manual appearance, modular equipment and larger dashboard art. Chromium checked WebGL, keyboard control, 2D fallback, local portrait and desktop/mobile layout. Final likeness needs user references. |
| P0 | Audio | Playback recovery, format handling and local library. Chromium verified playback after reload with a real PCM WAV and the quest fanfare. An authored soundtrack and physical device audio QA are pending. |
| P0 | Daily Hunt | Draft persistence, delayed saves and revision conflicts are implemented. Personal read-only audit and targeted Chromium recovery and conflict tests passed. |
| P0 | Imperial Gold | Original sidebar art and updated shell styling. Desktop and mobile Character Chamber captures are in the private QA directory. |
| P1 | Citadel, Mystic and RED ALERT | Citadel room navigation, the private tracker label and a default-off siren with adjustable volume and immediate stop are implemented. |
| P1 | Bosses, bestiary, artifacts, companions, achievements, Warrior and Rockstar | Existing features remain in place. Expanded sprint requirements are pending. |
| P2 | World and trophy room | The Citadel has a 2D portal map for the six existing arenas. Expanded progress map, dedicated trophy room and spatial locations are pending. |

## Verification

- Lint, typecheck, production build and 72 isolated tests passed. The lazy WebGL bundle is 557 kB minified and 144 kB gzipped. Vite emitted a chunk size warning.
- All 18 functional Chromium scenarios passed in the serialized production-build run. The visual case and the three Ascension scenarios passed on the final build. The private screenshot matrix includes 32 baseline captures from `b108da7` and 51 Ascension captures.
- All six providers responded during a read-only live check. Blizzard returned a fresh Hearthstone card and WoW game item data. The verified YouTube channel IDs, Instagram account and Discord guild matched their configured slots. Rockstar matched the four persisted social snapshots. The newer YouTube EN count was observed directly and deliberately excluded from the persisted snapshot.
- Limited exact-match secret scan found no matches in six helper scripts and 89 readable local text artifacts. One local artifact was inaccessible. Binary backups and encrypted credentials were outside the text scan. See [integration notes](CONNECTED_REALMS.md) for the rotation procedures. Google and Meta rotations remain blocked on the owner's participation. The Instagram token expires on 11 February 2027.
- The [asset manifest](ASSET_LICENSES.md) records the generated sidebar illustration and original 3D geometry. The [checkpoint report](ASCENSION_RELEASE_REPORT.md) summarizes verification and the [roadmap](OBSIDIAN_EMPIRE_ROADMAP.md) records the remaining work.

## Next

Take the next P1 slice in the bestiary and boss encounter flow, with history and user-defined opponents. Keep changes additive and prove them against the isolated PostgreSQL target before using them on the personal account.
