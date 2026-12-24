#!/usr/bin/env bash
# Builds dist/iris.zip, to upload in Glasshouse.
# If .service-address exists, its URL becomes the default Plex service address in the zip.
set -euo pipefail
cd "$(dirname "$0")/.."
command rm -rf dist && mkdir -p dist/iris
cp -R launcher/. dist/iris/
if [ -s .service-address ]; then
  node -e '
    const fs = require("fs"), f = "dist/iris/launcher.json", j = JSON.parse(fs.readFileSync(f, "utf8"));
    j.settings.find((s) => s.key === "service").default = fs.readFileSync(".service-address", "utf8").trim();
    fs.writeFileSync(f, JSON.stringify(j, null, 2));'
fi
(cd dist/iris && zip -qrX ../iris.zip . -x '.*')
command rm -rf dist/iris
unzip -l dist/iris.zip
