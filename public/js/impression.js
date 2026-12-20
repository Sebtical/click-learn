// Impression d'un devoir blanc : le sujet est mis en page en A4, dessiné en noir et blanc, puis assemblé
// en PDF. Le téléphone ouvre son menu de partage, qui propose « Imprimer » (window.print n'est pas fiable
// dans une appli ajoutée à l'écran d'accueil). Les pages peuvent aussi partir en images, pour les applis
// d'imprimante qui n'acceptent pas les PDF dans ce menu (Phomemo). Aucun texte n'est inséré en HTML ici : il est dessiné.

// ── Réglages ──
const FEUILLE = { largeur: 794, hauteur: 1123, marge: 60 }; // A4 à 96 points par pouce
const FEUILLE_NETTETE = 2;             // images deux fois plus grandes, pour une impression nette
const FEUILLE_POLICE = 'Arial, Helvetica, sans-serif';
const FEUILLE_INTERLIGNE = 1.45;
const FEUILLE_PIED = 30;               // place gardée en bas pour le numéro de page
const FIGURE_IMPRIMEE_MAX = { largeur: 420, hauteur: 250 };
// Une image n'hérite pas de la feuille de style de l'appli : styles des figures, en noir sur blanc
const STYLE_FIGURE_IMPRIMEE = `.fig-shape{fill:#fff;stroke:#000;stroke-width:2}.fig-text{fill:#000;font:700 13px ${FEUILLE_POLICE}}`
  + '.fig-mark{stroke:#000;stroke-width:1.3;fill:none}.fig-axis{stroke:#000;stroke-width:1.8}.fig-point{fill:#000}.fig-grille{stroke:#bbb;stroke-width:1;fill:none}';

// ── Mise en page (fonctions pures, testées) ──

