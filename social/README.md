# social/ — produzione dei contenuti Instagram

| File | Cos'è |
|---|---|
| `PIANO-INSTAGRAM.md` | il piano editoriale: rubriche, tono, apertura account, misurazione |
| `calendario.md` | la coda pronta: didascalie da copiare, una sezione per settimana |
| `calendario.json` | la stessa coda in forma leggibile da script |
| `usati.json` | memoria dei contenuti già programmati, evita le ripetizioni |
| `cards/` | i PNG pronti da caricare, nominati con la data di pubblicazione |

## Rigenerare la coda

Serve `DATABASE_URL`. Su Windows, da PowerShell nella cartella del progetto:

```powershell
Get-Content .env.local | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
  $i = $_.IndexOf('='); [Environment]::SetEnvironmentVariable($_.Substring(0,$i).Trim(), $_.Substring($i+1).Trim())
}
node database/genera_calendario_social.mjs --settimane 8
```

Da Git Bash:

```bash
set -a && . ./.env.local && set +a
node database/genera_calendario_social.mjs --settimane 8
```

Opzioni:

- `--settimane N` quante settimane produrre (default 8)
- `--da AAAA-MM-GG` lunedì di partenza (default: il prossimo lunedì)
- `--reset` ricomincia da capo ignorando `usati.json`

Ogni lancio senza `--reset` **continua** da dove si era arrivati: i contenuti
già programmati non tornano.

## Esportare le immagini

Con il sito in esecuzione (`npm run dev` in un altro terminale):

```bash
node database/genera_card_social.mjs
node database/genera_card_social.mjs --solo 2026-09          # solo un mese
node database/genera_card_social.mjs --base https://stopvolley.it
```

Le card escono in `cards/`, formato 1080×1080 o 1080×1350 secondo la rubrica.

## Provare una card singola

Le immagini sono generate dalla rotta `/api/social`, che si può interrogare a
mano dal browser per provare una variante prima di metterla in coda:

```
/api/social?t=stat&f=1x1&k=IL%20NUMERO&n=42&h=ace%20in%20una%20sola%20partita&s=Goran%20Ivanisevic%20—%20Wimbledon%202001
/api/social?t=cover&f=1x1&h=SV&s=Archivio%20tennis%201980-2002
```

Parametri: `t` tipo (`stat`, `match`, `player`, `cultura`, `quote`, `cover`),
`f` formato (`1x1`, `4x5`, `9x16`), `k` etichetta, `n` numero, `h` titolo,
`s` sottotitolo, `nota` testo del piede a destra.
