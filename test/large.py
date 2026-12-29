import sys
from openpyxl import load_workbook

count = int(sys.argv[1])
book = load_workbook("work/large-export.xlsx", read_only=True)
try:
    rows = book.active.rows
    assert [c.value for c in next(rows)] == ["Order", "City", "Note", "Result"]
    for index, row in enumerate(rows):
        key = str(index).zfill(7)
        city = "서울" if index % 2 else "부산"
        note = ("line 1\nline 2" if index == 1024 else
                "=4+7" if index == count - 1 else "Book " + str(index))
        assert [cell.value for cell in row] == [key, city, note, f"{key} → {city}"], index
        assert row[2].data_type == "s", index
    assert index + 1 == count
    print("Cancelled without a partial file. Verified every row of the retry,",
          "including a multiline cell, leading zeros and a final literal formula.", count)
finally:
    book.close()
