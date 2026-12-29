"""A second XLSX reader checks values, styles, links between sheets and actual cell positions."""
import sys
from pathlib import Path
from zipfile import ZipFile
from openpyxl import load_workbook

folder = Path("work") / ("copies-" + sys.argv[1])
source = Path("examples/OMNI-Dispatch.xlsx")
before = load_workbook(source)
filled = load_workbook(folder / "filled.xlsx")
added = load_workbook(folder / "added.xlsx")


def same_parts(original, result, changed):
    with ZipFile(original) as a, ZipFile(result) as b:
        assert b.testzip() is None
        actual = {name for name in a.namelist() if a.read(name) != b.read(name)}
        assert actual == set(changed), actual


same_parts(source, folder / "filled.xlsx", ["xl/worksheets/sheet1.xml"])
same_parts(source, folder / "added.xlsx", [
    "[Content_Types].xml", "xl/_rels/workbook.xml.rels", "xl/workbook.xml"
])
assert before.sheetnames == filled.sheetnames == ["Dispatch", "Pickup"]
assert added.sheetnames == ["Dispatch", "Pickup", "결과 & notes"]
a, b, c = before["Dispatch"], filled["Dispatch"], added.worksheets[-1]
assert b.tables["DispatchList"].ref == "A1:F13"
assert b["A2"].value == "0007" and b["D2"].value == 2 and b["D2"].data_type == "n"
for row in a:
    for old in row:
        new = b[old.coordinate]
        assert old._style == new._style, old.coordinate
        if old.column == 5 and old.row >= 6:
            sku = a.cell(old.row, 2).value
            label = "#" + sku.split("-")[1] + " / " + a.cell(old.row, 3).value.upper()
            assert old.value is None and new.value == label, new.coordinate
        else:
            assert (old.value, old.data_type) == (new.value, new.data_type), old.coordinate
        assert c[old.coordinate].value == str(new.value), old.coordinate
assert c.freeze_panes == "A2" and c.auto_filter.ref == "A1:F13"
assert c["E11"].value == "#0004 / 부산"
# A deleted physical row and absent cell records must not shift the write.
sparse = load_workbook(folder / "sparse.xlsx").active
assert sparse["B2"].value == "=001 & <A>"
assert sparse["B3"].value is None and sparse["B4"].value is None
assert sparse["B5"].value == "=003 & <C>" and sparse["B5"].data_type == "s"
assert sparse["C5"].value == "C"
# Retained source metadata must not leak into a clean export.
mixed = load_workbook(folder / "mixed.xlsx")
assert mixed["Hidden data"].sheet_state == "hidden"
assert mixed["Hidden data"]["A2"].value == "OMIT-ME"
assert mixed["Overview"]["A2"].data_type == "f"
assert mixed["배송 12월"]["A2"].number_format == "00000"
assert mixed["OMNI"]["A2"].value == "00042"
clean = load_workbook(folder / "clean.xlsx")
assert clean.sheetnames == ["OMNI"] and clean.active["A2"].value == "00042"
print("Checked exact changed parts, retained styles, typed quantities, address gaps, literal strings and hidden-sheet isolation.")
