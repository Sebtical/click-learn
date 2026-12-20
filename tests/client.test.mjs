// Tests du code exécuté dans le navigateur : correction des réponses, générateurs de questions,
// calculs de l'espace parent. Les vrais fichiers de public/js sont chargés dans un bac à sable
// Node (module vm), comme le navigateur les charge : scripts globaux, dans l'ordre d'index.html.
// Lancement : node --test tests/ (aucune dépendance).

// ── Chargement des scripts de l'appli ──
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const SCRIPTS = ['storage', 'api', 'prompts', 'habillage', 'quizkit', 'figures-maths', 'figures-geometrie', 'generators-maths', 'generators-francais', 'localquiz', 'sync', 'parent', 'quiz', 'cours', 'carte', 'notifications', 'defis', 'devoirs', 'impression'];
const bacASable = vm.createContext({
  console, setTimeout, atob,
  navigator: {}, // navigateur sans service worker : comme Safari quand l'appli n'est pas installée
  state: { quizzes: [] },
  localStorage: { setItem() {}, getItem() { return null; } } // la sauvegarde est sans effet dans les tests
});
for (const nom of SCRIPTS) {
  vm.runInContext(readFileSync(new URL(`../public/js/${nom}.js`, import.meta.url), 'utf8'), bacASable, { filename: `${nom}.js` });
}
// Donne accès à une fonction ou constante globale de l'appli.
const appli = nom => vm.runInContext(nom, bacASable);

const estReponseNumJuste = appli('estReponseNumJuste');
const comparerFraction = appli('comparerFraction');
const fmtNum = appli('fmtNum');
const normalizeText = appli('normalizeText');
const NB_TIRAGES = 3000; // tirages par générateur et par niveau de difficulté

// ── Réponses numériques ──
test('réponses numériques justes acceptées (questions locales, égalité exacte)', () => {
  for (const [saisie, attendu] of [
    ['1 080', 1080], ['1 080', 1080], ['1 080', 1080], ['1080', 1080],
    ['2,3', 2.3], ['2.3', 2.3], ['−8', -8], ['-8', -8], ['(−8)', -8], ['+5', 5],
    ['12 €', 12], ['45°', 45], ['6,15', 6.15], ['0,1', 0.1]
  ]) assert.equal(estReponseNumJuste(saisie, attendu, true), true, `« ${saisie} » devrait valoir ${attendu}`);
});

test('réponses numériques fausses refusées (questions locales)', () => {
  for (const [saisie, attendu] of [
    ['2,29', 2.3], ['2,31', 2.3], ['6,159', 6.15], ['6,151', 6.15], ['1/2', 1], ['3+4', 7],
    ['', 0], ['abc', 0], ['8', -8], ['1 08', 1080]
  ]) assert.equal(estReponseNumJuste(saisie, attendu, true), false, `« ${saisie} » ne devrait pas valoir ${attendu}`);
});

test('questions IA : égalité à l\'arrondi au centième', () => {
  assert.equal(estReponseNumJuste('3,33', 10 / 3), true);
  assert.equal(estReponseNumJuste('3,3', 10 / 3), false);
  assert.equal(estReponseNumJuste('2,29', 2.3), false);
});

test('le bouton ± ajoute puis retire le signe, et la saisie reste comprise', () => {
  const basculerSigne = appli('basculerSigne');
  assert.equal(basculerSigne('8'), '−8');
  assert.equal(basculerSigne('−8'), '8');
  assert.equal(basculerSigne('-8'), '8');
  assert.equal(basculerSigne(''), '−'); // signe d'abord, chiffres ensuite
  assert.equal(estReponseNumJuste(basculerSigne('8'), -8, true), true);
  assert.equal(estReponseNumJuste(basculerSigne('') + '12,5', -12.5, true), true);
});

// ── Fractions ──
test('toute fraction égale est juste, la simplification est repérée', () => {
  const cas = [
    ['10/8', 5, 4, true, false], ['5/4', 10, 8, true, true], ['5/10', 10, 20, true, false],
    ['1/2', 10, 20, true, true], ['2', 4, 2, true, true], ['4/2', 4, 2, true, false],
    [' 10 / 8 ', 5, 4, true, false], ['3/4', 5, 4, false, true], ['1/0', 1, 2, false, false], ['abc', 1, 2, false, false]
  ];
  for (const [saisie, num, den, juste, simplifiee] of cas) {
    const r = comparerFraction(saisie, num, den);
    assert.equal(r.juste, juste, `« ${saisie} » pour ${num}/${den}`);
    if (juste) assert.equal(r.simplifiee, simplifiee, `simplification de « ${saisie} »`);
  }
});

// ── Ce que voit le parent ──
test('la bonne réponse vue par le parent est le texte montré à l\'élève', () => {
  const texteBonneReponse = appli('texteBonneReponse');
  assert.equal(texteBonneReponse({ type: 'num', answer: 1080, unit: 'cm³' }), '1 080 cm³');
  assert.equal(texteBonneReponse({ type: 'num', answer: -8, unit: '' }), '−8');
  assert.equal(texteBonneReponse({ type: 'num', answer: 2.3, unit: '€' }), '2,3 €');
  assert.equal(texteBonneReponse({ type: 'qcm', choix: ['a', 'b'], correctIndex: 1 }), 'b');
  assert.equal(texteBonneReponse({ type: 'qcm-multi', choix: ['a', 'b', 'c'], correctIndexes: [0, 2] }), 'a, c');
  assert.equal(texteBonneReponse({ type: 'court', reponses: ['10/20', '1/2'] }), '1/2');
});

test('pourcentages arrondis sans erreur de décimales binaires', () => {
  const pourcentage = appli('pourcentage');
  assert.equal(pourcentage(29, 200), 15);
  assert.equal(pourcentage(1, 3), 33);
  assert.equal(pourcentage(2, 3), 67);
  const groupes = appli('regrouper')([{ correct: 1, date: 'a', matiere: 'M' }, { correct: 0, date: 'b', matiere: 'M' }], t => t.matiere);
  // JSON : les objets du bac à sable n'ont pas le même prototype que ceux de Node
  assert.deepEqual(JSON.parse(JSON.stringify(groupes)), [{ cle: 'M', total: 2, justes: 1, derniere: 'b', matiere: 'M', pct: 50 }]);
});

// ── Partage avec le serveur (sync.js) ──

// État d'un appareil enfant prêt à partager, avec une première réponse.
function etatEnfant() {
  return {
    role: 'enfant', reprise: 'faite', accessCode: 'x', profile: { prenom: 'T', niveau: '5ème' },
    attempts: [{ id: 'a1', correct: true, date: 'd' }], lessons: [], quizzes: []
  };
}

test('une réponse arrivée pendant un envoi en cours part aussi', async () => {
  const envois = [];
  let libererPremierEnvoi;
  const accepte = () => new Response('{"recus":1,"ignores":0}');
  bacASable.fetch = (url, options) => {
    envois.push(JSON.parse(options.body));
    if (envois.length === 1) return new Promise(r => { libererPremierEnvoi = () => r(accepte()); });
    return Promise.resolve(accepte());
  };
  bacASable.state = etatEnfant();
  const synchroniser = appli('synchroniser');

  const premierEnvoi = synchroniser();
  bacASable.state.attempts.push({ id: 'a2', correct: false, date: 'd' }); // réponse pendant l'envoi
  synchroniser();
  libererPremierEnvoi();
  await premierEnvoi;
  await new Promise(r => setImmediate(r));

  assert.equal(envois.length, 2);
  assert.deepEqual(envois[1].tentatives.map(t => t.id), ['a2']);
  assert.ok(bacASable.state.attempts.every(a => a.synchro === true));
});

test('un envoi refusé ne marque rien comme partagé', async () => {
  bacASable.fetch = () => Promise.resolve(new Response('{"error":{"message":"refus"}}', { status: 403 }));
  bacASable.state = etatEnfant();
  await appli('synchroniser')();
  assert.equal(bacASable.state.attempts[0].synchro, undefined);
});

test('un appareil parent ou non informé n\'envoie rien', async () => {
  let appels = 0;
  bacASable.fetch = () => { appels++; return Promise.resolve({ ok: true }); };
  bacASable.state = { ...etatEnfant(), role: 'parent1' };
  await appli('synchroniser')();
  bacASable.state = { ...etatEnfant(), reprise: null };
  await appli('synchroniser')();
  assert.equal(appels, 0);
  assert.equal(appli('repriseADemander')(), true, 'l\'enfant doit voir l\'écran d\'information, même sans historique');
});

test('les lots du navigateur ne dépassent pas la limite du serveur', () => {
  const serveur = readFileSync(new URL('../worker.js', import.meta.url), 'utf8');
  const limiteServeur = Number(/const TAILLE_MAX_LOT = (\d+)/.exec(serveur)[1]);
  assert.ok(appli('TAILLE_LOT_SYNCHRO') <= limiteServeur);
});

// ── Lecture des réponses du serveur (api.js) ──
test('les erreurs du serveur restent lisibles, même sans JSON', async () => {
  const lireReponse = appli('lireReponse');
  await assert.rejects(lireReponse(new Response('<html>panne</html>', { status: 500 })), /Erreur HTTP 500/);
  await assert.rejects(lireReponse(new Response('{"error":{"message":"Code refusé"}}', { status: 401 })), /Code refusé/);
  await assert.rejects(lireReponse(new Response('pas du json', { status: 200 })), /illisible/);
  assert.deepEqual(JSON.parse(JSON.stringify(await lireReponse(new Response('{"role":"enfant"}')))), { role: 'enfant' });
});

test("les onglets parent échappent les textes, montrent les erreurs et signalent la troncature", () => {
  const piege = '<img src=x onerror=alert(1)>';
  bacASable.masteryBadge = pct => `${pct}%`; // masteryBadge est dans app.js, non chargé ici
  const ligne = (id, correct, extra = {}) => ({
    id, quiz_id: 'q1', matiere: 'Maths', theme: 'fractions', notion: 'Simplifier', type: 'qcm',
    correct, date: new Date().toISOString(), enonce: 'Simplifie 6/8', reponse_donnee: '2/3', bonne_reponse: '3/4', ...extra
  });
  const tentatives = [ligne('a', 0, { reponse_donnee: piege, notion: piege }), ligne('b', 1), ligne('c', 0, { reponse_donnee: null })];
  const erreurs = appli('erreursHtml')(tentatives);
  assert.ok(!erreurs.includes('<img src=x'));
  assert.ok(erreurs.includes('non conservée'));
  const progression = appli('progressionHtml')(tentatives, true);
  assert.ok(progression.includes('dernières réponses'), 'la troncature doit être signalée');
  assert.ok(!progression.includes('<img src=x'));
  const ensemble = appli('ensembleHtml')({ tentatives, nbCours: 1, cours: [{ id: 'c1', titre: piege, matiere: 'SVT', date: 'd', a_fiche: true }] });
  assert.match(ensemble, /<b>3<\/b><span>Questions cette semaine/);
  assert.match(ensemble, /<b>33%<\/b>/);
  assert.ok(!ensemble.includes('<img src=x'));
  assert.ok(ensemble.includes('data-vue="fiche"'));
  assert.ok(appli('ongletsParentHtml')('cours').includes('class="onglet actif" role="tab" aria-selected="true" data-onglet="cours"'));
});

