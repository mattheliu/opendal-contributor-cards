#!/bin/sh
# Build into dist/ and mirror it to /tmp for the local preview server (which
# cannot read ~/Desktop). Pass the clone's path, or keep one at .cache/repo.
set -e
cd "$(dirname "$0")/.."
node scripts/build.mjs "$@"
rsync -a --delete dist/ /private/tmp/opendal-cards-site/
echo "synced to /private/tmp/opendal-cards-site"
