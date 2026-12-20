// Figures de géométrie décrites par des mesures et dessinées par l'appli (SVG).
// L'IA ne fournit jamais de dessin : elle donne un type et des nombres, contrôlés ici. Une figure
// impossible (triangle qui ne ferme pas, angle droit faux…) est refusée : elle donne null.
// Aucun texte libre de l'IA n'entre dans le SVG : seulement des nombres, des noms de points et des unités connues.

// ── Réglages ──
const UNITES_FIGURE = ['mm', 'cm', 'dm', 'm', 'km'];
const FIGURE_LARGEUR = 240, FIGURE_HAUTEUR = 150, FIGURE_MARGE = 38; // zone de dessin et marge des étiquettes

// ── Contrôle des valeurs ──

// Nombre fini compris entre min et max.
function mesureValide(v, min = 0.1, max = 10000) {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

// n noms de points distincts (une majuscule, « ' » possible) ; les noms par défaut si absents, null si incorrects.
function nomsPoints(noms, defaut) {
  if (noms === undefined || noms === null) return defaut;
  const valides = Array.isArray(noms) && noms.length === defaut.length
    && noms.every(n => typeof n === 'string' && /^[A-Z]'?$/.test(n)) && new Set(noms).size === noms.length;
  return valides ? noms : null;
}

// Liste de textes (vide si absente).
function listeFigure(valeur) {
  return Array.isArray(valeur) ? valeur.filter(v => typeof v === 'string') : [];
}

// ── Outils de dessin ──

// Place des points (repère mathématique, y vers le haut) dans le cadre ; renvoie les points à l'écran et la taille.
function cadrerPoints(points) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const minX = Math.min(...xs), maxY = Math.max(...ys);
  const largeur = Math.max(...xs) - minX, hauteur = maxY - Math.min(...ys);
  const echelle = Math.min(FIGURE_LARGEUR / largeur, FIGURE_HAUTEUR / hauteur);
  return {
    pts: points.map(p => ({ x: FIGURE_MARGE + (p.x - minX) * echelle, y: FIGURE_MARGE + (maxY - p.y) * echelle })),
    L: largeur * echelle + 2 * FIGURE_MARGE, H: hauteur * echelle + 2 * FIGURE_MARGE
  };
}

// Arrondit une coordonnée au dixième, pour un SVG plus court.
const arrondiFig = v => Math.round(v * 10) / 10;

// Enveloppe SVG d'une figure, avec sa description pour les lecteurs d'écran.
function svgFigure(L, H, description, contenu) {
  return `<svg viewBox="0 0 ${arrondiFig(L)} ${arrondiFig(H)}" width="100%" style="max-width:${Math.round(Math.max(L, 260))}px" role="img" aria-label="Figure : ${description}">${contenu}</svg>`;
}

// Texte centré sur un point.
function texteFigure(x, y, texte) {
  return `<text class="fig-text" x="${arrondiFig(x)}" y="${arrondiFig(y + 4.5)}" text-anchor="middle">${texte}</text>`;
}

// Segment entre deux points.
function ligneFigure(a, b, classe = 'fig-axis', extra = '') {
  return `<line class="${classe}" x1="${arrondiFig(a.x)}" y1="${arrondiFig(a.y)}" x2="${arrondiFig(b.x)}" y2="${arrondiFig(b.y)}"${extra}/>`;
}

// Point marqué par un petit disque.
function pointFigure(p) {
  return `<circle class="fig-point" cx="${arrondiFig(p.x)}" cy="${arrondiFig(p.y)}" r="3.5"/>`;
}

// Polygone fermé passant par les points.
function polygoneFigure(pts, extra = '') {
  return `<polygon class="fig-shape"${extra} points="${pts.map(p => `${arrondiFig(p.x)},${arrondiFig(p.y)}`).join(' ')}"/>`;
}

// Centre (moyenne) d'une liste de points.
function centreDe(pts) {
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}

// Point à la distance d de p, dans la direction opposée à « depuis ».
function ecarter(p, depuis, d) {
  const n = Math.hypot(p.x - depuis.x, p.y - depuis.y) || 1;
  return { x: p.x + (p.x - depuis.x) / n * d, y: p.y + (p.y - depuis.y) / n * d };
}

// Noms des sommets, à l'extérieur de la figure.
function nomsSommets(pts, noms) {
  const c = centreDe(pts);
  return pts.map((p, i) => { const e = ecarter(p, c, 15); return texteFigure(e.x, e.y, noms[i]); }).join('');
}

// Étiquette au milieu du côté [ab], perpendiculaire au côté et du côté opposé à « interieur ».
function etiquetteCote(a, b, interieur, texte) {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let nx = -(b.y - a.y) / n, ny = (b.x - a.x) / n;
  if ((interieur.x - m.x) * nx + (interieur.y - m.y) * ny > 0) { nx = -nx; ny = -ny; }
  const d = 12 + Math.abs(nx) * texte.length * 2.6; // un texte long demande plus de place à côté d'un côté vertical
  return texteFigure(m.x + nx * d, m.y + ny * d, texte);
}

// Petit trait de codage au milieu de [ab] (côtés égaux).
function codageCote(a, b) {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / n * 6, ny = (b.x - a.x) / n * 6;
  return ligneFigure({ x: m.x - nx, y: m.y - ny }, { x: m.x + nx, y: m.y + ny }, 'fig-mark');
}

// Arc (ou carré si droit) de l'angle de sommet s entre les points a et b, avec son étiquette éventuelle.
function marqueAngle(s, a, b, texte, droit = false) {
  const u = ecarter(s, a, -1), v = ecarter(s, b, -1); // pas d'un pixel vers a et vers b
  const du = { x: u.x - s.x, y: u.y - s.y }, dv = { x: v.x - s.x, y: v.y - s.y };
  if (droit) {
    const r = 12;
    return `<path class="fig-mark" d="M${arrondiFig(s.x + du.x * r)} ${arrondiFig(s.y + du.y * r)} L${arrondiFig(s.x + (du.x + dv.x) * r)} ${arrondiFig(s.y + (du.y + dv.y) * r)} L${arrondiFig(s.x + dv.x * r)} ${arrondiFig(s.y + dv.y * r)}"/>`;
  }
  const r = 18, sens = du.x * dv.y - du.y * dv.x > 0 ? 1 : 0;
  const angle = Math.acos(Math.max(-1, Math.min(1, du.x * dv.x + du.y * dv.y)));
  const bis = { x: du.x + dv.x, y: du.y + dv.y }, n = Math.hypot(bis.x, bis.y) || 1;
  const d = Math.min(70, Math.max(32, 14 / Math.sin(angle / 2))); // angle fermé : étiquette plus loin du sommet
  return `<path class="fig-mark" d="M${arrondiFig(s.x + du.x * r)} ${arrondiFig(s.y + du.y * r)} A${r} ${r} 0 0 ${sens} ${arrondiFig(s.x + dv.x * r)} ${arrondiFig(s.y + dv.y * r)}"/>`
    + (texte ? texteFigure(s.x + bis.x / n * d, s.y + bis.y / n * d, texte) : '');
}

// ── Dessin de chaque type ──
// Chaque fonction reçoit la description et l'unité ; elle renvoie le SVG, ou null si les mesures sont impossibles.

const DESSINS_FIGURE = {
  // Triangle donné par ses 3 côtés (AB, BC, CA) ou par ses 3 angles (A, B, C).
  triangle(f, unite) {
    const noms = nomsPoints(f.noms, ['A', 'B', 'C']);
    if (!noms) return null;
    const parAngles = Array.isArray(f.angles);
    let AB, BC, CA;
    if (parAngles) {
      if (f.angles.length !== 3 || !f.angles.every(a => mesureValide(a, 10, 160)) || Math.abs(f.angles.reduce((s, a) => s + a, 0) - 180) > 1e-9) return null;
      const [a, b, c] = f.angles.map(x => Math.sin(x * Math.PI / 180));
      [AB, BC, CA] = [c, a, b];
    } else {
      if (!Array.isArray(f.cotes) || f.cotes.length !== 3 || !f.cotes.every(c => mesureValide(c))) return null;
      [AB, BC, CA] = f.cotes;
      const grand = Math.max(AB, BC, CA);
      if (AB + BC + CA - grand <= grand * 1.02) return null; // plat ou impossible
    }
    const cx = (AB * AB + CA * CA - BC * BC) / (2 * AB);
    const { pts, L, H } = cadrerPoints([{ x: 0, y: 0 }, { x: AB, y: 0 }, { x: cx, y: Math.sqrt(Math.max(0, CA * CA - cx * cx)) }]);
    const centre = centreDe(pts), longueurs = [AB, BC, CA];
    const indiceCote = nom => [0, 1, 2].findIndex(i => { const j = (i + 1) % 3; return nom === noms[i] + noms[j] || nom === noms[j] + noms[i]; });

    // Étiquettes demandées : longueurs si le triangle est donné par ses côtés, mesures s'il l'est par ses angles
    // La mesure cherchée n'est jamais écrite, même si la description la demande aussi dans « affiche »
    const memeElement = nom => nom === f.inconnue || (indiceCote(nom) >= 0 && indiceCote(nom) === indiceCote(f.inconnue));
    let contenu = polygoneFigure(pts) + nomsSommets(pts, noms);
    for (const [liste, inconnu] of [[listeFigure(f.affiche).filter(nom => !memeElement(nom)), false], [listeFigure([f.inconnue]), true]]) {
      for (const nom of liste) {
        const s = noms.indexOf(nom), c = indiceCote(nom);
        if (s >= 0 && parAngles) contenu += marqueAngle(pts[s], pts[(s + 1) % 3], pts[(s + 2) % 3], inconnu ? '?' : `${fmtNum(f.angles[s])}°`);
        else if (c >= 0 && !parAngles) contenu += etiquetteCote(pts[c], pts[(c + 1) % 3], centre, inconnu ? '?' : `${fmtNum(longueurs[c])} ${unite}`);
        else return null;
      }
    }
    // Codages : refusés s'ils ne sont pas vrais
    const egaux = listeFigure(f.cotesEgaux).map(indiceCote);
    if (egaux.some(i => i < 0 || Math.abs(longueurs[i] - longueurs[egaux[0]]) > 1e-6 * longueurs[i])) return null;
    contenu += egaux.map(i => codageCote(pts[i], pts[(i + 1) % 3])).join('');
    if (f.angleDroit) {
      const s = noms.indexOf(f.angleDroit);
      if (s < 0) return null;
      const c1 = longueurs[s], c2 = longueurs[(s + 2) % 3], hyp = longueurs[(s + 1) % 3];
      if (Math.abs(c1 * c1 + c2 * c2 - hyp * hyp) > 0.01 * hyp * hyp) return null; // 1 % : longueurs arrondies acceptées (5 ; 5 ; 7,07)
      contenu += marqueAngle(pts[s], pts[(s + 1) % 3], pts[(s + 2) % 3], '', true);
    }
    return svgFigure(L, H, `triangle ${noms.join('')}`, contenu);
  },

  // Triangle avec une hauteur tracée : base, hauteur, et distance du pied au premier sommet de la base.
  'triangle-hauteur'(f, unite) {
    const noms = nomsPoints(f.noms, ['A', 'B', 'C', 'H']);
    if (!noms || !mesureValide(f.base) || !mesureValide(f.hauteur)) return null;
    const pied = f.pied ?? f.base * 0.35;
    if (!mesureValide(pied, f.base * 0.1, f.base * 0.9) || f.base / f.hauteur > 8 || f.hauteur / f.base > 8) return null;
    const { pts, L, H } = cadrerPoints([{ x: 0, y: 0 }, { x: f.base, y: 0 }, { x: pied, y: f.hauteur }, { x: pied, y: 0 }]);
    const [a, b, c, h] = pts;
    return svgFigure(L, H + 14, `triangle ${noms.slice(0, 3).join('')} et sa hauteur`,
      polygoneFigure([a, b, c]) + nomsSommets([a, b, c], noms)
      + ligneFigure(c, h, 'fig-mark', ' stroke-dasharray="5 4"') + marqueAngle(h, c, b, '', true)
      + texteFigure(h.x, h.y + 14, noms[3])
      + texteFigure((a.x + b.x) / 2, a.y + 32, `${noms[0]}${noms[1]} = ${fmtNum(f.base)} ${unite}`)
      + texteFigure(h.x + 12 + `${fmtNum(f.hauteur)} ${unite}`.length * 3.2, (c.y + h.y) / 2 + 12, `${fmtNum(f.hauteur)} ${unite}`));
  },

  // Rectangle avec sa longueur, sa largeur et ses quatre angles droits.
  rectangle(f, unite) {
    const noms = nomsPoints(f.noms, ['A', 'B', 'C', 'D']);
    if (!noms || !mesureValide(f.longueur) || !mesureValide(f.largeur) || Math.max(f.longueur / f.largeur, f.largeur / f.longueur) > 10) return null;
    const { pts, L, H } = cadrerPoints([{ x: 0, y: 0 }, { x: f.longueur, y: 0 }, { x: f.longueur, y: f.largeur }, { x: 0, y: f.largeur }]);
    const c = centreDe(pts);
    return svgFigure(L + 20, H, `rectangle ${noms.join('')}`, polygoneFigure(pts) + nomsSommets(pts, noms)
      + pts.map((p, i) => marqueAngle(p, pts[(i + 1) % 4], pts[(i + 3) % 4], '', true)).join('')
      + etiquetteCote(pts[0], pts[1], c, `${fmtNum(f.longueur)} ${unite}`) + etiquetteCote(pts[1], pts[2], c, `${fmtNum(f.largeur)} ${unite}`));
  },

  // Parallélogramme : base et côté ; la hauteur OU l'angle en A fixe son inclinaison.
  parallelogramme(f, unite) {
    const noms = nomsPoints(f.noms, ['A', 'B', 'C', 'D']);
    const aHauteur = f.hauteur !== undefined && f.hauteur !== null, aAngle = f.angle !== undefined && f.angle !== null;
    if (!noms || !mesureValide(f.base) || !mesureValide(f.cote) || Math.max(f.base / f.cote, f.cote / f.base) > 8 || (aHauteur && aAngle)) return null;
    if (aHauteur && !(mesureValide(f.hauteur) && f.hauteur < f.cote && f.hauteur > f.cote * 0.3)) return null;
    if (aAngle && !mesureValide(f.angle, 25, 155)) return null;
    const angle = aHauteur ? Math.asin(f.hauteur / f.cote) : (aAngle ? f.angle : 62) * Math.PI / 180;
    const dx = f.cote * Math.cos(angle), dy = f.cote * Math.sin(angle);
    if (aHauteur && dx > f.base * 0.95) return null; // pied de la hauteur hors de la base
    const { pts, L, H } = cadrerPoints([{ x: 0, y: 0 }, { x: f.base, y: 0 }, { x: f.base + dx, y: dy }, { x: dx, y: dy }]);
    const [a, b, , d] = pts, c = centreDe(pts), affiche = listeFigure(f.affiche);
    if (affiche.some(x => !['base', 'cote', 'hauteur', 'angle'].includes(x)) || (affiche.includes('hauteur') && !aHauteur) || (affiche.includes('angle') && !aAngle)) return null;
    let contenu = polygoneFigure(pts) + nomsSommets(pts, noms);
    if (f.centre === true) contenu += ligneFigure(a, pts[2], 'fig-mark') + ligneFigure(b, d, 'fig-mark') + pointFigure(c) + texteFigure(c.x, c.y - 14, noms.includes('O') ? 'I' : 'O');
    if (affiche.includes('base')) contenu += etiquetteCote(a, b, c, `${fmtNum(f.base)} ${unite}`);
    if (affiche.includes('cote')) contenu += etiquetteCote(a, d, c, `${fmtNum(f.cote)} ${unite}`);
    if (affiche.includes('angle')) contenu += marqueAngle(a, b, d, `${fmtNum(f.angle)}°`);
    if (affiche.includes('hauteur')) {
      const pied = { x: d.x, y: a.y }, texte = `${fmtNum(f.hauteur)} ${unite}`;
      contenu += ligneFigure(d, pied, 'fig-mark', ' stroke-dasharray="5 4"') + marqueAngle(pied, d, b, '', true) + texteFigure(d.x + 10 + texte.length * 3.2, (d.y + pied.y) / 2, texte);
    }
    return svgFigure(L, H, `parallélogramme ${noms.join('')}`, contenu);
  },

  // Cercle de centre O, avec son rayon ou son diamètre.
  cercle(f, unite) {
    if (!mesureValide(f.rayon) || !['rayon', 'diametre'].includes(f.affiche ?? 'rayon')) return null;
    const o = { x: 100, y: 90 }, r = 72, diametre = f.affiche === 'diametre';
    const a = { x: diametre ? o.x - r : o.x, y: o.y }, b = { x: o.x + r, y: o.y };
    return svgFigure(200, 180, 'cercle de centre O', `<circle class="fig-shape" cx="${o.x}" cy="${o.y}" r="${r}"/>` + ligneFigure(a, b) + pointFigure(o)
      + texteFigure(o.x, o.y + 17, 'O') + texteFigure(diametre ? o.x : o.x + r / 2, o.y - 14, `${fmtNum(diametre ? 2 * f.rayon : f.rayon)} ${unite}`));
  },

  // Deux droites parallèles coupées par une sécante : un angle donné, un angle cherché (« ? »).
  paralleles(f) {
    if (!mesureValide(f.angle, 35, 145)) return null;
    const t = f.angle * Math.PI / 180, y1 = 60, y2 = 145, bx = 150 - 42.5 / Math.tan(t), ax = 150 + 42.5 / Math.tan(t);
    const B = { x: bx, y: y2 }, A = { x: ax, y: y1 }, u = { x: Math.cos(t), y: -Math.sin(t) };
    const versions = { // sommet et les deux directions qui bornent l'angle cherché
      'alternes-internes': [A, { x: -1, y: 0 }, { x: -u.x, y: -u.y }],
      correspondants: [A, { x: 1, y: 0 }, u],
      opposes: [B, { x: -1, y: 0 }, { x: -u.x, y: -u.y }],
      supplementaires: [B, { x: -1, y: 0 }, u]
    };
    const cherche = Object.hasOwn(versions, f.cherche) ? versions[f.cherche] : null;
    if (!cherche) return null;
    const vers = (s, d) => ({ x: s.x + d.x * 50, y: s.y + d.y * 50 });
    const bout = (s, k) => ({ x: s.x + u.x * k, y: s.y + u.y * k });
    const [s, d1, d2] = cherche;
    return svgFigure(300, 205, 'deux droites parallèles coupées par une sécante',
      ligneFigure({ x: 15, y: y1 }, { x: 260, y: y1 }) + ligneFigure({ x: 15, y: y2 }, { x: 260, y: y2 }) + ligneFigure(bout(B, -55), bout(A, 50))
      + texteFigure(280, y1, '(d₁)') + texteFigure(280, y2, '(d₂)')
      + marqueAngle(B, vers(B, { x: 1, y: 0 }), vers(B, u), `${fmtNum(f.angle)}°`) + marqueAngle(s, vers(s, d1), vers(s, d2), '?'));
  },

  // Pavé droit en perspective (dessin de figures-maths.js).
  pave(f, unite) {
    const { longueur: a, largeur: b, hauteur: h } = f;
    if (![a, b, h].every(v => mesureValide(v)) || Math.max(a, b, h) / Math.min(a, b, h) > 10) return null;
    return paveSVG(a, b, h, unite);
  },

  // Cylindre avec son rayon et sa hauteur.
  cylindre(f, unite) {
    if (!mesureValide(f.rayon) || !mesureValide(f.hauteur)) return null;
    const rx = 58, ry = 16, x = 90, haut = 34, h = Math.min(130, Math.max(45, f.hauteur / f.rayon * 58)), bas = haut + h;
    return svgFigure(240, bas + 34, 'cylindre', `<path class="fig-shape" d="M${x - rx} ${haut} V${arrondiFig(bas)} A${rx} ${ry} 0 0 0 ${x + rx} ${arrondiFig(bas)} V${haut}"/><ellipse class="fig-shape" cx="${x}" cy="${haut}" rx="${rx}" ry="${ry}"/>`
      + ligneFigure({ x, y: haut }, { x: x + rx, y: haut }) + pointFigure({ x, y: haut }) + texteFigure(x + rx / 2, haut - 24, `${fmtNum(f.rayon)} ${unite}`)
      + texteFigure(x + rx + 34, haut + h / 2, `${fmtNum(f.hauteur)} ${unite}`));
  },

  // Quadrillage : points à coordonnées entières, polygone et segments (symétries, aires, figures composées).
  quadrillage(f, unite) {
    const { largeur: L, hauteur: H } = f;
    if (![L, H].every(v => Number.isInteger(v) && v >= 4 && v <= 16) || !Array.isArray(f.points) || !f.points.length || f.points.length > 12) return null;
    // Cadre assez large pour la légende, même sur un quadrillage étroit
    const pas = 18, marge = 14, cadre = Math.max(L * pas + 2 * marge, 200), gauche = (cadre - L * pas) / 2, places = new Map();
    for (const p of f.points) {
      if (!p || !/^[A-Z]'?$/.test(String(p.nom)) || places.has(p.nom) || ![p.x, p.y].every(Number.isInteger) || p.x < 0 || p.x > L || p.y < 0 || p.y > H) return null;
      places.set(p.nom, { x: gauche + p.x * pas, y: marge + (H - p.y) * pas });
    }
    const polygone = listeFigure(f.polygone), segments = Array.isArray(f.segments) ? f.segments : [];
    if (polygone.length && (polygone.length < 3 || polygone.some(n => !places.has(n)))) return null;
    if (segments.some(s => !Array.isArray(s) || s.length !== 2 || s.some(n => !places.has(n)))) return null;
    const grille = [];
    for (let i = 0; i <= L; i++) grille.push(`M${gauche + i * pas} ${marge}v${H * pas}`);
    for (let i = 0; i <= H; i++) grille.push(`M${gauche} ${marge + i * pas}h${L * pas}`);
    const centre = centreDe([...places.values()]);
    return svgFigure(cadre, H * pas + 2 * marge + 30, 'figure sur quadrillage', `<path class="fig-grille" d="${grille.join('')}"/>`
      + (polygone.length ? polygoneFigure(polygone.map(n => places.get(n)), ' style="fill:none"') : '') + segments.map(([a, b]) => ligneFigure(places.get(a), places.get(b))).join('')
      + [...places].map(([nom, p]) => { const e = ecarter(p, p.x === centre.x && p.y === centre.y ? { x: p.x - 1, y: p.y + 1 } : centre, 13); return pointFigure(p) + texteFigure(e.x, e.y, nom); }).join('')
      + texteFigure(cadre / 2, marge + H * pas + 30, `1 carreau = 1 ${unite} de côté`));
  }
};

// Dessine une figure décrite par l'IA ou par un générateur ; null si la description est inconnue ou impossible.
function figureGeometrie(f) {
  if (!f || typeof f !== 'object' || !Object.hasOwn(DESSINS_FIGURE, f.type)) return null;
  const unite = f.unite ?? 'cm';
  return UNITES_FIGURE.includes(unite) ? DESSINS_FIGURE[f.type](f, unite) : null;
}
