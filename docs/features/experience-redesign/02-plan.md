# Plan — Experience Redesign

- **Phase:** 2, Planning · **Status:** waiting for Thiru's `APPROVE`
- **What is built:** the approved designs in the private repo `wealthlens-design` (page list: `docs/01-app-map.md`; per page: `docs/03` to `docs/17`). Those documents stand in for Discovery and Design here.
- **Read for this plan:** `development` at `3ca7a31`, the design repo at `2d6790c`, backend `master` at `ba2eb5b85` plus PR #225.

## 1. How it is built

| Point | Plan | Why |
|---|---|---|
| Where | This repo, same Angular 21, new pages beside the old ones | Sign-in, services and models already work and have tests; a second app would repeat them |
| Old and new together | One setting in the environment files chooses the old or the new set of addresses. New in local development; old in staging and production until the switch | `/home`, `/calculators`, `/settings`, `/notifications` and `/admin` mean different pages in the two, so they cannot simply sit side by side |
| Data | Keep today's services and models; correct one only where a design needs a field it lacks | They match the backend |
| Look | Today's colours, font and `shared/ui` parts, with the approved darker button green. New shared parts: calendar, dropdown, split map, line chart, page top, phone bar | Decisions 1, 17, 28 and 29 |
| Libraries | No new one. New pages do not use PrimeNG, so it can go with the old pages | `docs/design-system.md` already prefers `shared/ui` |
| Size of a change | One pull request to `development` for each step below | Each can be reviewed and undone alone |
| Tests | Each page gets unit tests, and is opened in a browser at 1440 and 390 px in every drawn state with made-up data, as the design pages are | Rule 7 of the lifecycle bans spec files in this process, but CI has a coverage floor and earlier features waived it. **Approving this plan waives it here too** |

## 2. A page is done when

1. It matches its approved design on laptop and phone, side by side, in every drawn state: first use, normal, a lot of data, loading, error, nothing to show.
2. Every row of its files in the design repo's `docs/00-coverage.md` has a place, or a decision drops it.
3. Every ❓ and ⚠️ in its design document is settled from the backend's code, and the answer is written in `04-implementation-notes.md`.
4. Each part of the page loads and fails alone; no backend sentence with IDs or route names reaches the person.
5. It works with the keyboard; lint, types, tests and build pass.

## 3. Order

The steps are in `WORK-ITEMS.md`. The frame comes first because every page sits in it. Then the pages used most, Home and Investments. Tax comes after Analytics because it is the largest. Admin is last, since its design (WI-15) has not started; today's admin pages stay until then.

## 4. What the backend still lacks

The routes the designs asked for were compared with the backend's route list. Finding a stock by name, telling a cost, adding one company event, the counts before clearing, comparing brokers and the calculators now have a route. Their fields are checked when each page is built.

| Missing | Effect | Until then |
|---|---|---|
| The backend cannot send emails | No email confirmation, no password reset link | Leave the confirm page out; the reset page says it is not possible yet (`docs/16-account.md`) |

Also: a backend release must reach a database before a page that needs it does. The loan and SIP calculators (backend #222 and #225) and home names (#225) are not released yet.

## 5. The switch

1. Every step but Admin is done, and Thiru has used the new app on staging.
2. Old addresses (`/investments-tracking`, `/portfolio-analytics`, `/tax-filing`, `/broker-charges`) lead to the new pages.
3. The setting is turned to new in staging, then production. Turning it back brings the old app back.
4. After a quiet period Thiru chooses, the old pages, the setting and unused libraries are removed. Then the backend removes what nothing calls (W-724, W-800).

## 6. Risks

| Risk | What we do |
|---|---|
| Work on the old pages goes on meanwhile and the new ones miss it | Agree with the front-end developer: fixes only on old pages; each one is noted in `WORK-ITEMS.md` |
| Two people build the same page | One builder for each step, named in `WORK-ITEMS.md` |
| A design's figure cannot be made from real data | Stop that part, tell Thiru, and change the design first |
| Real data shows up in a test or picture | Made-up data only, from the design repo's `src/shared/trades.json` |

## 7. Not in this work

Daily prices, plans and subscription (both parked), and any backend change.

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-26 | First version |
