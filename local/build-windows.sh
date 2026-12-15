#!/bin/sh
# Windows GUI build for Valvet and the setup installer.
# Usage: build-windows.sh [output-dir]   (default: ../dist next to local/)
# Checks version metadata, fills the installer version placeholder, builds both
# GUI binaries, verifies their PE subsystem and embedded label, then prints the
# SHA-256 of Valvet.exe used by version.json and the updater.
set -eu
cd "$(dirname "$0")"
OUT=${1:-../dist}
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd)
# Frontend bundle is generated from js/manifest.json; rebuild when node exists,
# otherwise fail loudly if the committed bundle is stale.
if command -v node >/dev/null 2>&1; then
  node js/build.mjs
elif ! go test -run '^TestJSBundleIsFresh$' ./... >/dev/null 2>&1; then
  echo "build-windows.sh: js/app.js is stale and node is not installed; install Node or run 'node js/build.mjs'" >&2
  exit 1
fi
PY=${PYTHON:-python3}
if ! command -v "$PY" >/dev/null 2>&1; then PY=python; fi

LABEL=$("$PY" -c 'import re; t=open("update.go",encoding="utf-8").read(); m=re.search(r"appLabel = \"([^\"]+)\"", t); assert m; print(m.group(1))')

"$PY" - "$LABEL" <<'PY'
import json, os, re, sys
label = sys.argv[1]
src = open("update.go", encoding="utf-8").read()
ver = int(re.search(r"appVersion = (\d+)", src).group(1))
meta = json.load(open("../version.json", encoding="utf-8"))
problems = []
sha_ok = isinstance(meta.get("sha256"), str) and re.fullmatch(r"[0-9a-f]{64}", meta["sha256"]) is not None
mver = meta.get("version")
if mver == ver:
    want_url = f"https://github.com/qdxnnyq/valvet/releases/download/v{ver}/Valvet.exe"
    if meta.get("label") != label or meta.get("name") != label:
        problems.append("version.json label/name != appLabel")
    if meta.get("url") != want_url:
        problems.append(f"version.json url != {want_url}")
    if not sha_ok:
        problems.append("version.json sha256 is missing or invalid for the current version")
elif isinstance(mver, int) and mver < ver:
    # The release workflow writes version.json only after the GitHub release
    # is published, so while a new build runs main still names the last release.
    if not meta.get("label") or meta.get("label") != meta.get("name"):
        problems.append("version.json label/name differ")
    if meta.get("url") != f"https://github.com/qdxnnyq/valvet/releases/download/v{mver}/Valvet.exe":
        problems.append("version.json url does not match its own version")
    if not sha_ok:
        problems.append("version.json sha256 is missing or invalid")
else:
    problems.append(f"version.json version {mver} is ahead of appVersion {ver}; it must never advertise an unpublished build")
tag = os.environ.get("GITHUB_REF_NAME", "")
if tag.startswith("v") and tag != f"v{ver}":
    problems.append(f"tag {tag} != v{ver}")
if problems:
    raise SystemExit("version metadata mismatch:\n  " + "\n  ".join(problems))
PY

restore_setup() {
  "$PY" - <<'PY'
import pathlib
for path in (pathlib.Path("setup/ui.html"), pathlib.Path("setup/main.go")):
    bak = pathlib.Path(str(path) + ".bak")
    if bak.exists():
        path.write_text(bak.read_text(encoding="utf-8"), encoding="utf-8")
        bak.unlink()
PY
}
trap restore_setup EXIT

"$PY" - "$LABEL" <<'PY'
import pathlib, sys
label = sys.argv[1]
for path in (pathlib.Path("setup/ui.html"), pathlib.Path("setup/main.go")):
    text = path.read_text(encoding="utf-8")
    pathlib.Path(str(path) + ".bak").write_text(text, encoding="utf-8")
    swapped = text.replace("__VALVET__", label)
    if "__VALVET__" in swapped:
        raise SystemExit(f"{path}: version placeholder was not replaced")
    path.write_text(swapped, encoding="utf-8")
PY

export CGO_ENABLED=0
export GOOS=windows
export GOARCH=amd64
go build -trimpath -ldflags "-s -w -H windowsgui" -o "$OUT/Valvet.exe" .
cp -f "$OUT/Valvet.exe" ./setup/Valvet.exe
cp -f ./rsrc_windows_amd64.syso ./setup/rsrc_windows_amd64.syso
(
  cd setup
  go build -tags setup -trimpath -ldflags "-s -w -H windowsgui" -o "$OUT/ValvetSetup.exe" .
)
rm -f ./setup/Valvet.exe ./setup/rsrc_windows_amd64.syso
rm -f "$OUT/Velvet.exe" "$OUT/VelvetSetup.exe"  # old-name binaries must not ship

"$PY" - "$OUT" "$LABEL" <<'PY'
import hashlib, os, struct, sys
out, label = sys.argv[1], sys.argv[2].encode()
for name in ("Valvet.exe", "ValvetSetup.exe"):
    p = os.path.join(out, name)
    d = open(p, "rb").read(4096)
    e = struct.unpack_from("<I", d, 0x3C)[0]
    sub = struct.unpack_from("<H", d, e + 24 + 68)[0]
    print(p, "subsystem", sub, "bytes", os.path.getsize(p))
    if sub != 2:
        raise SystemExit(f"{p}: expected GUI subsystem 2")
blob = open(os.path.join(out, "Valvet.exe"), "rb").read()
if label not in blob:
    raise SystemExit("Valvet.exe is missing the version label")
if b"Velvet.exe" in blob and b"Valvet.exe" not in blob:
    raise SystemExit("Valvet.exe looks like a Velvet-only binary")
print("sha256", hashlib.sha256(blob).hexdigest())
PY
