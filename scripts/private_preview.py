"""Package the built public sample for an offline review. No server or installation."""

import argparse
import base64
import hashlib
import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "dist/mudichachu"
MIME = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
}


def check(condition):
    if not condition:
        raise ValueError(
            "Check the Pages build and embedded assets before sharing the preview."
        )


def asset(path):
    check(path.resolve() == path and path.is_relative_to(ROOT) and path.is_file())
    return (
        "data:"
        + MIME[path.suffix]
        + ";base64,"
        + base64.b64encode(path.read_bytes()).decode()
    )


def policy_hash(source):
    return (
        "'sha256-"
        + base64.b64encode(hashlib.sha256(source.encode()).digest()).decode()
        + "'"
    )


def assemble(esbuild):
    # Only the allowlisted Pages tree is bundled. Leave provider code and media out.
    check((ROOT / "index.html").is_file() and ROOT.resolve() == ROOT)
    check(all(not file.is_symlink() for file in ROOT.rglob("*")))
    markup = (ROOT / "index.html").read_text()
    markup = re.sub(
        r'<link rel="(?:preload|modulepreload|stylesheet)"[^>]+>\n', "", markup
    )
    markup = re.sub(r' srcset="[^"]+" sizes="[^"]+"', "", markup)
    markup = markup.replace("icon.svg", asset(ROOT / "icon.svg")).replace(
        'src="campus.webp"', 'src="' + asset(ROOT / "campus.webp") + '"'
    )
    markup = markup.replace('<script type="module" src="capture.mjs"></script>', "")
    css = (
        (ROOT / "core/tokens.css").read_text() + "\n" + (ROOT / "style.css").read_text()
    )
    css = re.sub(
        r"(?<=url\()(?:\.\./)?(fonts/[a-z0-9-]+\.woff2|scenes\.webp|examples\.webp|icon\.svg)(?=\))",
        lambda match: asset(ROOT / match[1]),
        css,
    )
    check(all(url.startswith("data:") for url in re.findall(r"url\(([^)]+)\)", css)))
    markup = markup.replace(
        '<script type="module" src="app.mjs"></script>', "<style>" + css + "</style>"
    )
    screens = {p.name: asset(p) for p in sorted((ROOT / "screens").iterdir())}
    check(len(screens) == 12)
    markup = markup.replace("screens/capture.png", screens["capture.png"])
    js = (ROOT / "app.mjs").read_text()
    lookup = "'screens/'+asset+(steps===request?'.png':'.webp')"
    check(js.count(lookup) == 1)
    js = (
        "const localScreens="
        + json.dumps(screens)
        + ";\n"
        + js.replace(lookup, "localScreens[asset+(steps===request?'.png':'.webp')]")
    )
    bundle = subprocess.run(
        [
            str(esbuild.resolve(strict=True)),
            "--bundle",
            "--format=iife",
            "--minify",
            "--legal-comments=inline",
            "--target=chrome115",
        ],
        cwd=ROOT,
        capture_output=True,
        input=js,
        text=True,
        timeout=30,
        check=True,
    ).stdout
    check(
        "</script" not in bundle.lower()
        and "<script" not in markup
        and " srcset=" not in markup
    )
    policy = f"default-src 'none'; img-src data: blob:; script-src {policy_hash(bundle)}; style-src {policy_hash(css)}; font-src data:;"
    markup = markup.replace("default-src 'self';", policy).replace(
        "frame-src https://www.youtube-nocookie.com", "frame-src 'none'"
    )
    check(
        all(
            part in markup
            for part in (
                policy,
                "connect-src 'none'",
                "frame-src 'none'",
                "form-action 'none'",
            )
        )
    )
    # Include the font licenses even if someone moves just the self-contained HTML.
    licenses = "\n".join(
        html.escape(p.read_text()) for p in sorted((ROOT / "fonts").glob("*.txt"))
    )
    return markup.replace(
        "</body>",
        '<template id="fontLicenses">'
        + licenses
        + "</template><script>"
        + bundle
        + "</script>\n</body>",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "directory", type=Path, help="New local directory for the two HTML files"
    )
    parser.add_argument(
        "--esbuild", type=Path, required=True, help="Existing local esbuild executable"
    )
    args = parser.parse_args()
    output = args.directory.resolve()
    check(not output.is_relative_to(ROOT.parent))
    content = assemble(args.esbuild)
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    (output / "Open Mudichachu.html").write_text(content, encoding="utf-8")
    (output / "Phone.html").write_text(
        (Path(__file__).parent / "preview-phone.html").read_text(), encoding="utf-8"
    )
    print("Wrote a standalone desk and a 390 px phone view.")


if __name__ == "__main__":
    main()
