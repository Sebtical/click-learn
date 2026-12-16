const THEMES_MATHS = [
  {
    id: 'relatifs', titre: 'Nombres relatifs',
    resume: 'Repérer, comparer, additionner et soustraire des nombres relatifs (positifs et négatifs).',
    notions: ['comparaison de relatifs', 'addition de relatifs', 'soustraction de relatifs'],
    cours: `Un nombre relatif est un nombre positif ou négatif. Il est composé d'un signe (+ ou −) et d'une distance à zéro, appelée valeur absolue.

Comparer deux relatifs : sur une droite graduée, plus un nombre est à droite, plus il est grand. Tout nombre positif est plus grand que tout nombre négatif. Entre deux nombres négatifs, celui qui a la plus petite valeur absolue est le plus grand (par exemple, −3 est plus grand que −8).

Additionner deux relatifs de même signe : on additionne leurs valeurs absolues et on garde le signe commun. Exemple : (−4) + (−7) = −11.

Additionner deux relatifs de signes différents : on soustrait la plus petite valeur absolue de la plus grande, et on garde le signe du nombre qui a la plus grande valeur absolue. Exemple : (−9) + (+3) = −6.

Soustraire un nombre relatif revient à ajouter son opposé : a − b = a + (−b). Exemple : 5 − (−2) = 5 + 2 = 7.`
  },
  {
    id: 'fractions', titre: 'Fractions',
    resume: 'Comparer des fractions, les additionner (même dénominateur ou non), calculer une fraction d\'une quantité.',
    notions: ['comparaison de fractions', 'addition de fractions', 'fraction d\'une quantité'],
    cours: `Une fraction n/d représente n parts sur d parts égales d'un tout.

Comparer deux fractions de même dénominateur : celle qui a le plus grand numérateur est la plus grande.

Additionner deux fractions de même dénominateur : on additionne les numérateurs et on garde le dénominateur. Exemple : 2/7 + 3/7 = 5/7.

Additionner deux fractions de dénominateurs différents : il faut d'abord les mettre au même dénominateur, en multipliant numérateur et dénominateur de chaque fraction par le même nombre, puis on additionne comme au-dessus. Exemple : 1/3 + 1/4 = 4/12 + 3/12 = 7/12.

Une fraction ne change pas de valeur si on multiplie (ou on divise) son numérateur ET son dénominateur par le même nombre non nul : on parle de fractions égales.

Calculer une fraction d'une quantité : on divise la quantité par le dénominateur, puis on multiplie par le numérateur. Exemple : les 3/4 de 20, c'est (20 ÷ 4) × 3 = 15.`
  },
  {
    id: 'proportionnalite', titre: 'Proportionnalité',
    resume: 'Reconnaître et utiliser un tableau de proportionnalité, calculer un pourcentage simple.',
    notions: ['tableau de proportionnalité', 'pourcentages'],
    cours: `Une situation est proportionnelle quand, pour passer d'une grandeur à l'autre, on multiplie toujours par le même nombre.

Dans un tableau de proportionnalité, si on multiplie une valeur de la première ligne par un nombre, la valeur correspondante de la deuxième ligne est multipliée par ce même nombre.

Méthode du passage à l'unité : pour trouver le prix de plusieurs objets, on calcule d'abord le prix d'un seul objet (en divisant), puis on multiplie par la quantité voulue.

Calculer un pourcentage : calculer p % d'un nombre, c'est le multiplier par p/100. Exemple : 20 % de 150 = 150 × 20/100 = 30.`
  },
  {
    id: 'calcul', titre: 'Calculs et priorités',
    resume: 'Appliquer les priorités opératoires, calculer avec des nombres décimaux.',
    notions: ['priorités opératoires', 'calcul décimal'],
    cours: `Les priorités opératoires indiquent dans quel ordre effectuer les calculs :
1. Les parenthèses en premier.
2. Les multiplications et divisions ensuite, dans l'ordre où elles apparaissent.
3. Les additions et soustractions en dernier.

Exemple : 4 + 3 × 2 = 4 + 6 = 10 (on ne calcule pas 4 + 3 en premier).

Additionner des nombres décimaux : on aligne bien les virgules les unes sous les autres avant d'additionner, comme pour des nombres entiers, en n'oubliant pas les retenues.`
  },
  {
    id: 'symetrie', titre: 'Symétrie centrale',
    resume: 'Comprendre les propriétés conservées par une symétrie centrale.',
    notions: ['symétrie centrale'],
    cours: `La symétrie centrale par rapport à un point O associe à chaque point A un point A' tel que O soit le milieu du segment [AA'].

Le centre O est son propre symétrique : il ne bouge pas dans la transformation.

La symétrie centrale conserve les longueurs, les angles et les aires : la figure obtenue est superposable à la figure de départ (elle est juste "retournée" par rapport au centre).`,
    figures: [{ type: 'quadrillage', largeur: 12, hauteur: 8, points: [{ nom: 'A', x: 1, y: 2 }, { nom: 'B', x: 5, y: 1 }, { nom: 'C', x: 3, y: 4 }, { nom: 'O', x: 6, y: 4 }, { nom: "A'", x: 11, y: 6 }, { nom: "B'", x: 7, y: 7 }, { nom: "C'", x: 9, y: 4 }], polygone: ['A', 'B', 'C'], segments: [["A'", "B'"], ["B'", "C'"], ["C'", "A'"]] }]
  },
  {
    id: 'angles', titre: 'Angles',
    resume: 'Classer un angle, calculer des angles complémentaires ou supplémentaires.',
    notions: ['classer un angle', 'angles complémentaires et supplémentaires'],
    cours: `Un angle aigu mesure moins de 90°. Un angle droit mesure exactement 90°. Un angle obtus mesure entre 90° et 180°. Un angle plat mesure 180°.

Deux angles complémentaires ont une somme de 90°.

Deux angles supplémentaires ont une somme de 180°.

Pour trouver la mesure du second angle quand on connaît le premier, on soustrait la mesure connue à 90° (complémentaires) ou à 180° (supplémentaires).`
  },
  {
    id: 'triangles', titre: 'Triangles',
    resume: 'Calculer un angle dans un triangle et savoir si un triangle est constructible.',
    notions: ['somme des angles d\'un triangle', 'triangle isocèle', 'inégalité triangulaire'],
    cours: `Dans un triangle, la somme des mesures des trois angles est toujours égale à 180°. Pour trouver le troisième angle : 180° − (premier angle + deuxième angle).

Un triangle isocèle a deux côtés de même longueur. Ses deux angles à la base ont la même mesure. Un triangle équilatéral a trois côtés égaux et trois angles de 60°.

Inégalité triangulaire : un triangle est constructible si la plus grande longueur est inférieure à la somme des deux autres. Si elle est égale à cette somme, les trois points sont alignés.

Comment rédiger ? « Dans un triangle, la somme des angles est égale à 180°. Or l'angle A mesure 70° et l'angle B mesure 50°. Donc l'angle C mesure 180 − (70 + 50) = 60°. »`,
    figures: [{ type: 'triangle', angles: [70, 50, 60], affiche: ['A', 'B'], inconnue: 'C' }]
  },
  {
    id: 'paralleles', titre: 'Angles et droites parallèles',
    resume: 'Reconnaître des angles alternes-internes, correspondants ou opposés, et les calculer.',
    notions: ['angles alternes-internes', 'angles correspondants', 'angles opposés par le sommet'],
    cours: `Deux angles opposés par le sommet ont toujours la même mesure.

Quand deux droites sont coupées par une sécante, on repère des angles alternes-internes (entre les deux droites, de part et d'autre de la sécante) et des angles correspondants (du même côté de la sécante, placés de la même façon).

Si les deux droites sont parallèles, alors les angles alternes-internes ont la même mesure, et les angles correspondants ont la même mesure.

Réciproquement, si deux angles alternes-internes (ou correspondants) ont la même mesure, alors les deux droites sont parallèles.`,
    figures: [{ type: 'paralleles', angle: 60, cherche: 'alternes-internes' }, { type: 'paralleles', angle: 60, cherche: 'correspondants' }]
  },
  {
    id: 'parallelogrammes', titre: 'Parallélogrammes',
    resume: 'Utiliser les propriétés du parallélogramme, calculer son périmètre et son aire.',
    notions: ['propriétés du parallélogramme', 'périmètre du parallélogramme', 'aire du parallélogramme'],
    cours: `Un parallélogramme est un quadrilatère dont les côtés opposés sont parallèles.

Ses côtés opposés ont la même longueur. Ses angles opposés ont la même mesure. Deux angles qui se suivent sont supplémentaires (leur somme fait 180°).

Ses diagonales se coupent en leur milieu : ce point est le centre de symétrie du parallélogramme.

Aire du parallélogramme = base × hauteur. Attention : la hauteur est perpendiculaire à la base, ce n'est pas le côté penché.`,
    figures: [{ type: 'parallelogramme', base: 8, cote: 5, centre: true }, { type: 'parallelogramme', base: 8, cote: 5, hauteur: 4, affiche: ['base', 'cote', 'hauteur'] }]
  },
  {
    id: 'aires', titre: 'Aires et périmètres',
    resume: 'Calculer l\'aire et le périmètre d\'un rectangle, l\'aire d\'un triangle rectangle.',
    notions: ['aire du rectangle', 'périmètre du rectangle', 'aire du triangle'],
    cours: `Aire du rectangle = longueur × largeur.

Périmètre du rectangle = 2 × (longueur + largeur).

Aire du triangle = (base × hauteur) ÷ 2, où la hauteur est mesurée perpendiculairement à la base.`
  },
  {
    id: 'volumes', titre: 'Volumes',
    resume: 'Calculer le volume d\'un pavé droit.',
    notions: ['volume du pavé droit'],
    cours: `Le volume d'un pavé droit (une boîte rectangulaire) se calcule avec la formule : longueur × largeur × hauteur.

Le résultat s'exprime en unités "cube" (cm³, m³...).`
  },
  {
    id: 'stats', titre: 'Statistiques',
    resume: 'Calculer une moyenne, lire des données dans une petite série de nombres.',
    notions: ['moyenne', 'lecture de données'],
    cours: `La moyenne d'une série de valeurs s'obtient en additionnant toutes les valeurs, puis en divisant par le nombre de valeurs.

Lire des données dans une série : le maximum est la plus grande valeur, le minimum est la plus petite.`
  }
];

