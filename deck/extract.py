"""Turns a weekly AI CoE deck into public/details.json for the Details page.

Input: a deck as normalised JSON ({"slides": [[{"text": ...} | {"table": [[cell, ...], ...]}, ...], ...]}),
made by deck/from_pptx.py (an uploaded .pptx) or from the Google Slides API.
Slides are found by their eyebrow text ("05 · AI LITERACY PROGRAM", ...), not by number, so a moved slide still works.

Public-safe (Aravind, 2026-12-07): the page shows goals, milestones, numbers and each state's stage. It leaves out
meeting notes, officials and meeting dates, so state "update"/"next" text is reduced to a stage label here.

  python3 -I deck/extract.py deck.json public/details.json
"""
import json, re, sys
from datetime import date

GOALS = {  # 2027 goals, keyed by the label on the executive-summary slide
    'TEACHERS TRAINED': 'teachers', 'TUTOR BOT STUDENTS': 'tutor', 'FLN STUDENTS': 'fln', 'STATES TARGETED': 'states'}
# Which goals each initiative serves (Aravind, 2026-12-07)
INITIATIVE_GOALS = {
    'dpi': ['teachers', 'tutor', 'fln', 'states'],
    'tutorbot': ['tutor'],
    'classrooms': ['tutor', 'states'],
    'yuvamitra': ['tutor', 'states'],
    'research': ['teachers', 'tutor', 'fln', 'states'],
}
# How each initiative's next milestone moves its goals (plain words for outside readers; edit here)
INITIATIVE_HOW = {
    'dpi': 'Shared services every product runs on, so all four goals scale on one reliable platform.',
    'tutorbot': 'Reaching every grade 9–12 student in Andhra Pradesh would on its own pass the 0.5M student goal.',
    'classrooms': 'Brings the tutor and teaching assistant to states as one product, adding students and new states.',
    'yuvamitra': 'Readies the app for public release, opening a new route to students and states.',
    'research': 'Open benchmarks and better Indian-language models improve every product behind the goals.',
}
INITIATIVE_NAMES = {'dpi': 'DPI (EduAI stack)', 'tutorbot': 'Tutor Bot (Andhra Pradesh)', 'classrooms': 'Bodhan Classrooms',
                    'yuvamitra': 'YuvaMitra', 'research': 'Research'}
STATES = {'AP': 'Andhra Pradesh', 'AS': 'Assam', 'BH': 'Bihar', 'BR': 'Bihar', 'CG': 'Chhattisgarh', 'GJ': 'Gujarat', 'GO': 'Goa',
          'GA': 'Goa', 'MH': 'Maharashtra', 'OD': 'Odisha', 'RJ': 'Rajasthan', 'TN': 'Tamil Nadu', 'WB': 'West Bengal',
          'KA': 'Karnataka', 'KL': 'Kerala', 'UP': 'Uttar Pradesh', 'MP': 'Madhya Pradesh', 'TS': 'Telangana', 'PB': 'Punjab',
          'HR': 'Haryana', 'JH': 'Jharkhand', 'UK': 'Uttarakhand', 'HP': 'Himachal Pradesh', 'DL': 'Delhi'}
# Stage of engagement, most advanced first; the first rule whose words appear in a state's update + next text wins
STAGES = [
    ('rollout', 'Rolling out', r'\brollout\b(?!.*under planning)|\btraining\b|\bintegrated\b'),
    ('pilot', 'Pilot planned', r'\bpilot\b'),
    ('approved', 'Approved', r'\bapproval\b|\bapproved\b'),
    ('mou', 'MoU in progress', r'\bmou\b'),
    ('proposal', 'Proposal shared', r'\bproposal\b'),
    ('talks', 'In talks', r'.'),
]
MONTHS = {m: i for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], 1)}


def texts(slide): return [e['text'] for e in slide if 'text' in e]
def tables(slide): return [e['table'] for e in slide if 'table' in e]
ACRONYMS = {'DIKSHA', 'LLF', 'AI', 'FLN', 'KVS', 'NVS', 'TTT', 'DPI', 'STB', 'TAB', 'MOU', 'AP', 'TN', 'SCERT'}
def tidy(label):
    """'DIKSHA COURSES LIVE' -> 'DIKSHA courses live' (sentence case, acronyms kept)"""
    if not label.isupper(): return label
    words = [w if w.strip('.,()') in ACRONYMS else w.lower() for w in label.split()]
    s = ' '.join(words)
    return s[:1].upper() + s[1:]


def noise(t): return 'bodhan.ai' in t.lower() or t.startswith('©')


def find(slides, pattern):
    for s in slides:
        if any(re.search(pattern, t, re.I) for t in texts(s)[:3]): return s
    return None


def find_all(slides, pattern):
    return [s for s in slides if any(re.search(pattern, t, re.I) for t in texts(s)[:3])]


def parse_date(t):
    m = re.search(r'([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})', t) or re.search(r'(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})', t)
    if not m: return None
    a, b, y = m.groups()
    mon, d = (a, b) if a.isalpha() else (b, a)
    return date(int(y), MONTHS[mon[:3].lower()], int(d)).isoformat()


def deadline(t):
    m = re.search(r'([A-Za-z]{3})[a-z]*\s*[\'’]?\s*(\d{4}|\d{2})\b', t)
    if not m or m.group(1)[:3].lower() not in MONTHS: return None
    y = int(m.group(2)); y = y + 2000 if y < 100 else y
    return f'{y}-{MONTHS[m.group(1)[:3].lower()]:02d}'


