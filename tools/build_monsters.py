# Bestiaire complet du SRD 5.1 pour l'app MJ.
# Usage : python3 tools/build_monsters.py <chemin vers Monsters.json de 5e-bits/5e-database>
# Écrit data/monsters.json. Les textes français des capacités et actions sont dans tools/monsters_fr.py
# (traduction libre du SRD, CC-BY-4.0) ; un texte absent est signalé et reste en anglais.
import json, os, re, sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_beasts import NAMES as BEASTS, m, ft_to_m
from monster_names import NAMES as OTHERS
try:
    from monsters_fr import translate
except ImportError:
    translate = None

NAMES = {**BEASTS, **OTHERS}
SIZE = {'Tiny': 'TP', 'Small': 'P', 'Medium': 'M', 'Large': 'G', 'Huge': 'TG', 'Gargantuan': 'Gig'}
TYPE = {'aberration': 'Aberration', 'beast': 'Bête', 'celestial': 'Céleste', 'construct': 'Créature artificielle', 'dragon': 'Dragon',
        'elemental': 'Élémentaire', 'fey': 'Fée', 'fiend': 'Fiélon', 'giant': 'Géant', 'humanoid': 'Humanoïde', 'monstrosity': 'Monstruosité',
        'ooze': 'Vase', 'plant': 'Plante', 'swarm of Tiny beasts': 'Nuée de bêtes TP', 'undead': 'Mort-vivant'}
SUB = {'any race': 'toute race', 'demon': 'démon', 'devil': 'diable', 'dwarf': 'nain', 'elf': 'elfe', 'gnoll': 'gnoll', 'gnome': 'gnome',
       'goblinoid': 'gobelinoïde', 'grimlock': 'torve', 'human': 'humain', 'kobold': 'kobold', 'lizardfolk': 'homme-lézard',
       'merfolk': 'homme-poisson', 'orc': 'orc', 'sahuagin': 'sahuagin', 'shapechanger': 'métamorphe', 'titan': 'titan'}
ALIGN = {'any alignment': 'tout alignement', 'any chaotic alignment': 'tout alignement chaotique', 'any evil alignment': 'tout alignement mauvais',
         'any non-good alignment': 'tout alignement non bon', 'any non-lawful alignment': 'tout alignement non loyal',
         'chaotic evil': 'chaotique mauvais', 'chaotic good': 'chaotique bon', 'chaotic neutral': 'chaotique neutre', 'lawful evil': 'loyal mauvais',
         'lawful good': 'loyal bon', 'lawful neutral': 'loyal neutre', 'neutral': 'neutre', 'neutral evil': 'neutre mauvais', 'neutral good': 'neutre bon',
         'neutral good (50%) or neutral evil (50%)': 'neutre bon (50 %) ou neutre mauvais (50 %)', 'unaligned': 'sans alignement'}
DMG = {'acid': 'acide', 'bludgeoning': 'contondant', 'cold': 'froid', 'fire': 'feu', 'lightning': 'foudre', 'necrotic': 'nécrotique',
       'piercing': 'perforant', 'poison': 'poison', 'psychic': 'psychique', 'radiant': 'radiant', 'slashing': 'tranchant', 'thunder': 'tonnerre',
       'damage from spells': 'dégâts des sorts', 'piercing from magic weapons wielded by good creatures': 'perforant des armes magiques maniées par des créatures bonnes'}
BPS = 'contondant, perforant et tranchant des armes non magiques'
for k, v in {'attacks (from stoneskin)': ' (peau de pierre)', 'weapons': '', "weapons that aren't adamantine": ' (sauf adamantium)',
             "weapons that aren't silvered": ' (sauf argentées)'}.items():
    DMG[f'bludgeoning, piercing, and slashing from nonmagical {k}'] = BPS + v
