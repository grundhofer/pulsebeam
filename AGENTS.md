# PulseBeam

An anonymous team check without accounts: a team gets one lasting link and uses it in two rhythms, a short pulse
every sprint and a guided live check every quarter. The server never keeps a single vote for good, only sums, and
nothing below three answers. A sibling of RetroBeam and IdeaBeam.

The plan, the owner's decisions and the stages with their acceptance criteria are in [`PLAN.md`](PLAN.md) (German).
Read its section 7 before you change what the product does. State: stages 1 to 5 are done (a team, its room and
the moderation link; the pulse; the live check; the history with its Markdown and calendar file; the pages meant to be
found, the anonymity page, the released legal texts). The product is live on pulsebeam.de since 2026-11-28; the public
repository starts with one squashed commit, the history before it is in the private `grundhofer/pulsebeam-archiv`.
See PLAN.md 5.

## Commands

```sh
pnpm install
pnpm dev        # the app, the Worker and its Durable Object in real workerd, one process: http://localhost:5173
pnpm checks     # everything the CI runs except the audit: worker, shared rules and catalogues, then the web app's checks
pnpm test       # the tests of the worker (in workerd), of the shared rules and of the catalogues
pnpm --filter @pulsebeam/web <script>     # one script of the web app: checks, test, test:e2e, sebaro:build …
pnpm --filter @pulsebeam/worker types     # after every change of apps/worker/wrangler.jsonc
CLOUDFLARE_ACCOUNT_ID=… sh scripts/preview-deploy.sh     # the preview `pulsebeam-vorschau`; on the owner's word only
CLOUDFLARE_ACCOUNT_ID=… sh scripts/production-deploy.sh  # the product; refuses until it has a domain and the legal
                                                         # texts are released; on the owner's word only
```

Node 22, pnpm (the version `package.json` names) and Python 3.10 for the kit of the sebaro copy.

## Layout

```
apps/web           the React app: the sebaro starter `webapp-vite` with IdeaBeam's frame; sebaro copy v3.1.3
apps/worker        the Hono Worker and the TeamRoom Durable Object; the wrangler config lives here
packages/shared    the protocol and the rules both sides share: plain functions, no I/O
packages/catalogs  the question catalogues (Team-Check, DevEx-Check) as data, German and English
docs/              ANSICHTEN.md (views), HERKUNFT.md (what was copied from where), sebaro-luecken.md
```

## Rules of this repository

- **The rules of the product live in `packages/shared`** as pure functions with tests. The Durable Object parses,
  asks them, stores and sends; the app renders. Neither grows rules of its own.
- **Anonymity is built, not promised (PLAN.md 3.4).** Nothing about a person is written to the storage: no table of
  persons, no name, no session key. Presence lives in the sockets' attachments. A single vote never reaches the storage
  in a live check (it lives in the voter's socket attachments until the card is revealed), a pulse's votes are deleted
  when its round closes, nothing is shown or kept below three answers. Every guarantee gets a test; a change that
  weakens one goes to the owner first.
- **Schemas are written with `zod/mini`** (`import * as z from "zod/mini"`), never with zod's classic build (it loads
  slower, which the Worker pays at every fresh start). ESLint refuses every other import of zod, and
  `apps/web/tests/worker.spec.ts` reads the built files for the classic build. `zod/mini` loads no texts for its
  errors: nothing may read an error's message.
- **A Durable Object must be able to hibernate after every event.** No `setTimeout`, no `setInterval`, no
  `ws.accept()` (use `this.ctx.acceptWebSocket`), no open outbound connection, no state in memory between two events:
  what a handler needs stands in SQLite or in a socket's attachment. Time is a stored deadline plus the one alarm;
  the browser counts. ESLint refuses the three calls in `apps/worker/src`.
- **Every write is counted.** The free plan's limit that binds is rows written per day, shared with RetroBeam and
  IdeaBeam on the same account (PLAN.md 3.5). Do not persist presence, and do not add a write per event without a
  reason; `apps/worker/test/cost.test.ts` holds the numbers.
- **RetroBeam and IdeaBeam are never changed from here.** Code is copied from their committed history, with its source
  and commit in `docs/HERKUNFT.md`; a fix that they need too is reported to the owner.