def goals(slides):
    s = find(slides, r'TARGET\s*·\s*EXECUTIVE SUMMARY')
    if not s: return []
    t = [x for x in texts(s) if not noise(x)]
    out = []
    for i, x in enumerate(t):
        if x.upper() in GOALS and i > 0:
            out.append({'id': GOALS[x.upper()], 'value': t[i - 1], 'label': tidy(x),
                        'detail': t[i + 1] if i + 1 < len(t) else ''})
    return out


def initiatives(slides):
    s = find(slides, r'NEW INITIATIVES')
    if not s or not tables(s): return []
    out = []
    for row in tables(s)[0][1:]:
        name, objective, timeline = (row + ['', '', ''])[:3]
        key = re.sub(r'[^a-z]', '', name.lower())
        key = next((k for k in INITIATIVE_GOALS if k in key), key)
        out.append({'id': key, 'name': INITIATIVE_NAMES.get(key, name.title()), 'milestone': objective, 'due': deadline(timeline),
                    'dueLabel': timeline, 'goals': INITIATIVE_GOALS.get(key, []), 'how': INITIATIVE_HOW.get(key, '')})
    return out


def numbered_items(t):
    """['01', 'Title', 'Body', '02', ...] -> [{title, body}]"""
    out, i = [], 0
    while i < len(t):
        if re.fullmatch(r'0?\d{1,2}', t[i]) and i + 1 < len(t):
            title = t[i + 1]; body = t[i + 2] if i + 2 < len(t) and not re.fullmatch(r'0?\d{1,2}', t[i + 2]) else ''
            out.append({'title': tidy(title), 'body': body})
            i += 3 if body else 2
        else:
            i += 1
    return out


def ai_literacy(slides):
    s = find(slides, r'AI LITERACY PROGRAM')
    if not s: return None
    t = [x for x in texts(s) if not noise(x)]
    headline = t[1] if len(t) > 1 else ''
    kpis = []
    for i, x in enumerate(t[2:], 2):
        if len(x) <= 6 and i + 1 < len(t) and (t[i + 1].isupper() or t[i + 1].startswith('DIKSHA')) and not re.fullmatch(r'0?\d', x):
            k = {'value': x, 'label': tidy(t[i + 1])}
            if i + 2 < len(t) and not t[i + 2].isupper() and len(t[i + 2]) < 60 and not re.fullmatch(r'0?\d', t[i + 2]): k['note'] = t[i + 2]
            kpis.append(k)
    sections = [x for x in t if x.isupper() and '&' in x or x in ('ROLLOUT & PARTNERS', 'PLATFORMS & INTEGRATION')]
    cert = next((re.search(r'([\d,]+)\+?\s*certificates', x) for x in t if 'certificates' in x), None)
    return {'headline': headline, 'kpis': kpis, 'items': numbered_items(t), 'certificatesInDeck': cert.group(1) if cert else None}


def states(slides):
    out, seen = [], set()
    for s in find_all(slides, r'·\s*STATES'):
        t = [x for x in texts(s) if not noise(x)]
        for i, x in enumerate(t):
            if re.fullmatch(r'[A-Z]{2}', x) and x not in seen and i + 2 < len(t):
                seen.add(x)
                note = f'{t[i + 1]} {t[i + 2]}'.lower()
                stage = next(st for st in STAGES if re.search(st[2], note))
                out.append({'code': x, 'name': STATES.get(x, x), 'stage': stage[0], 'stageLabel': stage[1]})
    order = [st[0] for st in STAGES]
    return sorted(out, key=lambda r: (order.index(r['stage']), r['name']))


def tutor_bot(slides):
    s = find(slides, r'AP TUTOR BOT')
    if not s or not tables(s): return None
    rows = [r + ['', ''] for r in tables(s)[0][1:]]
    # public-safe: keep the reach rows (schools, students, launch); leave out support tickets, consent and officials
    keep = [r for r in rows if re.search(r'school|student|launch', ' '.join(r), re.I) and not re.search(r'sev\d|consent|nodal|officer', ' '.join(r), re.I)]
    return {'items': [{'title': r[0], 'goal': r[1], 'status': r[2]} for r in keep]}


def classrooms(slides):
    s = find(slides, r'BODHAN CLASSROOM')
    if not s: return None
    t = [x for x in texts(s) if not noise(x)]
    return {'headline': t[1] if len(t) > 1 else '', 'items': numbered_items(t[2:])}


def main(src, dst):
    deck = json.load(open(src))
    slides = deck['slides']
    title = ' '.join(texts(slides[0])) if slides else ''
    out = {
        'deck': deck.get('source', ''), 'updatedAsOf': parse_date(title),
        'goals': goals(slides), 'initiatives': initiatives(slides), 'aiLiteracy': ai_literacy(slides),
        'states': states(slides), 'tutorBot': tutor_bot(slides), 'classrooms': classrooms(slides),
    }
    missing = [k for k, v in out.items() if not v]
    json.dump(out, open(dst, 'w'), indent=1, ensure_ascii=False)
    print(f'wrote {dst}; updated as of {out["updatedAsOf"]}; missing: {missing or "none"}')
    return 1 if missing else 0


if __name__ == '__main__':
    sys.exit(main(*sys.argv[1:3]))
