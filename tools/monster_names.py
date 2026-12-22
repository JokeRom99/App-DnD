# Noms français des monstres du SRD 5.1 (les bêtes et les quatre élémentaires sont dans build_beasts.py).
COLORS = {'Black': 'noir', 'Blue': 'bleu', 'Brass': "d'airain", 'Bronze': 'de bronze', 'Copper': 'de cuivre', 'Gold': "d'or",
          'Green': 'vert', 'Red': 'rouge', 'Silver': "d'argent", 'White': 'blanc'}
NAMES = {}
for en, fr in COLORS.items():
    NAMES[f'Adult {en} Dragon'] = f'Dragon {fr} adulte'
    NAMES[f'Ancient {en} Dragon'] = f'Dragon {fr} ancien'
    NAMES[f'Young {en} Dragon'] = f'Jeune dragon {fr}'
    NAMES[f'{en} Dragon Wyrmling'] = f'Dragonnet {fr}'
for beast, (fr, forms) in {
    'Werebear': ('Ours-garou', {'Bear': "forme d'ours"}), 'Wereboar': ('Sanglier-garou', {'Boar': 'forme de sanglier'}),
    'Wererat': ('Rat-garou', {'Rat': 'forme de rat'}), 'Weretiger': ('Tigre-garou', {'Tiger': 'forme de tigre'}),
    'Werewolf': ('Loup-garou', {'Wolf': 'forme de loup'})}.items():
    for f, t in {**forms, 'Human': 'forme humaine', 'Hybrid': 'forme hybride'}.items():
        NAMES[f'{beast}, {f} Form'] = f'{fr} ({t})'
