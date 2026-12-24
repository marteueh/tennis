"""
Grafiche fisse dei canali social di Stopvolley, con i colori e i caratteri del sito.

  social/grafiche/facebook-copertina-A.png   copertina Pagina FB, solo tipografia
  social/grafiche/facebook-copertina-wilander-edberg.png   copertina Pagina FB con i ritratti d'epoca
  social/grafiche/crediti-copertina-wilander-edberg.txt     crediti delle foto (da incollare nella descrizione)
  social/grafiche/highlight-*.png            copertine delle storie in evidenza di Instagram
  social/grafiche/anteprima-*.png            come appaiono (area visibile da telefono, cerchio)

Copertina FB: 1640x624 (il doppio di 820x312, la misura da computer). Da telefono
Facebook taglia i lati e mostra la parte centrale (circa 1100 px): testo lì dentro.

Uso: python database/genera_grafiche_social.py
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance

RADICE = Path(__file__).resolve().parent.parent
OUT = RADICE / 'social' / 'grafiche'
OUT.mkdir(parents=True, exist_ok=True)

CARTA = (243, 238, 227)
INCHIOSTRO = (28, 26, 23)
ACCENTO = (181, 74, 44)
ORO = (156, 124, 62)

F = RADICE / 'public' / 'fonts'
def bebas(px): return ImageFont.truetype(str(F / 'BebasNeue-Regular.ttf'), px)
def serif(px, semi=False): return ImageFont.truetype(str(F / ('SourceSerif4-SemiBold.ttf' if semi else 'SourceSerif4-Regular.ttf')), px)
def corsivo(px): return ImageFont.truetype('C:/Windows/Fonts/georgiai.ttf', px)


def centra(d, testo, font, cx, y, colore, spaziatura=0):
    """Scrive testo centrato su cx (con spaziatura tra le lettere, come il logo del sito)."""
    if spaziatura == 0:
        w = d.textlength(testo, font=font)
        d.text((cx - w / 2, y), testo, font=font, fill=colore)
        return w
    larghezze = [d.textlength(c, font=font) for c in testo]
    w = sum(larghezze) + spaziatura * (len(testo) - 1)
    x = cx - w / 2
    for c, lw in zip(testo, larghezze):
        d.text((x, y), c, font=font, fill=colore)
        x += lw + spaziatura
    return w


def marchio(d, cx, y, altezza, colore=INCHIOSTRO, colore_righe=ORO):
    """STOPVOLLEY con sotto «— 1980 – 2002 —», come nell'intestazione del sito."""
    f = bebas(altezza)
    w = centra(d, 'STOPVOLLEY', f, cx, y, colore, spaziatura=altezza * 0.04)
    fs = serif(int(altezza * 0.2))
    ys = y + altezza * 0.98
    wt = centra(d, '1980 – 2002', fs, cx, ys, colore_righe, spaziatura=altezza * 0.035)
    yr = ys + altezza * 0.13
    lr = (w - wt) / 2 - altezza * 0.12
    d.line([(cx - w / 2, yr), (cx - w / 2 + lr, yr)], fill=colore_righe, width=max(2, altezza // 70))
    d.line([(cx + w / 2 - lr, yr), (cx + w / 2, yr)], fill=colore_righe, width=max(2, altezza // 70))
    return ys + altezza * 0.3


def grana(img, forza=6):
    """Leggera grana da carta stampata."""
    import random
    random.seed(7)
    rumore = Image.effect_noise(img.size, forza).convert('L')
    return Image.blend(img, Image.merge('RGB', [rumore] * 3), 0.035)


# ── Copertina A: tipografica ────────────────────────────────────────────────
W, H = 1640, 624
img = Image.new('RGB', (W, H), CARTA)
d = ImageDraw.Draw(img)
d.rectangle([0, 0, W, 10], fill=ACCENTO)
fondo = marchio(d, W / 2, 120, 210)
centra(d, "L'archivio del tennis degli anni d'oro", corsivo(40), W / 2, fondo + 40, INCHIOSTRO)
centra(d, 'TUTTE LE PARTITE DEGLI SLAM  ·  STATISTICHE  ·  VIDEO  ·  TOMMASI E CLERICI', serif(21, True), W / 2, fondo + 112, ACCENTO, spaziatura=2.2)
centra(d, 'stopvolley.it', serif(26), W / 2, H - 70, ORO, spaziatura=1.5)
img = grana(img)
try:
    img.save(OUT / 'facebook-copertina-A.png')
except OSError:
    print('copertina A aperta altrove: non riscritta')

# ── Copertina B: ritratti d'epoca ai lati, testo al centro ──────────────────
crediti_tutti = json.loads((RADICE / 'database' / 'foto_epoca.json').read_text(encoding='utf-8'))
def credito(file):
    for v in crediti_tutti.values():
        for x in v:
            if x['file'] == file:
                return x['credito']
    return ''

SINISTRA = [('bjorn-borg-2.jpg', 'Borg'), ('john-mcenroe.jpg', 'McEnroe'), ('mats-wilander.jpg', 'Wilander')]
DESTRA = [('ivan-lendl.jpg', 'Lendl'), ('boris-becker.jpg', 'Becker'), ('pete-sampras.jpg', 'Sampras')]

def ritratto(file, w, h):
    f = Image.open(RADICE / 'public' / 'foto-epoca' / file).convert('L')
    # via i margini: alcune foto hanno bordi chiari o cornici della scansione
    mw, mh = int(f.width * 0.07), int(f.height * 0.04)
    f = f.crop((mw, mh, f.width - mw, f.height - mh))
    f = ImageOps.fit(f, (w, h), centering=(0.5, 0.22))
    f = ImageEnhance.Contrast(f).enhance(1.08)
    # bicromia inchiostro → carta, come una stampa d'epoca
    return ImageOps.colorize(f, black=INCHIOSTRO, white=CARTA)

img = Image.new('RGB', (W, H), CARTA)
d = ImageDraw.Draw(img)
LS = 168   # larghezza di ogni ritratto
for i, (file, _) in enumerate(SINISTRA):
    img.paste(ritratto(file, LS, H), (i * LS, 0))
for i, (file, _) in enumerate(DESTRA):
    img.paste(ritratto(file, LS, H), (W - (3 - i) * LS, 0))
# filetti tra i ritratti e bordo d'accento sul lato interno
for x in [LS, 2 * LS, W - 2 * LS, W - LS]:
    d.line([(x, 0), (x, H)], fill=CARTA, width=4)
d.rectangle([3 * LS, 0, 3 * LS + 8, H], fill=ACCENTO)
d.rectangle([W - 3 * LS - 8, 0, W - 3 * LS, H], fill=ACCENTO)
cx = W / 2
fondo = marchio(d, cx, 150, 150)
centra(d, "L'archivio del tennis", corsivo(36), cx, fondo + 30, INCHIOSTRO)
centra(d, "degli anni d'oro", corsivo(36), cx, fondo + 76, INCHIOSTRO)
# Edberg non ha foto libere dei suoi anni: lo si nomina nel testo
centra(d, 'Da Borg a Sampras, da Wilander a Edberg', serif(22), cx, fondo + 128, ORO)
centra(d, 'SLAM  ·  STATISTICHE  ·  VIDEO', serif(19, True), cx, fondo + 168, ACCENTO, spaziatura=2.2)
centra(d, 'stopvolley.it', serif(24), cx, H - 62, ORO, spaziatura=1.5)
img = grana(img)
img.save(OUT / 'facebook-copertina-wilander-edberg.png')
righe = ['Foto, da sinistra:'] + [f'{n}: {credito(f)}' for f, n in SINISTRA + DESTRA]
(OUT / 'crediti-copertina-wilander-edberg.txt').write_text('\n'.join(righe) + '\n', encoding='utf-8')

# ── Anteprima copertine: area visibile da telefono ──────────────────────────
for nome in ['wilander-edberg']:
    c = Image.open(OUT / f'facebook-copertina-{nome}.png').convert('RGBA')
    velo = Image.new('RGBA', c.size, (0, 0, 0, 0))
    dv = ImageDraw.Draw(velo)
    visibile = int(H * 16 / 9)   # da telefono la copertina è circa 16:9
    x0 = (W - visibile) // 2
    dv.rectangle([0, 0, x0, H], fill=(0, 0, 0, 120))
    dv.rectangle([x0 + visibile, 0, W, H], fill=(0, 0, 0, 120))
    dv.rectangle([x0, 0, x0 + visibile - 1, H - 1], outline=(255, 255, 0, 255), width=3)
    Image.alpha_composite(c, velo).convert('RGB').save(OUT / f'anteprima-copertina-{nome}-telefono.png')

# ── Copertine delle storie in evidenza (Instagram) ──────────────────────────
# Instagram mostra solo un cerchio al centro: il segno sta nel quadrato centrale.
HIGHLIGHT = [
    ('australian-open', 'AO', 'Melbourne', ACCENTO),
    ('roland-garros', 'RG', 'Parigi', ACCENTO),
    ('wimbledon', 'W', 'Londra', ACCENTO),
    ('us-open', 'USO', 'New York', ACCENTO),
    ('il-numero', '№', 'Il numero', INCHIOSTRO),
    ('la-partita', '6-4', 'La partita', INCHIOSTRO),
    ('telecronache', 'T·C', 'Tommasi e Clerici', ORO),
]
fogli = []
for slug, segno, didascalia, fondo_col in HIGHLIGHT:
    img = Image.new('RGB', (1080, 1920), fondo_col)
    d = ImageDraw.Draw(img)
    # solo il segno, grande: il nome dell'evidenza lo scrive Instagram sotto il cerchio
    altezza = 560 if len(segno) <= 2 else 430
    f = bebas(altezza)
    bb = d.textbbox((0, 0), segno, font=f)
    d.text((540 - (bb[0] + bb[2]) / 2, 960 - (bb[1] + bb[3]) / 2), segno, font=f, fill=CARTA)
    img.save(OUT / f'highlight-{slug}.png')
    # anteprima nel cerchio, come la mostra Instagram
    q = img.crop((0, 420, 1080, 1500)).resize((220, 220), Image.LANCZOS)
    maschera = Image.new('L', (220, 220), 0)
    ImageDraw.Draw(maschera).ellipse([0, 0, 219, 219], fill=255)
    cerchio = Image.new('RGB', (220, 220), (255, 255, 255))
    cerchio.paste(q, (0, 0), maschera)
    fogli.append((cerchio, didascalia))

foglio = Image.new('RGB', (len(fogli) * 250 + 30, 320), (255, 255, 255))
df = ImageDraw.Draw(foglio)
for i, (c, t) in enumerate(fogli):
    foglio.paste(c, (30 + i * 250, 30))
    w = df.textlength(t, font=serif(20))
    df.text((30 + i * 250 + 110 - w / 2, 265), t, font=serif(20), fill=INCHIOSTRO)
foglio.save(OUT / 'anteprima-highlight.png')
print('Grafiche in', OUT)
for p in sorted(OUT.iterdir()):
    print(' ', p.name)
