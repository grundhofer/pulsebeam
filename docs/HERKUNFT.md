# Herkunft der Dateien

Was PulseBeam übernommen hat, und woher. Quelle ist **IdeaBeam bei Commit `1aa7e4c`**, gelesen aus der eingecheckten
Historie (`git archive 1aa7e4c`), nie aus IdeaBeams Arbeitsbaum. IdeaBeam und RetroBeam wurden nicht verändert. Beide
Projekte gehören demselben Rechteinhaber unter derselben Lizenz (AGPL-3.0-or-later). Viele dieser Dateien kamen nach
IdeaBeam aus FokusBeam und RetroBeam; das steht in IdeaBeams eigener `docs/HERKUNFT.md` bei `1aa7e4c`.

Die sebaro-Kopie `apps/web/src/sebaro/` ist die des Starters **sebaro v3.1.3** (Foundry-Release vom 2026-11-27),
nicht IdeaBeams ältere Kopie. Sie wird nie geändert.

**Wie** heißt:

- **1:1**: unverändert übernommen.
- **angepasst**: übernommen, dann Namen (Wand → Team, `@ideabeam` → `@pulsebeam`), Kommentare und Fachlogik geändert.
- **Muster**: neu geschrieben nach dem Vorbild der Datei; kaum eine Zeile ist gleich.

## Arbeitsbereich und Werkzeuge

