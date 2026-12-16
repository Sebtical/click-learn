// Devoirs blancs de maths : un sujet type devoir sur table est créé à partir des cours, l'élève le fait
// sur feuille, photographie sa copie, et reçoit une note sur 20 avec des conseils de rédaction.
// Règle dure : tout texte venant de l'IA passe par echapperHtml ou texteRicheHtml.

// ── Réglages ──
const DUREES_DEVOIR = [30, 55];       // minutes
const MAX_SOURCES_DEVOIR = 3;         // cours ou chapitres par devoir
const MAX_PHOTOS_COPIE = 6;
const CRITERES_DEVOIR = [['raisonnement', 'Raisonnement'], ['calcul', 'Calcul'], ['redaction', 'Rédaction']];
const NIVEAUX_CRITERE = { ok: '✓', partiel: '~', 'a-revoir': 'à revoir' };

// ── Contrôle de ce que renvoie l'IA (fonctions pures, testées) ──

// Identifiant d'une question dans les échanges avec l'IA : E1Q2 = exercice 1, question 2.
function idQuestionDevoir(i, j) {
  return `E${i + 1}Q${j + 1}`;
}

const demiPoint = v => Math.round(v * 2) / 2;

// Remet en forme un sujet ; null s'il est inutilisable (exercice vide, barème absent, figure impossible).
function validerSujet(objet) {
  if (!objet || !Array.isArray(objet.exercices) || !objet.exercices.length || objet.exercices.length > 6) return null;
  const texte = v => (typeof v === 'string' ? v.trim() : '');
  const exercices = [];
  for (const ex of objet.exercices) {
    if (!ex || !Array.isArray(ex.questions) || !ex.questions.length) return null;
    if (ex.figure && !figureGeometrie(ex.figure)) return null;
    const questions = ex.questions.map(q => ({ texte: texte(q?.texte), notion: texte(q?.notion) || 'Devoir blanc', points: demiPoint(Number(q?.points)), corrige: texte(q?.corrige) }));
    if (questions.some(q => !q.texte || !q.corrige || !(q.points > 0 && q.points <= 20))) return null;
    exercices.push({ titre: texte(ex.titre), enonce: texte(ex.enonce), figure: ex.figure || null, questions });
  }
  return { titre: texte(objet.titre) || 'Devoir blanc', exercices };
}

// Total du barème (20 en principe ; la note est ramenée sur 20 sinon).
function totalDevoir(exercices) {
  return exercices.flatMap(ex => ex.questions).reduce((s, q) => s + q.points, 0);
}

