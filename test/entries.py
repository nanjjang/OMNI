"""Read the actual Excel cells and decode pixels independently of OMNI."""
import sys
from io import BytesIO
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
for name in ("phone.png", "paper.png", "shown.png", "pass.png", "indigo.png"):
    with Image.open(directory / name) as image:
        codes = [code.text for code in zxingcpp.read_barcodes(image)]
        assert codes == ["V-009"], (name, codes)
with Image.open(directory / "pass.png") as jade, Image.open(directory / "indigo.png") as other:
    assert jade.getpixel((4, 4)) != other.getpixel((4, 4)), "Pass ignored the new label theme"
# A pass chosen from filtered search results must belong to that person,
# and must remain readable after shrinking and JPEG recompression.
with Image.open(directory / "filtered.png") as image, BytesIO() as payload:
    image.convert("RGB").resize((324, 468)).save(payload, "JPEG", quality=62)
    payload.seek(0)
    with Image.open(payload) as received:
        assert [code.text for code in zxingcpp.read_barcodes(received)] == ["A-003"]
print("Phone, paper and both themes carry V-009. A compressed filtered pass reads A-003. Excel kept literal text.")