| Datei in PulseBeam | Quelle in IdeaBeam `1aa7e4c` | Wie |
|---|---|---|
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json` | gleiche Pfade | angepasst |
| `eslint.config.js` | `eslint.config.js` | 1:1 |
| `.gitignore`, `.prettierignore`, `CLAUDE.md` | gleiche Pfade | 1:1 |
| `.github/workflows/ci.yml`, `.github/dependabot.yml` | gleiche Pfade | angepasst (Filter `@pulsebeam/web`) |
| `LICENSE`, `LICENSES/*` | gleiche Pfade | 1:1 |
| `REUSE.toml` | `REUSE.toml` | angepasst |
| `scripts/preview-deploy.sh`, `scripts/production-deploy.sh` | gleiche Pfade | angepasst (Worker `pulsebeam`, keine Domain) |
| `AGENTS.md` | `AGENTS.md` | angepasst |

## Worker (`apps/worker`)

| Datei | Quelle | Wie |
|---|---|---|
| `package.json`, `tsconfig.json`, `vitest.config.ts`, `wrangler.jsonc`, `.dev.vars`, `public/index.html` | gleiche Pfade | angepasst (keine KI, `TEAM_ROOM`, `DAILY_TEAMS`, eigene Namensraum-Nummer 4001) |
| `worker-configuration.d.ts` | – | neu erzeugt mit `wrangler types` |
| `src/ids.ts` | `apps/worker/src/ids.ts` | 1:1 |
| `src/rate-limiter.ts` | `apps/worker/src/rate-limiter.ts` | angepasst (ohne den Zähler der KI) |
| `src/team-stub.ts` | `apps/worker/src/wall-stub.ts` | angepasst |
| `src/index.ts` | `apps/worker/src/index.ts` | angepasst (nur `/api/teams`, `/api/teams/:id`, `/ws`) |
| `src/team-room.ts` | `apps/worker/src/wall-room.ts` | Muster: Hibernation, Anhang, Token-Bucket, Alarm, Löschen. Keine Personentabelle, eigene Fachlogik |
| `test/env.d.ts`, `test/rate-limiter.test.ts` | gleiche Pfade | angepasst |
| `test/helpers.ts` | `apps/worker/test/helpers.ts` | angepasst |
| `test/http.test.ts`, `test/ws.test.ts`, `test/retention.test.ts`, `test/budget.test.ts`, `test/cost.test.ts` | gleiche Pfade | Muster |

## Geteilte Regeln (`packages/shared`) und Kataloge (`packages/catalogs`)

| Datei | Quelle | Wie |
|---|---|---|
| `packages/shared/package.json`, `tsconfig.json`, `vitest.config.ts` | gleiche Pfade | angepasst |
| `src/session-key.ts` | `packages/shared/src/session-key.ts` | 1:1 |
| `src/ids.ts` | `packages/shared/src/ids.ts` | angepasst (Team- statt Wand-Kennung) |
| `src/domain/budget.ts` | `packages/shared/src/domain/budget.ts` | angepasst (nur Tagesbudget, `DAILY_TEAMS`) |
| `src/protocol.ts` | `packages/shared/src/protocol.ts` | Muster: Umschlag mit `opId`, `ack`, `reject`, `seq`, `readClientFrame` |
| `src/domain/team.ts`, `src/index.ts` | – | neu |
| `test/*` | – | neu (`ids.test.ts` nach IdeaBeams) |
| `packages/catalogs/*` | – | neu: die Karten aus PLAN.md 2.5 |

## Web-App (`apps/web`)

Grundlage ist IdeaBeams `apps/web` (dort aus dem Starter v3.0.0 mit FokusBeams Rahmen). Dateien, die IdeaBeam vom
Starter unverändert hat, sind hier mit „Starter“ bezeichnet; sie gleichen denen des Starters v3.1.3 (verglichen am
2026-11-27).

| Datei | Quelle | Wie |
|---|---|---|
| `src/sebaro/**` | Starter v3.1.3 `src/sebaro/`, seit dem 23.12.2026 v5.0.0 | 1:1, nie ändern |
| `BLUEPRINT.md`, `DEPLOY-*.md`, `SHARE-IMAGE.md` | Starter v3.1.3 | 1:1 |
| `sebaro.product.json` | `apps/web/sebaro.product.json` | angepasst (Name, Kachel `collaboration`, eigenes Zeichen) |
| `sebaro-product/**` | – | geschrieben vom Kit der Kopie (`pnpm sebaro:build`) |
| `package.json`, `vite.config.ts`, `index.html`, `eslint.config.js`, `tsconfig.json` | gleiche Pfade | angepasst (ohne Anthropics Client und `uqr`; CSP nur eigene Herkunft) |
| `playwright.config.ts` | gleicher Pfad | angepasst: der Port ist 4173, außer `PW_PORT` nennt einen anderen |
| `scripts/budget.ts`, `scripts/release-check.ts`, `licences/*`, `.gitignore`, `.prettierignore` | gleiche Pfade | 1:1 |
| `static/_headers`, `static/robots.txt` | gleiche Pfade | angepasst (`/t/*`, ohne Anbieter) |
| `src/components/View.tsx` | gleicher Pfad | angepasst (`wall` → `room`) |
| `src/components/SiteHeader.tsx`, `Shell.tsx`, `Commands.tsx`, `CopyKey.tsx` | gleiche Pfade | angepasst |
| `src/components/More.tsx`, `ErrorView.tsx`, `SignTile.tsx`, `choices.ts` | gleiche Pfade | 1:1, seit sebaro v5 ohne den Farbton |
| `src/content/operator.ts`, `parts.tsx`, `imprint.*.tsx` | gleiche Pfade | angepasst (Platzhalter für Freigabe, Zone, Repository) |
| `src/content/privacy.*.tsx`, `accessibility.*.tsx` | gleiche Pfade | Muster: Aufbau übernommen, Inhalt für Etappe 1 neu |
| `src/lib/socket.ts`, `links.ts`, `api.ts`, `input.ts` | gleiche Pfade | angepasst |
| `src/lib/appearance.ts`, `format.ts`, `source.ts`, `start.ts` und ihre Tests | gleiche Pfade | 1:1 |
| `src/store/teams.ts` | `src/store/walls.ts` | angepasst (ohne Anzeigenamen) |
| `src/store/team.ts` | `src/store/wall.ts` | Muster |
| `src/store/appearance.ts`, `toast.ts` | gleiche Pfade | 1:1 |
| `src/pages/Start.tsx` | gleicher Pfad | angepasst (eigene Texte und Bild) |
| `src/pages/Teams.tsx` | `src/pages/Walls.tsx` | angepasst |
| `src/pages/NewTeam.tsx` | `src/pages/NewWall.tsx` | angepasst (Katalog nach `MethodChoice.tsx`) |
| `src/pages/Team.tsx` | `src/pages/Wall.tsx` | Muster: Stufen einer Adresse, Fokus, `noindex` |
| `src/pages/Settings.tsx`, `Legal.tsx`, `Licences.tsx`, `NotFound.tsx` | gleiche Pfade | 1:1 bis auf einen Kommentar |
| `src/main.tsx`, `src/i18n.ts`, `src/test-*.ts(x)` | gleiche Pfade | angepasst |
| `src/i18n/de.json`, `en.json` | gleiche Pfade | angepasst: allgemeine Wörter übernommen, alles zu Teams neu |
| `src/app.css` | gleicher Pfad | angepasst: Rahmen, Kopf, Stand, Startseite übernommen; Fläche, Liste, KI, Abstimmung entfernt |
| `src/*.test.ts(x)`, `src/lib/*.test.ts`, `src/pages/*.test.tsx`, `src/store/*.test.ts` | gleiche Pfade, soweit es sie gab | angepasst oder neu |
| `tests/sebaro-checks.ts` | gleicher Pfad | 1:1 |
| `tests/start.spec.ts` | gleicher Pfad | angepasst (die Überschrift der Startseite) |
| `tests/app.ts`, `keyboard.spec.ts`, `legal.spec.ts`, `rules.spec.ts`, `data-safety.spec.ts`, `worker.spec.ts`, `screens.spec.ts` | gleiche Pfade | angepasst, auf Etappe 1 gekürzt |
| `tests/team.spec.ts` | – | neu |
| `CHECKS.md`, `README.md` | gleiche Pfade | angepasst |

## Etappe 5: die Seiten, die gefunden werden sollen

Gelesen aus der eingecheckten Historie, nicht aus den Arbeitsbäumen: **RetroBeam bei `2a5e9bb`** und **IdeaBeam bei
`935fe5a`**. Beide Projekte wurden nicht verändert.

| Datei in PulseBeam | Quelle | Wie |
|---|---|---|
| `apps/web/src/components/PathLanguage.tsx` | RetroBeam `apps/web/src/pages/LegalPage.tsx` (die Sprache folgt der Adresse über einen Klon der i18n-Instanz, `<html lang>`, hreflang) | Muster; neu: canonical, die Links der gebauten Datei werden übernommen statt verdoppelt, `lang` geht an die Sprache der App zurück |
| Sprachumschalter als Links in `apps/web/src/components/SiteHeader.tsx` | RetroBeam `apps/web/src/components/LanguageSwitch.tsx` | Muster (Gruppe mit `role="group"`, Links mit `lang` und `hrefLang`) |
| `apps/web/src/lib/site.ts` (`sitemap()`) | RetroBeam `apps/web/public/sitemap.xml` (Form mit `xhtml:link` je Sprache) | Muster; die Datei wird hier beim Bau aus der Tabelle der Adressen geschrieben |
| `apps/web/static/robots.txt` (Zeile `Sitemap:`) | RetroBeam `apps/web/public/robots.txt` | angepasst |
| `apps/worker/wrangler.jsonc` (Route `pulsebeam.de` als Custom Domain, `workers_dev` an) | IdeaBeam `apps/worker/wrangler.jsonc` | angepasst |
| `scripts/production-deploy.sh` (Prüfung des gebauten Workers vor dem Deploy) | IdeaBeam `scripts/production-deploy.sh` | angepasst: `pulsebeam` auf `pulsebeam.de`, 80 Teams am Tag, dazu die Dateien der öffentlichen Seiten und die Sitemap |
| `apps/web/src/lib/prerender.ts`, `apps/web/src/lib/public-content.ts`, `apps/web/src/pages/Public.tsx`, `apps/web/tests/public.spec.ts` | – | neu: weder RetroBeam noch IdeaBeam schreiben beim Bau eine Datei je Adresse |

## Nicht übernommen

Fläche, Zettel, Gruppen, Liste einer Wand, Methoden, verdeckte Abstimmung, Uhr, Ordnen mit KI, eigener Schlüssel,
QR-Code, Markdown-Export, Messskripte und ihre Tests. Der QR-Code und der Export kommen für PulseBeam später
(PLAN.md 2.1, Etappe 4), dann wieder mit Herkunftszeile.
