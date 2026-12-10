# Bêtes et élémentaires du SRD 5.1 pour la Forme sauvage du druide.
# Usage : python3 tools/build_beasts.py <chemin vers Monsters.json de 5e-bits/5e-database>
# Écrit la liste dans data/srd-2014.json (clé "beasts") et la traduction française
# (traduction libre du SRD, CC-BY-4.0) dans data/srd-2014-fr.json (clé "beasts").
import json, os, re, sys

HERE = os.path.dirname(__file__)
ELEMENTALS = ('air-elemental', 'earth-elemental', 'fire-elemental', 'water-elemental')

NAMES = {
    'Air Elemental': "Élémentaire de l'air", 'Ape': 'Singe', 'Axe Beak': 'Bec de hache', 'Baboon': 'Babouin', 'Badger': 'Blaireau',
    'Bat': 'Chauve-souris', 'Black Bear': 'Ours noir', 'Blood Hawk': 'Faucon sanguinaire', 'Boar': 'Sanglier', 'Brown Bear': 'Ours brun',
    'Camel': 'Chameau', 'Cat': 'Chat', 'Constrictor Snake': 'Serpent constricteur', 'Crab': 'Crabe', 'Crocodile': 'Crocodile',
    'Deer': 'Cerf', 'Dire Wolf': 'Loup sanguinaire', 'Draft Horse': 'Cheval de trait', 'Eagle': 'Aigle',
    'Earth Elemental': 'Élémentaire de la terre', 'Elephant': 'Éléphant', 'Elk': 'Élan', 'Fire Elemental': 'Élémentaire du feu',
    'Flying Snake': 'Serpent volant', 'Frog': 'Grenouille', 'Giant Ape': 'Singe géant', 'Giant Badger': 'Blaireau géant',
    'Giant Bat': 'Chauve-souris géante', 'Giant Boar': 'Sanglier géant', 'Giant Centipede': 'Mille-pattes géant',
    'Giant Constrictor Snake': 'Serpent constricteur géant', 'Giant Crab': 'Crabe géant', 'Giant Crocodile': 'Crocodile géant',
    'Giant Eagle': 'Aigle géant', 'Giant Elk': 'Élan géant', 'Giant Fire Beetle': 'Scarabée de feu géant', 'Giant Frog': 'Grenouille géante',
    'Giant Goat': 'Chèvre géante', 'Giant Hyena': 'Hyène géante', 'Giant Lizard': 'Lézard géant', 'Giant Octopus': 'Pieuvre géante',
    'Giant Owl': 'Chouette géante', 'Giant Poisonous Snake': 'Serpent venimeux géant', 'Giant Rat': 'Rat géant',
    'Giant Rat (Diseased)': 'Rat géant (malade)', 'Giant Scorpion': 'Scorpion géant', 'Giant Sea Horse': 'Hippocampe géant',
    'Giant Shark': 'Requin géant', 'Giant Spider': 'Araignée géante', 'Giant Toad': 'Crapaud géant', 'Giant Vulture': 'Vautour géant',
    'Giant Wasp': 'Guêpe géante', 'Giant Weasel': 'Belette géante', 'Giant Wolf Spider': 'Araignée-loup géante', 'Goat': 'Chèvre',
    'Hawk': 'Faucon', 'Hunter Shark': 'Requin chasseur', 'Hyena': 'Hyène', 'Jackal': 'Chacal', 'Killer Whale': 'Orque', 'Lion': 'Lion',
    'Lizard': 'Lézard', 'Mammoth': 'Mammouth', 'Mastiff': 'Molosse', 'Mule': 'Mule', 'Octopus': 'Pieuvre', 'Owl': 'Chouette',
    'Panther': 'Panthère', 'Plesiosaurus': 'Plésiosaure', 'Poisonous Snake': 'Serpent venimeux', 'Polar Bear': 'Ours polaire',
    'Pony': 'Poney', 'Quipper': 'Piranha', 'Rat': 'Rat', 'Raven': 'Corbeau', 'Reef Shark': 'Requin de récif', 'Rhinoceros': 'Rhinocéros',
    'Riding Horse': 'Cheval de selle', 'Saber-Toothed Tiger': 'Tigre à dents de sabre', 'Scorpion': 'Scorpion', 'Sea Horse': 'Hippocampe',
    'Spider': 'Araignée', 'Stirge': 'Stirge', 'Tiger': 'Tigre', 'Triceratops': 'Tricératops', 'Tyrannosaurus Rex': 'Tyrannosaure',
    'Vulture': 'Vautour', 'Warhorse': 'Cheval de guerre', 'Water Elemental': "Élémentaire de l'eau", 'Weasel': 'Belette', 'Wolf': 'Loup',
    'Allosaurus': 'Allosaure', 'Ankylosaurus': 'Ankylosaure', 'Pteranodon': 'Ptéranodon',
}
ATTACKS = {'Bite': 'Morsure', 'Claw': 'Griffe', 'Claws': 'Griffes', 'Tusk': 'Défense', 'Hooves': 'Sabots', 'Ram': 'Coup de bélier',
           'Sting': 'Dard', 'Tentacles': 'Tentacules', 'Beak': 'Bec', 'Fist': 'Poing', 'Rock': 'Rocher', 'Talons': 'Serres',
           'Gore': 'Coup de corne', 'Constrict': 'Constriction', 'Slam': 'Coup', 'Stomp': 'Piétinement', 'Tail': 'Queue',
           'Touch': 'Toucher', 'Blood Drain': 'Absorption de sang', 'Web': 'Toile'}
