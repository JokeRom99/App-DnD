"""Ajoute les textes d'ambiance (rédaction originale pour l'appli, publique) des classes et des races
dans data/srd-2014-fr.json, à partir de tools/ambiance-classes.md et tools/ambiance-races.md."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
CLASSES = {'Barbare': 'barbarian', 'Barde': 'bard', 'Clerc': 'cleric', 'Druide': 'druid', 'Guerrier': 'fighter', 'Moine': 'monk',
           'Paladin': 'paladin', 'Rôdeur': 'ranger', 'Roublard': 'rogue', 'Ensorceleur': 'sorcerer', 'Occultiste': 'warlock', 'Magicien': 'wizard'}
RACES = {'Nain': 'dwarf', 'Elfe': 'elf', 'Halfelin': 'halfling', 'Humain': 'human', 'Drakéide': 'dragonborn', 'Gnome': 'gnome',
         'Demi-elfe': 'half-elf', 'Demi-orc': 'half-orc', 'Tieffelin': 'tiefling'}


def read(name):
    text = open(os.path.join(HERE, name), encoding='utf-8').read()
    out = {}
    for block in re.split(r'^## ', text, flags=re.M)[1:]:
        title, _, body = block.partition('\n')
        out[title.strip()] = [p.strip() for p in body.strip().split('\n\n') if p.strip()]
    return out


def main():
    p = os.path.join(HERE, '..', 'data', 'srd-2014-fr.json')
    data = json.load(open(p, encoding='utf-8'))
    for name, paras in read('ambiance-classes.md').items():
        data['classes'][CLASSES[name]]['ambiance'] = paras
    for name, paras in read('ambiance-races.md').items():
        data['races'][RACES[name]]['ambiance'] = paras
    with open(p, 'w', encoding='utf-8') as out:
        json.dump(data, out, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
