# Extrait les profils de monstres du SRD 5.1 officiel en français (PDF de Wizards of the Coast, CC-BY-4.0) :
#   https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_FR.pdf
# Utilisé par build_monsters.py. Nécessite : pip install pymupdf
import re
import pymupdf

SPELL = re.compile(r'(Sorts mineurs|\d+(er|e) niveau|\d+e? au \d+e niveau|À volonté|\d+/jour)\b.*:')
SECTIONS = {'Actions': 'act', 'Réactions': 'rea', 'Actions légendaires': 'leg'}


def lines(path):
    """Lignes de la partie « Monstres », dans l'ordre de lecture (deux colonnes) : liste de (saut avant la ligne, [(police, taille, texte)…])."""
    doc = pymupdf.open(path)
    first = max(i for i, p in enumerate(doc) if 'Monstres (A)' in p.get_text())
    for page in doc.pages(first):
        cols = ([], [])
        for b in page.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                x0, y0 = l['bbox'][:2]
                if y0 > 735: continue  # pied de page
                cols[x0 > 300].append((y0, x0, [(s['font'], round(s['size'], 1), s['text']) for s in l['spans']]))
        for col in cols:
            rows = []
            for y, x, sp in sorted(col, key=lambda t: (t[0], t[1])):
                if rows and abs(rows[-1][0] - y) < 3: rows[-1][1].append((x, sp))
                else: rows.append([y, [(x, sp)]])
            last = None
            for y, parts in rows:
                yield last is not None and y - last > 13.6, [s for _, sp in sorted(parts, key=lambda t: t[0]) for s in sp]
                if any(s[2].strip() for _, sp in parts for s in sp): last = y


def clean(t):
    t = t.replace('\u00ad', '').replace('\u00a0', ' ').replace('\u202f', ' ').replace('’', "'")
    return re.sub(r'[ \t]+', ' ', t).strip()


def parse(path):
    mons, skipped, cur, entry, sec, prev = [], [], None, None, None, []

    def add(text, gap=False):
        if not text.strip(): return
        old = entry[1]
        if old.endswith('-'): entry[1] = old + text.strip()
        elif (gap or text.startswith((' ', '\u2003')) or SPELL.match(text.strip())) and re.search(r'[.:!]\s*$', old) or SPELL.match(text.strip()): entry[1] = old + '\n' + text.strip()
        else: entry[1] = old.rstrip() + ' ' + text.strip()

    for gap, sp in lines(path):
        text = ''.join(t for _, _, t in sp)
        if not text.strip(): continue
        real = [s for s in sp if s[2].strip()]
        font, size, _ = real[0]
        bold = 'Bold' in font
        if bold and size >= 11.5 or size > 13:  # titre : nom de créature possible
            prev = [clean(text)] if not prev else prev + [clean(text)]
            entry = None
            continue
        if prev and font == 'Calibri-Italic' and re.search(r'de taille', text):
            cur = {'name': prev[-1], 'kind': clean(text), 'head': {}, 'tr': [], 'act': [], 'rea': [], 'leg': [], 'var': []}
            mons.append(cur)
            sec, entry, prev = 'head', None, []
            continue
        if prev: cur = None  # titre sans profil : texte de présentation
        prev = []
        if not cur: continue
        if clean(text) in SECTIONS and bold:
            sec, entry = SECTIONS[clean(text)], None
            continue
        if size >= 10.5:
            if clean(text).startswith('Variante'):
                entry = [clean(text), '']
                sec = 'var'
                cur['var'].append(entry)
            else:
                skipped.append((cur['name'], clean(text)))
                cur = None
            continue
        lead = ''
        for f, _, t in real:
            if 'Bold' in f: lead += t
            else: break
        if sec in ('head', 'tr') and lead and 'Italic' not in font and sec == 'head':
            key = clean(lead)
            if re.match(r'(FOR|DEX|CON)\b', key): entry = cur['head'].setdefault('ab', ['ab', '']); continue
            entry = [key, '']
            if key.endswith('.'): sec, entry[0] = 'tr', key.rstrip('.'); cur['tr'].append(entry)
            else: cur['head'][key] = entry
            add(text.replace(lead, '', 1) if text.startswith(lead) else text[len(lead):])
            continue
        start = lead and ('BoldItalic' in font or sec == 'leg') and len(clean(lead)) > 2
        if start:
            if sec == 'head': sec = 'tr'
            if entry and cur[sec] and entry is cur[sec][-1] and not entry[1] and entry[0].count('(') > entry[0].count(')'):
                entry[0] += ' ' + clean(lead).rstrip('.')
                add(text.split(lead.strip(), 1)[-1].lstrip())
                continue
            entry = [clean(lead).rstrip('.'), '']
            cur[sec].append(entry)
            i = text.index(lead.strip()) + len(lead.strip()) if lead.strip() in text else len(lead)
            add(text[i:].lstrip())
            continue
        if entry: add(text, gap)
        elif sec == 'head' and 'Italic' in font: cur['kind'] += ' ' + clean(text)  # suite de « … de taille M, »
    for x in mons:
        x['head'] = {k: clean(v[1]) for k, v in x['head'].items()}
        for s in ('tr', 'act', 'rea', 'leg', 'var'):
            x[s] = [[n, '\n'.join(clean(p) for p in d.split('\n')).lstrip('. ')] for n, d in x[s]]
    parse.skipped = skipped
    # Erreur de mise en page du PDF : le souffle de la gorgone est imprimé sous la goule
    by = {x['name']: x for x in mons}
    for a in [a for a in by['Goule']['act'] if a[0].startswith('Souffle pétrifiant')]:
        by['Goule']['act'].remove(a)
        by['Gorgone']['act'].append(a)
    # Présentation des PNJ, imprimée à la suite de leur dernière action : rangée à part
    for x in mons[[x['name'] for x in mons].index('Acolyte'):]:
        last = (x['rea'] or x['act'])[-1]
        if x['name'] == 'Éclaireur':  # deux lignes mélangées dans le PDF
            last[1] = last[1].replace("dégâts L'éclaireur, chasseur et traqueur chevronné, loue perforants.\n",
                                      "dégâts perforants. L'éclaireur, chasseur et traqueur chevronné, loue ")
        head, sep, info = re.split(NPC, last[1], maxsplit=1)
        last[1], x['info'] = head + sep, info
    # Même chose pour certaines bêtes et créatures diverses
    for x in mons:
        last = (x['rea'] or x['act'] or x['tr'])[-1]
        cut = re.split(BEASTS, last[1], maxsplit=1)
        if len(cut) > 1: last[1], x['info'] = cut
    def fix(t):
        for a, b in TYPOS: t = t.replace(a, b)
        return t
    for x in mons:
        x['info'] = fix(x.get('info', ''))
        for k in ('tr', 'act', 'rea', 'leg', 'var'): x[k] = [[fix(n), fix(d)] for n, d in x[k]]
    return mons


