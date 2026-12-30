"""Copy the exact public allowlist (including canonical shared frontend core) into dist/mudichachu."""

import shutil
from pathlib import Path

root = Path(__file__).resolve().parents[1]
target = root / "dist/mudichachu"

# (source_path_relative_to_root, destination_relative_to_dist_mudichachu)
ASSETS = [
    ("site/index.html", "index.html"),
    *[
        (f"docs/screens/{name}.png", f"screens/{name}.png")
        for name in ("capture", "conflict", "review", "office", "takeaway", "complete")
    ],
    *[
        (f"docs/screens/{name}.webp", f"screens/{name}.webp")
        for name in ("packed", "clip", "hold", "ask", "compare", "collected")
    ],
    ("site/style.css", "style.css"),
    ("site/campus.webp", "campus.webp"),
    ("site/campus-small.webp", "campus-small.webp"),
    ("site/campus-medium.webp", "campus-medium.webp"),
    ("site/examples.webp", "examples.webp"),
    ("web/scenes.webp", "scenes.webp"),
    ("site/config.mjs", "config.mjs"),
    ("site/search-study.mjs", "search-study.mjs"),
    ("site/app.mjs", "app.mjs"),
    ("site/voice.mjs", "voice.mjs"),
    ("site/capture.mjs", "capture.mjs"),
    ("web/recorder.js", "core/recorder.mjs"),
    ("site/social.png", "social.png"),
    ("web/core/demo-story.mjs", "story.mjs"),
    ("web/core/demo-story.mjs", "core/demo-story.mjs"),
    ("web/core/tokens.css", "core/tokens.css"),
    ("web/core/notice-review.mjs", "core/notice-review.mjs"),
    ("web/core/thread.mjs", "core/thread.mjs"),
    ("web/core/revisions.mjs", "core/revisions.mjs"),
    ("web/core/recheck.mjs", "core/recheck.mjs"),
    ("web/core/recheck-ui.mjs", "core/recheck-ui.mjs"),
    ("web/core/source-find.mjs", "core/source-find.mjs"),
    ("web/core/source-ui.mjs", "core/source-ui.mjs"),
    ("web/core/staff-check.mjs", "core/staff-check.mjs"),
    ("web/core/staff-ui.mjs", "core/staff-ui.mjs"),
    ("web/core/thread-ui.mjs", "core/thread-ui.mjs"),
    ("web/core/spoken.mjs", "core/spoken.mjs"),
    ("web/core/device-voice.mjs", "core/device-voice.mjs"),
    ("web/core/desk-answer.mjs", "core/desk-answer.mjs"),
    ("web/core/ask-desk.mjs", "core/ask-desk.mjs"),
    ("web/core/next.mjs", "core/next.mjs"),
    ("web/core/visit.mjs", "core/visit.mjs"),
    ("web/core/visits.mjs", "core/visits.mjs"),
    ("web/core/counter-turns.mjs", "core/counter-turns.mjs"),
    ("web/core/collection-window.mjs", "core/collection-window.mjs"),
    ("web/core/pickup.mjs", "core/pickup.mjs"),
    ("web/core/changes.mjs", "core/changes.mjs"),
    ("web/core/announcement-ui.mjs", "core/announcement-ui.mjs"),
    ("web/core/pickup-ui.mjs", "core/pickup-ui.mjs"),
    ("web/core/model.mjs", "core/model.mjs"),
    ("web/core/runtime.mjs", "core/runtime.mjs"),
    ("web/core/demo-adapter.mjs", "core/demo-adapter.mjs"),
    ("web/core/handoff.mjs", "core/handoff.mjs"),
    ("web/core/public-share.mjs", "core/public-share.mjs"),
    ("web/core/live-adapter.mjs", "core/live-adapter.mjs"),
    ("web/core/first-draft.mjs", "core/first-draft.mjs"),
    ("web/core/collection-note.mjs", "core/collection-note.mjs"),
    ("web/core/desk-ui.mjs", "core/desk-ui.mjs"),
    ("web/fonts/fraunces-latin-wght-italic.woff2", "fonts/fraunces-latin-wght-italic.woff2"),
    ("web/fonts/fraunces-latin-wght-normal.woff2", "fonts/fraunces-latin-wght-normal.woff2"),
    ("web/fonts/manrope-latin-wght-normal.woff2", "fonts/manrope-latin-wght-normal.woff2"),
    ("web/fonts/noto-sans-tamil-tamil-wght-normal.woff2", "fonts/noto-sans-tamil-tamil-wght-normal.woff2"),
    ("web/fonts/noto-sans-devanagari-devanagari-wght-normal.woff2", "fonts/noto-sans-devanagari-devanagari-wght-normal.woff2"),
    ("web/fonts/noto-sans-devanagari.txt", "fonts/noto-sans-devanagari.txt"),
    ("web/fonts/noto-sans-bengali-bengali-wght-normal.woff2", "fonts/noto-sans-bengali-bengali-wght-normal.woff2"),
    ("web/fonts/noto-sans-bengali.txt", "fonts/noto-sans-bengali.txt"),
    ("web/fonts/noto-sans-gurmukhi-gurmukhi-wght-normal.woff2", "fonts/noto-sans-gurmukhi-gurmukhi-wght-normal.woff2"),
    ("web/fonts/noto-sans-gurmukhi.txt", "fonts/noto-sans-gurmukhi.txt"),
    ("web/fonts/noto-sans-gujarati-gujarati-wght-normal.woff2", "fonts/noto-sans-gujarati-gujarati-wght-normal.woff2"),
    ("web/fonts/noto-sans-gujarati.txt", "fonts/noto-sans-gujarati.txt"),
    ("web/fonts/noto-sans-oriya-oriya-wght-normal.woff2", "fonts/noto-sans-oriya-oriya-wght-normal.woff2"),
    ("web/fonts/noto-sans-oriya.txt", "fonts/noto-sans-oriya.txt"),
    ("web/fonts/noto-sans-telugu-telugu-wght-normal.woff2", "fonts/noto-sans-telugu-telugu-wght-normal.woff2"),
    ("web/fonts/noto-sans-telugu.txt", "fonts/noto-sans-telugu.txt"),
    ("web/fonts/noto-sans-kannada-kannada-wght-normal.woff2", "fonts/noto-sans-kannada-kannada-wght-normal.woff2"),
    ("web/fonts/noto-sans-kannada.txt", "fonts/noto-sans-kannada.txt"),
    ("web/fonts/noto-sans-malayalam-malayalam-wght-normal.woff2", "fonts/noto-sans-malayalam-malayalam-wght-normal.woff2"),
    ("web/fonts/noto-sans-malayalam.txt", "fonts/noto-sans-malayalam.txt"),
    ("web/fonts/fraunces.txt", "fonts/fraunces.txt"),
    ("web/fonts/manrope.txt", "fonts/manrope.txt"),
    ("web/fonts/noto-sans-tamil.txt", "fonts/noto-sans-tamil.txt"),
    ("web/icon.svg", "icon.svg"),
    ("docs/start-1440.png", "start-1440.png"),
    ("docs/notice-390.png", "notice-390.png"),
    ("docs/review-1440.png", "review-1440.png"),
]

if target.resolve() != target:
    raise SystemExit("Refusing linked output directory")
if target.exists():
    shutil.rmtree(target)
target.mkdir(parents=True, exist_ok=True)

for src_rel, dst_rel in ASSETS:
    src = root / src_rel
    dst = target / dst_rel
    if src.resolve() != src or not src.is_file():
        raise SystemExit(f"Missing or linked Pages asset: {src_rel}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.is_symlink():
        raise SystemExit(f"Refusing linked destination: {dst_rel}")
    shutil.copyfile(src, dst)

print(f"Built {len(ASSETS)} public assets.")