- **One format:** Prettier with `printWidth` 120 everywhere. Source files in `apps/worker` and `packages/*` carry the
  two SPDX lines; the files of `apps/web` carry none (`REUSE.toml`).
- **`@pulsebeam/shared` and `@pulsebeam/catalogs` enter `apps/web` as devDependencies.** The licence list of „Über“
  walks the app's `dependencies` and refuses a licence that is not on its list, AGPL included. Vite bundles them
  either way.
- **The Worker's test set moves together or not at all:** `vitest` 4.1.12, `@cloudflare/vitest-pool-workers` 0.23.0
  and `wrangler` 4.164.0 in `apps/worker`, the set RetroBeam and IdeaBeam run. The pool brings its own, older workerd:
  `compatibility_date` in `wrangler.jsonc` may not pass 2026-08-22 or every worker test fails to start.
- **A preview server left running makes every end-to-end test fail.** Playwright reuses whatever listens on port
  4173. Run with `CI=1`, which refuses a port that is taken. Other sessions on this machine use the same port for their
  own products: never stop a process by port or by name, only one you started, by its PID; if the port is taken, wait
  and try again.
- **The frame of every page is `apps/web/src/components/View.tsx`:** head, content, action zone, footer, in this
  order. The footer with „Impressum“ and „Datenschutz“ is always the last thing on the page and the primary action
  stands above it. A page that is no team room has the site's head and one column in the middle; the room has a head
  of its own with „Mehr“ (`room`, `more`) and says its state at its top, large (`app-state`). There is no app frame and
  no navigation at the edge (A6, A7 in `docs/sebaro-luecken.md`).
- **The pages meant to be found** (a catalogue's page, how the product stays anonymous) have one address per language
  in `apps/web/src/lib/site.ts`; the address decides the page's language (`PathLanguage.tsx`) and the stored choice
  stays untouched. Their words come from the string tables and `packages/catalogs` through `lib/public-content.ts`,
  which the app draws and the build writes into one file per address (`lib/prerender.ts`, called from
  `vite.config.ts`): never write their text a second time. Only these pages carry a canonical address; the shell every
  other address gets carries none. The anonymity page states each guarantee exactly as the code and a test hold it
  (PLAN.md 5, stage 5, names the tests): change one only together.
- **The legal texts live in `apps/web/src/content/`** as markup, one file per page and language, and read the
  operator from `operator.ts`. A value in square brackets there is a placeholder: the pages say „Entwurf“, and
  `pnpm --filter @pulsebeam/web release:check` refuses. Only the operator fills them. When the app stores or sends
  something new, the privacy notice changes in the same commit, in both languages.
- **The host's headers are `apps/web/static/_headers`**, emitted with the build: the policy as a header (kept equal
  to the `<meta>` by `src/headers.test.ts`), noindex for `/t/*` and for every workers.dev address.
- **The DEPLOY recipes in `apps/web` are the starter's and do not fit** an app with a Worker; the two scripts in
  `scripts/` do. Nothing is deployed without the owner's word.
- **No commit, no push and no remote without the owner's word.** Before the repository becomes public, its history
  is read through for anything personal.
- German and English from the first version; the product's name is never translated.

## Design and technology: sebaro

This product follows sebaro. The kit is `https://github.com/grundhofer/sebaro-blueprint`; use a local checkout where
there is one.

- **Kind:** web app. Its rules beyond the core: `<kit>/design/platforms/webapp.md`. Its technology plan:
  `templates/webapp-vite/BLUEPRINT.md` in the private `grundhofer/sebaro-foundry` (read with `gh`); the copy this
  product started from is [`apps/web/BLUEPRINT.md`](apps/web/BLUEPRINT.md).
- **Before any UI work** read `<kit>/design/KERN.md` (31 core rules) and pick the view type of the screen in
  `<kit>/design/views.md`. The product's views with their types: [`docs/ANSICHTEN.md`](docs/ANSICHTEN.md).
- **The sebaro copy** is `apps/web/src/sebaro`. Never edit it. Parts and tokens come from there; what is missing
  is built beside it.
- **Gaps and decided deviations** of this product: `docs/sebaro-luecken.md`.
