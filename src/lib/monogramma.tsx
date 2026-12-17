import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Monogramma «SV» di Stopvolley per favicon e icona iPhone: Bebas Neue
 * color carta su terracotta, gli stessi del logo. Generato in fase di build.
 */
export async function monogramma(lato: number) {
  const bebas = await readFile(path.join(process.cwd(), 'public', 'fonts', 'BebasNeue-Regular.ttf'))
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: '#B54A2C', color: '#F3EEE3',
          fontFamily: 'Bebas', fontSize: lato * 0.72, lineHeight: 1,
          letterSpacing: lato * -0.01, paddingTop: lato * 0.06,
        }}
      >
        SV
      </div>
    ),
    { width: lato, height: lato, fonts: [{ name: 'Bebas', data: bebas, style: 'normal', weight: 400 }] },
  )
}
