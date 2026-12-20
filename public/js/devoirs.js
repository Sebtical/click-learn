// Devoirs blancs de maths : un sujet type devoir sur table est créé à partir des cours, l'élève le fait
// sur feuille, photographie sa copie, et reçoit une note sur 20 avec des conseils de rédaction.
// Règle dure : tout texte venant de l'IA passe par echapperHtml ou texteRicheHtml.

// ── Réglages ──
const DUREES_DEVOIR = [30, 55];       // minutes ; chaque durée a son plan dans PLANS_DEVOIR (prompts.js)
const ECART_BAREME_MAX = 2;           // points : au-delà, un barème qui ne fait pas 20 est refusé
const ESSAIS_SUJET = 3;               // un sujet, puis deux corrections au plus avant d'abandonner
const MAX_SOURCES_DEVOIR = 3;         // cours ou chapitres par devoir
const MAX_PHOTOS_COPIE = 6;
const CRITERES_DEVOIR = [['raisonnement', 'Raisonnement'], ['calcul', 'Calcul'], ['redaction', 'Rédaction']];
const NIVEAUX_CRITERE = { ok: '✓', partiel: '~', 'a-revoir': 'à revoir' };
// Deuxième essai sur les questions ratées : il ne change pas la note, il sert à apprendre.
const STATUTS_REPRISE = { reussi: '✅ Réussi cette fois', progres: '🟡 En progrès', 'a-revoir': '🔴 Encore à revoir', 'non-refait': '⚪ Pas encore refaite' };

// ── Contrôle de ce que renvoie l'IA (fonctions pures, testées) ──

// Identifiant d'une question dans les échanges avec l'IA : E1Q2 = exercice 1, question 2.
function idQuestionDevoir(i, j) {
  return `E${i + 1}Q${j + 1}`;
}

// Arrondit un nombre de points au demi-point le plus proche.
const demiPoint = v => Math.round(v * 2) / 2;

// Remet en forme un sujet ; null s'il est inutilisable (exercice vide, barème absent, figure impossible).
// La raison du refus est ajoutée à « defauts », pour que l'IA puisse corriger.
function validerSujet(objet, defauts = []) {
  const refuser = raison => { defauts.push(raison); return null; };
  if (!objet || !Array.isArray(objet.exercices) || !objet.exercices.length || objet.exercices.length > 6) return refuser('format du sujet non respecté');
  const texte = v => (typeof v === 'string' ? v.trim() : '');
  const exercices = [];
  for (const [i, ex] of objet.exercices.entries()) {
    if (!ex || !Array.isArray(ex.questions) || !ex.questions.length) return refuser(`exercice ${i + 1} : aucune question`);
    if (ex.figure && !figureGeometrie(ex.figure)) return refuser(`exercice ${i + 1} : la figure ne peut pas être dessinée (mesures impossibles ou format non respecté)`);
    const questions = ex.questions.map(q => ({ texte: texte(q?.texte), notion: texte(q?.notion) || 'Devoir blanc', points: demiPoint(Number(q?.points)), corrige: texte(q?.corrige) }));
    if (questions.some(q => !q.texte || !q.corrige || !(q.points > 0 && q.points <= 20))) return refuser(`exercice ${i + 1} : question sans texte, sans corrigé ou sans points`);
    exercices.push({ titre: texte(ex.titre), enonce: texte(ex.enonce), figure: ex.figure || null, questions });
  }
  return { titre: texte(objet.titre) || 'Devoir blanc', exercices };
}

// Total du barème (20 en principe ; la note est ramenée sur 20 sinon).
function totalDevoir(exercices) {
  return exercices.flatMap(ex => ex.questions).reduce((s, q) => s + q.points, 0);
}

// Ramène le total à 20 quand l'IA s'est trompée de peu : l'écart va à la question qui a le plus de points.
// null si l'écart est trop grand : le barème n'aurait plus de sens.
function ajusterBareme(sujet) {
  const ecart = 20 - totalDevoir(sujet.exercices);
  if (Math.abs(ecart) > ECART_BAREME_MAX) return null;
  if (ecart) {
    const plusForte = sujet.exercices.flatMap(ex => ex.questions).reduce((a, b) => (b.points > a.points ? b : a));
    if (plusForte.points + ecart <= 0) return null;
    plusForte.points += ecart;
  }
  return sujet;
}