// ── Vocabulaire ──
test('un mauvais choix de vocabulaire n\'est jamais aussi une bonne réponse', () => {
  const pool = appli('mauvaisChoixVocabulaire')('content', 'mécontent');
  for (const interdit of ['content', 'mécontent', 'heureux', 'triste']) assert.ok(!pool.includes(interdit), interdit);
  const poolGrand = appli('mauvaisChoixVocabulaire')('grand', 'petit');
  assert.ok(!poolGrand.includes('minuscule'), 'minuscule est aussi un contraire de grand');
  assert.ok(poolGrand.length >= 3, 'il reste assez de mauvais choix');
});

// ── Générateurs : tirages en masse ──

// Contrôle une question générée ; renvoie la liste des anomalies trouvées.
function anomalies(q) {
  const pb = [];
  if (typeof q.enonce !== 'string' || !q.enonce.trim()) pb.push('énoncé vide');
  if (q.type === 'qcm') {
    if (new Set(q.choix).size !== q.choix.length) pb.push(`choix en double : ${q.choix}`);
    if (!(q.correctIndex >= 0 && q.correctIndex < q.choix.length)) pb.push('bonne réponse absente des choix');
    if (q.choix.length < 2) pb.push('moins de deux choix');
  } else if (q.type === 'qcm-multi') {
    if (new Set(q.choix).size !== q.choix.length) pb.push('choix en double');
    if (new Set(q.correctIndexes).size !== q.correctIndexes.length || q.correctIndexes.some(i => i < 0)) pb.push('bonnes réponses invalides');
  } else if (q.type === 'num') {
    if (!Number.isFinite(q.answer)) pb.push(`réponse non finie : ${q.answer}`);
    if (Math.abs(q.answer * 100 - Math.round(q.answer * 100)) > 1e-6) pb.push(`plus de 2 décimales : ${q.answer}`);
    if (!estReponseNumJuste(fmtNum(q.answer), q.answer, q.exacte)) pb.push(`la réponse affichée ${fmtNum(q.answer)} serait refusée`);
  } else if (q.type === 'court') {
    if (!q.reponses.length || q.reponses.some(r => !normalizeText(r))) pb.push('réponse attendue vide');
    if (q.fraction) {
      if (q.reponses.some(r => !comparerFraction(r, ...q.fraction).juste)) pb.push(`forme acceptée fausse : ${q.reponses}`);
      if (!comparerFraction(q.reponses[q.reponses.length - 1], ...q.fraction).simplifiee) pb.push('bonne réponse affichée non simplifiée');
    }
  }
  const angle = /Angle de (\d+) degrés/.exec(q.fig || '');
  if (q.notion === 'angles : classer un angle' && angle) {
    const mesure = Number(angle[1]);
    if (mesure !== 90 && mesure > 75 && mesure < 105) pb.push(`angle ambigu à l'œil : ${mesure}°`);
  }
  if (/^vocabulaire : (antonymes|synonymes)$/.test(q.notion) && q.type === 'qcm') {
    const mot = /"([^"]+)"/.exec(q.enonce)[1];
    const autorises = appli('mauvaisChoixVocabulaire')(mot, q.choix[q.correctIndex]);
    q.choix.filter((_, i) => i !== q.correctIndex).forEach(w => { if (!autorises.includes(w)) pb.push(`mauvais choix ambigu : ${w}`); });
  }
  return pb;
}

for (const [matiere, nomGenerateurs] of [['Maths', 'G_MATHS'], ['Français', 'G_FR']]) {
  test(`${matiere} : chaque générateur, ${NB_TIRAGES} tirages par niveau, sans anomalie`, () => {
    const erreurs = [];
    for (const [theme, generateurs] of Object.entries(appli(nomGenerateurs))) {
      generateurs.forEach((genere, i) => {
        for (const difficile of [false, true]) {
          for (let n = 0; n < NB_TIRAGES; n++) {
            const pb = anomalies(genere(difficile));
            if (pb.length) { erreurs.push(`${theme}[${i}]${difficile ? ' (défi)' : ''} : ${pb[0]}`); break; }
          }
        }
      });
    }
    assert.deepEqual(erreurs, []);
  });
}

test('un quiz surprise garde le thème de chaque question', () => {
  const questions = appli('generateLocalQuiz')('Maths', null, 'normal', 50);
  const themes = Object.keys(appli('G_MATHS'));
  assert.ok(questions.every(q => themes.includes(q.theme)));
});

// ── Habillage : niveaux, anneau de maîtrise, illustrations ──
test('un niveau tous les 50 points, avec le reste à faire', () => {
  const niveau = appli('niveauDepuisPoints');
  assert.deepEqual({ ...niveau(0) }, { niveau: 1, reste: 50, pct: 0 });
  assert.deepEqual({ ...niveau(49) }, { niveau: 1, reste: 1, pct: 98 });
  assert.deepEqual({ ...niveau(50) }, { niveau: 2, reste: 50, pct: 0 });
  assert.deepEqual({ ...niveau(125) }, { niveau: 3, reste: 25, pct: 50 });
  assert.deepEqual({ ...niveau(-3) }, { niveau: 1, reste: 50, pct: 0 }); // valeur absurde : on repart de zéro
  assert.deepEqual({ ...niveau(undefined) }, { niveau: 1, reste: 50, pct: 0 });
});

test('l\'anneau de maîtrise borne le pourcentage et signale un chapitre non testé', () => {
  const anneau = appli('anneauMaitrise');
  assert.match(anneau(null), /Pas encore testé/);
  assert.match(anneau(73), /--p:73;/);
  assert.match(anneau(140), /--p:100;/);
  assert.match(anneau(-5), /--p:0;/);
});

test('une illustration absente affiche le repli, jamais une image cassée', () => {
  const illustration = appli('illustration');
  assert.match(illustration('Maths', '🔢'), /<img class="illu" src="img\/maths\.webp" alt=""/);
  assert.equal(illustration('inconnue', 'X'), 'X');
  vm.runInContext('ILLUSTRATIONS.Maths = null', bacASable);
  try {
    assert.equal(illustration('Maths', '🔢'), '🔢');
  } finally {
    vm.runInContext("ILLUSTRATIONS.Maths = 'img/maths.webp'", bacASable); // ne pas polluer les tests suivants
  }
});

test('chaque illustration déclarée existe bien dans public/img', () => {
  const illustrations = vm.runInContext('ILLUSTRATIONS', bacASable);
  // Chaque matière proposée a son illustration, et chaque fichier déclaré existe
  for (const matiere of Object.keys(vm.runInContext('SUBJECT_ICONS', bacASable))) {
    assert.ok(illustrations[matiere], `pas d'illustration pour ${matiere}`);
  }
  for (const cle of ['banniere', 'trophee', 'photo', 'exercice']) assert.ok(illustrations[cle], cle);
  assert.equal(illustrations.avatar, null); // l'avatar personnel ne vit jamais dans public/
  const chemins = Object.values(illustrations).filter(Boolean);
  for (const chemin of chemins) {
    assert.match(chemin, /^img\/[a-z-]+\.webp$/);
    assert.ok(readFileSync(new URL(`../public/${chemin}`, import.meta.url)).length > 0, chemin);
  }
});

test("l'en-tête d'une fiche montre la vignette si elle existe, et le titre d'une matière perd son emoji", () => {
  const enTete = appli('enTete');
  assert.match(enTete('Maths', 'Programme', 'Maths'), /<img class="page-art" src="img\/maths\.webp"/);
  assert.ok(!enTete('Mes cours', '', 'inconnue').includes('<img'));
  assert.ok(!enTete('Mes cours', '', 'inconnue').includes('subtitle'));
  assert.equal(appli('titreMatiere')('Maths'), 'Maths');
  assert.equal(appli('titreMatiere')('Musique'), '📘 Musique'); // matière sans image : emoji de repli
});

test("un titre de chapitre venu de l'IA est échappé dans la liste", () => {
  const li = appli('chapitreLi')(0, '<img src=x onerror=alert(1)>', 50);
  assert.ok(!li.includes('<img'), li);
  assert.match(li, /&lt;img/);
});

test('la carte de niveau ne prend une image de fond que si la bannière est fournie', () => {
  const banniere = appli('banniereHtml');
  assert.equal(banniere(), '<img class="level-bg" src="img/banniere.webp" alt="">');
  vm.runInContext('ILLUSTRATIONS.banniere = null', bacASable);
  try {
    assert.equal(banniere(), '');
  } finally {
    vm.runInContext("ILLUSTRATIONS.banniere = 'img/banniere.webp'", bacASable);
  }
});

