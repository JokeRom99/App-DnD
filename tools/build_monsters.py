# Bestiaire du SRD 5.1 pour l'app MJ : écrit data/monsters.json.
# Usage : python3 tools/build_monsters.py <SRD_CC_v5.1_FR.pdf> <Monsters.json de 5e-bits/5e-database>
# Les textes et les valeurs viennent du SRD officiel en français (voir parse_srd_fr.py) ; le fichier de
# 5e-bits (licence MIT) donne le nom anglais, le type, les PX et sert à vérifier les valeurs.
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from monster_names import MONSTERS
from parse_srd_fr import parse

ABIL = ('strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma')
HEAD = {'sp': 'Vitesse', 'sv': 'Jets de sauvegarde', 'sk': 'Compétences', 'vul': 'Vulnérabilités aux dégâts', 'res': 'Résistances aux dégâts',
        'imm': 'Immunités (dégâts)', 'cit': 'Immunités (états)', 'sens': 'Sens', 'lang': 'Langues'}


def main(pdf, src):
    ref = {x['index']: x for x in json.load(open(src, encoding='utf-8'))}
    with open(os.path.join(HERE, '..', 'data', 'srd-2014.json'), encoding='utf-8') as f:
        conds = {c['fr'].lower(): c['id'] for c in json.load(f)['conditions']}
    out = {}
    for x in parse(pdf):
        idx, alt = MONSTERS[x['name']]
        r, h = ref[idx], x['head']
        eid = re.sub(r'-(human|vampire)$', '', idx.replace('-form', '')) if ',' in r['name'] else idx
        hp = re.match(r'(\d+) \((.+)\)', h['Points de vie'])
        ac = re.match(r'(\d+)\s*(.*)', h["Classe d'armure"])
        ab = [int(v) for v in re.findall(r'(\d+) \(', h['ab'])]
        assert ab == [r[k] for k in ABIL], x['name']
        cr = h['Facteur de puissance'].split()[0]
        assert {'1/8': .125, '1/4': .25, '1/2': .5}.get(cr) or float(cr) == r['challenge_rating'], x['name']
        for what, a, b in (('PV', int(hp[1]), r['hit_points']), ('CA', int(ac[1]), r['armor_class'][0]['value'])):
            if a != b: print(f'{x["name"]} : {what} {a} (5e-bits : {b}), valeur officielle gardée')
        e = {'id': eid, 'fr': x['name'], 'en': r['name'].split(',')[0], 'alt': alt, 'cr': r['challenge_rating'], 'xp': r['xp'], 'prof': r['proficiency_bonus'],
             'type': 'swarm' if r['type'].startswith('swarm') else r['type'], 'size': re.search(r'de taille (\w+)', x['kind'])[1],
             'kind': x['kind'][0].upper() + x['kind'][1:], 'ac': int(ac[1]), 'acn': re.sub(r'^\((.*)\)$', r'\1', ac[2]),
             'hp': int(hp[1]), 'hd': hp[2].replace(' ', '').replace('−', '-').replace('–', '-'), 'ab': ab,
             **{k: h.get(v, '') for k, v in HEAD.items()}, # les états viennent du texte officiel : 5e-bits confond « deafened » et « blinded »
             'ci': sorted(conds[t.strip()] for t in h.get(HEAD['cit'], '').split(',') if t.strip()),
             **{k: x[k] for k in ('tr', 'act', 'rea', 'leg', 'var')}, 'info': x['info']}
        if eid in out and out[eid] != {k: v for k, v in e.items() if v not in ('', [])}: print('Doublon différent :', x['name'])
        out[eid] = {k: v for k, v in e.items() if v not in ('', [])}
    miss = {i for i, _ in MONSTERS.values()} - {MONSTERS[e['fr']][0] for e in out.values()}
    if miss: print('Absents :', miss)
    # adresses des fiches AideDD en français, relevées sur le site (CA et PV identiques aux nôtres)
    with open(os.path.join(HERE, 'aidedd.json'), encoding='utf-8') as f:
        for eid, slug in json.load(f).items(): out[eid]['aide'] = slug
    # milieux et plans, relus par le MJ
    with open(os.path.join(HERE, 'places.json'), encoding='utf-8') as f:
        places = json.load(f)
    for eid, m in out.items(): m['env'], m['pla'] = places[eid]
    with open(os.path.join(HERE, '..', 'data', 'monsters.json'), 'w', encoding='utf-8') as f:
        json.dump({'source': 'Document de Référence du Système 5.1, Wizards of the Coast LLC', 'license': 'CC-BY-4.0',
                   'dataFrom': 'https://github.com/5e-bits/5e-database', 'monsters': list(out.values())}, f, ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'monstres')


if __name__ == '__main__':
    main(*sys.argv[1:3])
