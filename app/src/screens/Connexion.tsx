import { useState } from 'react'
import { signInWithPassword } from '../lib/auth'

const TRIP_MEMBERS = [
  { name: 'Noé', email: 'noe.demai@edu.escp.eu' },
  { name: 'Hugo', email: 'hugo.meyrand@edu.escp.eu' },
]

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
        gap: 16,
        padding: 16,
      }}
    >
      <h1>ASIA MAX</h1>
      {!email ? (
        <>
          <p>Qui es-tu ?</p>
          <div style={{ display: 'flex', gap: 8 }}>
            {TRIP_MEMBERS.map((m) => (
              <button key={m.email} type="button" onClick={() => setEmail(m.email)}>
                {m.name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 280 }}
        >
          <label>
            Mot de passe
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </label>
          <button type="submit" disabled={submitting}>
            Se connecter
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(null)
              setPassword('')
              setStatus(null)
            }}
          >
            Changer de personne
          </button>
        </form>
      )}
      {status && <p>{status}</p>}
    </div>
  )
}