// ── Avatar personnel (gardé sur l'appareil) ──
test("seule une image JPEG encodée par l'appli est acceptée comme avatar", () => {
  const valide = appli('estAvatarValide');
  assert.equal(valide('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(valide(null), false);
  assert.equal(valide('https://exemple.com/a.jpg'), false); // jamais d'image distante
  assert.equal(valide('data:image/jpeg;base64,abc" onerror="alert(1)'), false); // pas de sortie de l'attribut
  assert.equal(valide('data:image/svg+xml;base64,PHN2Zz4='), false); // un SVG peut contenir du script
  assert.equal(valide('data:image/jpeg;base64,' + 'A'.repeat(200000)), false); // trop lourd
  assert.match(appli('avatarHtml')('data:image/jpeg;base64,/9j/', 'X'), /<img class="illu" src="data:image\/jpeg/);
  assert.equal(appli('avatarHtml')('pas une image', 'X'), 'X');
});

test('le recadrage garde le plus grand carré centré', () => {
  const cadrage = appli('cadrageCarre');
  assert.deepEqual({ ...cadrage(1000, 600) }, { sx: 200, sy: 0, cote: 600 });
  assert.deepEqual({ ...cadrage(600, 1001) }, { sx: 0, sy: 200, cote: 600 });
  assert.deepEqual({ ...cadrage(500, 500) }, { sx: 0, sy: 0, cote: 500 });
});

test("l'avatar est rangé à part : ni dans l'état sauvegardé, ni dans les envois au serveur", async () => {
  const stockage = new Map();
  bacASable.localStorage = {
    getItem: k => (stockage.has(k) ? stockage.get(k) : null),
    setItem: (k, v) => stockage.set(k, String(v)),
    removeItem: k => stockage.delete(k)
  };
  try {
    appli('ecrireAvatar')('data:image/jpeg;base64,/9j/SECRETAVATAR');
    assert.equal(appli('lireAvatar')(), 'data:image/jpeg;base64,/9j/SECRETAVATAR');

    // L'état sauvegardé et les envois de synchro ne contiennent jamais l'image
    const corps = [];
    bacASable.fetch = (url, options) => { corps.push(options.body); return Promise.resolve(new Response('{"recus":1,"ignores":0}')); };
    bacASable.state = etatEnfant();
    await appli('synchroniser')();
    assert.ok(corps.length > 0, 'un envoi devait partir');
    assert.ok(!stockage.get('clicklearn:state').includes('SECRETAVATAR'));
    assert.ok(corps.every(c => !c.includes('SECRETAVATAR')));

    appli('ecrireAvatar')(null);
    assert.equal(appli('lireAvatar')(), null);
  } finally {
    bacASable.localStorage = { setItem() {}, getItem() { return null; } };
  }
});

// ── Écran de quiz : échappement des textes (règle dure) ──
const PIEGE = '<img src=x onerror=alert(1)>';

test("l'écran d'une question échappe énoncé, notion, choix et unité, quel que soit le type", () => {
  const questionHtml = appli('questionHtml');
  const base = { notion: PIEGE, enonce: PIEGE, choix: [PIEGE, 'b'], unit: PIEGE };
  for (const type of ['qcm', 'qcm-multi', 'num', 'court', 'ouverte']) {
    const html = questionHtml({ ...base, type }, 'Question 1/5');
    assert.ok(!html.includes('<img'), `balise non échappée pour le type ${type}`);
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), type);
  }
});

test("l'indice et la bonne réponse révélée sont échappés", () => {
  const indiceHtml = appli('indiceHtml');
  assert.ok(!indiceHtml(PIEGE).includes('<img'));
  assert.ok(indiceHtml(PIEGE).includes('Réessaie'));
  const revelation = indiceHtml(PIEGE, PIEGE);
  assert.ok(!revelation.includes('<img'));
  assert.ok(revelation.includes('id="next-q"'));
});

test("une question venue de l'IA perd toute figure et reçoit un identifiant", () => {
  const q = appli('questionDepuisIA')({ type: 'qcm', enonce: 'E', fig: '<svg onload=alert(1)>' });
  assert.equal(q.fig, undefined);
  assert.equal(q.enonce, 'E');
  assert.match(q.id, /^id-/);
  // Les figures locales (générateurs) restent affichées
  assert.ok(appli('questionHtml')({ type: 'court', notion: 'n', enonce: 'e', fig: '<svg></svg>' }, 'Q').includes('<svg></svg>'));
});

// ── Écrans des cours et des corrections photo : échappement (règle dure) ──
test("l'aperçu d'un cours photographié échappe titre, résumé et notions venus de l'IA", () => {
  const html = appli('apercuCoursHtml')(
    { matiere: 'SVT', titre: '"><img src=x onerror=alert(1)>', resume: PIEGE, notions: [PIEGE, 'noyau'] },
    ['data:image/jpeg;base64,AAAA'], ['Maths', 'SVT']
  );
  assert.ok(!html.includes('<img src=x'), 'aucune balise injectée');
  assert.ok(html.includes('value="&quot;&gt;&lt;img'), "le titre ne sort pas de l'attribut value");
  assert.ok(html.includes('<option selected>SVT</option>'));
  assert.ok(html.includes('noyau'));
});

test("la fiche d'un cours échappe ses textes et garde les boutons de niveau", () => {
  const html = appli('ficheCoursHtml')(
    { titre: PIEGE, matiere: 'SVT', resume: PIEGE, notions: [PIEGE] },
    [{ id: 'facile', label: 'Facile' }]
  );
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('data-id="facile"'));
  assert.ok(html.includes('class="page-art"'), "vignette de la matière dans l'en-tête");
});

test("la correction d'un exercice photographié échappe énoncé, réponse et commentaire", () => {
  bacASable.mascotSVG = () => '<svg></svg>'; // mascot.js n'est pas chargé ici
  const html = appli('correctionHtml')(
    { matiere: PIEGE, exercices: [{ statut: 'faux', enonce: PIEGE, reponseEleve: PIEGE, feedback: PIEGE }, { statut: 'correct', enonce: 'e', reponseEleve: 'r', feedback: 'Bravo' }] },
    []
  );
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('🔴') && html.includes('✅'));
  assert.ok(html.includes('<p class="ok">Bravo</p>'));
});

// ── Fiches détaillées et cours sur mesure ──
test("la mise en forme d'une fiche échappe le texte avant d'ajouter titres, listes et gras", () => {
  const html = appli('texteRicheHtml')('## Les volcans\n- le **magma**\n- <img src=x onerror=alert(1)>\n\nUn texte.\n### Autre');
  assert.equal(html, '<h3>Les volcans</h3><ul><li>le <strong>magma</strong></li><li>&lt;img src=x onerror=alert(1)&gt;</li></ul><p>Un texte.</p><h3>Autre</h3>');
  assert.equal(appli('texteRicheHtml')(undefined), '');
});

test('une fiche vide ou absente est refusée, une fiche trop longue est bornée', () => {
  const lireFiche = appli('lireFiche');
  assert.equal(lireFiche('   '), null);
  assert.equal(lireFiche(42), null);
  assert.equal(lireFiche('x'.repeat(30000)).length, 20000);
});

test("la fiche détaillée d'un cours signale quand elle vient du résumé et non de la photo", () => {
  const ficheDetailleeHtml = appli('ficheDetailleeHtml');
  assert.match(ficheDetailleeHtml({ fiche: 'a', ficheSource: 'resume' }), /pas de ta photo/);
  assert.doesNotMatch(ficheDetailleeHtml({ fiche: 'a', ficheSource: 'photo' }), /pas de ta photo/);
});

test('un cours sur mesure inutilisable est refusé, ses questions invalides écartées', () => {
  const valider = appli('validerCoursSurMesure');
  assert.equal(valider(null), null);
  assert.equal(valider({ titre: 'T', explications: [{ notion: 'n' }] }), null, 'sans méthode, rien à apprendre');
  const cours = valider({
    titre: ' Fractions ', notions: ['a', 3],
    explications: [{ notion: 'Simplifier', erreur: 'e', methode: 'm', exemple: 'x' }, 'bruit'],
    questions: [
      { type: 'qcm', enonce: 'Q1', choix: ['a', 'b'], correctIndex: 1, fig: '<svg onload=alert(1)>' },
      { type: 'qcm', enonce: 'Q2', choix: ['a', 'b'], correctIndex: 2 },   // bonne réponse inexistante
      { type: 'num', enonce: 'Q3', answer: '12' },                          // réponse non numérique
      { type: 'num', enonce: 'Q4', answer: 1.5 },
      { type: 'ouverte', enonce: 'Q5' }                                     // type non prévu ici
    ]
  });
  assert.equal(cours.titre, 'Fractions');
  assert.deepEqual([...cours.notions], ['a']);
  assert.equal(cours.explications.length, 1);
  assert.deepEqual(cours.questions.map(q => q.enonce), ['Q1', 'Q4']);
  assert.equal(cours.questions[0].fig, undefined);
});

test("les erreurs d'un quiz partent vers l'IA avec la bonne réponse vérifiée, sans les réponses justes", () => {
  const erreurs = appli('erreursDuQuiz')([
    { correct: true, notion: 'ok', enonce: 'juste' },
    { correct: false, notion: 'Fractions', enonce: 'Simplifie 6/8', reponseDonnee: '2/3', bonneReponse: '3/4', id: 'x' }
  ]);
  assert.deepEqual(erreurs.map(e => ({ ...e })), [{ notion: 'Fractions', enonce: 'Simplifie 6/8', reponseDonnee: '2/3', bonneReponse: '3/4' }]);
  const prompt = appli('coursSurMesurePrompt')('5ème', 'Maths', erreurs);
  assert.ok(prompt.includes('Bonne réponse : 3/4'));
  assert.ok(prompt.includes("Réponse de l'élève : 2/3"));
});

test("la fiche d'un cours sur mesure montre ses explications échappées et le mini-quiz", () => {
  const ficheCoursHtml = appli('ficheCoursHtml');
  const surMesure = ficheCoursHtml({
    type: 'sur-mesure', titre: 'T', matiere: 'Maths', resume: '', notions: [],
    explications: [{ notion: PIEGE, erreur: PIEGE, methode: '- étape **1**', exemple: PIEGE }],
    questions: [{ type: 'num', enonce: 'Q', answer: 1 }]
  }, []);
  assert.ok(!surMesure.includes('<img src=x'));
  assert.ok(surMesure.includes('id="mini-quiz-btn"'));
  assert.ok(surMesure.includes('<li>étape <strong>1</strong></li>'));
  assert.ok(!surMesure.includes('fiche-btn'));
  const normal = ficheCoursHtml({ titre: 'T', matiere: 'SVT', resume: '', notions: [] }, []);
  assert.ok(normal.includes('id="fiche-btn"') && !normal.includes('mini-quiz-btn'));
});

test("un cours part vers l'espace parent avec fiche, carte et explications, jamais les photos ni le mini-quiz", () => {
  vm.runInContext('state.infoContenuVue = true', bacASable);
  const partage = appli('coursPourPartage')({
    id: 'c1', matiere: 'SVT', titre: 'T', resume: 'r', notions: ['n'], date: 'd', photos: ['data:...'],
    fiche: 'fiche', explications: [{}], questions: [{}], synchro: true, type: 'sur-mesure',
    carte: { centre: 'c', branches: [], source: 'fiche' }
  });
  assert.deepEqual(Object.keys(partage).sort(), ['carte', 'date', 'explications', 'fiche', 'id', 'matiere', 'notions', 'resume', 'titre', 'type']);
});

test("une fiche ou une carte créée après coup refait partir le cours, sauf s'il a été gardé en local", () => {
  const aRepartager = appli('aRepartager');
  const partage = { synchro: true }, local = { synchro: 'local' };
  aRepartager(partage); aRepartager(local);
  assert.equal(partage.synchro, false);
  assert.equal(local.synchro, 'local');
});

test("l'espace parent montre les boutons du contenu existant et l'affiche échappé", () => {
  const boutons = appli('boutonsContenuCours');
  assert.equal(boutons({ id: 'c', titre: 'T' }), '');
  const tous = boutons({ id: 'c', a_fiche: true, a_carte: true, a_explications: true });
  for (const vue of ['fiche', 'carte', 'explications']) assert.ok(tous.includes(`data-vue="${vue}"`), vue);
  const contenu = appli('contenuCoursHtml');
  assert.ok(!contenu({ fiche: PIEGE }, 'fiche').includes('<img src=x'));
  assert.ok(contenu({ carte: { centre: 'c', branches: [{ titre: 'a', elements: [] }, { titre: 'b', elements: [] }] } }, 'carte').includes('carte-pile'));
  assert.match(contenu({ carte: 'abîmée' }, 'carte'), /illisible/);
  assert.equal(appli('activiteSemaine')([{ date: '2020-01-01', correct: true }]).questions, 0, 'hors de la semaine');
});

test("l'icône de l'écran d'accueil iPhone est déclarée et existe", () => {
  const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(page, /<link rel="apple-touch-icon" href="apple-touch-icon.png">/);
  const icone = readFileSync(new URL('../public/apple-touch-icon.png', import.meta.url));
  assert.deepEqual([...icone.subarray(1, 4)], [0x50, 0x4e, 0x47]); // signature d'un fichier PNG
});

// ── Questions « fraction » venues de l'IA (le clavier chiffres n'a pas de « / ») ──
test("une question « fraction » de l'IA accepte toute fraction égale, tapée au clavier texte", () => {
  const q = appli('questionDepuisIA')({ type: 'fraction', notion: 'n', enonce: 'Calcule 1/4 + 2/4', numerateur: 6, denominateur: 8, pisteReflexion: 'p' });
  assert.equal(q.type, 'court', 'champ texte : le « / » est disponible');
  assert.deepEqual([...q.fraction], [6, 8]);
  assert.ok(comparerFraction('3/4', ...q.fraction).juste);
  assert.ok(comparerFraction('6/8', ...q.fraction).juste);
  assert.ok(!comparerFraction('2/3', ...q.fraction).juste);
  assert.ok(appli('questionHtml')(q, 'Q').includes('id="court-answer"'));
});