// Défauts qui empêchent de donner le sujet, d'après la relecture ; liste vide si le sujet est bon.
// Seul un défaut clairement classé « mineur » est toléré. null si la relecture ne dit rien d'exploitable :
// creerSujet la redemande alors une fois, puis abandonne.
function defautsBloquants(controle) {
  if (!controle || typeof controle !== 'object') return null;
  const defauts = (Array.isArray(controle.problemes) ? controle.problemes : [])
    .map(p => (typeof p === 'string' ? { defaut: p } : p));
  if (!defauts.length) return controle.ok === true ? [] : null;
  const bloquants = defauts.filter(p => p?.gravite !== 'mineur');
  if (bloquants.some(p => typeof p?.defaut !== 'string' || !p.defaut.trim())) return null; // défaut non décrit : jamais ignoré
  return bloquants.map(p => p.defaut.trim()).slice(0, 6);
}

// Remet en forme une correction : une entrée par question du sujet, points bornés au barème.
// null si une question manque : mieux vaut recommencer qu'une note fausse. La note est calculée ici, pas par l'IA.
function validerCorrection(objet, exercices) {
  const recues = new Map((Array.isArray(objet?.questions) ? objet.questions : []).filter(Boolean).map(q => [q.id, q]));
  const questions = [];
  for (const [i, ex] of exercices.entries()) {
    for (const [j, q] of ex.questions.entries()) {
      const r = recues.get(idQuestionDevoir(i, j));
      const lisible = r?.lisible !== false;
      if (!r || (lisible && !Number.isFinite(r.points))) return null; // illisible : les points sont ignorés, même absents
      const c = { id: r.id, lu: String(r.lu ?? ''), lisible, points: lisible ? demiPoint(Math.min(q.points, Math.max(0, r.points))) : 0, commentaire: String(r.commentaire ?? '') };
      for (const [cle] of CRITERES_DEVOIR) c[cle] = Object.hasOwn(NIVEAUX_CRITERE, r[cle]) ? r[cle] : null;
      questions.push(c);
    }
  }
  const liste = v => (Array.isArray(v) ? v : []).filter(t => typeof t === 'string' && t.trim()).slice(0, 4);
  const obtenus = questions.reduce((s, q) => s + q.points, 0);
  return {
    questions, note: demiPoint(obtenus * 20 / totalDevoir(exercices)),
    pointsForts: liste(objet.pointsForts), conseilsRedaction: liste(objet.conseilsRedaction), priorites: liste(objet.priorites)
  };
}

// Questions à refaire après la correction : lisibles et sans tous les points (identifiants E1Q2…).
function questionsARefaire(devoir, correction) {
  return devoir.exercices.flatMap((ex, i) => ex.questions.map((q, j) => {
    const c = correction.questions.find(x => x.id === idQuestionDevoir(i, j));
    return c && c.lisible && c.points < q.points ? idQuestionDevoir(i, j) : null;
  })).filter(Boolean);
}

// Une question est vraiment refaite si elle est sur la copie et lisible.
function questionRefaite(r) {
  return r.lisible && r.statut !== 'non-refait';
}

// Questions encore à refaire : celles dont aucune reprise lisible n'a été reçue ; aucune si l'élève a demandé le corrigé.
function resteARefaire(devoir, correction) {
  if (devoir.debloque) return [];
  const refaites = (devoir.reprise?.questions || []).filter(questionRefaite).map(q => q.id);
  return questionsARefaire(devoir, correction).filter(id => !refaites.includes(id));
}

// Le corrigé d'une question est montré si elle a tous ses points, une fois refaite, ou si l'élève bloque.
// Jamais tant que la note est provisoire : l'élève peut encore reprendre sa copie en photo.
function corrigeVisible(devoir, correction, id) {
  return Boolean(devoir.correction) && !resteARefaire(devoir, correction).includes(id);
}

// Vrai tant qu'il reste des erreurs à refaire dans un devoir dont la note est enregistrée.
function repriseProposee(devoir) {
  return Boolean(devoir.correction) && resteARefaire(devoir, devoir.correction).length > 0;
}

// Remet en forme le retour sur les questions refaites ; null s'il en manque une (mieux vaut recommencer).
function validerReprise(objet, ids) {
  const recues = new Map((Array.isArray(objet?.questions) ? objet.questions : []).filter(Boolean).map(q => [q.id, q]));
  const texte = v => (typeof v === 'string' ? v.trim() : '');
  const questions = [];
  for (const id of ids) {
    const r = recues.get(id);
    if (!r) return null;
    const q = { id, lu: texte(r.lu), lisible: r.lisible !== false, statut: null, progres: '', etapes: [], conseil: '' };
    if (q.lisible) q.statut = /^non refait/i.test(q.lu) ? 'non-refait' : Object.hasOwn(STATUTS_REPRISE, r.statut) ? r.statut : null;
    // Le retour contient la solution : il n'est gardé que pour une question vraiment refaite
    if (questionRefaite(q)) {
      q.progres = texte(r.progres);
      q.etapes = (Array.isArray(r.etapes) ? r.etapes : []).map(texte).filter(Boolean).slice(0, 6);
      q.conseil = texte(r.conseil);
    }
    questions.push(q);
  }
  return { questions, bilan: texte(objet.bilan) };
}

