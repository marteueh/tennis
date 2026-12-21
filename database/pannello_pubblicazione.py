"""
Pagina locale per pubblicare a mano: card in ordine e pulsanti «Copia» per i
testi Instagram e Facebook. Uso: python database/pannello_pubblicazione.py
Scrive social/pubblica-oggi.html (apertura 21/12 + primo post del 22/12).
"""
import html, json, re
from pathlib import Path

R = Path(__file__).resolve().parent.parent
S = R / 'social'
post = []

# 1-5: post extra (primo blocco = Instagram, secondo = Facebook)
md = (S / 'apertura-extra.md').read_text(encoding='utf-8-sig')
for sez in re.split(r'\n## ', md)[1:]:
    titolo = sez.splitlines()[0]
    card = re.search(r'\*\*Card\*\*: `cards/([^`]+)`', sez).group(1)
    blocchi = re.findall(r'```\n(.*?)\n```', sez, re.S)
    storia = re.search(r'\*\*Storia\*\* \(facoltativa\): (.*)', sez)
    post.append(dict(quando='Lunedì 21/12, ora', titolo=titolo, card=card, ig=blocchi[0], fb=blocchi[1],
                     nota=('Storia facoltativa: ' + storia.group(1)) if storia else ''))

# 6: apertura (stesso testo sui due social: il link sta in bio)
guida = (S / 'APERTURA-ACCOUNT.md').read_text(encoding='utf-8')
testo = re.search(r'Didascalia del post di apertura:\n\n```\n(.*?)\n```', guida, re.S).group(1)
post.append(dict(quando='Lunedì 21/12, per ultimo', titolo='Apertura · STOPVOLLEY', card='2026-12-21-apertura.png',
                 ig=testo, fb=testo.replace('Tutto l\'archivio: link in bio.', 'Tutto l\'archivio: https://stopvolley.it/?utm_source=facebook&utm_medium=social&utm_campaign=apertura'),
                 nota='Dopo la pubblicazione: FISSALO IN ALTO su Instagram (dall\'app: … sul post → Fissa sul profilo) e sulla Pagina Facebook (… → Fissa in alto).'))

# 7: primo post del calendario
import sys; sys.path.insert(0, str(R / 'database'))
cal = json.loads((S / 'calendario.json').read_text(encoding='utf-8'))
p = cal['settimane'][0]['post'][0]
coda = (p.get('slug') or p.get('titolo') or '')[:40]
coda = re.sub(r'[^a-z0-9]+', '-', coda, flags=re.I).strip('-').lower()
post.append(dict(quando=f"Martedì 22/12 alle {p['ora']} (programmalo)", titolo=f"{p['rubrica']} · {p.get('numero','')}",
                 card=f"{p['data']}-{p['tipo']}-{coda}.png", ig=p['didascalia'], fb=p['didascaliaFacebook'],
                 nota='In Business Suite: invece di «Pubblica ora» scegli «Programma» con data 22/12 e ora ' + p['ora'] + '. ' + ('Storia la sera stessa: ' + p['storia'] if p.get('storia') else '')))

e = html.escape
righe = []
for i, x in enumerate(post, 1):
    assert (S / 'cards' / x['card']).exists(), x['card']
    righe.append(f'''<section><div class="img"><img src="cards/{e(x['card'])}" alt=""><a href="cards/{e(x['card'])}" download>{e(x['card'])}</a></div>
<div class="txt"><p class="q">{i}. {e(x['quando'])}</p><h2>{e(x['titolo'])}</h2>
<div class="box"><b>Instagram</b> <button onclick="copia(this)">Copia</button><pre>{e(x['ig'])}</pre></div>
<div class="box"><b>Facebook</b> <button onclick="copia(this)">Copia</button><pre>{e(x['fb'])}</pre></div>
{f'<p class="nota">{e(x["nota"])}</p>' if x['nota'] else ''}</div></section>''')

pagina = f'''<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>Stopvolley — pubblicazione a mano</title>
<style>body{{font:15px/1.5 system-ui;background:#f1ece2;color:#1c1a17;max-width:1100px;margin:auto;padding:24px}}
h1{{font-size:22px}} .guida{{background:#fff;padding:14px 18px;border-left:3px solid #b5482a}}
section{{display:flex;gap:24px;background:#fff;margin:22px 0;padding:18px}} .img{{flex:0 0 300px}} .img img{{width:300px;display:block;margin-bottom:6px}}
.img a{{font-size:12px;color:#666}} .txt{{flex:1;min-width:0}} .q{{color:#b5482a;font-weight:600;margin:0}} h2{{margin:2px 0 10px;font-size:18px}}
.box{{margin:10px 0}} pre{{white-space:pre-wrap;background:#f7f4ee;padding:10px;font:13px/1.45 system-ui;max-height:220px;overflow:auto}}
button{{background:#b5482a;color:#fff;border:0;padding:4px 12px;cursor:pointer}} .nota{{background:#fff4d6;padding:8px 10px;font-size:14px}}</style></head><body>
<h1>Stopvolley — pubblicazione a mano</h1>
<div class="guida">Da <b>business.facebook.com</b> → <b>Crea post</b>. Seleziona <b>sia Facebook sia Instagram</b>. Trascina la card nella zona «Media»
(oppure scaricala dal nome sotto l'immagine). Incolla il testo Instagram nel campo «Testo», poi attiva <b>Personalizza il post per piattaforma</b>
e sostituisci il testo nella scheda Facebook con quello Facebook. Controlla nell'anteprima che l'immagine non sia tagliata (se lo è: Ritaglia → Originale).
Pubblica i post <b>nell'ordine</b>, a qualche minuto l'uno dall'altro: l'apertura per ultima.</div>
{''.join(righe)}
<script>function copia(b){{navigator.clipboard.writeText(b.nextElementSibling.textContent);b.textContent='Copiato ✓';setTimeout(()=>b.textContent='Copia',1500)}}</script>
</body></html>'''
(S / 'pubblica-oggi.html').write_text(pagina, encoding='utf-8')
print(f'{len(post)} post in social/pubblica-oggi.html')
