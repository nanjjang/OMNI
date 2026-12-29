"""Read the rendered output, independently of the code used to draw it."""
import subprocess
from pathlib import Path
from PIL import Image
from pypdf import PdfReader
import zxingcpp


def check(name, paper, card, grid, gap, expected):
    filename = Path("work") / (name + ".pdf")
    pdf = PdfReader(filename)
    mm = 25.4 / 72
    cols, rows = grid
    count = cols * rows
    assert len(pdf.pages) == (len(expected) + count - 1) // count
    left = (paper[0] - cols*card[0] - (cols-1)*gap)/2
    top = (paper[1] - rows*card[1] - (rows-1)*gap)/2
    prefix = filename.with_suffix("")
    subprocess.run(["pdftoppm", "-r", "144", "-png", str(filename), str(prefix)], check=True)
    for page_number, page in enumerate(pdf.pages, 1):
        assert abs(float(page.mediabox.width) * mm - paper[0]) < 0.6
        assert abs(float(page.mediabox.height) * mm - paper[1]) < 0.6
        with Image.open(f"{prefix}-{page_number}.png") as image:
            factor = 144 / 25.4
            page_data = expected[(page_number-1)*count:page_number*count]
            raw = page.extract_text()
            assert "Print studio" not in raw and "PRIVATE-OMITTED" not in raw
            for i in range(count):
                x = left + (i % cols)*(card[0]+gap)
                y = top + (i // cols)*(card[1]+gap)
                box = tuple(round(v*factor) for v in (x,y,x+card[0],y+card[1]))
                codes = zxingcpp.read_barcodes(image.crop(box))
                if i >= len(page_data):
                    assert not codes, (page_number, i)
                    continue
                value = page_data[i]
                assert [code.bytes for code in codes] == [value.encode("utf-8")], (name, page_number, i, value, [code.text for code in codes])
                assert value in raw, (page_number, i, value)
    print("Decoded the QR payload in the correct physical cell for every card.", name, len(expected), "cards on", len(pdf.pages), "pages.")


codes = [("입장-" if n % 2 == 0 else "") + str(n).zfill(5) for n in range(2, 25)]
check("print-studio", (210, 297), (90, 60), (2, 4), 4, codes)
check("print-sheet", (215.9, 279.4), (60, 34), (3, 7), 3, codes)