// Ajoute un nouveau retour à la reprise : il remplace celui des mêmes questions (illisibles la première fois).
function fusionnerReprise(ancienne, nouvelle) {
  const ids = nouvelle.questions.map(q => q.id);
  return { ...nouvelle, questions: [...(ancienne?.questions || []).filter(q => !ids.includes(q.id)), ...nouvelle.questions] };
}

// Réponses enregistrées pour le suivi (espace parent) : une par question lue, juste si tous les points sont obtenus.
// Une question illisible n'a pas été évaluée : elle ne compte pas comme une erreur.
function tentativesDevoir(devoir, correction, date) {
  return devoir.exercices.flatMap((ex, i) => ex.questions.map((q, j) => {
    const c = correction.questions.find(x => x.id === idQuestionDevoir(i, j));
    return c.lisible && {
      id: uid(), quizId: devoir.id, questionId: null, subject: 'Maths', theme: devoir.theme || null, notion: q.notion, type: 'devoir',
      correct: c.points >= q.points, date, enonce: `${ex.enonce} ${q.texte}`.trim(), reponseDonnee: c.lu, bonneReponse: q.corrige
    };
  })).filter(Boolean);
}

// ── Échanges avec l'IA ──

// Crée un sujet, puis le fait relire par un second appel qui refait les calculs. Un sujet refusé est corrigé
// sur les seuls défauts trouvés, puis relu de nouveau : l'élève ne reçoit jamais un sujet non validé.
async function creerSujet(sources, duree, difficulte) {
  const { niveau } = state.profile;
  // Réponse JSON de l'IA ; null si elle est illisible (une panne ou un refus remonte : inutile d'insister)
  const demander = async (consigne, maxTokens) => {
    try {
      return await callClaudeJSON(state.accessCode, consigne, { system: SYSTEME_JSON, maxTokens, tache: 'devoir' });
    } catch (err) {
      if (err instanceof SyntaxError) return null;
      throw err;
    }
  };

  let brouillon = null, defauts = []; // dernier sujet reçu et ce qu'il faut y corriger
  for (let essai = 0; essai < ESSAIS_SUJET; essai++) {
    // Création, ou correction du brouillon précédent
    const recu = await demander(brouillon ? corrigerSujetPrompt(niveau, brouillon, duree, defauts) : devoirPrompt(niveau, sources, duree, difficulte), 6000);
    if (!Array.isArray(recu?.exercices) || !recu.exercices.length) { // réponse inutilisable : le brouillon et ses défauts restent à corriger
      if (!brouillon) defauts = ['réponse illisible'];
      continue;
    }
    brouillon = recu;
    defauts = [];

    // Contrôles de l'appli avant la relecture : inutile de payer un appel pour un sujet à refaire
    const sujet = validerSujet(recu, defauts);
    if (!sujet) continue;
    if (!ajusterBareme(sujet)) {
      defauts = [`le total du barème fait ${fmtNum(totalDevoir(sujet.exercices))} points au lieu de 20`];
      continue;
    }

    // Relecture, redemandée une fois si elle est illisible : le sujet n'y est pour rien
    const relire = async () => defautsBloquants(await demander(controleDevoirPrompt(niveau, sujet, duree), 3000));
    let bloquants = await relire();
    if (!bloquants) bloquants = await relire(); // deuxième et dernière demande
    if (!bloquants) { defauts = ['la relecture n\'a pas abouti']; break; }
    if (!bloquants.length) return sujet;
    brouillon = sujet;
    defauts = bloquants;
  }
  throw new Error(`le sujet préparé contenait encore une erreur, je ne te le donne pas. Réessaie. (Raison : ${defauts.join(' ; ').slice(0, 300)})`);
}

// ── Gabarits ──

// Points d'une question ou d'un exercice : « (2 pts) », à l'écran comme sur le sujet imprimé.
function textePoints(points) {
  return `(${fmtNum(points)}\u00a0pt${points >= 2 ? 's' : ''})`;
}

// Points mis en forme pour l'écran.
function pointsHtml(points) {
  return `<span class="devoir-points">${textePoints(points)}</span>`;
}

