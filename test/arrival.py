"""Independently reconcile the actual sheets, including a duplicated arrival."""
from datetime import datetime, timezone
import sys
from openpyxl import load_workbook

def arrivals(path):
    sheet = load_workbook(path).active
    header, *rows = list(sheet.values)
    assert header == ("QR", "Name", "Details", "Code", "Arrived (UTC)")
    assert {r[0] for r in rows} == {f"A-{i:03d}" for i in range(1, 9)}
    assert len(rows) == 8
    assert rows[2][1:4] == ("Maya Chen", "DESIGN", "A-003")
    times = {r[0]: datetime.fromisoformat(r[4].replace("Z","+00:00")) for r in rows if r[4]}
    assert all(v.tzinfo == timezone.utc for v in times.values())
    return times

first, second, merged = map(arrivals, sys.argv[1:])
assert first.keys() == {"A-003", "A-007"}
assert second.keys() == {"A-003", "A-001"}
assert merged == {
    "A-001": second["A-001"],
    "A-003": min(first["A-003"], second["A-003"]),
    "A-007": first["A-007"],
}
print("Independent Excel reader confirmed three distinct arrivals and the earliest time across two desks.")