test('une fraction incohérente renvoyée par l\'IA est écartée du mini-quiz', () => {
  const valide = appli('questionIAValide');
  assert.ok(valide({ type: 'fraction', enonce: 'e', numerateur: 3, denominateur: 4 }));
  for (const [n, d] of [[3, 0], [1.5, 2], [-1, 4], ['3', 4]]) {
    assert.ok(!valide({ type: 'fraction', enonce: 'e', numerateur: n, denominateur: d }), `${n}/${d}`);
  }
});

test("les consignes de l'IA imposent le type fraction pour une réponse en fraction", () => {
  assert.ok(appli('coursSurMesurePrompt')('5ème', 'Maths', []).includes('"type": "fraction"'));
  assert.ok(appli('questionSetInstructions')('Physique-Chimie').includes('jamais "num"'));
});

// ── Matières sans calcul (Histoire-Géo, Anglais, Français par IA) ──
// Bug du 18/11/2026 : un quiz d'Histoire-Géo contenait un tiers de calculs et de fractions hors sujet,
// parce que les consignes communes donnaient des exemples de maths à toutes les matières.
test('seules les matières scientifiques sont des matières à calcul', () => {
  const estMatiereCalcul = appli('estMatiereCalcul');
  for (const m of ['Maths', 'Physique-Chimie', 'SVT', 'Technologie']) assert.ok(estMatiereCalcul(m), m);
  for (const m of ['Histoire-Géographie', 'Anglais', 'Français', undefined]) assert.ok(!estMatiereCalcul(m), m);
});

test("les consignes d'Histoire-Géo n'incitent plus aux calculs ni aux fractions", () => {
  const consignes = appli('questionSetInstructions')('Histoire-Géographie');
  assert.ok(!consignes.includes('"type": "fraction"'));
  assert.ok(!/fractions?\s*:/.test(consignes), 'aucun exemple de notion de maths');
  assert.ok(consignes.includes('contenu du cours'));
  assert.ok(consignes.includes(`au plus ${appli('maxCalculs')(15)}`));
  const surMesure = appli('coursSurMesurePrompt')('5ème', 'Histoire-Géographie', []);
  assert.ok(!surMesure.includes('"type": "fraction"'));
});

test('au plus 2 calculs sur 15 (1 sur 5) gardés pour une matière sans calcul', () => {
  assert.equal(appli('maxCalculs')(15), 2);
  assert.equal(appli('maxCalculs')(10), 2);
  assert.equal(appli('maxCalculs')(5), 1);
  const liste = [
    { type: 'num', enonce: 'n1', answer: 1 }, { type: 'qcm', enonce: 'q1', choix: ['a', 'b'], correctIndex: 0 },
    { type: 'fraction', enonce: 'f1', numerateur: 1, denominateur: 4 }, { type: 'num', enonce: 'n2', answer: 2 },
    { type: 'ouverte', enonce: 'o1' }, { type: 'fraction', enonce: 'f2', numerateur: 3, denominateur: 5 }
  ];
  const histoire = appli('questionsDepuisIA')(liste, 'Histoire-Géographie');
  assert.deepEqual(Array.from(histoire, q => q.enonce), ['n1', 'q1', 'o1']); // 6 questions → 1 seul calcul gardé, le premier
  const physique = appli('questionsDepuisIA')(liste, 'Physique-Chimie');
  assert.equal(physique.length, 6);
});

test("le quiz d'un cours s'appuie sur sa fiche détaillée quand elle existe", () => {
  const cours = { titre: 'La population mondiale', resume: 'Résumé', notions: ['exode rural'], fiche: '## Natalité\n- naissances pour 1 000 habitants' };
  assert.ok(appli('quizGenerationPrompt')('5ème', 'Histoire-Géographie', 'entrainement', cours).includes('naissances pour 1 000 habitants'));
  const sansFiche = appli('quizGenerationPrompt')('5ème', 'Histoire-Géographie', 'entrainement', { ...cours, fiche: undefined });
  assert.ok(!sansFiche.includes('Fiche détaillée du cours'));
});

// ── Cartes mentales ──
const CARTE = {
  centre: 'Les fractions',
  branches: [
    { titre: 'Définition', elements: ['a/b : a parts sur b', 'b ≠ 0'] },
    { titre: 'Simplifier', elements: ['diviser haut ET bas par le même nombre', '6/8 = 3/4'] },
    { titre: 'Additionner', elements: ['même dénominateur d\'abord'] }
  ]
};

test("une carte mentale de l'IA est bornée, et refusée sous 2 branches", () => {
  const valider = appli('validerCarteMentale');
  assert.equal(valider(null), null);
  assert.equal(valider({ centre: 'c', branches: [{ titre: 'seule', elements: ['x'] }] }), null);
  const carte = valider({
    centre: '  ', branches: Array.from({ length: 9 }, (_, i) => ({ titre: `B${i}`, elements: ['x'.repeat(200), 4, '', 'a', 'b', 'c', 'd', 'e'] }))
  });
  assert.equal(carte.centre, 'Mon cours');
  assert.equal(carte.branches.length, 6);
  assert.equal(carte.branches[0].elements.length, 5);
  assert.equal(carte.branches[0].elements[0].length, 90);
});

test('le découpage en lignes respecte les mots et coupe un mot trop long', () => {
  const couper = appli('couperLignes');
  assert.deepEqual([...couper('diviser haut et bas par le même nombre', 16)], ['diviser haut et', 'bas par le même', 'nombre']);
  assert.deepEqual([...couper('anticonstitutionnellement', 10)], ['anticonsti', 'tutionnell', 'ement']);
});

test("les deux dispositions de la carte contiennent tous les textes, échappés", () => {
  const piegee = { centre: PIEGE, branches: [{ titre: PIEGE, elements: [PIEGE] }, ...CARTE.branches] };
  for (const nom of ['carteMentalePileSvg', 'carteMentaleEtoileSvg']) {
    const svg = appli(nom)(piegee);
    assert.ok(!svg.includes('<img'), nom);
    assert.equal(svg.split('<text').length, svg.split('</text>').length, `${nom} : balises équilibrées`);
    for (const mot of ['Simplifier', '6/8 = 3/4', 'Additionner']) assert.ok(svg.includes(mot), `${nom} : ${mot}`);
  }
  assert.match(appli('carteMentalePileSvg')(CARTE), /viewBox="0 0 380 /);
  assert.match(appli('carteMentaleEtoileSvg')(CARTE), /viewBox="0 0 840 /);
  const bloc = appli('carteMentaleHtml')(CARTE);
  assert.ok(bloc.includes('carte-pile') && bloc.includes('carte-etoile') && bloc.includes('carte-image-btn'));
});

test('la carte mentale part de la fiche détaillée si elle existe, sinon du résumé', () => {
  const prompt = appli('carteMentalePrompt');
  assert.ok(prompt('5ème', { matiere: 'SVT', titre: 'T', fiche: 'FICHE FIDELE', resume: 'RESUME' }).includes('FICHE FIDELE'));
  const sansFiche = prompt('5ème', { matiere: 'SVT', titre: 'T', resume: 'RESUME', notions: ['n'], explications: [{ notion: 'N', methode: 'M' }] });
  assert.ok(sansFiche.includes('RESUME') && sansFiche.includes('- N : M'));
  assert.ok(appli('ficheCoursHtml')({ titre: 'T', matiere: 'SVT', resume: '', notions: [] }, []).includes('id="carte-btn"'));
});

test("en étoile, chaque flèche part d'un point différent de la bulle", () => {
  const svg = appli('carteMentaleEtoileSvg')(CARTE);
  const departs = [...svg.matchAll(/<path d="M ([\d.]+) ([\d.]+) Q[^"]*" [^>]*marker-end/g)].map(m => `${m[1]},${m[2]}`);
  assert.equal(departs.length, CARTE.branches.length);
  assert.equal(new Set(departs).size, departs.length, 'aucun départ commun');
  // Le départ est sur le bord de la bulle : vers la droite, il part du bout droit
  assert.deepEqual([...appli('bordBulle')(100, 50, 200, 60, 1, 0)], [200, 50]);
});

test("le mini-quiz d'un cours sur mesure compte pour le chapitre d'origine, sans figure", () => {
  const quiz = appli('quizDuCoursSurMesure')({
    id: 'c1', matiere: 'Maths', themeOrigine: 'fractions',
    questions: [{ type: 'qcm', enonce: 'Q', choix: ['a', 'b'], correctIndex: 0, fig: '<svg>' }, { type: 'fraction', enonce: 'F', numerateur: 1, denominateur: 2 }]
  });
  assert.equal(quiz.theme, 'fractions');
  assert.equal(quiz.lessonId, 'c1');
  assert.equal(quiz.subject, 'Maths');
  assert.equal(quiz.questions[0].fig, undefined);
  assert.equal(quiz.questions[1].type, 'court');
  assert.equal(appli('quizDuCoursSurMesure')({ id: 'c2', matiere: 'SVT' }).theme, null);
});

test("le nom du fichier image d'une carte est simple et sans accents", () => {
  const nom = appli('nomFichierCarte');
  assert.equal(nom('Les Fractions égales !'), 'carte-mentale-les-fractions-egales.png');
  assert.equal(nom(''), 'carte-mentale-cours.png');
  assert.equal(nom(undefined), 'carte-mentale-cours.png');
});

test("une question « fraction » mal formée d'un quiz IA est écartée, pas transformée en question ouverte", () => {
  const questions = appli('questionsDepuisIA')([
    { type: 'fraction', enonce: 'ok', numerateur: 3, denominateur: 4 },
    { type: 'fraction', enonce: 'négative', numerateur: -3, denominateur: 4 },
    { type: 'fraction', enonce: 'texte', numerateur: '3', denominateur: 4 },
    { type: 'qcm', enonce: 'qcm', choix: ['a', 'b'], correctIndex: 0 }
  ]);
  assert.deepEqual(questions.map(q => q.enonce), ['ok', 'qcm']);
  assert.deepEqual(appli('questionsDepuisIA')(undefined).length, 0);
});

test('le thème central d\'une carte est borné pour ne pas faire déborder la bulle', () => {
  const carte = appli('validerCarteMentale')({ centre: 'x'.repeat(80), branches: [{ titre: 'a' }, { titre: 'b' }] });
  assert.equal(carte.centre.length, 40);
});

test('la consigne fraction demande un énoncé explicite et un QCM pour une fraction négative', () => {
  const regle = appli('REGLE_FRACTIONS');
  assert.match(regle, /sous forme de fraction/);
  assert.match(regle, /négative, pose plutôt un QCM/);
});

test("avant le message d'information, ni la fiche ni la carte ne partent", () => {
  vm.runInContext('state.infoContenuVue = false', bacASable);
  try {
    const partage = appli('coursPourPartage')({ id: 'c', titre: 'T', fiche: 'f', carte: { centre: 'c', branches: [] }, explications: [{}] });
    assert.deepEqual(Object.keys(partage).filter(k => partage[k] !== undefined).sort(), ['id', 'titre']);
  } finally {
    vm.runInContext('state.infoContenuVue = true', bacASable);
  }
});

test("un cours modifié pendant son envoi n'est pas marqué partagé : il repartira", async () => {
  const cours = { id: 'c', titre: 'T', synchro: false, version: 1 };
  vm.runInContext('state.lessons = []', bacASable);
  bacASable.envoyerResultats = async () => { cours.carte = { centre: 'x', branches: [] }; appli('aRepartager')(cours); };
  try {
    await appli('envoyerParLots')([cours], 'cours', c => c, 20);
  } finally {
    delete bacASable.envoyerResultats;
  }
  assert.equal(cours.synchro, false);
  assert.equal(cours.version, 2);
});


// ── Notifications ──
test("sans service worker ni notifications (Safari non installé), rien n'est proposé", () => {
  assert.equal(appli('etatNotifications')(), 'impossible');
  assert.equal(appli('carteNotificationsHtml')(), '');
});

test('la clé du serveur se décode en 65 octets (clé publique P-256)', () => {
  const cle = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
  const octets = appli('octetsBase64Url')(cle);
  assert.equal(octets.length, 65);
  assert.equal(octets[0], 4);
});

test("le service worker affiche le message et pose la pastille, sans rien d'autre", () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /showNotification/);
  assert.match(sw, /setAppBadge/);
  assert.doesNotMatch(sw, /caches\./, 'aucun cache : la version en ligne reste toujours la bonne');
  const manifeste = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifeste.display, 'standalone');
});

