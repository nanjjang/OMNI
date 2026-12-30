"""Read Studio downloads with an independent Excel reader.

A review must leave unapproved values, types, styles, related tables
and every unrelated workbook member intact.
"""
from pathlib import Path
from sys import argv
from zipfile import ZipFile

from openpyxl import load_workbook

folder = Path(argv[1])
original = Path("examples/OMNI-Dispatch.xlsx")

for name, expected in [
    ("desk.xlsx", {"F11": "B3"}),
    ("both.xlsx", {"F11": "B3", "D11": 8}),
]:
    new = folder / name
    with ZipFile(original) as source, ZipFile(new) as result:
        assert set(source.namelist()) == set(result.namelist())
        changed = {n for n in source.namelist() if source.read(n) != result.read(n)}
        assert changed == {"xl/worksheets/sheet1.xml"}, changed
    before = load_workbook(original)["Dispatch"]
    after = load_workbook(new)["Dispatch"]
    assert after.dimensions == before.dimensions
    for row in before:
        for cell in row:
            target = after[cell.coordinate]
            assert target.value == expected.get(cell.coordinate, cell.value), cell.coordinate
            assert target.data_type == cell.data_type, cell.coordinate
            assert target.style_id == cell.style_id, cell.coordinate

cells = load_workbook(folder / "clean.xlsx")
assert len(cells.sheetnames) == 1
sheet = cells.active
assert sheet["A2"].value == "0460" and sheet["C2"].value == "=3+4"
assert sheet["C2"].data_type == "s"
assert sheet["C3"].value == "Keep" and sheet["D3"].value == "Only here"