NAMES.update({
    'Vampire, Vampire Form': 'Vampire', 'Vampire, Bat Form': 'Vampire (forme de chauve-souris)', 'Vampire, Mist Form': 'Vampire (forme de brume)',
    'Aboleth': 'Aboleth', 'Acolyte': 'Acolyte', 'Adult Black Dragon': 'Dragon noir adulte', 'Androsphinx': 'Androsphinx',
    'Animated Armor': 'Armure animée', 'Ankheg': 'Ankheg', 'Archmage': 'Archimage', 'Assassin': 'Assassin',
    'Awakened Shrub': 'Arbuste éveillé', 'Awakened Tree': 'Arbre éveillé', 'Azer': 'Azer', 'Balor': 'Balor', 'Bandit': 'Bandit',
    'Bandit Captain': 'Capitaine bandit', 'Barbed Devil': 'Diable barbelé', 'Basilisk': 'Basilic', 'Bearded Devil': 'Diable barbu',
    'Behir': 'Béhir', 'Berserker': 'Berserker', 'Black Pudding': 'Pouding noir', 'Blink Dog': 'Chien esquiveur', 'Bone Devil': 'Diable osseux',
    'Bugbear': 'Gobelours', 'Bulette': 'Bulette', 'Centaur': 'Centaure', 'Chain Devil': 'Diable à chaînes', 'Chimera': 'Chimère',
    'Chuul': 'Chuul', 'Clay Golem': "Golem d'argile", 'Cloaker': 'Manteleur', 'Cloud Giant': 'Géant des nuages', 'Cockatrice': 'Cocatrix',
    'Commoner': 'Roturier', 'Couatl': 'Couatl', 'Cult Fanatic': 'Fanatique', 'Cultist': 'Cultiste', 'Darkmantle': 'Sombre-manteau',
    'Death Dog': 'Chien de la mort', 'Deep Gnome (Svirfneblin)': 'Gnome des profondeurs (svirfnebelin)', 'Deva': 'Deva', 'Djinni': 'Djinn',
    'Doppelganger': 'Doppelganger', 'Dragon Turtle': 'Dragon-tortue', 'Dretch': 'Drestch', 'Drider': 'Drider', 'Drow': 'Drow',
    'Druid': 'Druide', 'Dryad': 'Dryade', 'Duergar': 'Duergar', 'Dust Mephit': 'Méphite de poussière', 'Efreeti': 'Éfrit',
    'Elf, Drow': 'Elfe noir (drow)', 'Erinyes': 'Érinye', 'Ettercap': 'Ettercap', 'Ettin': 'Ettin', 'Fire Giant': 'Géant du feu', 'Flesh Golem': 'Golem de chair',
    'Flying Sword': 'Épée volante', 'Frost Giant': 'Géant du givre', 'Gargoyle': 'Gargouille', 'Gelatinous Cube': 'Cube gélatineux',
    'Ghast': 'Blême', 'Ghost': 'Fantôme', 'Ghoul': 'Goule', 'Gibbering Mouther': 'Babélien', 'Glabrezu': 'Glabrezu', 'Gladiator': 'Gladiateur',
    'Gnoll': 'Gnoll', 'Goblin': 'Gobelin', 'Gorgon': 'Gorgone', 'Gray Ooze': 'Vase grise', 'Green Hag': 'Guenaude verte', 'Grick': 'Grick',
    'Griffon': 'Griffon', 'Grimlock': 'Torve', 'Guard': 'Garde', 'Guardian Naga': 'Naga gardien', 'Gynosphinx': 'Gynosphinx',
    'Half-Red Dragon Veteran': 'Vétéran demi-dragon rouge', 'Harpy': 'Harpie', 'Hell Hound': 'Molosse infernal', 'Hezrou': 'Hezrou',
    'Hill Giant': 'Géant des collines', 'Hippogriff': 'Hippogriffe', 'Hobgoblin': 'Hobgobelin', 'Homunculus': 'Homoncule',
    'Horned Devil': 'Diable cornu', 'Hydra': 'Hydre', 'Ice Devil': 'Diable gelé', 'Ice Mephit': 'Méphite de glace', 'Imp': 'Diablotin',
    'Invisible Stalker': 'Traqueur invisible', 'Iron Golem': 'Golem de fer', 'Knight': 'Chevalier', 'Kobold': 'Kobold', 'Kraken': 'Kraken',
    'Lamia': 'Lamie', 'Lemure': 'Lémure', 'Lich': 'Liche', 'Lizardfolk': 'Homme-lézard', 'Mage': 'Mage', 'Magma Mephit': 'Méphite de magma',
    'Magmin': 'Magmatique', 'Manticore': 'Manticore', 'Marilith': 'Marilith', 'Medusa': 'Méduse', 'Merfolk': 'Homme-poisson',
    'Merrow': 'Merrow', 'Mimic': 'Mimique', 'Minotaur': 'Minotaure', 'Minotaur Skeleton': 'Squelette de minotaure', 'Mummy': 'Momie',
    'Mummy Lord': 'Seigneur momie', 'Nalfeshnee': 'Nalfeshnie', 'Night Hag': 'Guenaude nocturne', 'Nightmare': 'Destrier noir',
    'Noble': 'Noble', 'Ochre Jelly': 'Gelée ocre', 'Ogre': 'Ogre', 'Ogre Zombie': 'Zombi ogre', 'Oni': 'Oni', 'Orc': 'Orc', 'Otyugh': 'Otyugh',
    'Owlbear': 'Hibours', 'Pegasus': 'Pégase', 'Phase Spider': 'Araignée de phase', 'Pit Fiend': 'Diantrefosse', 'Planetar': 'Planétar',
    'Priest': 'Prêtre', 'Pseudodragon': 'Pseudodragon', 'Purple Worm': 'Ver pourpre', 'Quasit': 'Quasit', 'Rakshasa': 'Rakshasa', 'Remorhaz': 'Rémorhaz',
    'Roc': 'Roc', 'Roper': 'Enlaceur', 'Rug of Smothering': 'Tapis étouffant', 'Rust Monster': 'Oxydeur', 'Sahuagin': 'Sahuagin',
    'Salamander': 'Salamandre', 'Satyr': 'Satyre', 'Scout': 'Éclaireur', 'Sea Hag': 'Guenaude aquatique', 'Shadow': 'Ombre',
    'Shambling Mound': 'Tertre errant', 'Shield Guardian': 'Gardien protecteur', 'Shrieker': 'Criard', 'Skeleton': 'Squelette',
    'Solar': 'Solar', 'Specter': 'Spectre', 'Spirit Naga': 'Naga corrupteur', 'Sprite': 'Esprit follet', 'Spy': 'Espion',
    'Steam Mephit': 'Méphite de vapeur', 'Stone Giant': 'Géant des pierres', 'Stone Golem': 'Golem de pierre', 'Storm Giant': 'Géant des tempêtes',
    'Succubus/Incubus': 'Succube/Incube', 'Swarm of Bats': 'Nuée de chauves-souris', 'Swarm of Beetles': 'Nuée de scarabées',
    'Swarm of Centipedes': 'Nuée de mille-pattes', 'Swarm of Insects': "Nuée d'insectes", 'Swarm of Poisonous Snakes': 'Nuée de serpents venimeux',
    'Swarm of Quippers': 'Nuée de piranhas', 'Swarm of Rats': 'Nuée de rats', 'Swarm of Ravens': 'Nuée de corbeaux',
    'Swarm of Spiders': "Nuée d'araignées", 'Swarm of Wasps': 'Nuée de guêpes', 'Tarrasque': 'Tarrasque', 'Thug': 'Malfrat',
    'Treant': 'Sylvanien', 'Tribal Warrior': 'Guerrier tribal', 'Troll': 'Troll', 'Unicorn': 'Licorne', 'Vampire Spawn': 'Vampirien',
    'Veteran': 'Vétéran', 'Violet Fungus': 'Champignon violet', 'Vrock': 'Vrock', 'Warhorse Skeleton': 'Squelette de cheval de guerre',
    'Wight': 'Nécrophage', 'Will-o\'-Wisp': 'Feu follet', 'Winter Wolf': 'Loup arctique', 'Worg': 'Worg', 'Wraith': 'Âme-en-peine',
    'Wyvern': 'Vouivre', 'Xorn': 'Xorn', 'Zombie': 'Zombi',
})
