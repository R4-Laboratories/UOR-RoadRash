"""Build the versioned static download from the verified dist directory."""
import hashlib
import json
from pathlib import Path
import zipfile

version = json.loads(Path("package.json").read_text())["version"]
out = Path("downloads", "v" + version)
out.mkdir(parents=True, exist_ok=True)
archive = out / "UOR-RoadRash-web.zip"
files = {p.relative_to("dist").as_posix(): p for p in Path("dist").rglob("*") if p.is_file()}
for name in ("app.json", ".nojekyll", "LICENSE"):
    files[name] = Path(name)
if files["app.holo"].read_bytes() != Path("app.holo").read_bytes():
    raise SystemExit("dist does not contain the current game prism")
with zipfile.ZipFile(archive, "w") as bundle:
    for name, source in sorted(files.items()):
        entry = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        bundle.writestr(entry, source.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
sums = [hashlib.sha256(path.read_bytes()).hexdigest() + "  " + path.name for path in (Path("app.holo"), archive)]
(out / "SHA256SUMS").write_text("\n".join(sums) + "\n")
