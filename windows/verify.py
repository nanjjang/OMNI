from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import sys, subprocess
image=Image.new("RGB",(960,340),"white")
draw=ImageDraw.Draw(image)
font=ImageFont.truetype("C:/Windows/Fonts/malgun.ttf",36)
rows=[["도시","수량","가격"],["서울","128","4500"],["부산","242","8200"],["대전","315","6700"]]
for y,row in enumerate(rows):
    for x,value in enumerate(row):
        draw.text((55+315*x,20+75*y),value,font=font,fill="black")
source=Path('work/cities.png')
image.save(source)
target=Path('work/recognized.tsv')
target.unlink(missing_ok=True)
subprocess.run([sys.argv[1],'--ocr',str(source.resolve()),str(target.resolve())],check=True,timeout=20)
actual=target.read_text(encoding='utf-8').splitlines()
print(ascii(actual))
assert [line.split('\t') for line in actual]==rows

# The screenshot has no glyphs in the second of four user-defined columns.
# The price and quantity must remain in columns 4 and 3 instead of shifting.
target.unlink()
subprocess.run([sys.argv[1],"--ocr",str(source.resolve()),str(target.resolve()),"230,310,590"],check=True,timeout=20)
manual=[row.split("\t") for row in target.read_text(encoding="utf-8").splitlines()]
assert manual==[[name,"",quantity,price] for name,quantity,price in rows],manual
print("Verified an entirely blank guided column without shifting adjacent data.")