DMG = {'piercing': 'perforants', 'slashing': 'tranchants', 'bludgeoning': 'contondants', 'poison': 'de poison', 'fire': 'de feu',
       'acid': "d'acide", 'cold': 'de froid', 'lightning': 'de foudre'}
SAVE = {'Strength': 'Force', 'Constitution': 'Constitution', 'Dexterity': 'Dextérité', 'Wisdom': 'Sagesse'}


def m(ft):
    """Pieds → mètres à la française (5 ft = 1,5 m)."""
    v = int(ft) * 0.3
    return (f'{v:.1f}'.rstrip('0').rstrip('.')).replace('.', ',')


def ft_to_m(text):
    text = re.sub(r'(\d+)-(?:foot|ft\.?)', lambda x: f'{m(x[1])} m', text)
    return re.sub(r'(\d+) (?:feet|ft\.?)', lambda x: f'{m(x[1])} m', text)


def dice(t):
    return t.replace(' ', '')


def attack_extra(name, h):
    """Effet en plus des dégâts d'une attaque, en français."""
    out = []
    g = re.search(r'plus (\d+) \((\S+)\) (\w+) damage', h)
    if g: out.append(f'plus {g[1]} ({g[2]}) dégâts {DMG[g[3]]}')
    g = re.search(r'grappled \(escape DC (\d+)\)', h)
    if g:
        who = 'si la cible est de taille M ou inférieure, elle est agrippée' if 'Medium or smaller' in h else 'la cible est agrippée'
        s = f'{who} (évasion DD {g[1]})'
        if 'restrained' in h: s += ' et entravée tant que dure la prise'
        if 'two claws' in h: s += ' ; deux pinces, chacune ne peut agripper qu\'une cible'
        out.append(s)
    g = re.search(r'DC (\d+) Strength saving throw or be knocked prone', h)
    if g: out.append(f'une créature doit réussir un JS de Force DD {g[1]} ou tomber à terre')
    g = re.search(r'DC (\d+) Constitution saving throw, taking (\d+) \((\S+)\) poison damage on a failed save', h)
    if g: out.append(f'JS de Constitution DD {g[1]} : {g[2]} ({g[3]}) dégâts de poison en cas d\'échec, moitié en cas de réussite')
    g = re.search(r'DC (\d+) Constitution saving throw or take (\d+) \((\S+)\) poison damage', h)
    if g:
        s = f'JS de Constitution DD {g[1]} ou {g[2]} ({g[3]}) dégâts de poison'
        out.append(s)
    if 'stable but poisoned for 1 hour' in h:
        out.append('si le poison fait tomber la cible à 0 PV, elle est stable mais empoisonnée 1 heure, et paralysée tant qu\'elle l\'est')
    g = re.search(r'DC (\d+) Constitution saving throw or contract a disease', h)
    if g: out.append(f'JS de Constitution DD {g[1]} ou maladie : pas de soins sauf magiques, et PV max réduits de 3 (1d6) toutes les 24 heures ; la cible meurt si ses PV max tombent à 0')
    if 'it ignites' in h:
        out.append('une créature ou un objet inflammable prend feu : 5 (1d10) dégâts de feu au début de chacun de ses tours, jusqu\'à ce qu\'une créature utilise une action pour éteindre le feu')
    if 'stirge attaches' in h:
        out.append('la stirge s\'accroche : au début de chacun de ses tours, la cible perd 5 (1d4 + 3) PV. Elle se détache après 10 PV absorbés ou à la mort de la cible (1,5 m de déplacement) ; une créature peut l\'arracher avec une action')
    if name == 'Web':
        out.append('la cible est entravée par la toile ; elle peut se libérer avec une action et un test de Force DD 12. La toile : CA 10, 5 PV, vulnérable au feu, immunisée aux dégâts contondants, de poison et psychiques')
    return ' ; '.join(out)


