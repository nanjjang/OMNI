import sys
from pathlib import Path
from openpyxl import Workbook, load_workbook
from PIL import Image, ImageChops, ImageStat

if sys.argv[1]=='prepare':
    book=Workbook()
    book.active.title="Catalog"
    book.active.append(["ID","City","Note"])
    book.active.append(["001","New York","A & B <C>"])
    book.active.append(["004","서울","=1+1"])
    book.active["C3"].data_type='s'
    book.save('work/source.xlsx')
    hidden=book.create_sheet("Hidden data",0)
    hidden.append(["Confidential"])
    hidden.append(["OMIT-ME"])
    hidden.sheet_state="hidden"
    cover=book.create_sheet("Overview",1)
    cover.append(["Not a data sheet"])
    cover.append(["=1+1"])
    orders=book.create_sheet("배송 12월")
    orders.append(["ID","City","Note"])
    orders.append([42,"인천","품목 A"])
    orders["A2"].number_format="00000"
    orders.append([74,"서울","품목 B"])
    orders["A3"].number_format="00000"
    book.save("work/multiple.xlsx")
else:
    ws=load_workbook("work/export.xlsx").active
    assert list(ws.values)==[("ID","City","Note","Result"),("001","New York","A & B <C>","001 — New York"),("004","서울","=1+1","004 — 서울")]
    assert ws["C3"].data_type=="s"
    named=load_workbook("work/named.xlsx").active
    assert list(named.values)[1:]==[("00042","인천","품목 A","00042 — 인천"),("00074","서울","품목 B","00074 — 서울")]
    assert named["A2"].data_type=="s" and named.freeze_panes=="A2"
    assert named.auto_filter.ref=="A1:D3"
    merged=load_workbook("work/joined.xlsx").active
    assert list(merged.values)[1:]==[("001","New York","A & B <C>","Oslo","A"),("004","서울","=1+1","서울","B")]
    source=Image.open('test/compression-source.png').convert('RGB')
    compressed=Image.open('work/out.webp').convert('RGB')
    size=Path('work/out.webp').stat().st_size
    assert size<=95*1024
    assert compressed.size==source.size
    error=ImageStat.Stat(ImageChops.difference(source,compressed)).rms
    print('XLSX roundtrip preserved Korean, literal formula and IDs. WebP bytes, dimensions and RGB RMS:',size,compressed.size,error)
    assert max(error)<12