// ── Défis en famille ──
const DONNEES_DEFIS = {
  moi: 'enfant', surnoms: { enfant: 'Zoé-test', parent1: PIEGE },
  defis: [
    { id: 'd2', lance_par: 'parent1', titre: PIEGE, matiere: 'Maths', a_joue: false, participations: [{ joueur: 'parent1', termine_le: 't' }] },
    { id: 'd1', lance_par: 'enfant', titre: 'Volcans', matiere: 'SVT', a_joue: true, participations: [{ joueur: 'enfant', score: 8, total: 10 }, { joueur: 'parent1', score: 9, total: 10 }] }
  ]
};

test('le bandeau montre le défi en attente, échappé, avec le nom du lanceur', () => {
  const html = appli('bandeauDefisHtml')(DONNEES_DEFIS);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('data-defi="d2"'));
  assert.equal(appli('bandeauDefisHtml')({ ...DONNEES_DEFIS, defis: [DONNEES_DEFIS.defis[1]] }), '', 'rien si tout est joué');
  assert.equal(appli('defisEnAttente')(DONNEES_DEFIS.defis).length, 1);
});

test('la liste sépare défis à jouer et terminés, scores visibles seulement quand le serveur les donne', () => {
  const html = appli('listeDefisHtml')(DONNEES_DEFIS);
  assert.ok(html.indexOf('À jouer') < html.indexOf('Terminés'));
  assert.ok(html.includes('Toi 8/10'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes(' ✓'), "un joueur dont le score est caché apparaît juste comme ayant joué");
});

test('les résultats classent les joueurs et montrent les réponses de chacun, échappées', () => {
  const html = appli('resultatsDefiHtml')({
    moi: 'enfant', surnoms: { parent1: 'Papa' },
    defi: { titre: 'Fractions', matiere: 'Maths', questions: [{ type: 'num', enonce: PIEGE, answer: 3 }] },
    participations: [
      { joueur: 'enfant', score: 0, total: 1, reponses: [{ reponse: PIEGE, correct: false }] },
      { joueur: 'parent1', score: 1, total: 1, reponses: [{ reponse: '3', correct: true }] }
    ]
  });
  assert.ok(!html.includes('<img src=x'), 'texte piégé échappé');
  assert.ok(html.indexOf('🏆 Papa') < html.indexOf('Toi'), 'le meilleur score en premier');
  assert.ok(html.includes('Bonne réponse : <strong>3</strong>'));
  assert.ok(html.includes('✅ Papa : 3'));
  assert.match(html, /pas encore joué/);
});

test('un défi ne garde que 10 questions jouables, sans figure ni question ouverte', () => {
  const questions = [{ type: 'qcm', enonce: 'a', fig: '<svg>' }, { type: 'ouverte', enonce: 'b' }, ...Array.from({ length: 12 }, (_, i) => ({ id: 'x', type: 'num', enonce: `q${i}`, answer: i }))];
  const gardees = appli('questionsPourDefi')(questions);
  assert.equal(gardees.length, 10);
  assert.ok(gardees.every(q => q.type === 'num' && q.id === undefined));
  // Questions incomplètes (IA mal formée) écartées : le serveur les refuserait
  const jouable = appli('questionDefiJouable');
  assert.equal(jouable({ type: 'qcm', enonce: 'e' }), false);
  assert.equal(jouable({ type: 'qcm', enonce: 'e', choix: ['a', 'b'], correctIndex: 2 }), false);
  assert.equal(jouable({ type: 'qcm', enonce: 'e', choix: ['a', 'b'], correctIndex: 1 }), true);
  assert.equal(jouable({ type: 'court', enonce: 'e', reponses: ['3/4'] }), true);
  assert.equal(jouable({ type: 'num', enonce: 'e', answer: 'trois' }), false);
});

test("« Défier mes parents » : un bouton par niveau pour l'enfant, rien pour un parent, sous les quiz du cours", () => {
  const html = appli('defierParentsHtml')('enfant');
  for (const niveau of ['decouverte', 'entrainement', 'defi']) assert.ok(html.includes(`data-niveau="${niveau}"`), niveau);
  assert.equal(appli('defierParentsHtml')('parent1'), '');
  const fiche = appli('ficheCoursHtml')({ titre: 'T', matiere: 'SVT', resume: 'r', notions: [] }, [], html);
  assert.ok(fiche.indexOf('id="quiz-error"') < fiche.indexOf('Défier mes parents'), 'la section vient sous les quiz');
  // Niveau « Défi » d'un chapitre : 10 questions jouables, sans figure
  const questions = appli('questionsChapitre')('Maths', 'fractions', 'defi');
  assert.equal(questions.length, 10);
  assert.ok(questions.every(q => appli('questionDefiJouable')(q)));
});

test("un cours gardé privé par l'enfant n'est jamais proposé en défi", () => {
  const cours = appli('coursPourDefi')([{ id: 'a', titre: 'Partagé' }, { id: 'b', titre: 'Privé', synchro: 'local' }]);
  assert.deepEqual([...cours.map(c => c.id)], ['a']);
});

test("seuls les chapitres capables de fournir des questions sans figure sont proposés en défi", () => {
  const chapitres = appli('chapitresPourDefi')();
  const ids = chapitres.map(c => c.theme.id);
  assert.ok(ids.includes('fractions'));
  assert.ok(!ids.includes('angles'), "les angles ne se posent qu'avec une figure");
  for (const c of chapitres) {
    const questions = appli('questionsChapitre')(c.matiere, c.theme.id);
    assert.ok(questions.length >= 5, `${c.matiere} ${c.theme.id}`);
    assert.ok(questions.every(q => !q.fig));
  }
});

// ── Figures de géométrie ──
test('les figures possibles sont dessinées, les impossibles refusées', () => {
  const figure = appli('figureGeometrie');
  for (const f of [
    { type: 'triangle', cotes: [3, 4, 5], affiche: ['AB', 'CB'], inconnue: 'CA', angleDroit: 'B' },
    { type: 'triangle', angles: [70, 50, 60], affiche: ['A'], inconnue: 'C' },
    { type: 'triangle', cotes: [5, 5, 3], cotesEgaux: ['AB', 'BC'] },
    { type: 'triangle-hauteur', base: 8, hauteur: 5, pied: 3 },
    { type: 'rectangle', longueur: 8.5, largeur: 5, unite: 'm' },
    { type: 'parallelogramme', base: 8, cote: 5, hauteur: 4, affiche: ['base', 'hauteur'] },
    { type: 'parallelogramme', base: 8, cote: 5, angle: 120, affiche: ['angle'], centre: true },
    { type: 'cercle', rayon: 4, affiche: 'diametre' }, { type: 'paralleles', angle: 65, cherche: 'correspondants' },
    { type: 'pave', longueur: 8, largeur: 5, hauteur: 4.5 }, { type: 'cylindre', rayon: 3, hauteur: 10 },
    { type: 'quadrillage', largeur: 10, hauteur: 8, points: [{ nom: 'A', x: 1, y: 1 }, { nom: 'B', x: 4, y: 1 }, { nom: 'C', x: 2, y: 5 }], polygone: ['A', 'B', 'C'] }
  ]) {
    const svg = figure(f);
    assert.ok(svg?.startsWith('<svg') && !/NaN|undefined|Infinity/.test(svg), JSON.stringify(f));
  }
  for (const f of [
    null, { type: 'constructor' }, { type: 'inconnu' },
    { type: 'triangle', cotes: [2, 3, 9] }, { type: 'triangle', cotes: [2, 3, 5] }, { type: 'triangle', cotes: [4, 5, 6], angleDroit: 'A' },
    { type: 'triangle', angles: [70, 50, 70] }, { type: 'triangle', cotes: [4, 5, 6], cotesEgaux: ['AB', 'BC'] },
    { type: 'triangle', cotes: [3, 4, 5], affiche: ['AZ'] }, { type: 'triangle', cotes: [3, 4, 5], noms: ['<b>', 'B', 'C'] },
    { type: 'parallelogramme', base: 8, cote: 5, hauteur: 6 }, { type: 'rectangle', longueur: '8', largeur: 5 },
    { type: 'rectangle', longueur: 8, largeur: 5, unite: '<img>' }, { type: 'paralleles', angle: 60, cherche: 'toString' },
    { type: 'quadrillage', largeur: 10, hauteur: 8, points: [{ nom: 'A', x: 99, y: 1 }] }
  ]) assert.equal(figure(f), null, JSON.stringify(f));
});

test("une question de l'IA reçoit la figure dessinée par l'appli, ou est écartée si la figure est impossible", () => {
  const prepare = appli('questionDepuisIA');
  const q = prepare({ type: 'num', enonce: 'e', answer: 60, fig: '<script>', figure: { type: 'triangle', angles: [70, 50, 60] } });
  assert.ok(q.fig.startsWith('<svg') && !q.fig.includes('script') && !('figure' in q));
  assert.equal(prepare({ type: 'num', enonce: 'e', answer: 1, figure: { type: 'triangle', cotes: [1, 1, 9] } }), null);
});

test('les nouveaux chapitres de géométrie donnent toujours une figure et une réponse possible', () => {
  const G = appli('G_MATHS');
  for (const theme of ['triangles', 'paralleles', 'parallelogrammes']) for (const g of G[theme]) for (const hard of [false, true]) for (let n = 0; n < NB_TIRAGES; n++) {
    const q = g(hard);
    if ('fig' in q) assert.ok(q.fig?.startsWith('<svg'), `${theme} : ${q.enonce}`);
    if (q.type === 'num') assert.ok(q.answer > 0);
  }
  for (const t of appli('THEMES_MATHS')) for (const f of t.figures || []) assert.ok(appli('figureGeometrie')(f), t.id);
});

// ── Devoirs blancs ──
const sujetType = () => ({ titre: 'Triangles', exercices: [
  { titre: 'Échauffement', enonce: 'Soit ABC.', figure: { type: 'triangle', angles: [70, 50, 60] }, questions: [{ texte: 'Calcule C.', notion: 'angles', points: 8, corrige: '60°' }] },
  { titre: 'Problème', enonce: 'Un champ.', questions: [{ texte: 'Justifie.', notion: 'aires', points: 12, corrige: 'Donc 40 m²' }] }
] });
const corrigeType = (p1, p2, extra = {}) => ({ questions: [{ id: 'E1Q1', lu: '60', lisible: true, points: p1, raisonnement: 'ok', calcul: 'inventé', commentaire: 'bien' }, { id: 'E2Q1', lu: 'x', lisible: true, points: p2, commentaire: 'c', ...extra }], conseilsRedaction: ['Écris « Donc »'] });

test('un sujet incomplet ou à la figure impossible est refusé', () => {
  const valider = appli('validerSujet');
  assert.equal(appli('totalDevoir')(valider(sujetType()).exercices), 20);
  for (const abimer of [s => { s.exercices = []; }, s => { s.exercices[0].questions = []; }, s => { s.exercices[0].questions[0].points = 'x'; },
    s => { s.exercices[0].questions[0].corrige = ''; }, s => { s.exercices[0].figure.angles = [90, 90, 90]; }]) {
    const s = sujetType(); abimer(s);
    assert.equal(valider(s), null);
  }
});

test("la note est calculée par l'appli, bornée au barème, et refusée s'il manque une question", () => {
  const valider = appli('validerCorrection'), { exercices } = appli('validerSujet')(sujetType());
  const c = valider(corrigeType(99, 6.2), exercices);
  assert.equal(c.note, 14); // 8 (borné) + 6
  assert.equal(c.questions[0].calcul, null, 'critère inconnu écarté');
  assert.equal(valider(corrigeType(-5, 0), exercices).note, 0);
  assert.equal(valider({ questions: corrigeType(1, 1).questions.slice(0, 1) }, exercices), null);
  assert.equal(valider(null, exercices), null);
  assert.equal(valider(corrigeType(8, 12, { lisible: false }), exercices).questions[1].points, 0, 'illisible : pas de points devinés');
  const moitie = exercices.slice(0, 1);
  assert.equal(valider(corrigeType(4, 0), moitie).note, 10, 'barème sur 8 ramené sur 20');
});

test("le sujet cache le corrigé, et tous les textes de l'IA sont échappés", () => {
  const s = sujetType();
  s.titre = s.exercices[0].enonce = s.exercices[0].questions[0].texte = s.exercices[0].titre = PIEGE;
  const devoir = { id: 'd', duree: 30, ...appli('validerSujet')(s) };
  const sujet = appli('sujetHtml')(devoir);
  assert.ok(!sujet.includes('<img src=x') && !sujet.includes('Donc 40 m²'));
  const brut = corrigeType(8, 3, { commentaire: PIEGE, lu: PIEGE });
  brut.pointsForts = [PIEGE];
  const html = appli('correctionDevoirHtml')(devoir, appli('validerCorrection')(brut, devoir.exercices));
  assert.ok(!html.includes('<img src=x') && html.includes('11 / 20'));
  assert.ok(!html.includes('Donc 40 m²'), 'question ratée : corrigé caché tant qu\'elle n\'est pas refaite');
});

test("un devoir corrigé donne une réponse par question à l'espace parent", () => {
  const devoir = { id: 'd1', ...appli('validerSujet')(sujetType()) };
  const t = appli('tentativesDevoir')(devoir, appli('validerCorrection')(corrigeType(8, 5), devoir.exercices), '2026-12-17');
  assert.deepEqual([...t.map(x => [x.correct, x.type, x.quizId].join())], ['true,devoir,d1', 'false,devoir,d1']);
  assert.equal(t[1].bonneReponse, 'Donc 40 m²');
});

test('un sujet refusé à la relecture est corrigé deux fois au plus, puis abandonné avec la raison', async () => {
  const scenario = async reponses => {
    const demandes = [];
    bacASable.state = { accessCode: 'c', profile: { niveau: '5ème' } };
    bacASable.fetch = async (url, o) => { demandes.push(JSON.parse(o.body)); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(reponses.shift()) }] })); };
    const resultat = await appli('creerSujet')([{ titre: 't', resume: 'r', notions: [] }], 30, 'entrainement').catch(e => e);
    return { demandes, resultat };
  };
  const ko = { ok: false, problemes: ['corrigé faux'] };
  const refait = await scenario([sujetType(), ko, sujetType(), { ok: true }]);
  assert.equal(refait.resultat.titre, 'Triangles');
  assert.ok(refait.demandes.every(d => d.tache === 'devoir'));
  const correction = refait.demandes[2].messages[0].content;
  assert.ok(correction.includes('corrigé faux') && correction.includes('Un champ.'), 'le sujet refusé est renvoyé avec ses défauts');
  const abandon = await scenario([sujetType(), ko, sujetType(), ko, sujetType(), ko]);
  assert.match(abandon.resultat.message, /erreur.*Raison : corrigé faux/);
  assert.equal(abandon.demandes.length, 6);

  // Figure impossible : pas de relecture, et l'exercice fautif est nommé dans la correction demandée
  const abime = sujetType(); abime.exercices[0].figure.angles = [90, 90, 90];
  const figure = await scenario([abime, sujetType(), { ok: true }]);
  assert.equal(figure.resultat.titre, 'Triangles');
  assert.match(figure.demandes[1].messages[0].content, /exercice 1 : la figure ne peut pas être dessinée/);
  // Correction inutilisable : le brouillon et son défaut sont renvoyés tels quels
  const vide = await scenario([sujetType(), ko, { oups: 1 }, sujetType(), { ok: true }]);
  assert.equal(vide.resultat.titre, 'Triangles');
  assert.ok(vide.demandes[3].messages[0].content.includes('corrigé faux'));
  // Sujet sans exercice : on repart des cours, pas d'un brouillon vide
  const rien = await scenario([{ exercices: [] }, sujetType(), { ok: true }]);
  assert.ok(rien.demandes[1].messages[0].content.includes('Cours 1 : t'));
});