def multi(desc):
    n = {'two': 2, 'three': 3}
    g = re.match(r'The \w+ makes (two|three) (\w+) attacks\.', desc)
    if g: return f'{n[g[1]]} attaques de {ATTACKS[g[2].capitalize()].lower()}'
    g = re.match(r'The \w+ makes (two|three) attacks: (.*)\.', desc)
    if g:
        parts = []
        for p in re.split(r' and ', g[2]):
            q = re.match(r'(one|two) with its (\w+)', p)
            k = n.get(q[1], 1)
            parts.append(f'{"" if k == 1 else f"{k} × "}{ATTACKS[q[2].capitalize()].lower()}')
        s = f'{n[g[1]]} attaques : ' + ' + '.join(parts)
        if "can't make both attacks against the same target" in desc: s += ' (pas contre la même cible)'
        return s
    raise ValueError(desc)


def senses(t):
    return t.replace('Wisdom (Perception) checks', 'tests de Sagesse (Perception)')


def trait(mon, name, desc):
    """Capacité spéciale → (nom, texte) en français."""
    d = desc
    keen = {'Keen Smell': "l'odorat", 'Keen Hearing': "l'ouïe", 'Keen Sight': 'la vue',
            'Keen Hearing and Smell': "l'ouïe ou l'odorat", 'Keen Hearing and Sight': "l'ouïe ou la vue", 'Keen Sight and Smell': "la vue ou l'odorat"}
    nm = {'Keen Smell': 'Odorat aiguisé', 'Keen Hearing': 'Ouïe aiguisée', 'Keen Sight': 'Vue aiguisée',
          'Keen Hearing and Smell': 'Ouïe et odorat aiguisés', 'Keen Hearing and Sight': 'Ouïe et vue aiguisées', 'Keen Sight and Smell': 'Vue et odorat aiguisés'}
    if name in keen: return nm[name], f'Avantage aux tests de Sagesse (Perception) qui reposent sur {keen[name]}.'
    if name == 'Pack Tactics': return 'Tactique de groupe', "Avantage au jet d'attaque contre une créature si au moins un allié non neutralisé se trouve à 1,5 m ou moins d'elle."
    if name == 'Echolocation': return 'Écholocalisation', 'Pas de vision aveugle quand assourdi.'
    if name == 'Amphibious': return 'Amphibie', "Respire à l'air libre et sous l'eau."
    if name == 'Water Breathing': return 'Respiration aquatique', "Ne respire que sous l'eau."
    if name == 'Hold Breath':
        g = re.search(r'for (\d+) (hour|minutes)', d); out = "Hors de l'eau, retient" if 'out of water' in d else 'Retient'
        return 'Apnée', f"{out} sa respiration {g[1]} {'heure' if g[2] == 'hour' else 'minutes'}."
    if name == 'Flyby': return 'Vol rasant', "Ne provoque pas d'attaque d'opportunité en sortant en vol de l'allonge d'un ennemi."
    if name == 'Sure-Footed': return 'Pied sûr', "Avantage aux JS de Force et de Dextérité contre les effets qui le feraient tomber à terre."
    if name == 'Blood Frenzy': return 'Frénésie sanguinaire', "Avantage aux attaques au corps à corps contre une créature qui n'a pas tous ses PV."
    if name == 'Underwater Camouflage': return 'Camouflage sous-marin', "Avantage aux tests de Dextérité (Discrétion) sous l'eau."
    if name == 'Spider Climb': return "Pattes d'araignée", 'Escalade les surfaces difficiles, même au plafond, sans test.'
    if name == 'Web Sense': return 'Perception des toiles', "Au contact d'une toile, connaît la position exacte de toute créature en contact avec la même toile."
    if name == 'Web Walker': return 'Marche dans les toiles', 'Ignore les restrictions de déplacement dues aux toiles.'
    if name == 'Beast of Burden': return 'Bête de somme', 'Compte comme un animal de taille G pour sa capacité de charge.'
    if name == 'Siege Monster': return 'Engin de siège', 'Inflige des dégâts doublés aux objets et aux structures.'
    if name == 'Earth Glide': return 'Glissement de terrain', "Creuse à travers la terre et la pierre non travaillées et non magiques, sans perturber la matière traversée."
    if name in ('Air Form', 'Water Form'):
        return ('Forme d\'air' if name == 'Air Form' else "Forme d'eau"), "Peut entrer dans l'espace d'une créature hostile et s'y arrêter, et passer par une ouverture de 2,5 cm sans se faufiler."
    if name == 'Freeze': return 'Gel', 'Quand il subit des dégâts de froid, il gèle en partie : sa vitesse baisse de 6 m jusqu\'à la fin de son prochain tour.'
    if name == 'Water Susceptibility': return "Vulnérabilité à l'eau", "Subit 1 dégât de froid tous les 1,5 m parcourus dans l'eau, ou par 4 litres d'eau versés sur lui."
    if name == 'Illumination':
        g = re.findall(r'(\d+)', d); return 'Illumination', f'Émet une lumière vive dans un rayon de {m(g[0])} m et une lumière faible sur {m(g[1])} m de plus.'
    if name == 'Fire Form':
        return 'Forme de feu', ("Passe par une ouverture de 2,5 cm sans se faufiler. Une créature qui le touche ou le frappe au corps à corps à 1,5 m "
                                "ou moins subit 5 (1d10) dégâts de feu. Il peut entrer dans l'espace d'une créature hostile et s'y arrêter : la première fois "
                                "par tour, elle subit 5 (1d10) dégâts de feu et prend feu (5 (1d10) dégâts de feu au début de chacun de ses tours, jusqu'à "
                                "ce qu'une créature utilise une action pour éteindre le feu).")
    if name == 'Mimicry':
        g = re.search(r'DC (\d+)', d); return 'Imitation', f'Imite des sons simples déjà entendus ; on reconnaît l\'imitation avec un test de Sagesse (Perspicacité) DD {g[1]}.'
    if name == 'Relentless':
        g = re.search(r'takes (\d+) damage', d); return 'Acharnement', f'Une fois par repos court ou long, s\'il subit {g[1]} dégâts ou moins qui le feraient tomber à 0 PV, il tombe à 1 PV à la place.'
    if name == 'Rampage': return 'Saccage', "Quand il fait tomber une créature à 0 PV avec une attaque au corps à corps à son tour, il peut, par une action bonus, se déplacer de la moitié de sa vitesse et faire une attaque de morsure."
    if name == 'Standing Leap':
        g = re.findall(r'(\d+) ft', d); return 'Bond sans élan', f'Saut en longueur jusqu\'à {m(g[0])} m et en hauteur jusqu\'à {m(g[1])} m, avec ou sans élan.'
    if name == 'Running Leap':
        g = re.findall(r'(\d+)', d); return "Bond avec élan", f'Avec {m(g[0])} m d\'élan, saut en longueur jusqu\'à {m(g[1])} m.'
    if name == 'Charge':
        g = re.search(r'at least (\d+) ft\. straight toward a target and then hits it with an? (\w+) attack.*extra (\d+) \((\S+)\) ?(\w*) ?damage.*DC (\d+)', d)
        t = f' {DMG[g[5]]}' if g[5] else ''
        return 'Charge', (f"S'il se déplace d'au moins {m(g[1])} m en ligne droite vers une cible puis la touche avec son attaque de "
                          f"{ATTACKS[g[2].capitalize()].lower()} au même tour, la cible subit {g[3]} ({g[4]}) dégâts{t} de plus ; une créature doit réussir "
                          f"un JS de Force DD {g[6]} ou tomber à terre.")
    if name in ('Pounce', 'Trampling Charge'):
        g = re.search(r'at least (\d+) ft\. straight toward a creature and then hits it with an? (\w+) attack.*DC (\d+).*(make (?:one|another) (\w+) attack|another attack with its (\w+))', d)
        bonus = ATTACKS[(g[5] or g[6]).capitalize()].lower()
        return ('Bond' if name == 'Pounce' else 'Charge écrasante'), (
            f"S'il se déplace d'au moins {m(g[1])} m en ligne droite vers une créature puis la touche avec son attaque de "
            f"{ATTACKS[g[2].capitalize()].lower()} au même tour, elle doit réussir un JS de Force DD {g[3]} ou tomber à terre. "
            f"Si elle est à terre, il peut faire une attaque de {bonus} contre elle par une action bonus.")
    raise ValueError(f'{mon}: {name}')


