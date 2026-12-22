// Project ref comes from the Supabase URL, so moving database only means changing env vars.
const PROJECT_REF = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/^https:\/\//, '').split('.')[0]
const SUPABASE_URL = `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`

export async function sql<T = Record<string, unknown>>(
  query: string,
  params: (string | number | boolean | null)[] = []
): Promise<T[]> {
  // Substitute every placeholder in one pass, so text inside a value (e.g. a name
  // containing "$2") can never be treated as a placeholder itself.
  const q = query.replace(/\$(\d+)/g, (match, n) => {
    const i = Number(n) - 1
    if (i < 0 || i >= params.length) return match
    const p = params[i]
    return p === null ? 'NULL' : `'${String(p).replace(/'/g, "''")}'`
  })

  const res = await fetch(SUPABASE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_MANAGEMENT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: q }),
  })

  const data = await res.json()
  if (!res.ok || data?.message) throw new Error(data?.message ?? `Supabase error ${res.status}`)
  return data as T[]
}