DMG["piercing and slashing from nonmagical weapons that aren't adamantine"] = 'perforant et tranchant des armes non magiques (sauf adamantium)'
SENSE = {'blindsight': 'vision aveugle', 'darkvision': 'vision dans le noir', 'tremorsense': 'perception des vibrations', 'truesight': 'vision véritable'}
MOVE = {'burrow': 'fouissement', 'climb': 'escalade', 'fly': 'vol', 'swim': 'nage'}
ARMOR = {'Leather Armor': 'armure de cuir', 'Hide Armor': 'armure de peaux', 'Plate Armor': 'harnois', 'Studded Leather Armor': 'cuir clouté',
         'Chain Shirt': 'chemise de mailles', 'Shield': 'bouclier', 'Scale Mail': "armure d'écailles", 'Chain Mail': 'cotte de mailles',
         'Breastplate': 'cuirasse', 'Splint Armor': 'clibanion', 'patchwork armor': 'armure rapiécée', 'armor scraps': "morceaux d'armure",
         'barding scraps': 'morceaux de barde'}
SPELL = {'Mage Armor': 'armure du mage', 'Barkskin': "peau d'écorce"}
ABIL = ('str', 'dex', 'con', 'int', 'wis', 'cha')
LANGS = {'Abyssal': 'abyssal', 'Aquan': 'aquatique', 'Auran': 'aérien', 'Blink Dog': 'chien esquiveur', 'Celestial': 'céleste', 'Common': 'commun',
         'Deep Speech': 'profond', 'Draconic': 'draconique', 'Druidic': 'druidique', 'Dwarvish': 'nain', 'Elvish': 'elfique', 'Giant Eagle': 'aigle géant',
         'Giant Elk': 'élan géant', 'Giant Owl': 'chouette géante', 'Giant': 'géant', 'Gnoll': 'gnoll', 'Gnomish': 'gnome', 'Goblin': 'gobelin',
         'Ignan': 'igné', 'Infernal': 'infernal', 'infernal': 'infernal', 'Orc': 'orc', 'Otyugh': 'otyugh', 'Primordial': 'primordial', 'Sahuagin': 'sahuagin',
         'Sphinx': 'sphinx', 'Sylvan': 'sylvestre', 'Terran': 'terreux', "Thieves' cant": 'jargon des voleurs', 'Undercommon': 'commun des profondeurs',
         'Winter Wolf': 'loup arctique', 'Worg': 'worg'}
PHRASES = [(' plus up to five other languages', " et jusqu'à cinq autres langues"), (' plus any two languages', ' et deux langues au choix'),
           ('all, ', 'toutes, '), ('any one language (usually Common)', 'une langue au choix (en général le commun)'),
           ('any four languages', 'quatre langues au choix'), ('any six languages', 'six langues au choix'), ('any two languages', 'deux langues au choix'),
           ('any one language', 'une langue au choix'), ('any languages it knew in life', 'les langues connues de son vivant'),
           ('understands all languages it knew in life', 'comprend les langues connues de son vivant'),
           ('understands all languages it spoke in life', 'comprend les langues parlées de son vivant'),
           ('the languages it knew in life', 'les langues connues de son vivant'), ('one language known by its creator', 'une langue connue de son créateur'),
           ('understands commands given in any language', 'comprend les ordres donnés dans toute langue'),
           ('understands the languages of its creator', 'comprend les langues de son créateur'),
           ('(works only with creatures that understand Abyssal)', "(seulement avec les créatures qui comprennent l'abyssal)"),
           ("(can't speak in boar form)", '(ne parle pas sous forme de sanglier)'), ('telepathy', 'télépathie'),
           (" but can't speak it", ' (sans le parler)'), (" but doesn't speak it", ' (sans le parler)'), (" but can't speak", ' (sans parler)'),
           ('understands ', 'comprend '), (', and ', ' et '), (' and ', ' et ')]


def langs(t):
    for a, b in PHRASES: t = t.replace(a, b)
    for a in sorted(LANGS, key=len, reverse=True): t = re.sub(rf'\b{re.escape(a)}\b', LANGS[a], t)
    return ft_to_m(t)


def ac_note(x):
    out = []
    for i, a in enumerate(x['armor_class']):
        t = a['type']
        if t == 'natural': s = 'armure naturelle'
        elif t == 'armor': s = ', '.join(ARMOR[y['name']] for y in a['armor']) if a.get('armor') else ARMOR[a['desc']]
        elif t == 'spell': s = f"{SPELL[a['spell']['name']]}"
        elif t == 'condition': s = 'à terre'
        else: s = ''
        if s: out.append(s if i == 0 else f"{a['value']} : {s}")
    return ' ; '.join(out)