// Un exercice : énoncé, figure, questions ; « suite » ajoute du contenu sous chaque question (correction).
function exerciceHtml(ex, i, suite = () => '') {
  return `
    <section class="devoir-exercice">
      <h2>Exercice ${i + 1}${ex.titre ? ` : ${echapperHtml(ex.titre)}` : ''} ${pointsHtml(totalDevoir([ex]))}</h2>
      ${texteRicheHtml(ex.enonce)}
      ${ex.figure ? `<div class="fig">${figureGeometrie(ex.figure) || ''}</div><p class="subtitle">Figure pas forcément en vraie grandeur : fie-toi aux mesures écrites.</p>` : ''}
      <ol class="devoir-questions">${ex.questions.map((q, j) => `<li>${echapperHtml(q.texte)} ${pointsHtml(q.points)}${suite(q, j)}</li>`).join('')}</ol>
    </section>`;
}

// Sujet complet, sans le corrigé.
function sujetHtml(devoir) {
  return `
    ${enTete(echapperHtml(devoir.titre), `Maths · ${devoir.duree} min · noté sur 20`, 'Maths')}
    <p class="hint">Fais ce devoir sur une feuille, sans ton cours ni calculatrice. Écris le numéro de chaque question, montre tes calculs et termine par une phrase.</p>
    ${devoir.exercices.map((ex, i) => exerciceHtml(ex, i)).join('')}`;
}

// Retour sur une question refaite : statut, progrès, le problème repris étape par étape, et un conseil.
function repriseQuestionHtml(r) {
  if (!r) return '';
  return `
      <div class="devoir-reprise">
        <p><strong>${r.lisible ? (STATUTS_REPRISE[r.statut] || '🔁 Deuxième essai') : '🔁 Deuxième essai : illisible sur la photo'}</strong></p>
        ${r.lu ? `<p class="subtitle">J'ai lu : ${echapperHtml(r.lu)}</p>` : ''}
        ${r.progres ? `<p>${echapperHtml(r.progres)}</p>` : ''}
        ${r.etapes.length ? `<p><strong>Reprenons ensemble :</strong></p><ol>${r.etapes.map(e => `<li>${echapperHtml(e)}</li>`).join('')}</ol>` : ''}
        ${r.conseil ? `<p class="hint">${echapperHtml(r.conseil)}</p>` : ''}
      </div>`;
}

// Énoncés des seules questions à refaire, avec la piste de la première correction (sans le corrigé).
function repriseSujetHtml(devoir) {
  const ids = resteARefaire(devoir, devoir.correction);
  return devoir.exercices.map((ex, i) => {
    if (!ex.questions.some((q, j) => ids.includes(idQuestionDevoir(i, j)))) return '';
    const piste = (q, j) => {
      const id = idQuestionDevoir(i, j);
      if (!ids.includes(id)) return ' <span class="subtitle">(déjà réussie)</span>';
      return `<p class="hint">Piste : ${echapperHtml(devoir.correction.questions.find(x => x.id === id).commentaire)}</p>`;
    };
    return exerciceHtml(ex, i, piste);
  }).join('');
}

// Correction : note, bilan, puis chaque question avec ce qui a été lu, les critères, le commentaire et le corrigé.
function correctionDevoirHtml(devoir, correction) {
  const illisibles = correction.questions.filter(q => !q.lisible).length;
  const bloc = (titre, liste) => liste.length ? `<h3>${titre}</h3><ul>${liste.map(t => `<li>${echapperHtml(t)}</li>`).join('')}</ul>` : '';
  const suite = i => (q, j) => {
    const c = correction.questions.find(x => x.id === idQuestionDevoir(i, j));
    const criteres = CRITERES_DEVOIR.filter(([cle]) => c[cle]).map(([cle, nom]) => `<span class="critere ${c[cle]}">${nom} ${NIVEAUX_CRITERE[c[cle]]}</span>`).join('');
    return `
      <p><strong>${c.lisible ? `${fmtNum(c.points)} / ${fmtNum(q.points)}` : 'Illisible sur la photo'}</strong></p>
      ${c.lu ? `<p class="subtitle">J'ai lu : ${echapperHtml(c.lu)}</p>` : ''}
      ${c.lisible && criteres ? `<div class="devoir-criteres">${criteres}</div>` : ''}
      <p class="${c.lisible && c.points >= q.points ? 'ok' : 'hint'}">${echapperHtml(c.commentaire)}</p>
      ${repriseQuestionHtml(devoir.reprise?.questions.find(x => x.id === c.id))}
      ${corrigeVisible(devoir, correction, c.id)
        ? `<details><summary>Voir le corrigé</summary>${texteRicheHtml(q.corrige)}</details>`
        : `<p class="subtitle">🔒 Corrigé caché : ${devoir.correction ? 'refais d\'abord cette question avec la piste ci-dessus.' : 'il s\'affichera quand ta note sera enregistrée.'}</p>`}`;
  };
  return `
    ${enTete(echapperHtml(devoir.titre), 'Correction de ton devoir blanc', 'Maths')}
    <p class="score">${fmtNum(correction.note)} / 20</p>
    ${illisibles ? `<p class="hint">Je n'ai pas réussi à lire ${illisibles} réponse${illisibles > 1 ? 's' : ''} : la note est provisoire. Reprends ta copie en photo, bien à plat et bien éclairée.</p>` : ''}
    <section class="devoir-exercice devoir-bilan">
      ${bloc('💪 Ce que tu as réussi', correction.pointsForts)}
      ${bloc('✍️ Pour mieux rédiger', correction.conseilsRedaction)}
      ${bloc('🎯 À retravailler en premier', correction.priorites)}
      ${devoir.reprise?.bilan ? `<h3>🔁 Après tes corrections</h3>${texteRicheHtml(devoir.reprise.bilan)}` : ''}
    </section>
    ${devoir.exercices.map((ex, i) => exerciceHtml(ex, i, suite(i))).join('')}
    <p class="subtitle">Correction faite par une IA : elle peut se tromper. Si un point te semble injuste, montre ta copie à un parent ou à ton professeur.</p>`;
}

// ── Écrans ──

// Liste des devoirs, du plus récent au plus ancien.
function renderDevoirs() {
  const etat = d => d.correction ? `${fmtNum(d.correction.note)} / 20${repriseProposee(d) ? ' · erreurs à refaire' : ''}` : d.correctionProvisoire ? 'Note provisoire' : d.commenceLe ? 'À rendre' : 'À faire';
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete('Devoirs blancs', 'Entraîne-toi comme en classe.', 'Maths')}
      <button id="devoir-nouveau" class="wide">📝 Nouveau devoir blanc</button>
      <ul class="lesson-list">${[...state.devoirs].reverse().map(d => `
        <li data-id="${echapperHtml(d.id)}"><strong>${echapperHtml(d.titre)}</strong><span class="tag">${etat(d)}</span>
          <span class="date">${new Date(d.createdAt).toLocaleDateString('fr-FR')}</span></li>`).join('')}</ul>
      <button id="back-home" class="secondary">Retour à l'accueil</button>
    </div>`;
  document.getElementById('devoir-nouveau').addEventListener('click', () => renderNouveauDevoir());
  document.querySelectorAll('.lesson-list li').forEach(li => li.addEventListener('click', () => ouvrirDevoir(state.devoirs.find(d => d.id === li.dataset.id))));
  document.getElementById('back-home').addEventListener('click', renderHome);
}

