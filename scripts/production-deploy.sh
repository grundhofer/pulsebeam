#!/bin/sh
# SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# production-deploy.sh: builds the app with its Worker from a committed state of `main` (or a tag) and puts both on
# Cloudflare as the product, the Worker `pulsebeam` on its custom domain (the top level of apps/worker/wrangler.jsonc;
# the preview is the environment `vorschau`, scripts/preview-deploy.sh). From IdeaBeam's script (docs/HERKUNFT.md).
#
#   CLOUDFLARE_ACCOUNT_ID=<account id> sh scripts/production-deploy.sh
#
# Nothing is deployed without the owner's word (AGENTS.md). The domain pulsebeam.de is the owner's, its zone is in the
# personal Cloudflare account with www redirecting to the apex (PLAN.md 7.2), and wrangler.jsonc names it as the
# Worker's custom domain (stage 5). The first run attaches the domain: Cloudflare then answers pulsebeam.de with this
# Worker; the workers.dev address stays on (wrangler.jsonc says why).
#
# It refuses, before anything is built or sent:
#   - while the tree has changes, tracked or untracked (what runs must be a commit, for the source link),
#   - while HEAD is neither the branch `main` checked out nor exactly at a tag,
#   - while the commit is in no branch of a remote this clone knows (the footer's source link would lead nowhere;
#     the link goes to REPO_URL, which must be the public repository that holds this commit),
#   - while `pnpm --filter @pulsebeam/web release:check` fails: a legal fact in apps/web/src/content/operator.ts is a
#     placeholder. Today it refuses here, on purpose (PLAN.md, stage 5),
#   - after the build, when the built app's header rules are not apps/web/static/_headers byte for byte, when the
#     commit is not in the built app, when a page meant to be found has no file of its own or the sitemap is missing
#     (src/lib/site.ts), or when the built Worker is not `pulsebeam` on the custom domain pulsebeam.de with the day's
#     budget of 80 teams.
# The script never writes apps/web/static/_headers or the built copy of it, and prints no token and no account id
# (wrangler's own output names the Worker's addresses).
#
set -eu
: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID to the account the product lives in}"
cd "$(dirname "$0")/.."
refuse() {
  echo "production-deploy: refused: $1" >&2
  exit 1
}

[ -z "$(git status --porcelain)" ] || refuse "the tree has changes that are not committed"
commit=$(git rev-parse HEAD)
branch=$(git symbolic-ref --quiet --short HEAD || true)
tag=$(git tag --points-at HEAD | head -n 1)
if [ "$branch" != "main" ] && [ -z "$tag" ]; then
  refuse "HEAD is neither the branch main nor a tag (${branch:-detached})"
fi
[ -n "$(git branch -r --contains "$commit")" ] || refuse "commit $commit is in no remote branch: push it first"

pnpm --filter @pulsebeam/web release:check || refuse "release:check failed (placeholders in src/content/operator.ts)"

cd apps/web
# the product: the top level of the config, never an environment
env -u CLOUDFLARE_ENV VITE_COMMIT_SHA="$commit" pnpm build

cmp -s static/_headers dist/client/_headers || refuse "the built header rules are not static/_headers"
grep -rqF "$commit" dist/client/assets || refuse "the commit is not in the built app (VITE_COMMIT_SHA)"
for page in team-check devex-check anonym en/team-check en/devex-check en/anonymity sitemap; do
  [ -f "dist/client/$page.html" ] || [ -f "dist/client/$page.xml" ] || refuse "the build wrote no $page"
done
node -e 'const c = JSON.parse(require("fs").readFileSync("dist/pulsebeam/wrangler.json", "utf8"));
  const domain = (c.routes ?? []).some((r) => r.pattern === "pulsebeam.de" && r.custom_domain === true);
  if (c.name !== "pulsebeam" || !domain || c.vars?.DAILY_TEAMS !== "80") process.exit(1);' ||
  refuse "the built Worker is not pulsebeam on pulsebeam.de with 80 teams a day"

echo "production-deploy: deploying pulsebeam at $commit${tag:+ ($tag)}"
pnpm exec wrangler deploy