test("la relecture sait quelles mesures l'élève voit, pour chaque type de figure", () => {
  // Ces types n'ont pas de champ « affiche » : leurs mesures sont toujours dessinées
  const dessin = f => appli('figureGeometrie')(f);
  assert.ok(['8 cm', '5 cm'].every(m => dessin({ type: 'rectangle', longueur: 8, largeur: 5 }).includes(m)));
  assert.ok(['3 cm', '10 cm'].every(m => dessin({ type: 'cylindre', rayon: 3, hauteur: 10 }).includes(m)));
  assert.ok(['8 cm', '5 cm', '4 cm'].every(m => dessin({ type: 'pave', longueur: 8, largeur: 5, hauteur: 4 }).includes(m)));
  assert.ok(['8 cm', '5 cm'].every(m => dessin({ type: 'triangle-hauteur', base: 8, hauteur: 5, pied: 3 }).includes(m)));
  assert.ok(appli('controleDevoirPrompt')('5ème', sujetType(), 30).includes('rectangle, pavé, cylindre : toutes les mesures'));
});

test("l'envoi en images propose tout le sujet, puis chaque page s'il y en a plusieurs", () => {
  const pages = n => [...appli('boutonsImagesHtml')(n).matchAll(/data-page="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(pages(1), ['toutes']);
  assert.deepEqual(pages(3), ['toutes', '0', '1', '2']);
});

test('plusieurs fichiers partent en un seul partage, ou sont tous téléchargés', async () => {
  const partages = [], fichiers = [{ name: 'a.jpg' }, { name: 'b.jpg' }], origine = bacASable.navigator;
  bacASable.navigator = { canShare: () => true, share: async d => { partages.push(d); } };
  try {
    assert.equal(await appli('partagerFichiers')(fichiers), 'partage');
    assert.equal(partages.length, 1);
    assert.ok(partages[0].files.length === 2 && !('title' in partages[0]));
  } finally {
    bacASable.navigator = origine;
  }
});

test('un devoir supprimé pendant sa correction ne laisse aucune réponse', () => {
  const { correction, ...devoir } = devoirCorrige(3, 5);
  bacASable.state = { devoirs: [], attempts: [] };
  appli('enregistrerCorrection')(devoir, correction);
  assert.equal(bacASable.state.attempts.length, 0);
  assert.equal(devoir.correction, undefined);
});

test('seul un défaut classé mineur laisse passer un sujet', () => {
  const bloquants = c => { const r = appli('defautsBloquants')(c); return r && [...r]; };
  const p = (gravite, defaut = 'd') => ({ gravite, defaut });
  assert.deepEqual(bloquants({ ok: true }), []);
  assert.deepEqual(bloquants({ ok: false, problemes: [p('mineur')] }), []);
  assert.deepEqual(bloquants({ ok: false, problemes: [p('mineur'), p('bloquant', 'faux')] }), ['faux']);
  assert.deepEqual(bloquants({ ok: true, problemes: [p('bloquant', 'faux')] }), ['faux'], 'contradiction : le défaut gagne');
  assert.deepEqual(bloquants({ ok: false, problemes: [p('inventé'), 'texte seul'] }), ['d', 'texte seul']);
  const nonDecrit = { ok: false, problemes: [{ gravite: 'bloquant', description: 'faux' }, p('mineur')] };
  for (const c of [null, 'ok', {}, { ok: false }, { ok: 'true' }, { ok: false, problemes: [{}] }, nonDecrit]) assert.equal(bloquants(c), null);
});

test("le JSON de l'IA est lu même entouré d'une phrase ou de balises", () => {
  const lire = t => appli('lireJSONReponse')(t).ok;
  for (const t of ['{"ok":true}', '```json\n{"ok":true}\n```', 'Tout est juste.\n{"ok":true}\nVoilà.']) assert.equal(lire(t), true);
  for (const t of ['Tout est bon', '{"ok":tr', '']) assert.throws(() => lire(t), { name: 'SyntaxError' });
});

// ── Reprise des erreurs d'un devoir blanc ──
const devoirCorrige = (p1, p2) => {
  const devoir = { id: 'd2', duree: 30, ...appli('validerSujet')(sujetType()) };
  devoir.correction = appli('validerCorrection')(corrigeType(p1, p2), devoir.exercices);
  return devoir;
};

test('seules les questions sans tous leurs points sont à refaire, et leur corrigé reste caché', () => {
  const devoir = devoirCorrige(8, 5);
  assert.deepEqual([...appli('questionsARefaire')(devoir, devoir.correction)], ['E2Q1']);
  assert.equal(appli('repriseProposee')(devoir), true);
  const html = appli('correctionDevoirHtml')(devoir, devoir.correction);
  assert.ok(html.includes('60°') && !html.includes('Donc 40 m²') && html.includes('Corrigé caché'));
  devoir.debloque = true; // « Je bloque »
  assert.ok(appli('correctionDevoirHtml')(devoir, devoir.correction).includes('Donc 40 m²'));
  assert.equal(appli('repriseProposee')(devoir), false);
  assert.equal(appli('repriseProposee')(devoirCorrige(8, 12)), false, 'tout juste : rien à refaire');
});

test("une question illisible n'est pas à refaire (sa note est provisoire, pas fausse)", () => {
  const devoir = { id: 'd3', ...appli('validerSujet')(sujetType()) };
  const correction = appli('validerCorrection')(corrigeType(8, 5, { lisible: false }), devoir.exercices);
  assert.equal(appli('questionsARefaire')(devoir, correction).length, 0);
});

test("le retour de reprise exige chaque question refaite et ne garde que des valeurs connues", () => {
  const valider = appli('validerReprise');
  const r = valider({ questions: [{ id: 'E2Q1', lu: ' 40 ', statut: 'inventé', etapes: ['a', 3, '', 'b', 'c', 'd', 'e', 'f', 'g'], progres: 'p' }], bilan: 'ok' }, ['E2Q1']);
  assert.equal(r.questions[0].statut, null);
  assert.equal(r.questions[0].lu, '40');
  assert.deepEqual([...r.questions[0].etapes], ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(valider({ questions: [{ id: 'E2Q1', lisible: false, statut: 'reussi' }] }, ['E2Q1']).questions[0].statut, null, 'illisible : pas de statut deviné');
  assert.equal(valider({ questions: [] }, ['E2Q1']), null);
  assert.equal(valider(null, ['E2Q1']), null);
});

test('après la reprise, le retour est affiché échappé, la note ne change pas et le corrigé apparaît', () => {
  const devoir = devoirCorrige(8, 5);
  const avant = devoir.correction.note;
  devoir.reprise = appli('validerReprise')({ questions: [{ id: 'E2Q1', lu: PIEGE, statut: 'progres', progres: PIEGE, etapes: [PIEGE], conseil: PIEGE }], bilan: PIEGE }, ['E2Q1']);
  const html = appli('correctionDevoirHtml')(devoir, devoir.correction);
  assert.ok(!html.includes('<img src=x') && html.includes('En progrès') && html.includes('Donc 40 m²') && html.includes(`${avant} / 20`));
  assert.equal(appli('repriseProposee')(devoir), false);
});

test("l'écran de reprise ne montre que les questions ratées, avec leur piste et sans corrigé", () => {
  const devoir = devoirCorrige(8, 5);
  devoir.correction.questions[1].commentaire = PIEGE;
  const html = appli('repriseSujetHtml')(devoir);
  assert.ok(html.includes('Justifie.') && !html.includes('Calcule C.') && !html.includes('Donc 40 m²') && !html.includes('<img src=x') && html.includes('Piste'));
  const consigne = appli('repriseDevoirPrompt')('5ème', devoir, ['E2Q1']);
  assert.ok(consigne.includes('E2Q1') && !consigne.includes('Calcule C.') && consigne.includes('Donc 40 m²'));
});

// ── Devoirs blancs et figures : cas limites ──
test("copie en partie illisible : aucun corrigé n'est montré tant que la note est provisoire", () => {
  const devoir = { id: 'd4', duree: 30, ...appli('validerSujet')(sujetType()) };
  const correction = appli('validerCorrection')(corrigeType(8, 0, { lisible: false }), devoir.exercices);
  const provisoire = appli('correctionDevoirHtml')(devoir, correction);
  assert.ok(!provisoire.includes('Donc 40 m²') && !provisoire.includes('Voir le corrigé'), "l'élève peut encore reprendre sa copie");
  devoir.correction = correction; // « Garder cette note »
  assert.ok(appli('correctionDevoirHtml')(devoir, correction).includes('Donc 40 m²'));
});

test('une reprise illisible ne consomme pas la question : corrigé caché, nouvel essai possible', () => {
  const devoir = devoirCorrige(3, 5); // deux questions à refaire
  const retour = (id, extra) => appli('validerReprise')({ questions: [{ id, statut: 'progres', ...extra }], bilan: `bilan ${id}` }, [id]);
  // Premier envoi : E1Q1 lue, E2Q1 illisible
  const premier = appli('validerReprise')({ questions: [{ id: 'E1Q1', statut: 'reussi' }, { id: 'E2Q1', lisible: false }], bilan: 'b' }, ['E1Q1', 'E2Q1']);
  devoir.reprise = appli('fusionnerReprise')(devoir.reprise, premier);
  assert.deepEqual([...appli('resteARefaire')(devoir, devoir.correction)], ['E2Q1']);
  assert.equal(appli('repriseProposee')(devoir), true);
  const html = appli('correctionDevoirHtml')(devoir, devoir.correction);
  assert.ok(html.includes('60°') && !html.includes('Donc 40 m²') && html.includes('illisible sur la photo'));
  assert.ok(!appli('repriseSujetHtml')(devoir).includes('Calcule C.'), 'la question déjà refaite n\'est plus demandée');
  // Second envoi : le retour déjà reçu est gardé, la question illisible est remplacée
  devoir.reprise = appli('fusionnerReprise')(devoir.reprise, retour('E2Q1'));
  assert.deepEqual([...devoir.reprise.questions.map(q => [q.id, q.statut].join())], ['E1Q1,reussi', 'E2Q1,progres']);
  assert.equal(appli('repriseProposee')(devoir), false);
  assert.ok(appli('correctionDevoirHtml')(devoir, devoir.correction).includes('Donc 40 m²'));
});

test('une question illisible sans points ne fait pas rejeter la correction', () => {
  const { exercices } = appli('validerSujet')(sujetType());
  const c = appli('validerCorrection')(corrigeType(8, null, { lisible: false }), exercices);
  assert.equal(c?.questions[1].points, 0);
  assert.equal(appli('validerCorrection')(corrigeType(8, null), exercices), null, 'lisible sans points : toujours refusé');
});

test("une relecture illisible est redemandée une fois, et ne valide jamais le sujet", async () => {
  const scenario = async textes => {
    bacASable.state = { accessCode: 'c', profile: { niveau: '5ème' } };
    bacASable.fetch = async () => new Response(JSON.stringify({ content: [{ type: 'text', text: textes.shift() }] }));
    return appli('creerSujet')([{ titre: 't', resume: 'r', notions: [] }], 30, 'entrainement').catch(e => e);
  };
  const sujet = JSON.stringify(sujetType());
  assert.equal((await scenario([sujet, 'Tout est bon !', '{"ok":true}'])).titre, 'Triangles');
  assert.match((await scenario([sujet, 'Tout est bon !', 'Parfait'])).message, /relecture n'a pas abouti/);
});

test("le quiz d'un défi ne demande pas de figures, le quiz de révision si", async () => {
  const cours = { matiere: 'Maths', titre: 'Triangles', resume: 'r', notions: [] };
  assert.ok(appli('quizGenerationPrompt')('5ème', 'Maths', 'entrainement', cours).includes('"figure"'));
  let consigne = '';
  bacASable.estParent = () => false; // définie dans app.js, non chargé ici
  bacASable.state = { accessCode: 'c', role: 'enfant', profile: { niveau: '5ème' } };
  bacASable.fetch = async (url, o) => { consigne = JSON.parse(o.body).messages[0].content; return new Response(JSON.stringify({ content: [{ type: 'text', text: '{"questions":[]}' }] })); };
  await appli('questionsCours')(cours);
  assert.ok(!consigne.includes('"figure"') && consigne.includes('sans figure'));
});

test("une figure n'affiche jamais la mesure cherchée, et l'étiquette d'un angle fermé s'éloigne du sommet", () => {
  const figure = appli('figureGeometrie');
  const angles = figure({ type: 'triangle', angles: [70, 50, 60], affiche: ['A', 'B', 'C'], inconnue: 'C' });
  assert.ok(angles.includes('70°') && !angles.includes('60°') && angles.includes('>?<'));
  const cotes = figure({ type: 'triangle', cotes: [3, 4, 5], affiche: ['AB', 'AC'], inconnue: 'CA' });
  assert.ok(cotes.includes('3 cm') && !cotes.includes('5 cm') && cotes.includes('>?<'));
  // Distance horizontale entre le sommet B et son étiquette dans un triangle aplati
  const plat = figure({ type: 'triangle', angles: [25, 25, 130], affiche: ['B'] });
  const sommetB = Number(plat.match(/points="[^ ]+ ([\d.]+),/)[1]), etiquette = Number(plat.match(/x="([\d.]+)"[^>]*>25°/)[1]);
  assert.ok(sommetB - etiquette >= 60, `étiquette à ${sommetB - etiquette} du sommet`);
});

// ── Impression d'un devoir blanc ──
const largeurTest = (texte, taille) => texte.length * taille * 0.5; // mesure simple, sans navigateur

test('le sujet imprimé tient dans la feuille et ne contient jamais le corrigé', () => {
  const s = sujetType();
  s.exercices[0].enonce = '## Situation\n- **Soit** ABC ' + 'un triangle '.repeat(40) + 'x'.repeat(300);
  const devoir = { id: 'd5', duree: 55, ...appli('validerSujet')(s), correction: null };
  const pages = appli('mettreEnPage')(devoir, largeurTest), F = appli('FEUILLE');
  const textes = pages.flat().filter(e => e.texte);
  for (const e of textes) assert.ok(e.x >= F.marge && e.x + largeurTest(e.texte, e.taille) <= F.largeur - F.marge + 1 && e.y <= F.hauteur - F.marge + 10, e.texte);
  const tout = textes.map(e => e.texte).join(' ');
  assert.ok(tout.includes('Calcule C.') && tout.includes('(8\u00a0pts)') && tout.includes('Exercice 2'));
  assert.ok(!/Donc 40|60°|\*\*|##/.test(tout));
  assert.equal(pages.flat().filter(e => e.svg).length, 1);
});

test('un long sujet passe sur plusieurs pages, sans titre d\'exercice seul en bas ni figure coupée', () => {
  const F = appli('FEUILLE'), bas = F.hauteur - F.marge - appli('FEUILLE_PIED');
  for (let n = 1; n <= 25; n++) { // remplissage variable : le saut de page tombe partout
    const s = sujetType();
    s.exercices[0].enonce = Array.from({ length: n }, (_, i) => `Ligne ${i}`).join('\n');
    s.exercices = [...s.exercices, ...structuredClone(s.exercices)];
    const pages = appli('mettreEnPage')({ id: 'd', duree: 55, ...appli('validerSujet')(s) }, largeurTest);
    for (const page of pages) {
      const contenu = page.slice(0, -1); // sans le pied de page
      assert.ok(contenu.length && !/^Exercice/.test(contenu.at(-1).texte ?? ''), `n=${n}`);
      for (const e of contenu) assert.ok((e.svg ? e.y + e.hauteur : e.y) <= bas, `n=${n}`);
    }
    assert.match(pages.at(-1).at(-1).texte, new RegExp(`page ${pages.length} / ${pages.length}`));
  }
});

test('le PDF a une page par image et une table de positions exacte', () => {
  const jpeg = Uint8Array.from([255, 216, 10, 13, 0, 200, 255, 217]);
  const pdf = Buffer.from(appli('pdfDepuisImages')([{ jpeg, largeur: 2, hauteur: 3 }, { jpeg, largeur: 2, hauteur: 3 }])).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4') && pdf.endsWith('%%EOF\n') && pdf.includes('/Count 2'));
  assert.equal(pdf.split(Buffer.from(jpeg).toString('latin1')).length, 3, 'images intactes');
  const table = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(table, table + 4), 'xref');
  const positions = [...pdf.slice(table).matchAll(/(\d{10}) 00000 n /g)].map(m => Number(m[1]));
  assert.equal(positions.length, 8);
  positions.forEach((p, i) => assert.ok(pdf.slice(p).startsWith(`${i + 1} 0 obj`)));
});

test('le sujet suit le plan d\'un contrôle classique, sur 20 points pour chaque durée', () => {
  const plans = appli('PLANS_DEVOIR'), cours = [{ titre: 'Aires', resume: 'r', notions: ['aire'] }];
  for (const duree of appli('DUREES_DEVOIR')) {
    assert.equal(plans[duree].reduce((s, e) => s + e.points, 0), 20);
    const consigne = appli('devoirPrompt')('5ème', cours, duree, 'entrainement');
    for (const e of plans[duree]) assert.ok(consigne.includes(`(${e.points} points) ${e.contenu}`));
    assert.ok(consigne.includes('sans calculatrice') && !consigne.includes('undefined'));
  }
});

test('un barème proche de 20 est ajusté, un barème trop loin est refusé avant la relecture', async () => {
  const avec = points => { const s = sujetType(); s.exercices[1].questions[0].points = points; return s; };
  const ajuster = s => appli('ajusterBareme')(appli('validerSujet')(s));
  for (const p of [11.5, 12, 14]) assert.equal(appli('totalDevoir')(ajuster(avec(p)).exercices), 20);
  assert.equal(ajuster(avec(15)), null);
  assert.equal(ajuster(avec(5)), null);
  // Trop loin : pas d'appel de relecture, et le défaut est signalé au second essai
  const demandes = [], reponses = [avec(5), sujetType(), { ok: true }];
  bacASable.state = { accessCode: 'c', profile: { niveau: '5ème' } };
  bacASable.fetch = async (url, o) => { demandes.push(JSON.parse(o.body).messages[0].content); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(reponses.shift()) }] })); };
  const sujet = await appli('creerSujet')([{ titre: 't', resume: 'r', notions: [] }], 55, 'entrainement');
  assert.equal(sujet.titre, 'Triangles');
  assert.equal(demandes.length, 3);
  assert.ok(demandes[1].includes('13 points au lieu de 20') && demandes[2].includes('prévu pour 55 minutes'));
});

test('une question illisible ou absente de la reprise ne livre ni étapes ni corrigé', () => {
  const devoir = devoirCorrige(3, 5), solution = { etapes: ['donc 60°'], progres: 'p 60°', conseil: 'c 60°' };
  const r = appli('validerReprise')({ questions: [{ id: 'E1Q1', lisible: false, ...solution }, { id: 'E2Q1', lu: 'non refait', statut: 'a-revoir', ...solution }] }, ['E1Q1', 'E2Q1']);
  assert.equal(r.questions[1].statut, 'non-refait');
  devoir.reprise = r;
  assert.deepEqual([...appli('resteARefaire')(devoir, devoir.correction)], ['E1Q1', 'E2Q1']);
  assert.ok(!/60°|Donc 40/.test(appli('correctionDevoirHtml')(devoir, devoir.correction).replace(/<svg.*?<\/svg>/gs, '')));
});

test("une réponse illisible n'est pas comptée comme une erreur dans le suivi", () => {
  const devoir = { id: 'd', ...appli('validerSujet')(sujetType()) };
  const t = appli('tentativesDevoir')(devoir, appli('validerCorrection')(corrigeType(8, 0, { lisible: false }), devoir.exercices), '2026-12-20');
  assert.deepEqual([...t.map(x => x.bonneReponse)], ['60°']);
});

test('copie rendue : note provisoire gardée, un seul envoi à la fois, première note conservée', async () => {
  const origine = { ecran: bacASable.ecranPhotosCopie, fetch: bacASable.fetch };
  let ecran, appels = 0, repondre;
  bacASable.ecranPhotosCopie = options => { ecran = options; };
  bacASable.state = { accessCode: 'c', profile: { niveau: '5ème' }, attempts: [], lessons: [], role: null };
  bacASable.fetch = () => { appels++; return new Promise(r => { repondre = c => r(new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(c) }] }))); }); };
  try {
    const devoir = { id: 'd6', ...appli('validerSujet')(sujetType()), correction: null };
    bacASable.state.devoirs = [devoir];
    appli('renderCopie')(devoir);
    // Copie en partie illisible : la correction payée reste dans le devoir, rien dans le suivi
    let envoi = ecran.envoyer([]);
    await assert.rejects(ecran.envoyer([]), /déjà en cours/);
    repondre(corrigeType(8, 0, { lisible: false }));
    await envoi;
    assert.ok(devoir.correctionProvisoire && !devoir.correction && bacASable.state.attempts.length === 0);
    // Nouvelle photo lisible : la note est enregistrée ; un envoi de plus ne paie ni ne change rien
    envoi = ecran.envoyer([]);
    repondre(corrigeType(8, 4));
    await envoi;
    await ecran.envoyer([]);
    assert.deepEqual([devoir.correction.note, 'correctionProvisoire' in devoir, bacASable.state.attempts.length, appels], [12, false, 2, 2]);
  } finally {
    bacASable.ecranPhotosCopie = origine.ecran;
    bacASable.fetch = origine.fetch;
  }
});