// Ouvre un devoir de la liste : sa correction (même provisoire) s'il est corrigé, le sujet sinon.
function ouvrirDevoir(devoir) {
  if (devoir.correction || devoir.correctionProvisoire) renderCorrectionDevoir(devoir);
  else renderSujet(devoir);
}

// Cours utilisables pour un devoir : photographiés d'abord, puis chapitres de l'appli (cours approfondi s'il existe).
function sourcesDevoir() {
  const cours = state.lessons.filter(l => l.matiere === 'Maths').reverse();
  const chapitres = THEMES_MATHS.map(t => {
    const c = coursDuChapitre(state, 'Maths', t);
    return { theme: t.id, titre: t.titre, resume: t.resume, notions: t.notions, fiche: c.fiche || t.cours };
  });
  return { cours, chapitres };
}

// Choix des cours, de la durée et du niveau. Depuis un cours : cocher(source) le choisit d'avance, retour y ramène.
function renderNouveauDevoir({ cocher = () => false, retour = renderDevoirs } = {}) {
  const { cours, chapitres } = sourcesDevoir();
  const sources = [...cours, ...chapitres];
  const cases = (liste, decalage) => `<div class="devoir-sources">${liste.map((s, i) => `
    <label class="choice-check"><input type="checkbox" name="source" value="${i + decalage}" ${cocher(s) ? 'checked' : ''}><span>${echapperHtml(s.titre)}</span></label>`).join('')}</div>`;
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete('Nouveau devoir blanc', `Choisis 1 à ${MAX_SOURCES_DEVOIR} cours à réviser.`, 'Maths')}
      <h2>Tes cours de maths</h2>
      ${cours.length ? cases(cours, 0) : '<p class="subtitle">Aucun cours de maths en photo pour le moment. Ajoute ta leçon depuis l\'accueil, ou choisis un chapitre ci-dessous.</p>'}
      <details${cours.length && !chapitres.some(cocher) ? '' : ' open'}><summary>Chapitres de l'appli</summary>${cases(chapitres, cours.length)}</details>
      <label>Durée <select id="devoir-duree">${DUREES_DEVOIR.map(d => `<option value="${d}">${d} minutes</option>`).join('')}</select></label>
      <label>Niveau <select id="devoir-niveau">${DIFFICULTIES.map(d => `<option value="${d.id}" ${d.id === 'entrainement' ? 'selected' : ''}>${d.label}</option>`).join('')}</select></label>
      <div class="actions">
        <button id="devoir-creer" disabled>Créer le sujet</button>
        <button id="devoir-annuler" class="secondary">Retour</button>
      </div>
      <p id="devoir-info" class="subtitle" role="status"></p>
      <p id="devoir-erreur" class="error"></p>
    </div>`;

  // Au plus MAX_SOURCES_DEVOIR cases cochées : les autres se grisent
  const coches = [...document.querySelectorAll('input[name="source"]')];
  const creer = document.getElementById('devoir-creer');
  const actualiser = () => {
    const nb = coches.filter(c => c.checked).length;
    coches.forEach(c => { c.disabled = !c.checked && nb >= MAX_SOURCES_DEVOIR; });
    creer.disabled = nb === 0;
  };
  coches.forEach(c => c.addEventListener('change', actualiser));
  actualiser(); // un cours peut être déjà coché
  document.getElementById('devoir-annuler').addEventListener('click', retour);
  // Création du sujet : écran figé pendant l'attente, puis sujet enregistré et affiché
  creer.addEventListener('click', async () => {
    const choisies = coches.filter(c => c.checked).map(c => sources[Number(c.value)]);
    const duree = Number(document.getElementById('devoir-duree').value), difficulte = document.getElementById('devoir-niveau').value;
    const info = document.getElementById('devoir-info'), erreur = document.getElementById('devoir-erreur');
    erreur.textContent = '';
    creer.disabled = true;
    coches.forEach(c => { c.disabled = true; });
    creer.textContent = 'Préparation...';
    info.textContent = 'Je prépare ton sujet et je vérifie les calculs. Cela peut prendre une minute ou deux : garde l\'écran allumé.';
    try {
      const sujet = await creerSujet(choisies, duree, difficulte);
      const devoir = { id: uid(), ...sujet, duree, theme: choisies.length === 1 ? choisies[0].theme || null : null, createdAt: new Date().toISOString(), commenceLe: null, correction: null };
      state.devoirs.push(devoir);
      saveState(state);
      if (creer.isConnected) renderSujet(devoir); // écran quitté : le sujet attend dans la liste
    } catch (err) {
      erreur.textContent = `Impossible de créer le sujet : ${err.message}`;
      info.textContent = '';
      creer.textContent = 'Créer le sujet';
      actualiser();
    }
  });
}

// Sujet à faire sur feuille, avec l'heure de fin conseillée une fois commencé.
function renderSujet(devoir) {
  const heure = ms => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const debut = devoir.commenceLe ? Date.parse(devoir.commenceLe) : null;
  app.innerHTML = `
    <div class="card card-wide">
      ${sujetHtml(devoir)}
      ${debut ? `<p class="subtitle">Commencé à ${heure(debut)} · fin conseillée à ${heure(debut + devoir.duree * 60000)}</p>` : ''}
      <div class="actions">
        ${debut ? '' : '<button id="devoir-commencer">⏱️ Je commence</button>'}
        <button id="devoir-rendre" ${debut ? '' : 'class="secondary"'}>📷 J'ai fini, je rends ma copie</button>
        <button id="devoir-retour" class="secondary">Retour</button>
      </div>
      <button id="devoir-imprimer" class="secondary wide" disabled>🖨️ Imprimer le sujet</button>
      <div id="devoir-images" class="actions"></div>
      <p id="devoir-imprimer-info" class="subtitle" role="status">Dans le menu qui s'ouvre, choisis « Imprimer ». Avec l'appli de ton imprimante (Phomemo…), envoie plutôt le sujet en images ; si elle n'apparaît pas, envoie une page à la fois.</p>
      <button id="devoir-supprimer" class="link">Supprimer ce devoir</button>
    </div>`;
  brancherImpression(devoir);
  document.getElementById('devoir-commencer')?.addEventListener('click', () => {
    devoir.commenceLe = new Date().toISOString();
    saveState(state);
    renderSujet(devoir);
  });
  document.getElementById('devoir-rendre').addEventListener('click', () => renderCopie(devoir));
  document.getElementById('devoir-retour').addEventListener('click', renderDevoirs);
  document.getElementById('devoir-supprimer').addEventListener('click', () => {
    if (!confirm('Supprimer ce devoir ?')) return;
    state.devoirs = state.devoirs.filter(d => d !== devoir);
    saveState(state);
    renderDevoirs();
  });
}

// Écran de photos de copie (une page à la fois, comme pour un exercice), commun au rendu et à la reprise.
// envoyer(images) fait l'appel et renvoie la suite à afficher (fonction), ou lève une erreur lisible.
function ecranPhotosCopie({ titre, avant = '', libelle, retour, attente, envoyer }) {
  const fichiers = [], urls = [];
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete(titre, '', 'exercice')}
      ${avant}
      <p>Photographie chaque page bien à plat, avec de la lumière (${MAX_PHOTOS_COPIE} photos au plus). Cache ton nom si tu l'as écrit.</p>
      <input type="file" accept="image/*" capture="environment" multiple id="copie-photo">
      <div id="preview" class="thumb-row"></div>
      <div class="actions">
        <button id="analyze-btn" disabled>${libelle}</button>
        <button id="cancel-btn" class="secondary">Retour</button>
      </div>
      <p id="copie-info" class="subtitle" role="status"></p>
      <p id="capture-error" class="error"></p>
    </div>`;
  const bouton = document.getElementById('analyze-btn'), erreur = document.getElementById('capture-error'), info = document.getElementById('copie-info');

  // Ajout de photos, dans la limite du nombre de pages
  document.getElementById('copie-photo').addEventListener('change', e => {
    const nouveaux = Array.from(e.target.files || []);
    const gardes = nouveaux.slice(0, MAX_PHOTOS_COPIE - fichiers.length);
    e.target.value = ''; // permet de reprendre le même champ pour la page suivante
    erreur.textContent = gardes.length < nouveaux.length ? `${MAX_PHOTOS_COPIE} photos au plus : les suivantes n'ont pas été ajoutées.` : '';
    fichiers.push(...gardes);
    urls.push(...gardes.map(f => URL.createObjectURL(f)));
    bouton.disabled = fichiers.length === 0;
    updatePhotoPreview(fichiers, urls);
  });
  document.getElementById('cancel-btn').addEventListener('click', () => { revokePreviewUrls(urls); retour(); });
  // Envoi : photos réduites, appel à l'IA, puis écran suivant ; en cas d'erreur, les photos sont gardées
  bouton.addEventListener('click', async () => {
    erreur.textContent = '';
    bouton.disabled = true;
    bouton.textContent = 'Correction...';
    info.textContent = attente;
    setCaptureControlsDisabled('copie-photo', true);
    try {
      const images = await Promise.all(fichiers.map(f => resizeImageToBase64(f)));
      const suite = await envoyer([
        { type: 'text', text: `Voici la copie de l'élève (${images.length} page${images.length > 1 ? 's' : ''}, dans l'ordre).` },
        ...images.map(img => imageContentBlock(img.base64, img.mediaType))
      ]);
      if (!bouton.isConnected) return; // écran quitté pendant la correction : le résultat éventuel est déjà enregistré
      revokePreviewUrls(urls);
      suite();
    } catch (err) {
      erreur.textContent = `Erreur de correction : ${err instanceof SyntaxError ? "réponse de l'IA illisible, réessaie" : err.message}`;
      info.textContent = '';
      bouton.disabled = false;
      bouton.textContent = libelle;
      if (bouton.isConnected) setCaptureControlsDisabled('copie-photo', false);
    }
  });
}

