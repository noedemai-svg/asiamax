// Reçoit un lien partagé depuis le Raccourci iPhone. Vérifie la clé secrète
// du partageur, nettoie l'URL, évite les doublons (même canonical_url ->
// "aussi partagé par", sans recréer de job), crée un import_job et déclenche
// le worker via repository_dispatch.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const ALLOWED_HOSTS = ['instagram.com', 'tiktok.com', 'vm.tiktok.com']
const STRIP_PARAM_PREFIXES = ['utm_', 'igsh', 'si', 'fbclid', 'gclid', 'igshid']
const GITHUB_REPO = 'noedemai-svg/asiamax'

function cleanUrl(raw: string): string {
  const url = new URL(raw)
  for (const key of [...url.searchParams.keys()]) {
    if (STRIP_PARAM_PREFIXES.some((p) => key === p || key.startsWith(p))) {
      url.searchParams.delete(key)
    }
  }
  url.hash = ''
  return url.toString().replace(/\?$/, '')
}

function hostAllowed(raw: string): boolean {
  const host = new URL(raw).hostname.replace(/^www\./, '')
  return ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
}

// Le Raccourci iPhone affiche cette réponse telle quelle dans sa notification :
// texte lisible, jamais de JSON brut, encodage explicite (sinon les accents
// peuvent s'afficher mal selon le client qui lit la réponse).
function text(message: string, status = 200): Response {
  return new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text('Erreur : méthode non autorisée', 405)

  let body: { url?: string; token?: string }
  try {
    body = await req.json()
  } catch {
    return text('Erreur : corps JSON invalide', 400)
  }
  const rawUrl = body.url?.trim()
  const token = body.token?.trim().toLowerCase()
  if (!rawUrl || !token) return text('Erreur : url et token requis', 400)

  let canonicalUrl: string
  try {
    if (!hostAllowed(rawUrl)) {
      return text('Erreur : lien non reconnu (Instagram ou TikTok seulement)', 400)
    }
    canonicalUrl = cleanUrl(rawUrl)
  } catch {
    return text('Erreur : URL invalide', 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant dans les secrets de la fonction')
    return text('Erreur : configuration serveur incomplète (clé service manquante)', 500)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${serviceRoleKey}` } },
  })

  console.log('Recherche du token (longueur reçue :', token.length, ')')
  const { data: person, error: personError } = await supabase
    .from('person')
    .select('id')
    .eq('share_token', token)
    .maybeSingle()

  if (personError) {
    console.error('Erreur en cherchant la personne :', personError.message)
    return text(`Erreur : ${personError.message}`, 500)
  }
  if (!person) {
    console.log('Aucune personne avec ce share_token')
    return text('Clé invalide', 401)
  }

  const { data: existingSource, error: sourceError } = await supabase
    .from('source')
    .select('id, shared_by, also_shared_by')
    .eq('canonical_url', canonicalUrl)
    .maybeSingle()
  if (sourceError) {
    console.error('Erreur en cherchant la source :', sourceError.message)
    return text(`Erreur : ${sourceError.message}`, 500)
  }

  if (existingSource) {
    const alreadyCredited =
      existingSource.shared_by === person.id || (existingSource.also_shared_by ?? []).includes(person.id)
    if (!alreadyCredited) {
      await supabase
        .from('source')
        .update({ also_shared_by: [...(existingSource.also_shared_by ?? []), person.id] })
        .eq('id', existingSource.id)
    }
    return text('Déjà importé')
  }

  const { data: job, error: jobError } = await supabase
    .from('import_job')
    .insert({ url: canonicalUrl, shared_by: person.id, status: 'pending' })
    .select('id')
    .single()
  if (jobError || !job) {
    return text(`Erreur : ${jobError?.message ?? 'création du job impossible'}`, 500)
  }

  const dispatchRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('GH_DISPATCH_TOKEN')}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      event_type: 'import_place',
      client_payload: { job_id: job.id, url: canonicalUrl },
    }),
  })

  if (!dispatchRes.ok) {
    await supabase
      .from('import_job')
      .update({ status: 'error', failure_reason: `repository_dispatch : HTTP ${dispatchRes.status}` })
      .eq('id', job.id)
    return text('Réel ajouté, mais le déclenchement a échoué (on réessaiera)', 202)
  }

  return text('✓ Réel ajouté, fiche en préparation')
})