def action(mon, a):
    """Action spéciale sans jet d'attaque → (nom, texte)."""
    name, d = a['name'], a['desc']
    if name == 'Ink Cloud':
        return "Nuage d'encre (recharge après un repos court ou long)", ("Sous l'eau, un nuage d'encre de 1,5 m de rayon l'entoure : la zone est "
                "fortement obscurcie pendant 1 minute (un courant fort peut le disperser). Il peut ensuite faire l'action Foncer par une action bonus.")
    if name == 'Swallow':
        g = re.search(r'against a (\w+) or smaller.*takes (\d+) \((\S+)\) acid', d, re.S)
        sz = {'Medium': 'M', 'Small': 'P'}[g[1]]
        return 'Engloutissement', (f"Fait une attaque de morsure contre une cible de taille {sz} ou inférieure qu'il agrippe. Si elle touche, la cible est "
                f"avalée et la prise prend fin : elle est aveuglée et entravée, a un abri total contre l'extérieur et subit {g[2]} ({g[3]}) dégâts "
                "d'acide au début de chacun de ses tours. Une seule cible avalée à la fois ; s'il meurt, la cible n'est plus entravée et peut "
                "sortir en dépensant 1,5 m de déplacement, et sort à terre.")
    if name == 'Whelm':
        g = re.search(r'DC (\d+).*takes (\d+) \((\S+ \+ \d+)\).*escape DC (\d+)', d, re.S)
        return 'Submersion (recharge 4-6)', (f"Chaque créature dans son espace fait un JS de Force DD {g[1]}. Échec : {g[2]} ({dice(g[3])}) dégâts "
                f"contondants et, si elle est de taille G ou inférieure, elle est agrippée (évasion DD {g[4]}), entravée et ne peut pas respirer "
                "(sauf sous l'eau). Réussite : elle est repoussée hors de son espace. Il peut agripper une créature G ou jusqu'à deux M ou plus "
                "petites ; au début de chacun de ses tours, chaque cible agrippée subit 13 (2d8 + 4) dégâts contondants.")
    if name == 'Whirlwind':
        g = re.search(r'DC (\d+).*takes (\d+) \((\S+ \+ \d+)\)', d, re.S)
        return 'Tourbillon (recharge 4-6)', (f"Chaque créature dans son espace fait un JS de Force DD {g[1]}. Échec : {g[2]} ({dice(g[3])}) dégâts "
                "contondants, elle est projetée jusqu'à 6 m dans une direction au hasard et tombe à terre ; si elle heurte un objet, 3 (1d6) "
                "dégâts contondants par tranche de 3 m. Si elle heurte une créature, celle-ci fait un JS de Dextérité de même DD ou subit les "
                "mêmes dégâts et tombe à terre. Réussite : moitié des dégâts, sans être projetée ni tomber.")
    raise ValueError(f'{mon}: {name}')