test("la piste ne doit pas donner la réponse, et le correcteur d'une question ouverte connaît la figure", () => {
  const devoir = { id: 'd', ...appli('validerSujet')(sujetType()) };
  assert.match(appli('correctionDevoirPrompt')('5ème', devoir), /"commentaire".*JAMAIS le résultat/);
  const q = appli('questionDepuisIA')({ type: 'ouverte', enonce: 'Explique.', figure: { type: 'triangle', angles: [70, 50, 60] } });
  assert.ok(appli('gradingPrompt')('5ème', 'Maths', null, q, 'r').includes('[70,50,60]'));
});

test('figures : carreaux visibles dans le polygone, textes dans le cadre, triangle rectangle arrondi accepté', () => {
  const figure = appli('figureGeometrie');
  const petit = figure({ type: 'quadrillage', largeur: 4, hauteur: 4, points: [{ nom: 'A', x: 0, y: 0 }, { nom: 'B', x: 4, y: 0 }, { nom: 'C', x: 0, y: 4 }], polygone: ['A', 'B', 'C'] });
  assert.ok(/<polygon[^>]*fill:none/.test(petit) && Number(petit.match(/viewBox="0 0 ([\d.]+)/)[1]) >= 190);
  const pave = figure({ type: 'pave', longueur: 8, largeur: 5, hauteur: 1.25 });
  const hauteur = pave.match(/x="([\d.-]+)"[^>]*text-anchor="end">([^<]+)/);
  assert.ok(Number(hauteur[1]) - hauteur[2].length * 7.5 >= 0, 'hauteur du pavé entière');
  assert.ok(figure({ type: 'triangle', cotes: [5, 5, 7.07], angleDroit: 'B' }));
  assert.equal(figure({ type: 'triangle', cotes: [5, 5, 7.3], angleDroit: 'B' }), null);
});

test('un défi ne pose jamais deux fois la même question', () => {
  const chapitres = appli('chapitresPourDefi')();
  assert.ok(chapitres.length >= 5 && !chapitres.some(c => c.theme.id === 'paralleles'));
  for (const c of chapitres) for (const niveau of ['decouverte', 'entrainement', 'defi']) {
    const cles = appli('questionsChapitre')(c.matiere, c.theme.id, niveau).map(q => JSON.stringify([q.enonce, [...(q.choix || [])].sort()]));
    assert.equal(new Set(cles).size, cles.length, c.theme.id);
  }
});

// ── Chapitres de l'appli : cours approfondi, carte mentale et DST ──
test("un chapitre de l'appli garde son cours approfondi et sa carte, par classe", () => {
  const etat = { profile: { niveau: '5ème' }, chapitres: {} }, theme = appli('THEMES_MATHS').find(t => t.id === 'triangles');
  const cours = appli('coursDuChapitre')(etat, 'Maths', theme);
  assert.equal(appli('coursDuChapitre')(etat, 'Maths', theme), cours, 'même objet à chaque ouverture : rien ne se perd pendant un appel');
  cours.fiche = 'COURS LONG';
  assert.equal(appli('coursDuChapitre')(JSON.parse(JSON.stringify(etat)), 'Maths', theme).fiche, 'COURS LONG', 'retrouvé après sauvegarde');
  etat.profile.niveau = '4ème';
  assert.equal(appli('coursDuChapitre')(etat, 'Maths', theme).fiche, undefined, 'autre classe : autre cours');
});

test("les consignes d'un chapitre partent de son cours, puis du cours approfondi s'il existe", () => {
  const theme = appli('THEMES_FR')[0], cours = appli('coursDuChapitre')({ profile: { niveau: '5ème' }, chapitres: {} }, 'Français', theme);
  const extrait = theme.cours.slice(0, 60);
  assert.ok(appli('coursApprofondiPrompt')('5ème', cours).includes(extrait));
  assert.ok(appli('carteMentalePrompt')('5ème', cours).includes(extrait));
  cours.fiche = 'COURS LONG';
  const carte = appli('carteMentalePrompt')('5ème', cours);
  assert.ok(carte.includes('COURS LONG') && !carte.includes(extrait));
});

test("l'écran d'un chapitre propose cours approfondi et carte ; le DST seulement en maths", () => {
  const ecran = (matiere, t) => appli('chapitreCoursHtml')(appli('coursDuChapitre')({ profile: { niveau: '5ème' }, chapitres: {} }, matiere, t), t.figures);
  for (const [matiere, themes] of [['Maths', appli('THEMES_MATHS')], ['Français', appli('THEMES_FR')]]) for (const t of themes) {
    const html = ecran(matiere, t);
    assert.ok(html.includes('id="fiche-btn"') && html.includes('id="carte-btn"') && !/undefined|null/.test(html), t.id);
    assert.equal(html.includes('id="dst-btn"'), matiere === 'Maths');
  }
  const fiche = matiere => appli('ficheCoursHtml')({ titre: 'T', matiere, resume: '', notions: [] }, []);
  assert.ok(fiche('Maths').includes('id="dst-btn"') && !fiche('SVT').includes('id="dst-btn"'));
  assert.match(appli('ficheDetailleeHtml')({ fiche: PIEGE, ficheSource: 'chapitre' }), /rédigé par une IA.*&lt;img/s);
});

test("un DST sur un chapitre s'appuie sur son cours approfondi", () => {
  bacASable.state = { profile: { niveau: '5ème' }, chapitres: {}, lessons: [{ id: 'l1', matiere: 'SVT' }, { id: 'l2', matiere: 'Maths' }] };
  appli('coursDuChapitre')(bacASable.state, 'Maths', appli('THEMES_MATHS')[0]).fiche = 'COURS LONG';
  const { cours, chapitres } = appli('sourcesDevoir')();
  assert.deepEqual([...cours.map(c => c.id)], ['l2']);
  assert.equal(chapitres[0].fiche, 'COURS LONG');
  assert.equal(chapitres[1].fiche, appli('THEMES_MATHS')[1].cours);
});
