#!/usr/bin/env python3
"""Будує data/schools.json для реєстрації: область → місто → школа.
Джерело: src/schools-src.b64 (gzip+base64 переліку шкіл-учасниць із відкритої сторінки
intellect-ukraine.org/parents/schools). Оновлення: замінити schools-src.b64 і запустити скрипт.
Ідентифікатор школи — 8 hex від sha1 повної назви (стабільний між оновленнями)."""
import base64, gzip, json, re, hashlib, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = re.sub(r'[^A-Za-z0-9+/=]', '', open(os.path.join(ROOT, 'src', 'schools-src.b64')).read())
src = json.loads(gzip.decompress(base64.b64decode(raw)))

TYPES = [('початкова школа','Початкова школа'),('спеціалізована школа','Спеціалізована школа'),
 ('загальноосвітня школа','Школа'),('ліцей','Ліцей'),('гімназія','Гімназія'),('колегіум','Колегіум'),
 ('навчально-виховний комплекс','НВК'),('нвк','НВК'),('зош','Школа'),('школа','Школа'),('академія','Академія'),
 ('заклад загальної середньої освіти','ЗЗСО'),('ззсо','ЗЗСО')]
CUT = re.compile(r'\s+(\S+\s+)?(міської|сільської|селищної|районної|обласної|районного|міської)\s+ради.*$|\s+(\S+ської|\S+цької)\s+(області|міської|сільської|селищної).*$', re.I)

def short(name):
    low = name.lower()
    num = re.search(r'№\s*(\d+(?:[-–]\d+)?)', name)
    typ = next((t for k, t in TYPES if k in low), None)
    named = re.search(r'(імені|ім\.)\s+([^,«»"()]+?)(?=\s+(\S+ської|\S+цької|міської|сільської|селищної|[A-ZА-ЯІЇЄҐ]\S+ради)|$|,)', name)
    if num and typ:
        s = f'{typ} № {num.group(1)}'
        if named: s += ' ім. ' + re.sub(r'\s+\S+ського\s+району.*$', '', named.group(2)).strip()
        return s
    q = re.findall(r'[«"]([^«»"]{2,40})[»"]', name)
    if q:
        inner = q[-1].strip()
        return (typ + ' ' if typ and typ.lower() not in inner.lower() else '') + '«' + inner + '»'
    s = CUT.sub('', name).strip(' ,')
    return s if len(s) <= 90 else s[:88].rsplit(' ', 1)[0] + '…'

regions = []
total = 0
for r in sorted(src, key=lambda r: r['name'].replace('І', 'И')):
    cities = r['cities']
    per = collections.defaultdict(list)
    for name, ci in zip(r['s'], r['c']):
        sid = hashlib.sha1(name.encode()).hexdigest()[:8]
        per[ci].append([sid, short(name), name])
    out_c = []
    for ci, city in list(enumerate(cities)) + [(-1, 'Інші заклади області')]:
        sch = per.get(ci, [])
        if not sch: continue
        cnt = collections.Counter(s[1] for s in sch)
        for s in sch:
            if cnt[s[1]] > 1: s[1] = s[2] if len(s[2]) <= 120 else s[2][:118] + '…'
        sch.sort(key=lambda s: (int(m.group(1)) if (m := re.search(r'№ (\d+)', s[1])) else 9999, s[1]))
        out_c.append({'n': city, 's': [[s[0], s[1]] if s[1] == s[2] else s for s in sch], **({'x': 1} if ci < 0 else {})})
        total += len(sch)
    regions.append({'n': r['name'], 'c': sorted(out_c, key=lambda c: (c.get('x', 0), c['n']))})
os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
json.dump({'v': 1, 'src': 'https://intellect-ukraine.org/parents/schools', 'r': regions},
          open(os.path.join(ROOT, 'data', 'schools.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('regions', len(regions), 'schools', total)
