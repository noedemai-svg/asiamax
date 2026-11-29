import { useState } from 'react'
import { signInWithPassword } from '../lib/auth'
import { TRIP_MEMBERS } from '../lib/person'

export function Connexion() {
  const [email, setEmail] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email) return
    setSubmitting(true)
    setStatus(null)
    const { error } = await signInWithPassword(email, password)
    setSubmitting(false)
    if (error) {
      setStatus(error.message)
      return
    }
    // la session est détectée automatiquement par useSession, rien d'autre à faire ici
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100svh',
        gap: 20,
        padding: 24,
      }}
    >
      <h1
        style={{
          margin: 0,
          fontFamily: 'var(--font-heading)',
          fontSize: 32,
          fontWeight: 700,
          letterSpacing: '0.04em',
          color: 'var(--color-accent)',
        }}
      >
        ASIA MAX
      </h1>
      {!email ? (
        <>
          <p style={{ color: 'var(--color-text-secondary)', margin: 0 }}>Qui es-tu ?</p>
          <div style={{ display: 'flex', gap: 10, width: '100%', maxWidth: 320 }}>
            {TRIP_MEMBERS.map((m) => (
              <button
                key={m.email}
                type="button"
                onClick={() => setEmail(m.email)}
                style={{
                  flex: 1,
                  minHeight: 72,
                  border: '1px solid var(--color-border)',
                  borderRadius: 16,
                  background: '#FFFFFF',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 17,
                  fontWeight: 700,
                  color: 'var(--color-ink)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {m.name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 320 }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              style={{
                fontSize: 15,
                minHeight: 46,
                border: '1px solid #D6CFC3',
                borderRadius: 12,
                padding: '0 12px',
                boxSizing: 'border-box',
                background: '#FFFFFF',
              }}
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            style={{
              minHeight: 48,
              borderRadius: 12,
              background: 'var(--color-accent)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            Se connecter
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(null)
              setPassword('')
              setStatus(null)
            }}
            style={{ minHeight: 40, background: 'none', border: 'none', fontSize: 13, fontWeight: 600 }}
          >
            Changer de personne
          </button>
        </form>
      )}
      {status && <p style={{ color: 'var(--color-accent)', fontSize: 13 }}>{status}</p>}
    </div>
  )
}