// Coupe un texte en lignes qui tiennent dans la largeur ; mesurer(texte) donne la largeur d'un texte.
function lignesImprimees(texte, largeur, mesurer) {
  const lignes = [];
  let ligne = '';
  // Espace insécable avant « ? », « : », « cm »… : le signe ne se retrouve pas seul à la ligne
  for (let mot of String(texte).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split(/[ \t]+/).filter(Boolean)) {
    if (ligne && mesurer(`${ligne} ${mot}`) <= largeur) { ligne += ` ${mot}`; continue; }
    if (ligne) lignes.push(ligne);
    // Mot plus long que la ligne : coupé, sinon il sortirait de la feuille
    while (mesurer(mot) > largeur && mot.length > 1) {
      let n = mot.length - 1;
      while (n > 1 && mesurer(mot.slice(0, n)) > largeur) n--;
      lignes.push(mot.slice(0, n));
      mot = mot.slice(n);
    }
    ligne = mot;
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

// Paragraphes d'un texte de l'IA, sans ses marques de mise en forme (mêmes marques que texteRicheHtml).
function paragraphesImprimes(texte) {
  return String(texte ?? '').split('\n').map(l => l.trim()).filter(Boolean)
    .map(l => l.replace(/^#{1,6}\s+/, '').replace(/^[-•*]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '$1'));
}

// Taille d'une figure sur la feuille, d'après son viewBox, sans dépasser la place prévue.
function tailleFigureImprimee(svg) {
  const [, l, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  const echelle = Math.min(1.25, FIGURE_IMPRIMEE_MAX.largeur / l, FIGURE_IMPRIMEE_MAX.hauteur / h);
  return { largeur: l * echelle, hauteur: h * echelle };
}

// Contenu du sujet dans l'ordre : titres, textes, figures et questions. Le corrigé n'y figure jamais.
function blocsSujet(devoir) {
  const blocs = [
    { texte: devoir.titre, taille: 22, gras: true, apres: 4 },
    { texte: `Mathématiques – Durée : ${devoir.duree} minutes – Calculatrice non autorisée`, taille: 14, apres: 10 },
    { texte: 'Réponds sur ta copie, sans ton cours. Écris le numéro de chaque exercice et de chaque question, montre tes calculs et termine par une phrase.'
      + (devoir.exercices.some(ex => ex.figure) ? ' Les figures ne sont pas forcément en vraie grandeur : fie-toi aux mesures écrites.' : ''), taille: 14, apres: 8 }
  ];
  devoir.exercices.forEach((ex, i) => {
    blocs.push({ texte: `Exercice ${i + 1}${ex.titre ? ` : ${ex.titre}` : ''} ${textePoints(totalDevoir([ex]))}`, taille: 17, gras: true, avant: 16, apres: 6, solidaire: true });
    for (const p of paragraphesImprimes(ex.enonce)) blocs.push({ texte: p, taille: 16, apres: 6 });
    const svg = ex.figure && figureGeometrie(ex.figure);
    if (svg) blocs.push({ svg, ...tailleFigureImprimee(svg), avant: 4, apres: 8 });
    ex.questions.forEach((q, j) => paragraphesImprimes(`${q.texte} ${textePoints(q.points)}`).forEach((p, k) =>
      blocs.push({ texte: p, taille: 16, retrait: 30, numero: k === 0 ? `${j + 1}.` : null, apres: 8 })));
  });
  return blocs;
}

// Répartit le sujet sur des pages A4 : chaque page est une liste de textes et de figures placés.
// mesurer(texte, taille, gras) donne la largeur d'un texte. Un titre d'exercice n'est jamais seul en bas de page.
function mettreEnPage(devoir, mesurer) {
  const { largeur, hauteur, marge } = FEUILLE, bas = hauteur - marge - FEUILLE_PIED;
  // Ligne d'en-tête à remplir à la main, sur la première page seulement
  const pages = [[
    { texte: 'Prénom : ..............................', x: marge, y: marge + 12, taille: 14 },
    { texte: 'Date : ....................', x: 360, y: marge + 12, taille: 14 },
    { texte: 'Note :          / 20', x: 585, y: marge + 12, taille: 14 }
  ]];
  let y = marge + 44;
  const pageSuivante = () => { pages.push([]); y = marge; };

  // Lignes et hauteur de chaque bloc
  const blocs = blocsSujet(devoir).map(b => {
    if (b.svg) return b;
    const lignes = lignesImprimees(b.texte, largeur - 2 * marge - (b.retrait || 0), t => mesurer(t, b.taille, Boolean(b.gras)));
    return { ...b, lignes, hauteur: lignes.length * b.taille * FEUILLE_INTERLIGNE };
  });

  blocs.forEach((b, i) => {
    const suivant = b.solidaire && blocs[i + 1] ? blocs[i + 1].hauteur + (b.apres || 0) : 0;
    const besoin = (b.avant || 0) + b.hauteur + suivant;
    if (y > marge && y + besoin > bas && besoin <= bas - marge) pageSuivante();
    else if (y > marge) y += b.avant || 0;
    if (b.svg) {
      pages.at(-1).push({ svg: b.svg, x: (largeur - b.largeur) / 2, y, largeur: b.largeur, hauteur: b.hauteur });
      y += b.hauteur;
    } else {
      // Un paragraphe plus long que la page continue sur la suivante
      b.lignes.forEach((texte, k) => {
        const pas = b.taille * FEUILLE_INTERLIGNE;
        if (y + pas > bas) pageSuivante();
        if (k === 0 && b.numero) pages.at(-1).push({ texte: b.numero, x: marge + 4, y: y + b.taille, taille: b.taille, gras: true });
        pages.at(-1).push({ texte, x: marge + (b.retrait || 0), y: y + b.taille, taille: b.taille, gras: Boolean(b.gras) });
        y += pas;
      });
    }
    y += b.apres || 0;
  });

  pages.forEach((page, i) => page.push({ texte: `Devoir blanc – page ${i + 1} / ${pages.length}`, x: marge, y: hauteur - marge + 10, taille: 11 }));
  return pages;
}

// Assemble des images JPEG (une par page) en un fichier PDF A4 ; renvoie ses octets.
// Format minimal : catalogue, liste des pages, puis pour chaque page sa description, son contenu et son image.
function pdfDepuisImages(images) {
  const octets = texte => Uint8Array.from(texte, c => c.charCodeAt(0)); // texte technique, sans accent
  const morceaux = [], positions = [];
  let taille = 0;
  const ecrire = m => { const o = typeof m === 'string' ? octets(m) : m; morceaux.push(o); taille += o.length; };
  const objet = (...contenu) => { positions.push(taille); ecrire(`${positions.length} 0 obj\n`); contenu.forEach(ecrire); ecrire('\nendobj\n'); };

  ecrire('%PDF-1.4\n');
  objet('<< /Type /Catalog /Pages 2 0 R >>');
  objet(`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  images.forEach(({ jpeg, largeur, hauteur }, i) => {
    const n = 3 + i * 3, dessin = 'q 595.28 0 0 841.89 0 0 cm /Im Do Q'; // image étirée sur toute la page A4
    objet(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    objet(`<< /Length ${dessin.length} >>\nstream\n${dessin}\nendstream`);
    objet(`<< /Type /XObject /Subtype /Image /Width ${largeur} /Height ${hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
  });
  // Table des positions (chaque entrée fait exactement 20 octets), exigée par le format
  const debutTable = taille;
  ecrire(`xref\n0 ${positions.length + 1}\n0000000000 65535 f \n${positions.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`);
  ecrire(`trailer\n<< /Size ${positions.length + 1} /Root 1 0 R >>\nstartxref\n${debutTable}\n%%EOF\n`);

  const pdf = new Uint8Array(taille);
  let position = 0;
  for (const m of morceaux) { pdf.set(m, position); position += m.length; }
  return pdf;
}

// ── Dessin et partage (navigateur) ──

// Charge une figure comme image, avec ses styles d'impression et sa taille exacte.
function imageFigure({ svg, largeur, hauteur }) {
  const autonome = svg.replace(/^<svg [^>]*?viewBox="([^"]+)"[^>]*>/, (_, cadre) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cadre}" width="${largeur * FEUILLE_NETTETE}" height="${hauteur * FEUILLE_NETTETE}"><style>${STYLE_FIGURE_IMPRIMEE}</style>`);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('figure impossible à dessiner'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(autonome);
  });
}

// Dessine le sujet page par page ; renvoie une image JPEG par page ({ blob, largeur, hauteur }).
async function dessinerPagesDevoir(devoir) {
  const canvas = document.createElement('canvas');
  canvas.width = FEUILLE.largeur * FEUILLE_NETTETE;
  canvas.height = FEUILLE.hauteur * FEUILLE_NETTETE;
  const ctx = canvas.getContext('2d');
  ctx.scale(FEUILLE_NETTETE, FEUILLE_NETTETE);
  const police = (taille, gras) => { ctx.font = `${gras ? 700 : 400} ${taille}px ${FEUILLE_POLICE}`; };
  const pages = mettreEnPage(devoir, (texte, taille, gras) => { police(taille, gras); return ctx.measureText(texte).width; });

  const images = [];
  for (const page of pages) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, FEUILLE.largeur, FEUILLE.hauteur);
    ctx.fillStyle = '#000';
    for (const e of page) {
      if (e.svg) { ctx.drawImage(await imageFigure(e), e.x, e.y, e.largeur, e.hauteur); continue; }
      police(e.taille, e.gras);
      ctx.fillText(e.texte, e.x, e.y);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('page impossible à dessiner');
    images.push({ blob, largeur: canvas.width, hauteur: canvas.height });
  }
  return images;
}

// Prépare les fichiers à partager : le PDF du sujet, et une image par page.
async function preparerFichiersDevoir(devoir) {
  const nom = `devoir-blanc-${nomSimple(devoir.titre) || 'maths'}`;
  const pages = await dessinerPagesDevoir(devoir);
  const pourPdf = await Promise.all(pages.map(async p => ({ ...p, jpeg: new Uint8Array(await p.blob.arrayBuffer()) })));
  return {
    pdf: new File([pdfDepuisImages(pourPdf)], `${nom}.pdf`, { type: 'application/pdf' }),
    images: pages.map((p, i) => new File([p.blob], `${nom}-page-${i + 1}.jpg`, { type: 'image/jpeg' }))
  };
}

// Boutons d'envoi en images : tout le sujet, puis chaque page, car une appli peut n'accepter qu'une image à la fois.
function boutonsImagesHtml(nbPages) {
  const pages = nbPages > 1 ? Array.from({ length: nbPages }, (_, i) => `<button class="secondary" data-page="${i}">Page ${i + 1}</button>`).join('') : '';
  return `<button class="secondary" data-page="toutes">🖼️ Envoyer en images</button>${pages}`;
}

// Branche « Imprimer le sujet » et l'envoi en images : les fichiers sont préparés dès l'affichage, car
// l'iPhone n'ouvre le menu de partage que juste après un toucher.
function brancherImpression(devoir) {
  const bouton = document.getElementById('devoir-imprimer'), info = document.getElementById('devoir-imprimer-info');
  const zoneImages = document.getElementById('devoir-images'), aide = info.textContent;
  const envoyer = async (fichiers, titre) => {
    try {
      const mode = await partagerFichiers(fichiers, titre);
      info.textContent = mode === 'telechargement' ? 'Sujet téléchargé : ouvre le fichier pour l\'imprimer.' : aide;
    } catch (err) {
      if (err.name !== 'AbortError') info.textContent = `Impression impossible : ${err.message}`; // AbortError : partage annulé
    }
  };

  preparerFichiersDevoir(devoir).then(({ pdf, images }) => {
    bouton.disabled = false;
    bouton.addEventListener('click', () => envoyer([pdf], devoir.titre));
    // Images envoyées sans titre : un texte joint pourrait écarter les applis qui ne prennent que des photos
    zoneImages.innerHTML = boutonsImagesHtml(images.length);
    zoneImages.querySelectorAll('button').forEach(b => b.addEventListener('click', () =>
      envoyer(b.dataset.page === 'toutes' ? images : [images[Number(b.dataset.page)]])));
  }).catch(err => { info.textContent = `Impression impossible : ${err.message}`; });
}
