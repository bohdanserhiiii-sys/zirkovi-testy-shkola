"""Збирає питання для всіх класів: src/data/g<N>/<тиждень>.json → data/grade<N>.json (N = 1…11).

1–4 класи — дитячий режим (mode "kids"): картки «Повторимо», факти дня, свята.
5–11 класи — режим для старших (mode "teen"): тести, розбір помилок і довідник правил (src/data/rules-g<N>.json).
Запуск: python3 src/build_data.py            — зібрати все й перевірити помилки
        python3 src/build_data.py --tags 7   — список тем (тегів) 7-го класу
"""
import json, glob, os, sys, datetime
from collections import Counter, defaultdict
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
GRADES = range(1, 12)
errs = []

def check(q, tag):
    t = q.get('type')
    if not q.get('q'): errs.append(tag + ' no q')
    if t in ('pick', 'count'):
        if not (0 <= q['a'] < len(q['o'])): errs.append(tag + ' bad a')
        if len(set(q['o'])) != len(q['o']): errs.append(tag + ' dup')
    elif t == 'tf':
        if not isinstance(q['a'], bool): errs.append(tag + ' tf')
    elif t == 'word':
        if Counter(q['w']) - Counter(q['l']): errs.append(tag + ' letters')
    elif t == 'pairs':
        if len({p[1] for p in q['p']}) != len(q['p']): errs.append(tag + ' pairs')
    else: errs.append(tag + ' type')
    if t == 'count' and str(q['n']) != q['o'][q['a']]: errs.append(tag + ' count')

def load(path, default):
    return json.load(open(path)) if os.path.exists(path) else default

def load_weeks(g):
    ws = []
    for f in sorted(glob.glob(f'src/data/g{g}/20??-??-w*.json')):
        d = json.load(open(f)); ws.append(d)
        for k, s in d['subjects'].items():
            for i, q in enumerate(s['questions']): check(q, f"g{g}/{d['id']}/{k}/{i}")
    return ws

ALL = {g: load_weeks(g) for g in GRADES}
holidays = load('src/data/holidays.json', []); facts = load('src/data/facts.json', [])
for h in holidays:
    for i, q in enumerate(h.get('quiz') or []): check(q, f"{h['id']}/{i}")
    if not h.get('facts') or not (h.get('d') or h.get('rule')): errs.append(h['id'] + ' incomplete')
if len({h['id'] for h in holidays}) != len(holidays): errs.append('holiday ids')
if any(len(f) != 2 or not f[1] for f in facts): errs.append('facts')
# Правила довідника: {"<код предмета>": {"name": "...", "topics": [{"t": "тема", "rules": ["...", ...], "ex": ["приклад", ...]}]}}
for g in GRADES:
    for k, sub in load(f'src/data/rules-g{g}.json', {}).items():
        for i, t in enumerate(sub.get('topics', [])):
            if not t.get('t') or not t.get('rules'): errs.append(f'rules g{g}/{k}/{i}')

# Чверті навчального року: I — вересень–жовтень, II — листопад–грудень, III — січень–березень, IV — квітень–травень
Q = {'09': 'I', '10': 'I', '11': 'II', '12': 'II', '01': 'III', '02': 'III', '03': 'III', '04': 'IV', '05': 'IV'}
ORDER = ['I', 'II', 'III', 'IV']

def build(g):
    weeks = ALL[g]; young = g <= 4; terms = {}
    for w in weeks:
        q = Q.get(w['id'][5:7])
        if q: terms.setdefault(q, []).append(w['id'])
    return {"grade": g, "mode": "kids" if young else "teen", "program": "Інтелект України",
            "updated": datetime.datetime.now().strftime("%Y-%m-%dT%H:%M"),
            "terms": [{"id": "q" + str(ORDER.index(k) + 1), "name": k + " чверть", "weeks": v}
                      for k, v in sorted(terms.items(), key=lambda x: ORDER.index(x[0]))],
            "weeks": weeks,
            "notes": load(f'src/data/notes-g{g}.json', load('src/data/notes.json', {}) if g == 2 else {}),
            "holidays": holidays if young else [], "facts": facts if young else [],
            "rules": load(f'src/data/rules-g{g}.json', {})}

if '--tags' in sys.argv:
    i = sys.argv.index('--tags'); g = int(sys.argv[i + 1]) if len(sys.argv) > i + 1 else 2
    t = defaultdict(Counter)
    for w in ALL[g]:
        for k, s in w['subjects'].items():
            for q in s['questions']: t[k][q.get('tag')] += 1
    print(json.dumps({k: dict(v) for k, v in t.items()}, ensure_ascii=False, indent=1)); sys.exit()
if errs: print('ERRORS', errs); sys.exit(1)
os.makedirs('data', exist_ok=True)
for g in GRADES:
    json.dump(build(g), open(f'data/grade{g}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'grade {g}: {len(ALL[g])} weeks, {sum(len(s["questions"]) for w in ALL[g] for s in w["subjects"].values())} q')
# data.js — вбудований запас для першого запуску без інтернету (2 клас як приклад; решта підтягується з сайту)
d = open('data/grade2.json').read(); open('data.js', 'w').write('window.ZT_DATA=' + d.replace('<', '\\u003c') + ';')
print('errors', errs)