// Un seul envoi à la fois par devoir : un second, lancé après « Retour », serait payé pour rien.
const envoisDevoir = new Set();
async function unSeulEnvoi(devoir, action) {
  if (envoisDevoir.has(devoir.id)) throw new Error('ta copie est déjà en cours de lecture, le résultat arrivera dans « Mes devoirs »');
  envoisDevoir.add(devoir.id);
  try {
    return await action();
  } finally {
    envoisDevoir.delete(devoir.id);
  }
}

// Rendu de la copie : correction notée sur 20.
function renderCopie(devoir) {
  ecranPhotosCopie({
    titre: 'Rends ta copie', avant: `<p class="subtitle">${echapperHtml(devoir.titre)}</p>`, libelle: 'Corriger ma copie',
    retour: () => renderSujet(devoir), attente: 'Je lis ta copie question par question. Garde l\'écran allumé.',
    envoyer: contenu => unSeulEnvoi(devoir, async () => {
      if (devoir.correction) return () => renderCorrectionDevoir(devoir); // corrigé entre-temps par un premier envoi
      const reponse = await callClaudeJSON(state.accessCode, contenu, { system: correctionDevoirPrompt(state.profile.niveau, devoir), maxTokens: 6000, tache: 'devoir' });
      const correction = validerCorrection(reponse, devoir.exercices);
      if (!correction) throw new Error('la correction est incomplète, réessaie');
      // Une réponse illisible laisse la note provisoire : gardée, mais rien ne part dans le suivi sans le choix de l'élève
      if (correction.questions.every(q => q.lisible)) enregistrerCorrection(devoir, correction);
      else { devoir.correctionProvisoire = correction; saveState(state); }
      return () => renderCorrectionDevoir(devoir);
    })
  });
}

