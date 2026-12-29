"""Act as the other editor. Read/write a real workbook with openpyxl."""
import sys
from pathlib import Path
from zipfile import ZipFile
from openpyxl import load_workbook

out = Path(sys.argv[1])
file = out / "Sent.xlsx"
with ZipFile(file) as parts:
    # Excluded content should not even be present in hidden workbook parts.
    for name in parts.namelist():
        assert b"private-" not in parts.read(name)
        assert b"Internal" not in parts.read(name)

book = load_workbook(file)
assert len(book.worksheets) == 1
sheet = book.active
expected = [
    [f"{i // 2:04}", "B" if i % 2 else "A", "Hall"] for i in range(24)
]
assert list(sheet.values) == [
    ("ID", "Desk", "Room"),
    *[tuple(row) for row in expected],
]
for row in sheet:
    assert all(cell.data_type == "s" and cell.number_format == "@" for cell in row)

# Drop the first record, reverse the others and put the room first. Clear
# one value and include a line break which cannot go into a single line.
returned = list(reversed(expected[1:]))
sheet.delete_rows(1, sheet.max_row)
sheet.append(["Room", "Desk", "ID"])
for number, (code, desk, _) in enumerate(returned):
    text = f"Lab {23 - number}"
    if number == 2:
        text = ""
    elif number == 3:
        text = "North\nHall"
    sheet.append([text, desk, code])
book.save(out / "Returned.xlsx")

sheet["C2"] = "11"
book.save(out / "Zeros.xlsx")
sheet["C2"] = "0011"
sheet["A2"] = "=1+1"
book.save(out / "Formula.xlsx")
sheet["A2"] = "Lab 23"
sheet["C2"] = 11
book.save(out / "Number.xlsx")
sheet["C2"] = "0011"
sheet.row_dimensions[3].hidden = True
book.save(out / "Hidden.xlsx")
