// Source: the AI Literacy app database (Supabase). Calls one read-only public function
// (db/068_public_programme_metrics.sql, applied in the ai-literacy-dashboard repo) that returns aggregates only.
const URL_ = process.env.SUPABASE_URL || 'https://arexylratbxbunzcrplb.supabase.co';
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Uk8DgQWt4p1Ko5jRtjPa1g_9b6HnHni';

let cached;
async function fetchMetrics() {
  if (cached) return cached;
  const res = await fetch(`${URL_}/rest/v1/rpc/public_programme_metrics`, {
    method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: '{}'
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (cached = await res.json());
}

// Certified teachers as of each date. The total is exact for "now"; earlier dates subtract the teachers certified after
// that date, using the weekly counts (weeks start Monday, IST).
export async function certifiedTeachers(dates) {
  const m = await fetchMetrics();
  const weeks = m.certified_by_week || [];
  return dates.map((d) => {
    const later = weeks.filter((w) => w.week > weekStart(d)).reduce((s, w) => s + w.teachers, 0);
    // the week containing d is only partly done; count its certificates in full (they happen by Friday at the latest)
    return { date: d, value: m.teachers_certified - later };
  });
}

function weekStart(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
