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

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  let body: { url?: string; token?: string }
  try {
    body = await req.json()
  } catch {
    return new Response('Corps JSON invalide', { status: 400 })
  }
  const rawUrl = body.url?.trim()
  const token = body.token?.trim().toLowerCase()
  if (!rawUrl || !token) return new Response('url et token requis', { status: 400 })

  let canonicalUrl: string
  try {
    if (!hostAllowed(rawUrl)) {
      return new Response('Lien non reconnu (Instagram ou TikTok seulement)', { status: 400 })
    }
    canonicalUrl = cleanUrl(rawUrl)
  } catch {
    return new Response('URL invalide', { status: 400 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant dans les secrets de la fonction')
    return new Response('Configuration serveur incomplète (clé service manquante)', { status: 500 })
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
    return new Response(`Erreur de lecture (person) : ${personError.message}`, { status: 500 })
  }
  if (!person) {
    console.log('Aucune personne avec ce share_token')
    return new Response('Clé invalide', { status: 401 })
  }

  const { data: existingSource, error: sourceError } = await supabase
    .from('source')
    .select('id, shared_by, also_shared_by')
    .eq('canonical_url', canonicalUrl)
    .maybeSingle()
  if (sourceError) {
    console.error('Erreur en cherchant la source :', sourceError.message)
    return new Response(`Erreur de lecture (source) : ${sourceError.message}`, { status: 500 })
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
    return Response.json({ status: 'already_imported' })
  }

  const { data: job, error: jobError } = await supabase
    .from('import_job')
    .insert({ url: canonicalUrl, shared_by: person.id, status: 'pending' })
    .select('id')
    .single()
  if (jobError || !job) {
    return new Response(`Erreur création du job : ${jobError?.message}`, { status: 500 })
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
    return Response.json({ status: 'queued_dispatch_failed', job_id: job.id }, { status: 202 })
  }

  return Response.json({ status: 'queued', job_id: job.id })
})
