"""Read the actual Excel cells and decode pixels independently of OMNI."""
import sys
from pathlib import Path

import openpyxl
import zxingcpp
from PIL import Image

directory = Path(sys.argv[1])
sheet = openpyxl.load_workbook(directory / "saved.xlsx").active
assert sheet["A2"].data_type == "s", "An entered formula became executable"
assert list(sheet.values) == [
    ("Name", "Team", "Code"),
    ("=7+10", "Engineering", "A-001"),
    ("PRIVATE-7482", "Design", "A-003"),
]
for name in ("phone.png", "paper.png"):
    with Image.open(directory / name) as image:
        codes = [code.text for code in zxingcpp.read_barcodes(image)]
        assert codes == ["V-009"], (name, codes)
print("The phone and printout carry V-009. Excel kept the formula as literal text.")
