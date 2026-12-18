import fs from 'node:fs/promises'
import path from 'node:path'

/**
 * Card del calendario social in JPG, a un indirizzo pubblico.
 *
 * Instagram pubblica solo immagini JPEG che scarica da sé da un URL: le card
 * (generate in PNG da /api/social) si convertono in locale con
 * database/prepara_card_jpg.py e si copiano sul server in SOCIAL_CARDS_DIR,
 * fuori dall'app, così non serve ricompilare il sito a ogni nuova card.
 */
export const dynamic = 'force-dynamic'

const CARTELLA = process.env.SOCIAL_CARDS_DIR || '/home/users/tennis/files/social/cards'

export async function GET(_req: Request, { params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params
  // solo nomi semplici: niente percorsi, niente altre estensioni
  if (!/^[a-z0-9-]+\.jpg$/.test(nome)) {
    return new Response('Non trovata', { status: 404 })
  }
  try {
    const dati = await fs.readFile(path.join(CARTELLA, nome))
    return new Response(new Uint8Array(dati), {
      headers: {
        'content-type': 'image/jpeg',
        'cache-control': 'public, max-age=3600',
        'x-robots-tag': 'noindex',
      },
    })
  } catch {
    return new Response('Non trovata', { status: 404 })
  }
}
