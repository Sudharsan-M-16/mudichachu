"""Copy the exact public allowlist into an empty project directory."""
import shutil
from pathlib import Path

root = Path(__file__).resolve().parents[1]
target = root / "dist/mudichachu"
sources = {
    "site": "index.html style.css config.mjs story.mjs app.mjs social.png",
    "site/fonts": (
        "fraunces-latin-wght-italic.woff2 fraunces-latin-wght-normal.woff2 "
        "manrope-latin-wght-normal.woff2 noto-sans-tamil-tamil-wght-normal.woff2 "
        "fraunces.txt manrope.txt noto-sans-tamil.txt"
    ),
    "web": "icon.svg",
    "docs": "start-1440.png notice-390.png review-1440.png",
}
files = [root / base / name for base, names in sources.items() for name in names.split()]
target.mkdir(parents=True, exist_ok=True)
if target.resolve() != target or set(target.iterdir()) - {target / p.name for p in files}:
    raise SystemExit("Unexpected Pages output. Review dist/mudichachu.")
for file in files:
    dest = target / file.name
    if file.resolve() != file or dest.is_symlink():
        raise SystemExit("Refusing linked Pages asset")
    shutil.copyfile(file, dest)
print(f"Built {len(files)} public assets.")