// Reprise des erreurs : l'élève refait sur papier les questions ratées, avec les pistes, puis renvoie une photo.
// La note ne change pas ; le retour reprend le problème étape par étape, puis le corrigé devient visible.
// Une question illisible sur la photo reste à refaire : son corrigé reste caché.
function renderReprise(devoir) {
  const ids = resteARefaire(devoir, devoir.correction);
  ecranPhotosCopie({
    titre: 'Je refais mes erreurs',
    avant: `<p class="hint">Sur une nouvelle feuille, refais seulement ces questions en suivant les pistes. Écris le numéro, la propriété utilisée, le calcul et une phrase de conclusion.</p>
      ${repriseSujetHtml(devoir)}`,
    libelle: 'Envoyer mes corrections',
    retour: () => renderCorrectionDevoir(devoir), attente: 'Je regarde ce que tu as corrigé. Garde l\'écran allumé.',
    envoyer: contenu => unSeulEnvoi(devoir, async () => {
      if (!resteARefaire(devoir, devoir.correction).length) return () => renderCorrectionDevoir(devoir); // déjà reçu
      const reponse = await callClaudeJSON(state.accessCode, contenu, { system: repriseDevoirPrompt(state.profile.niveau, devoir, ids), maxTokens: 6000, tache: 'devoir' });
      const reprise = validerReprise(reponse, ids);
      if (!reprise) throw new Error('le retour est incomplet, réessaie');
      devoir.reprise = { ...fusionnerReprise(devoir.reprise, reprise), date: new Date().toISOString() };
      saveState(state);
      return () => renderCorrectionDevoir(devoir);
    })
  });
}

