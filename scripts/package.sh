#!/usr/bin/env bash
# Builds dist/iris.zip, to upload in Glasshouse.
# The version comes from $VERSION, or else from the latest version tag.
# If .service-address exists, its URL becomes the default Plex service address in the zip.
set -euo pipefail
cd "$(dirname "$0")/.."
command rm -rf dist && mkdir -p dist/iris
cp -R launcher/. dist/iris/
version="${VERSION:-$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || echo 0.0.0)}"
version="${version#v}"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a MAJOR.MINOR.PATCH version: $version" >&2; exit 1; }
node -e '
  const fs = require("fs");
  for (const f of ["launcher.json", "appinfo.json"].map((n) => "dist/iris/" + n))
    fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), version: process.argv[1] }, null, 2));' "$version"
if [ -s .service-address ]; then
  node -e '
    const fs = require("fs"), f = "dist/iris/launcher.json", j = JSON.parse(fs.readFileSync(f, "utf8"));
    j.settings.find((s) => s.key === "service").default = fs.readFileSync(".service-address", "utf8").trim();
    fs.writeFileSync(f, JSON.stringify(j, null, 2));'
fi
(cd dist/iris && zip -qrX ../iris.zip . -x '.*')
command rm -rf dist/iris
unzip -l dist/iris.zip
echo "Iris $version"
