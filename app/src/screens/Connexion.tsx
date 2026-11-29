import { useState } from 'react'
import { sendLoginCode, verifyLoginCode } from '../lib/auth'

const TRIP_MEMBERS = [
  { name: 'Noé', email: 'noe.demai@edu.escp.eu' },
  { name: 'Hugo', email: 'hugo.meyrand@edu.escp.eu' },
]

export function Connexion() {
  const [email, setEmail] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function handleChoose(chosenEmail: string) {
    setSending(true)
    setStatus(null)
    const { error } = await sendLoginCode(chosenEmail)
    setSending(false)
    if (error) {
      setStatus(error.message)
      return
    }
    setEmail(chosenEmail)
    setStatus(`Code envoyé à ${chosenEmail}.`)
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (!email) return
    setStatus('Vérification...')
    const { error } = await verifyLoginCode(email, code.trim())
    if (error) {
      setStatus(error.message)
      return
    }
    // la session est détectée automatiquement par useSession, rien d'autre à faire ici
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100svh', gap: 16, padding: 16 }}>
      <h1>ASIA MAX</h1>
      {!email ? (
        <>
          <p>Qui es-tu ?</p>
          <div style={{ display: 'flex', gap: 8 }}>
            {TRIP_MEMBERS.map((m) => (
              <button key={m.email} type="button" disabled={sending} onClick={() => handleChoose(m.email)}>
                {m.name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 280 }}>
          <label>
            Code reçu par email
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoFocus
            />
          </label>
          <button type="submit">Valider</button>
          <button type="button" onClick={() => setEmail(null)}>
            Changer de personne
          </button>
        </form>
      )}
      {status && <p>{status}</p>}
    </div>
  )
}
