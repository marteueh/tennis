"""
Converte le card PNG di social/cards/ in JPG (Instagram accetta solo JPEG)
e le scrive in social/cards-jpg/, pronte da copiare sul server.

USO
    python database/prepara_card_jpg.py
    scp social/cards-jpg/*.jpg root@217.114.212.30:/home/users/tennis/files/social/cards/
    (poi, sul server: chown tennis: sui file copiati)

Converte solo le card nuove o cambiate (confronta la data dei file).
"""
from pathlib import Path

from PIL import Image

RADICE = Path(__file__).resolve().parent.parent
ORIGINE = RADICE / 'social' / 'cards'
DEST = RADICE / 'social' / 'cards-jpg'
DEST.mkdir(exist_ok=True)

fatte = 0
for png in sorted(ORIGINE.glob('*.png')):
    jpg = DEST / (png.stem + '.jpg')
    if jpg.exists() and jpg.stat().st_mtime >= png.stat().st_mtime:
        continue
    with Image.open(png) as im:
        # le card non hanno trasparenza, ma un fondo bianco evita sorprese
        fondo = Image.new('RGB', im.size, 'white')
        fondo.paste(im.convert('RGBA'), mask=im.convert('RGBA').split()[3])
        fondo.save(jpg, 'JPEG', quality=92, optimize=True, progressive=False)
    fatte += 1

print(f'{fatte} card convertite, {len(list(DEST.glob("*.jpg")))} in {DEST.relative_to(RADICE)}')
