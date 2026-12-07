# GullEye regression snapshots

Copied verbatim from the local GullEye checkout on 2026-12-07. The source checkout
is only provenance; tests never access it or resolve the snapshots' imports.

| Snapshot                  | Original path in `hands-tracker`                                               | Regression                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `profile-switcher.tsx`    | `frontend/src/widgets/sidepanel/components/profile-switcher/index.tsx`         | Valid state/atom/API/effect groups, explicit default stores and existing callback bindings       |
| `profiles-list.tsx`       | `frontend/src/widgets/sidepanel/components/profiles-list/index.tsx`            | Hook grouping/order violations and an inline map item handler; JSX directly in props stays valid |
| `tournaments-filters.tsx` | `frontend/src/pages/tournaments-page/components/tournaments-filters/index.tsx` | Missing guard braces and out-of-order state/atom hooks                                           |

These are intentionally mixed valid/invalid lint fixtures, excluded only by this
repository's explicit ESLint ignore. The published strict preset does not ignore
fixtures or stories automatically.
