import Link from 'next/link'
import { Logo } from './Logo'
import { SOCIAL } from '@/lib/site'

export function Footer() {
  return (
    <footer
      style={{
        borderTop: '2px solid var(--ink)',
        marginTop: 80,
        background: '#EFE9DB',
      }}
    >
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">

          {/* Testata + tagline */}
          <div className="md:col-span-2">
            <div style={{ marginBottom: 18 }}>
              <Logo variant="paper" />
            </div>
            <p
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: 'italic',
                fontSize: 14,
                lineHeight: 1.75,
                color: 'var(--muted)',
                maxWidth: 380,
              }}
            >
              Ogni partita di quei ventitré anni ha una storia che i numeri non raccontano da soli
              e le parole non raccontano senza i numeri. Noi le raccontiamo insieme.
            </p>
            {/* social: link testuali come il resto del piè di pagina, niente icone */}
            <p style={{ marginTop: 18, fontFamily: 'var(--font-sans)', fontSize: 13, color: 'var(--muted)' }}>
              Seguici su{' '}
              {SOCIAL.map((s, i) => (
                <span key={s.nome}>
                  {i > 0 && ' e '}
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer me"
                    style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2 }}
                  >
                    {s.nome}
                  </a>
                </span>
              ))}
            </p>
          </div>

          {/* Sezioni */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 9,
                fontWeight: 500,
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
                marginBottom: 16,
              }}
            >
              Sezioni
            </p>
            <nav className="flex flex-col gap-3">
              {[
                { href: '/partite',          label: 'Partite' },
                { href: '/giocatori',        label: 'Giocatori' },
                { href: '/tornei',           label: 'Tornei' },
                { href: '/la-voce-narrante', label: 'Le Voci Narranti' },
                { href: '/newsletter',       label: 'Newsletter' },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontSize: 13,
                    color: 'var(--muted)',
                    textDecoration: 'none',
                  }}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Tornei principali */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 9,
                fontWeight: 500,
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
                marginBottom: 16,
              }}
            >
              Grandi Slam
            </p>
            <nav className="flex flex-col gap-3">
              {[
                { href: '/tornei/australian-open', label: 'Australian Open' },
                { href: '/tornei/roland-garros',   label: 'Roland Garros' },
                { href: '/tornei/wimbledon',        label: 'Wimbledon' },
                { href: '/tornei/us-open',          label: 'US Open' },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontSize: 13,
                    color: 'var(--muted)',
                    textDecoration: 'none',
                  }}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Attributions */}
        <div
          style={{
            marginTop: 48,
            paddingTop: 24,
            borderTop: '1px solid rgba(var(--ink-rgb),0.08)',
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              <>Dati statistici: Jeff Sackmann / Tennis Abstract (CC-BY-NC-SA 4.0) —{' '}
                <a href="https://github.com/JeffSackmann/tennis_atp" target="_blank" rel="noopener noreferrer" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
                  github.com/JeffSackmann/tennis_atp
                </a></>,
              <>Video: canali YouTube ufficiali US Open (USTA), Australian Open, Roland Garros</>,
            ].map((content, i) => (
              <p key={i} style={{ fontFamily: "var(--font-sans)", fontSize: 11, lineHeight: 1.7, color: 'rgba(var(--ink-rgb),0.35)' }}>
                {content}
              </p>
            ))}
          </div>
          <p style={{ marginTop: 16, fontFamily: "var(--font-sans)", fontSize: 11, color: 'rgba(var(--ink-rgb),0.25)' }}>
            © {new Date().getFullYear()} Stopvolley · Progetto culturale non-commerciale ·{' '}
            <Link href="/privacy" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
              Privacy e cookie
            </Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