// Ajoute à une question sa figure, dessinée à partir de ses mesures (figures-geometrie.js).
function avecFigure(question, description) {
  return { ...question, fig: figureGeometrie(description) };
}

const G_MATHS = {
  relatifs: [
    hard => {
      const a = ri(hard ? 15 : 2, hard ? 60 : 20);
      const b = ri(hard ? 15 : 2, hard ? 60 : 20);
      const x = pick([-1, 1]) * a;
      const y = pick([-1, 1]) * b;
      if (x === y) return G_MATHS.relatifs[0](hard);
      const bigger = Math.max(x, y);
      return qcm('nombres relatifs : comparaison', `Quel est le plus grand des deux nombres : ${x} ou ${y} ?`,
        String(bigger), [String(Math.min(x, y))],
        'Sur un axe gradué, plus on va vers la droite, plus le nombre est grand. Entre deux négatifs, celui qui a la plus petite valeur absolue est le plus grand.');
    },
    hard => {
      const a = ri(hard ? 10 : 1, hard ? 50 : 15);
      const b = ri(hard ? 10 : 1, hard ? 50 : 15);
      const x = pick([-1, 1]) * a;
      const y = pick([-1, 1]) * b;
      const op = pick(['+', '−']);
      const result = op === '+' ? x + y : x - y;
      return numQ('nombres relatifs : addition et soustraction', `Calcule : ${x} ${op} (${y})`, result,
        op === '+'
          ? 'Pour additionner deux relatifs de même signe, additionne leurs valeurs absolues et garde le signe. De signes différents, soustrais la plus petite valeur absolue de la plus grande et garde le signe du plus grand.'
          : 'Soustraire un nombre relatif revient à ajouter son opposé : a − (b) = a + (−b).');
    }
  ],

  fractions: [
    hard => {
      const d = pick(hard ? [7, 9, 11] : [4, 5, 6, 8]);
      let n1 = ri(1, d - 1), n2 = ri(1, d - 1);
      while (n1 === n2) n2 = ri(1, d - 1);
      const bigger = Math.max(n1, n2);
      return qcm('fractions : comparaison', `Quelle est la plus grande fraction : ${n1}/${d} ou ${n2}/${d} ?`,
        `${bigger}/${d}`, [`${Math.min(n1, n2)}/${d}`],
        'Deux fractions ont le même dénominateur : la plus grande est celle qui a le plus grand numérateur.');
    },
    hard => {
      const d = pick(hard ? [8, 10, 20] : [2, 4, 5, 10]);
      const n1 = ri(1, d - 1), n2 = ri(1, d - n1);
      return fractionQ('fractions : addition',
        `Calcule et donne le résultat sous forme de fraction : ${n1}/${d} + ${n2}/${d}`,
        n1 + n2, d,
        `On additionne les numérateurs car le dénominateur est le même : (${n1}+${n2})/${d}. N'oublie pas de simplifier si c'est possible.`);
    },
    hard => {
      const pool = hard ? [3, 4, 5, 6, 7, 8] : [2, 3, 4, 5];
      const d1 = pick(pool);
      let d2 = pick(pool);
      while (d2 === d1) d2 = pick(pool);
      const n1 = ri(1, d1 - 1);
      const n2 = ri(1, d2 - 1);
      const commun = (d1 * d2) / gcd(d1, d2);
      const numCommun = n1 * (commun / d1) + n2 * (commun / d2);
      return fractionQ('fractions : addition (dénominateurs différents)',
        `Calcule et donne le résultat sous forme de fraction : ${n1}/${d1} + ${n2}/${d2}`,
        numCommun, commun,
        `Mets d'abord les deux fractions au même dénominateur (tu peux utiliser ${commun}) en multipliant numérateur ET dénominateur de chaque fraction par le même nombre, puis additionne les numérateurs. N'oublie pas de simplifier si c'est possible.`);
    },
    hard => {
      const d = pick([2, 3, 4, 5, 10]);
      const k = ri(hard ? 6 : 2, hard ? 30 : 12) * d;
      const result = k / d;
      const nomFraction = { 2: 'la moitié', 3: 'le tiers', 4: 'le quart', 5: 'le cinquième', 10: 'le dixième' }[d];
      return numQ('fractions : fraction d\'une quantité', `Quel est ${nomFraction} de ${k} ?`, result,
        `Prendre ${nomFraction === 'la moitié' ? 'la moitié' : nomFraction} d'un nombre, c'est le diviser par ${d}.`);
    },
    () => {
      const k = ri(2, 6);
      const [n, d] = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5]]);
      const correct = `${n * k}/${d * k}`;
      const wrongs = shuffle([`${n * k + 1}/${d * k}`, `${n}/${d * k}`, `${n * k}/${d * k + 1}`]).slice(0, 3);
      return qcm('fractions : fractions égales', `Laquelle de ces fractions est égale à ${n}/${d} ?`, correct, wrongs,
        'Une fraction ne change pas de valeur si on multiplie (ou divise) son numérateur ET son dénominateur par le même nombre.');
    },
    () => {
      const [n, d] = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5]]);
      const k1 = ri(2, 4);
      let k2 = ri(2, 4);
      while (k2 === k1) k2 = ri(2, 4);
      const correct1 = `${n * k1}/${d * k1}`;
      const correct2 = `${n * k2}/${d * k2}`;
      const wrong1 = `${n * k1 + 1}/${d * k1}`;
      const wrong2 = `${n}/${d * k1 + 2}`;
      return qcmMulti('fractions : fractions égales', `Parmi ces fractions, lesquelles sont égales à ${n}/${d} ? (plusieurs réponses possibles)`,
        [correct1, correct2], [wrong1, wrong2],
        'Une fraction reste égale si on multiplie (ou divise) son numérateur ET son dénominateur par le même nombre. Vérifie chaque fraction une par une.');
    }
  ],

  proportionnalite: [
    hard => {
      const unite = ri(hard ? 3 : 2, hard ? 9 : 6);
      const prixUnite = ri(hard ? 2 : 1, hard ? 12 : 5);
      const qte = ri(hard ? 7 : 3, hard ? 15 : 9);
      const total = unite * prixUnite;
      const result = (total / unite) * qte;
      return numQ('proportionnalité : tableau', `${unite} objets identiques coûtent ${fmtNum(total)} €. Combien coûtent ${qte} de ces objets ?`, result,
        'Calcule d\'abord le prix d\'un seul objet (÷ par le nombre d\'objets), puis multiplie par la quantité voulue.', '€');
    },
    hard => {
      const pct = pick(hard ? [15, 30, 60, 75] : [10, 20, 25, 50]);
      const base = ri(hard ? 40 : 20, hard ? 300 : 200);
      const result = (base * pct) / 100;
      return numQ('proportionnalité : pourcentages', `Calcule ${pct} % de ${base}.`, result,
        `Calculer ${pct} % d'un nombre, c'est le multiplier par ${pct}/100.`);
    },
    () => {
      const unite = ri(2, 8);
      const prix = ri(2, 20);
      const total = unite * prix;
      const facteur = pick([2, 3]);
      const correct = fmtNum(total * facteur);
      // Mauvais choix entiers et toujours différents de la bonne réponse (total ≥ 4)
      const wrongs = [fmtNum(total + facteur), fmtNum(total * (facteur + 1)), fmtNum(total * facteur + 1)];
      return qcm('proportionnalité : reconnaître une situation proportionnelle',
        `${unite} objets coûtent ${fmtNum(total)} €. Dans une situation proportionnelle, combien coûteraient ${unite * facteur} objets ?`,
        correct, wrongs,
        'Dans une situation proportionnelle, si on multiplie la quantité par un nombre, le prix est multiplié par le même nombre.');
    }
  ],

  calcul: [
    hard => {
      const a = ri(2, hard ? 12 : 9), b = ri(2, hard ? 12 : 9), c = ri(2, hard ? 12 : 9);
      const avant = Math.random() < 0.5;
      const result = avant ? a + b * c : a * b + c;
      const enonce = avant ? `Calcule : ${a} + ${b} × ${c}` : `Calcule : ${a} × ${b} + ${c}`;
      return numQ('calcul : priorités opératoires', enonce, result,
        'La multiplication doit être calculée avant l\'addition, même si elle est écrite en second.');
    },
    hard => {
      const i1 = ri(1, hard ? 40 : 15), d1 = ri(1, 9);
      const i2 = ri(1, hard ? 40 : 15), d2 = ri(1, 9);
      const result = Math.round((i1 + d1 / 10 + i2 + d2 / 10) * 10) / 10;
      return numQ('calcul : nombres décimaux', `Calcule : ${i1},${d1} + ${i2},${d2}`, result,
        'Aligne bien les virgules et additionne les dixièmes ensemble, puis les unités ensemble, en n\'oubliant pas les retenues.');
    },
    hard => {
      const a = ri(2, hard ? 12 : 9), b = ri(2, hard ? 12 : 9), c = ri(2, hard ? 12 : 9);
      const avant = Math.random() < 0.5;
      const enonce = avant ? `${a} + ${b} × ${c}` : `${a} × ${b} + ${c}`;
      const correct = avant ? `${b} × ${c}` : `${a} × ${b}`;
      const wrong = avant ? `${a} + ${b}` : `${b} + ${c}`;
      return qcm('calcul : priorités opératoires', `Dans le calcul ${enonce}, quelle opération doit-on effectuer en premier ?`, correct, [wrong],
        'La multiplication (et la division) est toujours prioritaire sur l\'addition et la soustraction, sauf s\'il y a des parenthèses.');
    }
  ],

  symetrie: [
    () => { const q = qcm('symétrie centrale : définition', 'Dans une symétrie centrale de centre O, quel est le symétrique du point O lui-même ?',
      'Le point O lui-même', ['Un point très éloigné de O', 'Il n\'a pas de symétrique', 'Cela dépend de la figure'],
      'Le centre de symétrie est toujours son propre symétrique : il ne bouge pas dans la transformation.');
      q.fig = symetrieSVG(); return q; },
    () => { const q = qcm('symétrie centrale : propriétés conservées', 'La symétrie centrale conserve-t-elle les longueurs et les angles d\'une figure ?',
      'Oui, elle conserve les longueurs et les angles', ['Elle conserve les longueurs mais pas les angles', 'Elle conserve les angles mais pas les longueurs', 'Elle ne conserve ni l\'un ni l\'autre'],
      'La symétrie centrale est une transformation qui ne déforme pas la figure : les longueurs, les angles et les aires sont conservés.');
      q.fig = symetrieSVG(); return q; }
  ],

  angles: [
    hard => {
      const a = ri(hard ? 5 : 10, hard ? 85 : 80);
      const compl = 90 - a;
      const suppl = 180 - a;
      const useSuppl = Math.random() < 0.5;
      const q = numQ('angles : complémentaires et supplémentaires',
        useSuppl
          ? `Deux angles sont supplémentaires (leur somme fait 180°). Le premier mesure ${a}° (voir le schéma). Quelle est la mesure du second, en degrés ?`
          : `Deux angles sont complémentaires (leur somme fait 90°). Le premier mesure ${a}° (voir le schéma). Quelle est la mesure du second, en degrés ?`,
        useSuppl ? suppl : compl,
        useSuppl ? 'Deux angles supplémentaires ont une somme de 180°. Il suffit de soustraire la mesure connue à 180°.' : 'Deux angles complémentaires ont une somme de 90°. Il suffit de soustraire la mesure connue à 90°.',
        '°');
      q.fig = angleSVG(a);
      return q;
    },
    () => {
      // On évite 76° à 104° (sauf 90°) : à l'œil, impossible de les distinguer d'un angle droit
      const type = pick(['aigu', 'droit', 'obtus']);
      const mesure = type === 'droit' ? 90 : type === 'aigu' ? ri(10, 75) : ri(105, 170);
      const wrongs = ['aigu', 'droit', 'obtus'].filter(t => t !== type);
      const q = qcm('angles : classer un angle', `Voici un angle. Comment le qualifie-t-on ?`, type, wrongs,
        'Un angle aigu mesure moins de 90°, un angle droit mesure exactement 90°, un angle obtus mesure entre 90° et 180°.');
      q.fig = angleSVG(mesure);
      return q;
    }
  ],

  triangles: [
    hard => {
      const a = ri(hard ? 23 : 5, hard ? 80 : 16) * (hard ? 1 : 5), b = ri(hard ? 23 : 5, hard ? 80 : 16) * (hard ? 1 : 5);
      return avecFigure(numQ('triangles : somme des angles', 'Quelle est la mesure de l\'angle C, en degrés ?', 180 - a - b,
        'Dans un triangle, la somme des trois angles est toujours égale à 180°. Commence par additionner les deux angles connus.', '°'),
      { type: 'triangle', angles: [a, b, 180 - a - b], affiche: ['A', 'B'], inconnue: 'C' });
    },
    hard => {
      const base = hard ? ri(25, 75) : ri(5, 15) * 5, sommet = 180 - 2 * base, chercheBase = Math.random() < 0.5;
      return avecFigure(numQ('triangles : triangle isocèle', `Le triangle ABC est isocèle en C. Quelle est la mesure de l'angle ${chercheBase ? 'A' : 'C'}, en degrés ?`, chercheBase ? base : sommet,
        'Dans un triangle isocèle, les deux angles à la base ont la même mesure. Pense aussi à la somme des angles du triangle.', '°'),
      { type: 'triangle', angles: [base, base, sommet], cotesEgaux: ['BC', 'CA'], affiche: [chercheBase ? 'C' : 'B'], inconnue: chercheBase ? 'A' : 'C' });
    },
    hard => {
      const a = ri(3, hard ? 15 : 9), b = ri(3, hard ? 15 : 9), possible = Math.random() < 0.5;
      const c = possible ? a + b - ri(1, Math.min(a, b) - 1) : a + b + ri(1, hard ? 2 : 5);
      return qcm('triangles : inégalité triangulaire', `Peut-on construire un triangle dont les côtés mesurent ${shuffle([a, b, c]).join(' cm, ')} cm ?`,
        possible ? 'Oui, il est constructible' : 'Non, il n\'est pas constructible', [possible ? 'Non, il n\'est pas constructible' : 'Oui, il est constructible'],
        'Compare la plus grande longueur à la somme des deux autres : que faut-il pour que le triangle « ferme » ?');
    }
  ],

  paralleles: [
    hard => {
      const angle = hard ? ri(36, 144) : ri(8, 28) * 5, cherche = pick(['alternes-internes', 'correspondants', 'opposes', 'supplementaires']);
      return avecFigure(numQ('angles et parallèles : calculer un angle', 'Les droites (d₁) et (d₂) sont parallèles. Quelle est la mesure de l\'angle marqué « ? », en degrés ?',
        cherche === 'supplementaires' ? 180 - angle : angle,
        'Repère d\'abord la position des deux angles : alternes-internes, correspondants, opposés par le sommet, ou côte à côte sur une droite ?', '°'),
      { type: 'paralleles', angle, cherche });
    },
    () => {
      const noms = { 'alternes-internes': 'Alternes-internes', correspondants: 'Correspondants', opposes: 'Opposés par le sommet' };
      const cherche = pick(Object.keys(noms));
      return avecFigure(qcm('angles et parallèles : reconnaître', 'Comment appelle-t-on les deux angles marqués sur la figure ?', noms[cherche], Object.values(noms).filter(n => n !== noms[cherche]),
        'Regarde si les angles ont le même sommet, s\'ils sont entre les deux droites, et s\'ils sont du même côté de la sécante.'),
      { type: 'paralleles', angle: ri(45, 75), cherche });
    },
    () => qcm('angles et parallèles : propriété', 'Deux droites coupées par une sécante forment deux angles alternes-internes de même mesure. Que peut-on en déduire ?',
      'Les deux droites sont parallèles', ['Les deux droites sont perpendiculaires', 'La sécante est perpendiculaire aux deux droites', 'On ne peut rien en déduire'],
      'C\'est la réciproque de la propriété du cours : relis la phrase qui commence par « Réciproquement ».')
  ],

  parallelogrammes: [
    hard => {
      const base = ri(6, hard ? 18 : 12), cote = ri(Math.ceil(base / 3), base - 1);
      return avecFigure(numQ('parallélogrammes : périmètre', 'ABCD est un parallélogramme. Calcule son périmètre.', 2 * (base + cote),
        'Dans un parallélogramme, les côtés opposés ont la même longueur : combien mesurent les deux autres côtés ?', 'cm'),
      { type: 'parallelogramme', base, cote, affiche: ['base', 'cote'] });
    },
    hard => {
      const cote = ri(4, hard ? 12 : 8), hauteur = cote - 1, base = cote + ri(2, hard ? 9 : 5);
      return avecFigure(numQ('parallélogrammes : aire', 'ABCD est un parallélogramme. Calcule son aire.', base * hauteur,
        'L\'aire utilise la base et la hauteur. La hauteur est perpendiculaire à la base : ce n\'est pas le côté penché.', 'cm²'),
      { type: 'parallelogramme', base, cote, hauteur, affiche: ['base', 'cote', 'hauteur'] });
    },
    hard => {
      const angle = hard ? ri(40, 140) : ri(8, 28) * 5, oppose = Math.random() < 0.5;
      return avecFigure(numQ('parallélogrammes : angles', `ABCD est un parallélogramme. Quelle est la mesure de l'angle ${oppose ? 'C' : 'B'}, en degrés ?`, oppose ? angle : 180 - angle,
        'Les angles opposés ont la même mesure. Deux angles qui se suivent sont supplémentaires : leur somme fait 180°.', '°'),
      { type: 'parallelogramme', base: 8, cote: 5, angle, affiche: ['angle'] });
    },
    () => avecFigure(qcm('parallélogrammes : diagonales', 'ABCD est un parallélogramme. Que peut-on dire du point O, intersection des diagonales ?',
      'O est le milieu de [AC] et de [BD]', ['O est le milieu de [AB]', 'Les diagonales sont forcément perpendiculaires en O', 'O est plus proche de A que de C'],
      'Le point O est le centre de symétrie du parallélogramme : que devient le point A par cette symétrie ?'),
    { type: 'parallelogramme', base: 8, cote: 5, centre: true })
  ],

  aires: [
    hard => {
      const L = ri(hard ? 8 : 3, hard ? 25 : 15);
      const l = ri(hard ? 4 : 2, hard ? 15 : 10);
      const q = numQ('aires : aire du rectangle', `Calcule l'aire de ce rectangle.`, L * l,
        'L\'aire d\'un rectangle se calcule avec la formule : longueur × largeur.', 'cm²');
      q.fig = rectSVG(L, l, 'cm');
      return q;
    },
    hard => {
      const L = ri(hard ? 8 : 3, hard ? 25 : 15);
      const l = ri(hard ? 4 : 2, hard ? 15 : 10);
      const q = numQ('aires : périmètre du rectangle', `Calcule le périmètre de ce rectangle.`, 2 * (L + l),
        'Le périmètre d\'un rectangle se calcule avec la formule : 2 × (longueur + largeur).', 'cm');
      q.fig = rectSVG(L, l, 'cm');
      return q;
    },
    hard => {
      const base = ri(hard ? 8 : 4, hard ? 24 : 14) * 2;
      const hauteur = ri(hard ? 4 : 2, hard ? 14 : 8);
      const q = numQ('aires : aire du triangle', `Ce triangle est rectangle. Calcule son aire.`, (base * hauteur) / 2,
        'L\'aire d\'un triangle se calcule avec la formule : (base × hauteur) ÷ 2.', 'cm²');
      q.fig = triSVG(base, hauteur, 'cm');
      return q;
    },
    () => qcm('aires : formules', 'Quelle formule permet de calculer l\'aire d\'un rectangle ?',
      'longueur × largeur', ['2 × (longueur + largeur)', 'longueur + largeur', '(longueur × largeur) ÷ 2'],
      'Le périmètre additionne les côtés (×2), l\'aire d\'un rectangle multiplie longueur et largeur.'),
    () => qcm('aires : formules', 'Quelle formule permet de calculer l\'aire d\'un triangle ?',
      '(base × hauteur) ÷ 2', ['base × hauteur', '2 × (base + hauteur)', 'base + hauteur'],
      'L\'aire d\'un triangle correspond à la moitié de l\'aire du rectangle qui l\'englobe : (base × hauteur) ÷ 2.')
  ],

  volumes: [
    hard => {
      const L = ri(hard ? 6 : 2, hard ? 15 : 8);
      const l = ri(hard ? 4 : 2, hard ? 12 : 6);
      const h = ri(hard ? 3 : 2, hard ? 10 : 5);
      const q = numQ('volumes : pavé droit', `Calcule le volume de ce pavé droit.`, L * l * h,
        'Le volume d\'un pavé droit se calcule avec la formule : longueur × largeur × hauteur.', 'cm³');
      q.fig = paveSVG(L, l, h, 'cm');
      return q;
    },
    () => qcm('volumes : formule', 'Quelle formule permet de calculer le volume d\'un pavé droit ?',
      'longueur × largeur × hauteur', ['2 × (longueur + largeur + hauteur)', 'longueur × largeur', '(longueur × largeur × hauteur) ÷ 2'],
      'Le volume d\'un pavé droit se calcule en multipliant ses trois dimensions : longueur × largeur × hauteur.')
  ],

  stats: [
    hard => {
      const n = hard ? 5 : 4;
      const notes = Array.from({ length: n }, () => ri(4, 18));
      const somme = notes.reduce((a, b) => a + b, 0);
      const moyenne = Math.round((somme / n) * 100) / 100;
      return numQ('statistiques : moyenne', `Voici une série de notes : ${notes.join(', ')}. Calcule la moyenne.`, moyenne,
        'La moyenne s\'obtient en additionnant toutes les valeurs, puis en divisant par le nombre de valeurs.');
    },
    () => {
      const n = 5;
      const notes = Array.from({ length: n }, () => ri(4, 18));
      const max = Math.max(...notes);
      const min = Math.min(...notes);
      const useMax = Math.random() < 0.5;
      return numQ('statistiques : lecture de données', `Voici une série de notes : ${notes.join(', ')}. Quelle est la ${useMax ? 'plus grande' : 'plus petite'} valeur ?`, useMax ? max : min,
        'Relis la série une valeur à la fois et repère la plus ' + (useMax ? 'grande.' : 'petite.'));
    }
  ]
};
