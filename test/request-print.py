"""Read the printed pages like a recipient. The decoder and inflater here
are independent of the ones producing the handout in Studio.
"""
import base64
import json
from pathlib import Path
import subprocess
import zlib

from PIL import Image
from pypdf import PdfReader, PdfWriter
import zxingcpp

folder = Path("work/handout")
reader = "https://nanjjang.github.io/OMNI/#inbox"


def read_pages(source, name, start=0):
    reference = json.loads((folder / (name + ".json")).read_text(encoding="utf8"))
    paper = reference["paper"]
    width, height = (210, 297) if paper == "A4" else (215.9, 279.4)
    pdf = PdfReader(source)
    size = reference["pages"]
    if source.parent == folder:
        assert len(pdf.pages) == size
    prefix = folder / name
    parts = {}
    group = total = None
    for page_no in range(start, start + size):
        page = pdf.pages[page_no]
        assert abs(float(page.mediabox.width) * 25.4 / 72 - width) < 0.6
        assert abs(float(page.mediabox.height) * 25.4 / 72 - height) < 0.6
        visible = page.extract_text()
        links = [
            item.get_object().get("/A", {}).get("/URI")
            for item in page.get("/Annots", [])
            if item.get_object().get("/Subtype") == "/Link"
        ]
        if reference["link"]:
            assert reader in links and set(links) == {reader}
            assert reference["expected"]["title"] in visible
        else:
            assert not links
            assert "Desk & Center" not in visible
            assert "private delivery note" not in visible
        raster = Path(str(prefix) + "-" + str(page_no - start + 1))
        page_id = str(page_no + 1)
        subprocess.run(
            [
                "pdftoppm", "-f", page_id, "-l", page_id, "-singlefile",
                "-r", "155", "-png", str(source), str(raster),
            ],
            check=True,
        )
        with Image.open(str(raster) + ".png") as image:
            codes = [
                qr.text
                for qr in zxingcpp.read_barcodes(
                    image, formats=zxingcpp.BarcodeFormat.QRCode
                )
            ]
        assert codes.count(reader) == int(reference["link"]), (source, page_no)
        for code in codes:
            if code == reader:
                continue
            tag, kind, version, session, index, count, body = code.split(":")
            assert (tag, kind, version) == ("OMNI", "REQUEST", "1")
            group = group or session
            total = total or int(count)
            assert group == session and total == int(count)
            assert int(index) not in parts
            parts[int(index)] = body
    assert total and sorted(parts) == list(range(1, total + 1))
    payload = "".join(parts[i] for i in sorted(parts))
    document = json.loads(
        zlib.decompress(base64.urlsafe_b64decode(payload + "===")).decode("utf8")
    )
    expected = reference["expected"]
    for key, value in expected.items():
        assert document[key] == value, (name, key)
    if not reference["link"]:
        # Hiding the *printed* title must leave the original data intact.
        assert document["title"].startswith("<b>Desk & Center</b>")
        assert document["note"] == "private delivery note"
    print(name, len(document["rows"]), "records from", total, "data codes across", size, "pages.")


if __name__ == "__main__":
    # Print an example in each language. Check the final combined PDF, too.
    workbook = PdfWriter()
    for lang in ("en", "ko"):
        source = folder / (lang + ".pdf")
        assert len(PdfReader(source).pages) == 1
        workbook.append(source)
    workbook.add_metadata({"/Title": "OMNI | Workshop schedule / 워크숍 일정 확인", "/Author": "OMNI"})
    final = Path("work/OMNI-QR-Workshop.pdf")
    with final.open("wb") as stream:
        workbook.write(stream)
    workbook.close()
    assert len(PdfReader(final).pages) == 2
    read_pages(final, "en")
    read_pages(final, "ko", start=1)
    read_pages(folder / "training.pdf", "training")
