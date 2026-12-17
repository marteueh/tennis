/**
 * Scrive in pagina uno o più nodi schema.org come un unico blocco JSON-LD
 * (@graph). "<" viene codificato perché un testo del database contenente
 * "</script>" non possa chiudere il tag.
 */
export function JsonLd({ nodi }: { nodi: Record<string, unknown>[] }) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodi }).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
