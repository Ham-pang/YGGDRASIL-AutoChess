"""Build a numbered Pages site, leaving the development files unchanged."""
import argparse
from pathlib import Path
import re
import shutil
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("site", type=Path, help="New directory for the published game")
site = parser.parse_args().site

root = Path(__file__).resolve().parents[1]
if root / "assets" in site.resolve().parents:
    parser.error("The output directory must be outside assets")

base = "811df371b8ebdbb69f048a1114fde2c8224be1dd"  # v122 初期登録
# 旧ワークフローが main に書き戻していた採番コミットは数えない。
subjects = subprocess.check_output(
    ["git", "log", "--first-parent", "--format=%s", base + "..HEAD"],
    cwd=root, encoding="utf-8",
).splitlines()
version = 122 + sum(not subject.startswith("chore(version):") for subject in subjects)
source = (root / "index.html").read_bytes()
updated, count = re.subn(
    rb'(?<=<span id="versionBadge">Ver\. )dev(?=</span>)',
    str(version).encode(), source,
)
if count != 1:
    raise SystemExit("Expected one Ver. dev badge in index.html")

site.mkdir(parents=True)
(site / "index.html").write_bytes(updated)
shutil.copytree(root / "assets", site / "assets")
print(f"Ver. {version}")
