"""Read visible pixels with an independent decoder, including the phone preview."""
from pathlib import Path
from PIL import Image
import zxingcpp

payload = None
for name in ("Visitor-Badges.omni.png","phone-card.png","saved-card.jpg"):
    with Image.open(Path("work") / name) as image:
        codes = zxingcpp.read_barcodes(image, formats=zxingcpp.BarcodeFormat.QRCode)
        assert len(codes) == 1, (name,len(codes))
        if payload is None:
            payload = codes[0].text
        assert codes[0].text == payload, name
print(payload)
