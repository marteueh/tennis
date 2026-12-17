import NextAuth from 'next-auth'
import { inviaLinkAccesso } from '@/lib/email-accesso'
import PostgresAdapter from '@auth/pg-adapter'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PostgresAdapter(pool),
  session: { strategy: 'database' },
  trustHost: true,
  providers: [
    // Accesso con link via email, spedito con Brevo (lib/email-accesso.ts).
    // L'id resta 'nodemailer' perché la pagina di accesso chiama signIn('nodemailer').
    {
      id: 'nodemailer',
      type: 'email',
      name: 'Email',
      maxAge: 24 * 60 * 60,
      sendVerificationRequest: ({ identifier, url, request }) =>
        inviaLinkAccesso({ email: identifier, url, request }),
    },
  ],
  pages: {
    signIn: '/auth/signin',
    verifyRequest: '/auth/verify-request',
    error: '/auth/error',
  },
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id   = user.id
        session.user.role = (user as { role?: string }).role ?? 'user'
      }
      return session
    },
  },
})

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email?: string | null
      name?: string | null
      image?: string | null
      role: string
    }
  }
}