def main(src):
    mons = json.load(open(src, encoding='utf-8'))
    beasts, fr = [], {}
    for x in mons:
        if x['type'] != 'beast' and x['index'] not in ELEMENTALS: continue
        sp = {k: int(re.match(r'\d+', v)[0]) for k, v in x['speed'].items() if k != 'hover'}
        atk, fx, acts = [], {}, []
        for a in x.get('actions', []):
            if a['name'] == 'Multiattack':
                fx['multi'] = multi(a['desc']); continue
            if a.get('attack_bonus') is None:
                acts.append(action(x['name'], a)); continue
            dmg = [{'d': dice(dd.get('damage_dice', '')), 't': dd['damage_type']['index']}
                   for dd in a.get('damage', []) if 'damage_type' in dd][:1]
            ranged = 'Ranged' in a['desc']
            reach = re.search(r'(?:reach|range) (\d+(?:/\d+)?) ft', a['desc'])
            h = a['desc'].split('Hit:', 1)[1] if 'Hit:' in a['desc'] else a['desc']
            u = a.get('usage') or {}
            atk.append({'n': a['name'], 'b': a['attack_bonus'], 'dmg': dmg, 'r': ranged,
                        'reach': reach[1] if reach else '',
                        **({'rc': f"{u['min_value']}-6"} if u.get('type') == 'recharge on roll' else {})})
            ex = attack_extra(a['name'], h)
            if ex: fx.setdefault('atk', {})[a['name']] = ex
        traits = [trait(x['name'], s['name'], s['desc']) for s in x.get('special_abilities', [])]
        ac = x['armor_class'][0]['value']
        beasts.append({'id': x['index'], 'en': x['name'], 'cr': x['challenge_rating'], 'size': x['size'], 'type': x['type'],
                       'ac': ac, 'hp': x['hit_points'], 'hd': x['hit_dice'], 'speed': sp,
                       'ab': [x[k] for k in ('strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma')],
                       'atk': atk})
        fr[x['index']] = {'fr': NAMES[x['name']], **fx, **({'traits': traits} if traits else {}), **({'acts': acts} if acts else {})}
    beasts.sort(key=lambda b: (b['cr'], NAMES[b['en']]))
    for f, key, val in (('srd-2014.json', 'beasts', beasts), ('srd-2014-fr.json', 'beasts', fr)):
        p = os.path.join(HERE, '..', 'data', f)
        data = json.load(open(p, encoding='utf-8'))
        data[key] = val
        with open(p, 'w', encoding='utf-8') as out:
            json.dump(data, out, ensure_ascii=False, separators=(',', ':'))
    print(len(beasts), 'bêtes')


if __name__ == '__main__':
    main(sys.argv[1])
