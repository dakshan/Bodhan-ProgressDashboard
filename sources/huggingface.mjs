// Source: Bodhan.AI's public models on Hugging Face (author bodhan-ai), as tracked by Model Pulse
// (https://huggingface.co/spaces/tardellirs/model-pulse?author=bodhan-ai). Its API keeps a daily history of the author's
// downloads and likes since September 2026, so past Fridays can be read back. Public data only.
const AUTHOR = 'bodhan-ai';
const API = process.env.MODEL_PULSE_URL || 'https://modelpulse.ifsp.dev';

let cached;
async function author() {
  if (cached) return cached;
  const res = await fetch(`${API}/api/author/${AUTHOR}`, { headers: { 'User-Agent': 'progress-dashboard' } });
  if (!res.ok) throw new Error(`Model Pulse ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (cached = await res.json());
}

// The value on the last day of history at or before each Friday (the history skips the odd day).
const series = (key) => async (dates) => {
  const { series: s } = await author();
  const out = dates.map((date) => {
    let i = -1;
    for (let k = 0; k < s.day.length && s.day[k] <= date; k++) i = k;
    return { date, value: i < 0 ? null : s[key][i] };
  });
  if (out.every((x) => x.value == null)) throw new Error('no values returned');
  return out;
};

export const downloadsAllTime = series('dl_all');
export const downloads30d = series('dl30');
export const likes = series('likes');

// Latest per-model figures, for the list under the cards.
const TASKS = {
  'automatic-speech-recognition': 'Speech to text', 'text-to-speech': 'Text to speech', 'image-to-text': 'Reading text in images (OCR)',
  'translation': 'Translation', 'text-generation': 'Text generation',
};
export async function modelList() {
  const a = await author();
  return {
    asOf: a.series.day.at(-1),
    link: `https://huggingface.co/spaces/tardellirs/model-pulse?author=${AUTHOR}`,
    models: (a.models || []).map((m) => ({
      id: m.id, name: m.id.split('/').pop(), url: `https://huggingface.co/${m.id}`,
      task: TASKS[m.pipeline_tag] || (m.pipeline_tag || '').replace(/-/g, ' '),
      downloads30d: m.dl30, downloadsAllTime: m.dl_all, likes: m.likes,
    })).sort((x, y) => y.downloads30d - x.downloads30d),
  };
}
