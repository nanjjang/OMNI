"""Independently compare the joined workbook to the two input worksheets."""
from pathlib import Path
from sys import argv
from zipfile import ZipFile

from openpyxl import load_workbook


source = Path("examples/OMNI-Dispatch.xlsx")
target = Path(argv[1])
# Adding results must not rewrite either original sheet, its table or styles.
with ZipFile(source) as original, ZipFile(target) as copy:
    for part in original.namelist():
        if part.startswith(("xl/worksheets/", "xl/tables/")) or part == "xl/styles.xml":
            assert original.read(part) == copy.read(part), part

book = load_workbook(target)
assert book.sheetnames == ["Dispatch", "Pickup", "Pickup labels"], book.sheetnames
work = list(book["Dispatch"].values)[1:]
ref = {row[0]: row[2:] for row in list(book["Pickup"].values)[1:]}
result = list(book["Pickup labels"].values)
assert result[0] == ("Order", "Label", "Pickup time", "Collection point")
expected = [(order, "#" + sku.split("-")[1] + " / " + city.upper(), *ref[desk])
            for order, sku, city, count, label, desk in work]
assert result[1:] == expected, result
assert all(c.data_type == "s" for line in book["Pickup labels"] for c in line)
print("Every label, pickup window and address agrees with the original sheets. Both sheets, their tables and styles retained their original bytes.")