// Enregistre la correction (une seule fois) et partage les réponses avec l'espace parent.
function enregistrerCorrection(devoir, correction) {
  if (devoir.correction || !state.devoirs.includes(devoir)) return; // déjà noté, ou supprimé pendant la correction
  devoir.correction = correction;
  delete devoir.correctionProvisoire;
  state.attempts.push(...tentativesDevoir(devoir, correction, new Date().toISOString()));
  enregistrerEtPartager();
}

// Écran de correction ; tant que l'élève n'a pas gardé la note, c'est la correction provisoire qui s'affiche.
function renderCorrectionDevoir(devoir) {
  const correction = devoir.correction || devoir.correctionProvisoire;
  const provisoire = !devoir.correction;
  // Boutons selon l'état : note provisoire, erreurs à refaire, ou devoir terminé
  const aReprendre = !provisoire && repriseProposee(devoir);
  app.innerHTML = `
    <div class="card card-wide">
      ${correctionDevoirHtml(devoir, correction)}
      <div class="actions">
        ${provisoire ? '<button id="copie-reprendre">📷 Reprendre ma copie en photo</button><button id="copie-garder" class="secondary">Garder cette note</button>'
          : aReprendre ? '<button id="reprise-btn">✏️ Je refais mes erreurs</button><button id="debloque-btn" class="secondary">Je bloque : montre-moi le corrigé</button>'
          : '<button id="devoir-autre">📝 Nouveau devoir blanc</button>'}
        <button id="devoir-retour" class="secondary">Mes devoirs</button>
      </div>
    </div>`;
  window.scrollTo(0, 0);
  // Branchement des boutons présents
  document.getElementById('copie-reprendre')?.addEventListener('click', () => renderCopie(devoir));
  document.getElementById('copie-garder')?.addEventListener('click', () => { enregistrerCorrection(devoir, correction); renderCorrectionDevoir(devoir); });
  document.getElementById('reprise-btn')?.addEventListener('click', () => renderReprise(devoir));
  document.getElementById('debloque-btn')?.addEventListener('click', () => {
    if (!confirm('Le corrigé de toutes les questions va s\'afficher. Tu pourras toujours refaire tes erreurs sur papier ensuite, mais sans nouveau retour. On y va ?')) return;
    devoir.debloque = true;
    saveState(state);
    renderCorrectionDevoir(devoir);
  });
  document.getElementById('devoir-autre')?.addEventListener('click', () => renderNouveauDevoir());
  document.getElementById('devoir-retour').addEventListener('click', renderDevoirs);
}
