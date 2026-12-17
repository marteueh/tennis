import { monogramma } from '@/lib/monogramma'

// 512 px: Google vuole un'icona quadrata multipla di 48 px per i risultati di ricerca
export const size = { width: 512, height: 512 }
export const contentType = 'image/png'

export default function Icon() {
  return monogramma(512)
}
