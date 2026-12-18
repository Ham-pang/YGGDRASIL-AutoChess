"""Sync the title and download version with main's first-parent history."""
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]
base = "811df371b8ebdbb69f048a1114fde2c8224be1dd"  # v122 初期登録
subjects = subprocess.check_output(
    ["git", "log", "--first-parent", "--format=%s", base + "..HEAD"],
    cwd=root, encoding="utf-8",
).splitlines()
version = 122 + sum(not subject.startswith("chore(version):") for subject in subjects)
page = root / "index.html"
source = page.read_bytes()
updated, count = re.subn(
    rb'(?<=<span id="versionBadge">Ver\. )\d+(?=</span>)',
    str(version).encode(), source,
)
if count != 1:
    raise SystemExit("Expected one versionBadge in index.html")
if updated != source:
    page.write_bytes(updated)
print(f"Ver. {version}")