def usage(u):
    if not u: return ''
    if u['type'] == 'recharge on roll': return ' (recharge 6)' if u['min_value'] == 6 else f" (recharge {u['min_value']}-6)"
    if u['type'] == 'per day': return f" ({u['times']}/jour)"
    return ' (recharge après un repos court ou long)'


def main(src):
    data = json.load(open(src, encoding='utf-8'))
    out, missing = [], []

    def text(x, kind, a):
        fr = translate(x, kind, a) if translate else None
        if not fr:
            missing.append((x['name'], kind, a['name'], a.get('desc', '')))
            fr = (a['name'], a.get('desc', ''))
        return [fr[0] + usage(a.get('usage')), fr[1]]

    for x in data:
        sp = [f"{m(re.match(r'[0-9]+', x['speed']['walk'])[0])} m" if x['speed'].get('walk') else '0 m']
        sp += [f"{fr} {m(re.match(r'[0-9]+', x['speed'][k])[0])} m" + (' (stationnaire)' if k == 'fly' and x['speed'].get('hover') else '')
               for k, fr in MOVE.items() if x['speed'].get(k)]
        saves, skills = {}, {}
        for p in x['proficiencies']:
            k = p['proficiency']['index']
            if k.startswith('saving-throw-'): saves[k[13:]] = p['value']
            else: skills[k[6:]] = p['value']
        sens = [f"{fr} {ft_to_m(x['senses'][k])}".replace('(blind beyond this radius)', '(aveugle au-delà)')
                .replace(' or ', ' ou ').replace('while deafened', 'si assourdi') for k, fr in SENSE.items() if x['senses'].get(k)]
        e = {'id': x['index'], 'fr': NAMES[x['name']], 'en': x['name'], 'cr': x['challenge_rating'], 'xp': x['xp'], 'prof': x['proficiency_bonus'],
             'size': SIZE[x['size']], 'type': 'swarm' if x['type'].startswith('swarm') else x['type'], 'tfr': TYPE[x['type']],
             'sub': SUB.get(x.get('subtype'), ''), 'align': ALIGN[x['alignment']],
             'ac': x['armor_class'][0]['value'], 'acn': ac_note(x), 'hp': x['hit_points'], 'hd': x['hit_points_roll'], 'sp': ', '.join(sp),
             'ab': [x[k] for k in ('strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma')],
             'sv': saves, 'sk': skills, 'vul': [DMG[d] for d in x['damage_vulnerabilities']], 'res': [DMG[d] for d in x['damage_resistances']],
             'imm': [DMG[d] for d in x['damage_immunities']], 'ci': [c['index'] for c in x['condition_immunities']],
             'sens': ', '.join(sens), 'pp': x['senses']['passive_perception'], 'lang': langs(x['languages'])}
        for key, src_key in (('tr', 'special_abilities'), ('act', 'actions'), ('rea', 'reactions'), ('leg', 'legendary_actions')):
            if x.get(src_key): e[key] = [text(x, key, a) for a in x[src_key]]
        out.append({k: v for k, v in e.items() if v not in ('', [], {}, None)})
    dup = [n for n, c in Counter(e['fr'] for e in out).items() if c > 1]
    if dup: print('Noms en double :', dup)
    out.sort(key=lambda e: e['fr'])
    with open(os.path.join(HERE, '..', 'data', 'monsters.json'), 'w', encoding='utf-8') as f:
        json.dump({'source': 'System Reference Document 5.1, Wizards of the Coast LLC', 'license': 'CC-BY-4.0',
                   'dataFrom': 'https://github.com/5e-bits/5e-database', 'monsters': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'monstres,', len(missing), 'textes non traduits')
    return missing


if __name__ == '__main__':
    miss = main(sys.argv[1])
    if '--missing' in sys.argv:
        for t in miss: print(*t, sep=' | ')