# Fin du texte de règles de la dernière action d'un PNJ
NPC = (r"(dégâts \w+\.|arme de corps à corps\.|attaque de corps à corps\.|en cas de réussite\.|crosse des druides\.)\s"
       r"(?=(?:Les|Le|L'|On|Il faut|Experts|Issus|Dirigeants|La catégorie)\b)")

# Coquilles du PDF (césures, accords, espaces)
TYPOS = (('enseigne-ments', 'enseignements'), ('grogne-ments', 'grognements'), ('Déluge(', 'Déluge ('), ('maximum de point de vie', 'maximum de points de vie'),
         ('Si La tarasque', 'Si la tarasque'), ('avec un arme de', 'avec une arme de'), ('Le nuée est', 'La nuée est'),
         ("L'éclaireur est avantagé aux tests de Sagesse (Perception) qui font intervenir l'ouïe ou l'odorat", "L'éclaireur est avantagé aux tests de Sagesse (Perception) qui font intervenir l'ouïe ou la vue"))

# Début de la présentation d'une bête, à la suite de sa dernière capacité
BEASTS = r'\s(?=(?:' + '|'.join((
    "L'aigle géant est une", "L'araignée de phase a la faculté", 'Pour attraper sa proie', "Plus petite qu'une araignée", 'Un arbre éveillé est', 'Un arbuste éveillé est',
    'Une autrache est', 'Le majestueux cervidé', 'Le chien du trépas est', 'Le chien esquiveur tient', 'Les chouettes géantes, qui', 'Le faucon de sang, qui',
    'La grenouille ne dispose', 'Comme ses cousins', 'On peut dresser un lézard', 'Le loup arctique, bête', 'Le mammouth, pachyderme', 'Les molosses sont',
    'Le piranha est', 'Plus petit que le requin', 'Le requin géant, qui', "Plus petit qu'un requin", 'Le scarabée de feu géant est', 'Le serpent volant est',
    'Le vautour géant est', 'Le worg est')) + '))'


if __name__ == '__main__':
    import sys, json
    json.dump(parse(sys.argv[1]), open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
