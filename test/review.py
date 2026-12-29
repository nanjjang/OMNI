"""Read both versions with an independent spreadsheet application library."""
from openpyxl import load_workbook


def worksheet(name):
    book = load_workbook("work/" + name + ".xlsx", read_only=True)
    sheet = book.active
    values = []
    for row in sheet:
        assert not any(cell.data_type == "f" for cell in row)
        values.append([cell.value or "" for cell in row])
    book.close()
    return values


assert worksheet("Reviewed-Orders") == [
    ["Order", "Item", "City", "Quantity"],
    ["0007", "Desk lamp", "Porto", "2"],
    ["0102", "Day bag", "Vienna", "1"],
    ["0314", "Pencil set", "Paris", "3"],
    ["0026", "Oak shelf", "Kyoto", "4"],
    ["0081", "Travel case", "Taipei", "1"],
    ["0148", "Cloud chair", "Helsinki", "1"],
]

assert worksheet("replay-reviewed") == [
    ["Quantity", "Order", "City", "Item"],
    ["4", "0026", "Kyoto", "Oak shelf"],
    ["9", "0102", "Vienna", "Day bag"],
    ["3", "0314", "Paris", "Pencil set"],
    ["1", "0081", "Taipei", "Travel case"],
    ["2", "0007", "Porto", "Desk lamp"],
    ["1", "0148", "Helsinki", "Cloud chair"],
]
expected = [["Order", "Part", "City", "Qty", "Notes"]]
for i in range(142):
    if i == 29:
        continue
    city = "Revised 119" if i == 119 else "City " + str(i)
    expected.append([str(i // 2).zfill(5), "AB"[i % 2], city, str(i), "Unchanged " + str(i)])
expected.append(["00731", "V", "서울", "9", ""])
assert worksheet("accepted") == expected
full = worksheet("comparison-joined")
assert len(full) == 143
assert full[120] == ["00059", "B", "City 119", "119", "Unchanged 119", "=1+1", "Revised 119", "Z1"]
assert full[30][-3:] == ["", "", ""]
print("Verified selected cells, omitted fields, row order and unselected formula-like text in the side-by-side workbook.")
