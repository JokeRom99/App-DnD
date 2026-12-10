#!/usr/bin/env python3
"""Construit data/srd-2014.json à partir des fichiers JSON du projet 5e-bits/5e-database.

Usage :
    python3 tools/build_data.py DOSSIER_SOURCE

DOSSIER_SOURCE contient les fichiers bruts (Classes.json, Races.json, ...) téléchargés depuis
https://github.com/5e-bits/5e-database/tree/main/src/2014/en (fichiers 5e-SRD-*.json, renommés sans le préfixe).
Le contenu de jeu provient du System Reference Document 5.1 (Wizards of the Coast, CC-BY-4.0).
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(__file__))
from fr_names import FR

src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'srd-2014.json')

def load(name):
    with open(os.path.join(src, name + '.json'), encoding='utf-8') as f:
        return json.load(f)

def fr(kind, key, default):
    return FR.get(kind, {}).get(key, default)

ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha']

abilities = [{'id': a['index'], 'en': a['full_name'], 'fr': fr('abilities', a['index'], a['full_name']),
              'abbr': fr('abilities_abbr', a['index'], a['name'])}
             for a in load('Ability-Scores')]
abilities.sort(key=lambda a: ABIL.index(a['id']))

skills = [{'id': s['index'], 'ability': s['ability_score']['index'], 'en': s['name'],
           'fr': fr('skills', s['index'], s['name'])} for s in load('Skills')]
skills.sort(key=lambda s: s['fr'])

conditions = [{'id': c['index'], 'en': c['name'], 'fr': fr('conditions', c['index'], c['name']),
               'desc': c['desc']} for c in load('Conditions')]

# --- Capacités de classe -------------------------------------------------------------
features = {}
options = {}
for f in load('Features'):
    entry = {'en': f['name'], 'level': f['level'], 'desc': f['desc']}
    if f.get('parent'):
        options.setdefault(f['parent']['index'], []).append(f['index'])
    features[f['index']] = entry
for parent, opts in options.items():
    if parent in features:
        features[parent]['options'] = opts

# --- Classes -------------------------------------------------------------------------
levels = load('Levels')
subclasses = {s['index']: s for s in load('Subclasses')}
classes = []
for c in load('Classes'):
    cid = c['index']
    skill_choice = None
    for pc in c['proficiency_choices']:
        opts = [o['item']['index'] for o in pc['from'].get('options', []) if o.get('option_type') == 'reference']
        if opts and all(o.startswith('skill-') for o in opts):
            skill_choice = {'choose': pc['choose'], 'from': [o[len('skill-'):] for o in opts]}
            break
    other_choices = []
    for pc in c['proficiency_choices']:
        opts = [o.get('item', {}).get('index', '') for o in pc['from'].get('options', [])]
        if not (opts and all(o.startswith('skill-') for o in opts)) and pc.get('desc'):
            other_choices.append(pc['desc'])
    profs = [p['name'] for p in c['proficiencies'] if not p['index'].startswith('saving-throw')]
    base = sorted([l for l in levels if l['class']['index'] == cid and 'subclass' not in l], key=lambda l: l['level'])
    sub_levels = [l for l in levels if l['class']['index'] == cid and 'subclass' in l]
    sc = subclasses[c['subclasses'][0]['index']]
    sub_feat = {}
    for l in sub_levels:
        sub_feat.setdefault(l['level'], []).extend(f['index'] for f in l['features'])
    lv = []
    prev_asi = 0
    for l in base:
        sp = l.get('spellcasting') or {}
        slots = [sp.get('spell_slots_level_%d' % i, 0) for i in range(1, 10)]
        entry = {
            'level': l['level'], 'prof': l['prof_bonus'],
            'asi': l['ability_score_bonuses'] > prev_asi,
            'features': [f['index'] for f in l['features']],
            'subFeatures': sub_feat.get(l['level'], []),
            'cs': l.get('class_specific', {}),
        }
        prev_asi = l['ability_score_bonuses']
        if sp:
            entry['slots'] = slots
            if 'cantrips_known' in sp: entry['cantrips'] = sp['cantrips_known']
            if 'spells_known' in sp: entry['known'] = sp['spells_known']
        lv.append(entry)
    classes.append({
        'id': cid, 'en': c['name'], 'fr': fr('classes', cid, c['name']),
        'hitDie': c['hit_die'],
        'saves': [s['index'] for s in c['saving_throws']],
        'skillChoice': skill_choice,
        'otherChoices': other_choices,
        'proficiencies': profs,
        'equipment': [('%d× ' % e['quantity'] if e['quantity'] > 1 else '') + e['equipment']['name'] for e in c['starting_equipment']],
        'equipmentOptions': [o.get('desc') for o in c.get('starting_equipment_options', []) if o.get('desc')],
        'spellAbility': c['spellcasting']['spellcasting_ability']['index'] if c.get('spellcasting') else None,
        'subclassLevel': min(sub_feat) if sub_feat else 3,
        'subclass': {'id': sc['index'], 'en': sc['name'], 'fr': fr('subclasses', sc['index'], sc['name']),
                     'flavor': sc.get('subclass_flavor'), 'desc': sc.get('desc', [])},
        'levels': lv,
    })

# --- Races ---------------------------------------------------------------------------
traits = {t['index']: {'en': t['name'], 'desc': t['desc']} for t in load('Traits')}
subraces = {s['index']: s for s in load('Subraces')}
def bonuses(lst):
    return {b['ability_score']['index']: b['bonus'] for b in lst}
races = []
for r in load('Races'):
    entry = {
        'id': r['index'], 'en': r['name'], 'fr': fr('races', r['index'], r['name']),
        'speed': r['speed'], 'size': r['size'], 'bonuses': bonuses(r['ability_bonuses']),
        'languages': [l['name'] for l in r['languages']],
        'traits': [t['index'] for t in r['traits']],
        'info': {k: r.get(k) for k in ('age', 'alignment', 'size_description', 'language_desc')},
        'subraces': [],
    }
    if r.get('ability_bonus_options'):
        o = r['ability_bonus_options']
        entry['bonusChoice'] = {'choose': o['choose'], 'amount': 1,
                                'from': [x['ability_score']['index'] for x in o['from']['options']]}
    if r['index'] == 'half-elf':
        entry['extraSkills'] = 2  # Polyvalence (Skill Versatility)
    for s in r['subraces']:
        s = subraces[s['index']]
        entry['subraces'].append({'id': s['index'], 'en': s['name'], 'fr': fr('subraces', s['index'], s['name']),
                                  'desc': s['desc'], 'bonuses': bonuses(s['ability_bonuses']),
                                  'traits': [t['index'] for t in s['racial_traits']]})
    races.append(entry)

# --- Historiques ---------------------------------------------------------------------
backgrounds = []
for b in load('Backgrounds'):
    def strings(key):
        o = b.get(key)
        if not o: return []
        out = []
        for x in o['from']['options']:
            out.append(x.get('string') or x.get('desc') or '')
        return out
    backgrounds.append({
        'id': b['index'], 'en': b['name'], 'fr': fr('backgrounds', b['index'], b['name']),
        'skills': [p['index'][len('skill-'):] for p in b['starting_proficiencies'] if p['index'].startswith('skill-')],
        'languages': b.get('language_options', {}).get('choose', 0),
        'equipment': [e['equipment']['name'] for e in b['starting_equipment']] + ['%d %s' % (b['starting_gold']['quantity'], 'po')],
        'feature': b['feature'],
        'traits': strings('personality_traits'), 'flaws': strings('flaws'), 'bonds': strings('bonds'),
        'ideals': [x['desc'] for x in b['ideals']['from']['options']] if b.get('ideals') else [],
    })

# --- Sorts ---------------------------------------------------------------------------
spells = []
for s in load('Spells'):
    spells.append({
        'id': s['index'], 'en': s['name'], 'level': s['level'],
        'school': s['school']['index'],
        'classes': [c['index'] for c in s['classes']],
        'time': s['casting_time'], 'range': s['range'],
        'comp': ', '.join(s['components']),
        'material': s.get('material'), 'duration': s['duration'],
        'conc': s['concentration'], 'ritual': s['ritual'],
        'desc': s['desc'], 'higher': s.get('higher_level', []),
    })
# Erreurs de la base source, corrigées d'après le Manuel des joueurs (vérifiées avec la liste AideDD)
SPELL_FIX = {
    'create-food-and-water': {'classes': ['cleric', 'paladin']},
    'divination': {'classes': ['cleric']},
    'meld-into-stone': {'classes': ['cleric', 'druid']},
    'faerie-fire': {'classes': ['bard', 'druid']},
    'arcane-eye': {'classes': ['wizard']},
    'mass-heal': {'school': 'evocation'},
    'mass-cure-wounds': {'school': 'evocation'},
    'revivify': {'school': 'necromancy'},
}
for s in spells:
    s.update(SPELL_FIX.get(s['id'], {}))
spells.sort(key=lambda s: (s['level'], s['en']))

schools = {m['index']: fr('schools', m['index'], m['name']) for m in load('Magic-Schools')}

# Le SRD donne la liste de sorts étendue du Fiélon dans la sous-classe, pas comme capacité : on l'ajoute.
features['fiend-expanded-spells'] = {'en': 'Expanded Spell List', 'level': 1, 'desc': [
    'The Fiend lets you choose from an expanded list of spells when you learn a warlock spell. The following spells are added to the warlock spell list for you.',
    '1st: burning hands, command', '2nd: blindness/deafness, scorching ray', '3rd: fireball, stinking cloud',
    '4th: fire shield, wall of fire', '5th: flame strike, hallow']}
for c in classes:
    if c['id'] == 'warlock':
        c['levels'][0]['subFeatures'].insert(0, 'fiend-expanded-spells')

data = {
    'meta': {
        'ruleset': '2014',
        'source': 'System Reference Document 5.1, Wizards of the Coast LLC',
        'license': 'CC-BY-4.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/legalcode',
        'dataFrom': 'https://github.com/5e-bits/5e-database',
    },
    'abilities': abilities, 'skills': skills, 'conditions': conditions, 'schools': schools,
    'classes': classes, 'features': features, 'races': races, 'traits': traits,
    'backgrounds': backgrounds, 'spells': spells,
}
os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print('écrit', out, os.path.getsize(out), 'octets')