// Remet en forme une correction : une entrée par question du sujet, points bornés au barème.
// null si une question manque : mieux vaut recommencer qu'une note fausse. La note est calculée ici, pas par l'IA.
function validerCorrection(objet, exercices) {
  const recues = new Map((Array.isArray(objet?.questions) ? objet.questions : []).filter(Boolean).map(q => [q.id, q]));
  const questions = [];
  for (const [i, ex] of exercices.entries()) {
    for (const [j, q] of ex.questions.entries()) {
      const r = recues.get(idQuestionDevoir(i, j));
      if (!r || typeof r.points !== 'number' || !Number.isFinite(r.points)) return null;
      const lisible = r.lisible !== false;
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

// Réponses enregistrées pour le suivi (espace parent) : une par question, juste si tous les points sont obtenus.
function tentativesDevoir(devoir, correction, date) {
  return devoir.exercices.flatMap((ex, i) => ex.questions.map((q, j) => {
    const c = correction.questions.find(x => x.id === idQuestionDevoir(i, j));
    return {
      id: uid(), quizId: devoir.id, questionId: null, subject: 'Maths', theme: devoir.theme || null, notion: q.notion, type: 'devoir',
      correct: c.points >= q.points, date, enonce: `${ex.enonce} ${q.texte}`.trim(), reponseDonnee: c.lu, bonneReponse: q.corrige
    };
  }));
}

// ── Échanges avec l'IA ──

// Crée un sujet, puis le fait relire par un second appel qui refait les calculs. Deux essais au plus :
// l'élève ne reçoit jamais un sujet que la relecture a refusé.
async function creerSujet(sources, duree, difficulte) {
  const options = { system: SYSTEME_JSON, maxTokens: 6000, tache: 'devoir' };
  let problemes = [];
  for (let essai = 0; essai < 2; essai++) {
    let sujet = null;
    try {
      sujet = validerSujet(await callClaudeJSON(state.accessCode, devoirPrompt(state.profile.niveau, sources, duree, difficulte, problemes), options));
    } catch (err) {
      if (!(err instanceof SyntaxError)) throw err; // panne ou refus : inutile d'insister
    }
    if (!sujet) { problemes = ['format JSON non respecté, ou figure aux mesures impossibles']; continue; }
    const controle = await callClaudeJSON(state.accessCode, controleDevoirPrompt(state.profile.niveau, sujet), { ...options, maxTokens: 2000 });
    if (controle?.ok === true) return sujet;
    problemes = (Array.isArray(controle?.problemes) ? controle.problemes : []).filter(p => typeof p === 'string').slice(0, 6);
  }
  throw new Error("le sujet préparé contenait une erreur, je ne te le donne pas. Réessaie.");
}

// ── Gabarits ──

function pointsHtml(points) {
  return `<span class="devoir-points">(${fmtNum(points)} pt${points >= 2 ? 's' : ''})</span>`;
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
    <p class="hint">Fais ce devoir sur une feuille, sans ton cours. Écris le numéro de chaque question, montre tes calculs et termine par une phrase.</p>
    ${devoir.exercices.map((ex, i) => exerciceHtml(ex, i)).join('')}`;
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
      <details><summary>Voir le corrigé</summary>${texteRicheHtml(q.corrige)}</details>`;
  };
  return `
    ${enTete(echapperHtml(devoir.titre), 'Correction de ton devoir blanc', 'Maths')}
    <p class="score">${fmtNum(correction.note)} / 20</p>
    ${illisibles ? `<p class="hint">Je n'ai pas réussi à lire ${illisibles} réponse${illisibles > 1 ? 's' : ''} : la note est provisoire. Reprends ta copie en photo, bien à plat et bien éclairée.</p>` : ''}
    <section class="devoir-exercice devoir-bilan">
      ${bloc('💪 Ce que tu as réussi', correction.pointsForts)}
      ${bloc('✍️ Pour mieux rédiger', correction.conseilsRedaction)}
      ${bloc('🎯 À retravailler en premier', correction.priorites)}
    </section>
    ${devoir.exercices.map((ex, i) => exerciceHtml(ex, i, suite(i))).join('')}
    <p class="subtitle">Correction faite par une IA : elle peut se tromper. Si un point te semble injuste, montre ta copie à un parent ou à ton professeur.</p>`;
}

// ── Écrans ──

// Liste des devoirs, du plus récent au plus ancien.
function renderDevoirs() {
  const etat = d => d.correction ? `${fmtNum(d.correction.note)} / 20` : d.commenceLe ? 'À rendre' : 'À faire';
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete('Devoirs blancs', 'Entraîne-toi comme en classe.', 'Maths')}
      <button id="devoir-nouveau" class="wide">📝 Nouveau devoir blanc</button>
      <ul class="lesson-list">${[...state.devoirs].reverse().map(d => `
        <li data-id="${echapperHtml(d.id)}"><strong>${echapperHtml(d.titre)}</strong><span class="tag">${etat(d)}</span>
          <span class="date">${new Date(d.createdAt).toLocaleDateString('fr-FR')}</span></li>`).join('')}</ul>
      <button id="back-home" class="secondary">Retour à l'accueil</button>
    </div>`;
  document.getElementById('devoir-nouveau').addEventListener('click', renderNouveauDevoir);
  document.querySelectorAll('.lesson-list li').forEach(li => li.addEventListener('click', () => ouvrirDevoir(state.devoirs.find(d => d.id === li.dataset.id))));
  document.getElementById('back-home').addEventListener('click', renderHome);
}

function ouvrirDevoir(devoir) {
  if (devoir.correction) renderCorrectionDevoir(devoir);
  else renderSujet(devoir);
}

// Choix des cours (photographiés d'abord, puis chapitres de l'appli), de la durée et du niveau.
function renderNouveauDevoir() {
  const cours = state.lessons.filter(l => l.matiere === 'Maths').reverse();
  const chapitres = THEMES_MATHS.map(t => ({ theme: t.id, titre: t.titre, resume: t.resume, notions: t.notions, fiche: t.cours }));
  const sources = [...cours, ...chapitres];
  const cases = (liste, decalage) => `<div class="devoir-sources">${liste.map((s, i) => `
    <label class="choice-check"><input type="checkbox" name="source" value="${i + decalage}"><span>${echapperHtml(s.titre)}</span></label>`).join('')}</div>`;
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete('Nouveau devoir blanc', `Choisis 1 à ${MAX_SOURCES_DEVOIR} cours à réviser.`, 'Maths')}
      <h2>Tes cours de maths</h2>
      ${cours.length ? cases(cours, 0) : '<p class="subtitle">Aucun cours de maths en photo pour le moment. Ajoute ta leçon depuis l\'accueil, ou choisis un chapitre ci-dessous.</p>'}
      <details${cours.length ? '' : ' open'}><summary>Chapitres de l'appli</summary>${cases(chapitres, cours.length)}</details>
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
  document.getElementById('devoir-annuler').addEventListener('click', renderDevoirs);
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
      <button id="devoir-supprimer" class="link">Supprimer ce devoir</button>
    </div>`;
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

// Photos de la copie (une page à la fois, comme pour un exercice), puis correction.
function renderCopie(devoir) {
  const fichiers = [], urls = [];
  app.innerHTML = `
    <div class="card card-wide">
      ${enTete('Rends ta copie', echapperHtml(devoir.titre), 'exercice')}
      <p>Photographie chaque page bien à plat, avec de la lumière (${MAX_PHOTOS_COPIE} photos au plus). Cache ton nom si tu l'as écrit.</p>
      <input type="file" accept="image/*" capture="environment" multiple id="copie-photo">
      <div id="preview" class="thumb-row"></div>
      <div class="actions">
        <button id="analyze-btn" disabled>Corriger ma copie</button>
        <button id="cancel-btn" class="secondary">Retour au sujet</button>
      </div>
      <p id="copie-info" class="subtitle" role="status"></p>
      <p id="capture-error" class="error"></p>
    </div>`;
  const bouton = document.getElementById('analyze-btn'), erreur = document.getElementById('capture-error'), info = document.getElementById('copie-info');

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
  document.getElementById('cancel-btn').addEventListener('click', () => { revokePreviewUrls(urls); renderSujet(devoir); });
  bouton.addEventListener('click', async () => {
    erreur.textContent = '';
    bouton.disabled = true;
    bouton.textContent = 'Correction...';
    info.textContent = 'Je lis ta copie question par question. Garde l\'écran allumé.';
    setCaptureControlsDisabled('copie-photo', true);
    try {
      const images = await Promise.all(fichiers.map(f => resizeImageToBase64(f)));
      const reponse = await callClaudeJSON(state.accessCode, [
        { type: 'text', text: `Voici la copie de l'élève (${images.length} page${images.length > 1 ? 's' : ''}, dans l'ordre).` },
        ...images.map(img => imageContentBlock(img.base64, img.mediaType))
      ], { system: correctionDevoirPrompt(state.profile.niveau, devoir), maxTokens: 6000, tache: 'devoir' });
      const correction = validerCorrection(reponse, devoir.exercices);
      if (!correction) throw new Error('la correction est incomplète, réessaie');
      if (!bouton.isConnected) return; // copie abandonnée pendant la correction
      revokePreviewUrls(urls);
      // Une réponse illisible laisse la note provisoire : rien n'est enregistré tant que l'élève n'a pas choisi
      if (correction.questions.every(q => q.lisible)) enregistrerCorrection(devoir, correction);
      renderCorrectionDevoir(devoir, correction);
    } catch (err) {
      erreur.textContent = `Erreur de correction : ${err instanceof SyntaxError ? "réponse de l'IA illisible, réessaie" : err.message}`;
      info.textContent = '';
      bouton.disabled = false;
      bouton.textContent = 'Corriger ma copie';
      if (bouton.isConnected) setCaptureControlsDisabled('copie-photo', false);
    }
  });
}

// Enregistre la correction (une seule fois) et partage les réponses avec l'espace parent.
function enregistrerCorrection(devoir, correction) {
  if (devoir.correction) return;
  devoir.correction = correction;
  state.attempts.push(...tentativesDevoir(devoir, correction, new Date().toISOString()));
  enregistrerEtPartager();
}

function renderCorrectionDevoir(devoir, correction = devoir.correction) {
  const provisoire = !devoir.correction;
  app.innerHTML = `
    <div class="card card-wide">
      ${correctionDevoirHtml(devoir, correction)}
      <div class="actions">
        ${provisoire ? '<button id="copie-reprendre">📷 Reprendre ma copie en photo</button><button id="copie-garder" class="secondary">Garder cette note</button>' : '<button id="devoir-autre">📝 Nouveau devoir blanc</button>'}
        <button id="devoir-retour" class="secondary">Mes devoirs</button>
      </div>
    </div>`;
  window.scrollTo(0, 0);
  document.getElementById('copie-reprendre')?.addEventListener('click', () => renderCopie(devoir));
  document.getElementById('copie-garder')?.addEventListener('click', () => { enregistrerCorrection(devoir, correction); renderCorrectionDevoir(devoir); });
  document.getElementById('devoir-autre')?.addEventListener('click', renderNouveauDevoir);
  document.getElementById('devoir-retour').addEventListener('click', renderDevoirs);
}
