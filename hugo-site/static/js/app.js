/* ── Side Effect Profiles ───────────────────────────────────────────────── */
// Maps common clinical side effects to the receptors that drive them, with weights.
// Higher weight = stronger causal relationship.
// Score is derived from Ki values: lower Ki → higher affinity → higher risk.
const SIDE_EFFECT_PROFILES = {
  sedation: {
    label: 'Sedation / Drowsiness',
    receptors: { H1: 1.0, alpha1: 0.5, M1: 0.3 }
  },
  weightGain: {
    label: 'Weight Gain',
    receptors: { H1: 1.0, '5HT2C': 0.9, M1: 0.2 }
  },
  anticholinergic: {
    label: 'Dry Mouth / Constipation (Anticholinergic)',
    receptors: { M1: 1.0 }
  },
  orthostasis: {
    label: 'Orthostatic Hypotension / Dizziness',
    receptors: { alpha1: 1.0, alpha2: 0.3 }
  },
  sexualDysfunction: {
    label: 'Sexual Dysfunction',
    receptors: { SERT: 1.0, '5HT2A': 0.4 }
  },
  eps: {
    label: 'EPS / Akathisia / Movement Disorders',
    receptors: { D2: 1.0, D3: 0.5 }
  },
  metabolic: {
    label: 'Metabolic Effects / Insulin Resistance',
    receptors: { '5HT2C': 1.0, H1: 0.8, M1: 0.2 }
  },
  insomnia: {
    label: 'Insomnia / Activation / Agitation',
    receptors: { NET: 0.9, DAT: 1.0, SERT: 0.3 }
  },
  hyperprolactinemia: {
    label: 'Hyperprolactinemia',
    receptors: { D2: 1.0 }
  },
  nausea: {
    label: 'Nausea / GI Upset',
    receptors: { SERT: 0.8, D2: 0.6 }
  },
  cognitiveImpairment: {
    label: 'Cognitive Impairment / Memory',
    receptors: { M1: 1.0, H1: 0.7, alpha1: 0.3 }
  },
  cardiacQT: {
    label: 'Cardiac / QT Effects',
    receptors: { H1: 0.5, alpha1: 0.6 }
  }
};

// ── Clinical overrides ──────────────────────────────────────────────────
// The receptor-affinity model predicts side-effect risk from in-vitro Ki,
// which reflects binding affinity but NOT in-vivo functional receptor
// occupancy at therapeutic doses. For weight gain / metabolic effects this
// diverges from established comparative clinical data (Pillinger et al. 2020,
// Lancet Psychiatry metabolic network meta-analysis; Leucht et al. 2013).
// Several modern antipsychotics bind H1/5HT2C potently in vitro yet are
// weight-neutral clinically (e.g. ziprasidone, brexpiprazole), while a few
// agents carry more weight risk than their receptor profile suggests.
// Keyed by side-effect profile → drug id → override score (0–100). When an
// override exists it supersedes the computed score. Tier reference scores:
// very low 10, low 30, moderate 50, high 70, very high 90.
const CLINICAL_SE_OVERRIDES = {
  weightGain: {
    olanzapine: 90, clozapine: 90,      // worst offenders — model under-bands (High→Very High)
    asenapine: 50,                       // model Very High(107) → Moderate clinically
    ziprasidone: 30, brexpiprazole: 30,  // model High → Low (weight-neutral)
    aripiprazole: 30, cariprazine: 30,   // model Moderate → Low
    lurasidone: 30,                      // keep firmly Low
    pimavanserin: 10,                    // weight-neutral → Very Low
    paliperidone: 50, iloperidone: 50,   // model under-predicts → Moderate
    paroxetine: 50                       // most weight-prone SSRI → Moderate
  },
  metabolic: {
    olanzapine: 90, clozapine: 90,       // greatest dyslipidemia/glucose risk
    asenapine: 50,
    ziprasidone: 30, brexpiprazole: 30,
    aripiprazole: 30, cariprazine: 30,
    lurasidone: 20,                      // among the most metabolically favorable
    pimavanserin: 10,
    paliperidone: 50, iloperidone: 50
  },
  // The affinity model scores sexual dysfunction from SERT (+1.0) and 5HT2A
  // (+0.4). Both terms diverge from clinical reality: 5HT2A ANTAGONISM relieves
  // rather than causes serotonergic SD (basis for mirtazapine/nefazodone
  // augmentation and cyproheptadine rescue), 5HT1A agonism is protective
  // (vilazodone, vortioxetine), and the model has no D2/prolactin pathway — the
  // dominant SD mechanism for antipsychotics. So the raw model UNDER-scores
  // prolactin-elevating antipsychotics (risperidone, paliperidone, FGAs) and
  // OVER-scores 5HT2A/5HT1A-modulating antidepressants. These curated tiers fix
  // both. Rates drawn from Montejo et al. 2001/2019 (PRSexDQ), La Torre et al.
  // 2013 (antipsychotic SD review), Serretti & Chiesa 2011 (antidepressant SD
  // meta-analysis), Clayton et al. (vilazodone/vortioxetine trials). Tier
  // reference: very low 10, low 30, moderate 50, high 70, very high 90.
  sexualDysfunction: {
    // ── Antipsychotics: SD driven by hyperprolactinemia (D2 blockade), not
    //    SERT/5HT2A — the model gives all of these ~0–30 without this override.
    risperidone: 70, paliperidone: 75,   // highest prolactin elevation → highest SD
    thioridazine: 70,                     // notorious retrograde ejaculation (alpha1)
    haloperidol: 55, fluphenazine: 60,    // potent D2 → prolactin
    trifluoperazine: 50, perphenazine: 50, thiothixene: 50, pimozide: 50,
    chlorpromazine: 50, loxapine: 45, molindone: 45,
    clozapine: 40, olanzapine: 40, ziprasidone: 40,   // prolactin-sparing but SD via other paths
    asenapine: 40, iloperidone: 45,
    quetiapine: 30,                       // low prolactin → lower SD
    aripiprazole: 20, brexpiprazole: 20,  // partial agonists lower prolactin → lowest SD
    cariprazine: 20, lumateperone: 20, lurasidone: 30, pimavanserin: 10,
    // ── Antidepressants the affinity model OVER-scores (protective mechanisms) ──
    bupropion: 10,                        // NDRI, no SERT — first-line for SD
    mirtazapine: 10,                      // 5HT2A/2C antagonist — used to REVERSE SD
    trazodone: 20,                        // low ordinary SD (priapism is a separate rare event)
    vilazodone: 30, vortioxetine: 30      // 5HT1A agonism mitigates SERT-driven SD
  }
};

// Compute a 0–100 side effect risk score for a drug given a profile key.
// Returns null if the drug has no receptorKi data (except cardiacQT which
// can also use the qtInterval flag).
function sideEffectScore(drug, seKey) {
  const profile = SIDE_EFFECT_PROFILES[seKey];
  if (!profile) return null;

  // ── Clinical override ──
  // Where validated comparative clinical data contradicts the affinity model,
  // a curated override wins. See CLINICAL_SE_OVERRIDES for rationale/citations.
  const overrides = CLINICAL_SE_OVERRIDES[seKey];
  if (overrides && drug.id && overrides[drug.id] != null) {
    return overrides[drug.id];
  }

  // ── Special handling for Cardiac / QT Effects ──
  // QT prolongation is primarily driven by hERG (IKr) channel blockade,
  // not H1/alpha1 binding. The qtInterval flag reflects clinical evidence
  // of documented QT risk. Receptor affinities for alpha1/H1 contribute
  // secondary cardiovascular risk (orthostasis, reflex tachycardia).
  if (seKey === 'cardiacQT') {
    const hasKi = drug.receptorKi != null;
    const hasQtFlag = drug.qtInterval != null;
    if (!hasKi && !hasQtFlag) return null;

    // Receptor-based component (0–100): H1 + alpha1 binding
    let receptorScore = 0;
    if (hasKi) {
      const ki = drug.receptorKi;
      let wSum = 0, wTotal = 0;
      for (const [receptor, weight] of Object.entries(profile.receptors)) {
        const kiVal = ki[receptor];
        const pkiVal = (kiVal && kiVal < 10000) ? (9 - Math.log10(kiVal)) : 5;
        const normalized = Math.min(1, Math.max(0, (pkiVal - 5) / 4));
        wSum += normalized * weight;
        wTotal += weight;
      }
      receptorScore = wTotal > 0 ? (wSum / wTotal) * 100 : 0;
    }

    // Blend: qtInterval flag is the primary signal (weight 0.7),
    // receptor binding is the secondary signal (weight 0.3).
    // qtInterval true → base 75; false → base 0; undefined → receptor only.
    if (hasQtFlag) {
      const qtBase = drug.qtInterval ? 75 : 0;
      return Math.round(qtBase * 0.7 + receptorScore * 0.3);
    }
    // No qtInterval field at all → fall back to receptor score only
    return hasKi ? Math.round(receptorScore) : null;
  }

  // ── Standard receptor-based scoring for all other side effects ──
  if (!drug.receptorKi) return null;
  const ki = drug.receptorKi;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const [receptor, weight] of Object.entries(profile.receptors)) {
    const kiVal = ki[receptor];
    // Normalize: pKi range 5 (Ki=10000) to 9 (Ki=1) → 0 to 1
    const pkiVal = (kiVal && kiVal < 10000) ? (9 - Math.log10(kiVal)) : 5;
    const normalized = Math.min(1, Math.max(0, (pkiVal - 5) / 4)); // 0 to 1
    weightedSum += normalized * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : null;
}

function riskLabel(score) {
  if (score === null) return null;
  if (score < 20) return { text: 'Very Low',  cls: 'risk-vlow' };
  if (score < 40) return { text: 'Low',        cls: 'risk-low' };
  if (score < 60) return { text: 'Moderate',   cls: 'risk-mod' };
  if (score < 80) return { text: 'High',        cls: 'risk-high' };
  return               { text: 'Very High',   cls: 'risk-vhigh' };
}

// Same cutoffs as riskLabel(). Null scores sort after every band.
const RISK_BAND_RANK = { 'Very Low': 1, 'Low': 2, 'Moderate': 3, 'High': 4, 'Very High': 5 };
function riskBand(score) {
  const label = riskLabel(score);
  return label ? RISK_BAND_RANK[label.text] : 99;
}

/* ── Antipsychotic-specific adverse-effect risk (curated) ───────────────────
   Lipid elevation, glucose/dysglycemia, and EPS/movement-disorder risk are
   surfaced as dedicated table columns that appear only when the category
   filter is set to Antipsychotic. Unlike the receptor-affinity model used for
   the side-effect sort, these are curated per-drug tiers drawn from comparative
   clinical data, because lipid vs glucose effects diverge from in-vitro Ki:
     • Pillinger et al. 2020, Lancet Psychiatry (network meta-analysis of 18
       antipsychotics on metabolic parameters) — olanzapine & clozapine worst;
       aripiprazole, brexpiprazole, cariprazine, lurasidone, ziprasidone most
       benign; risperidone/paliperidone raise weight/lipids but NOT substantial
       fasting glucose.
     • Huhn et al. 2019, Lancet (comparative efficacy/tolerability, 32 agents).
     • Leucht et al. 2013, Lancet — EPS/movement-disorder rankings.
   Tiers: 'vlow' | 'low' | 'mod' | 'high' | 'vhigh'. Keyed by drug id.       */
const ANTIPSYCHOTIC_AE_RISK = {
  // ── SGAs ──
  clozapine:     { lipid: 'vhigh', glucose: 'vhigh', eps: 'vlow' },
  olanzapine:    { lipid: 'vhigh', glucose: 'vhigh', eps: 'low'  },
  quetiapine:    { lipid: 'high',  glucose: 'mod',   eps: 'vlow' },
  risperidone:   { lipid: 'mod',   glucose: 'low',   eps: 'mod'  },
  paliperidone:  { lipid: 'mod',   glucose: 'low',   eps: 'mod'  },
  asenapine:     { lipid: 'mod',   glucose: 'low',   eps: 'low'  },
  iloperidone:   { lipid: 'mod',   glucose: 'low',   eps: 'vlow' },
  ziprasidone:   { lipid: 'low',   glucose: 'low',   eps: 'mod'  },
  aripiprazole:  { lipid: 'low',   glucose: 'low',   eps: 'mod'  },
  brexpiprazole: { lipid: 'low',   glucose: 'low',   eps: 'mod'  },
  cariprazine:   { lipid: 'low',   glucose: 'low',   eps: 'mod'  },
  lurasidone:    { lipid: 'vlow',  glucose: 'vlow',  eps: 'mod'  },
  lumateperone:  { lipid: 'vlow',  glucose: 'vlow',  eps: 'vlow' },
  pimavanserin:  { lipid: 'vlow',  glucose: 'vlow',  eps: 'vlow' },
  // ── FGAs ──
  haloperidol:    { lipid: 'low',  glucose: 'low',  eps: 'vhigh' },
  fluphenazine:   { lipid: 'low',  glucose: 'low',  eps: 'vhigh' },
  pimozide:       { lipid: 'low',  glucose: 'low',  eps: 'vhigh' },
  trifluoperazine:{ lipid: 'low',  glucose: 'low',  eps: 'high'  },
  thiothixene:    { lipid: 'low',  glucose: 'low',  eps: 'high'  },
  perphenazine:   { lipid: 'low',  glucose: 'low',  eps: 'high'  },
  loxapine:       { lipid: 'low',  glucose: 'low',  eps: 'high'  },
  molindone:      { lipid: 'vlow', glucose: 'vlow', eps: 'mod'   },
  chlorpromazine: { lipid: 'mod',  glucose: 'mod',  eps: 'mod'   },
  thioridazine:   { lipid: 'mod',  glucose: 'mod',  eps: 'mod'   }
};

const AP_RISK_TIER = {
  vlow:  { text: 'Very Low',  cls: 'risk-vlow'  },
  low:   { text: 'Low',       cls: 'risk-low'   },
  mod:   { text: 'Moderate',  cls: 'risk-mod'   },
  high:  { text: 'High',      cls: 'risk-high'  },
  vhigh: { text: 'Very High', cls: 'risk-vhigh' }
};

// Build a risk-badge <td> for one antipsychotic AE dimension ('lipid'|'glucose'|'eps').
function apRiskCell(drugId, dim) {
  const rec = ANTIPSYCHOTIC_AE_RISK[drugId];
  const tier = rec && AP_RISK_TIER[rec[dim]];
  return tier
    ? `<td class="col-ap-risk"><span class="risk-badge ${tier.cls}">${tier.text}</span></td>`
    : `<td class="col-ap-risk"><span class="no-badge">—</span></td>`;
}

/* ── Receptor Action Types ──────────────────────────────────────────────── */
// Default action type per receptor for the majority of psychiatric drugs.
const RECEPTOR_DEFAULT_ACTION = {
  SERT:    'Reuptake Inhibitor',
  NET:     'Reuptake Inhibitor',
  DAT:     'Reuptake Inhibitor',
  '5HT1A': 'Antagonist',
  '5HT2A': 'Antagonist',
  '5HT2C': 'Antagonist',
  D1:      'Antagonist',
  D2:      'Antagonist',
  D3:      'Antagonist',
  H1:      'Antagonist',
  alpha1:  'Antagonist',
  alpha2:  'Antagonist',
  M1:      'Antagonist',
  'GABA-A':'PAM',
  MT1:     'Agonist',
  MT2:     'Agonist',
  OX1R:   'Antagonist',
  OX2R:   'Antagonist',
};

// Drug-specific overrides for receptors where action differs from the default.
const RECEPTOR_ACTION_OVERRIDES = {
  // Third-generation antipsychotics / dopamine system stabilizers
  aripiprazole:  { D2: 'Partial Agonist', D3: 'Partial Agonist', '5HT1A': 'Partial Agonist' },
  brexpiprazole: { D2: 'Partial Agonist', D3: 'Partial Agonist', '5HT1A': 'Partial Agonist' },
  cariprazine:   { D2: 'Partial Agonist', D3: 'Partial Agonist', '5HT1A': 'Partial Agonist' },
  lumateperone:  { D2: 'Partial Agonist', D1: 'Partial Agonist' },
  // Antidepressants with 5HT1A partial agonism
  buspirone:     { '5HT1A': 'Partial Agonist' },
  vilazodone:    { '5HT1A': 'Partial Agonist' },
  vortioxetine:  { '5HT1A': 'Partial Agonist', '5HT1B': 'Partial Agonist' },
  gepirone:      { '5HT1A': 'Partial Agonist' },
  trazodone:     { '5HT1A': 'Partial Agonist' },
  // Quetiapine — active metabolite norquetiapine is a 5HT1A partial agonist
  quetiapine:    { '5HT1A': 'Partial Agonist' },
  // Ziprasidone — 5HT1A partial agonist + 5HT1D partial agonist
  ziprasidone:   { '5HT1A': 'Partial Agonist' },
  // Pimavanserin — inverse agonist at 5HT2A/2C (no D2 activity)
  pimavanserin:  { '5HT2A': 'Inverse Agonist', '5HT2C': 'Inverse Agonist' },
  // Melatonin receptor agonists
  ramelteon:     { MT1: 'Agonist', MT2: 'Agonist' },
  // Mirtazapine — alpha2 autoreceptor antagonist (disinhibits NE/5HT release)
  mirtazapine:   { alpha2: 'Antagonist (Presynaptic)' },
  // Clonidine / guanfacine — alpha2 agonists
  clonidine:     { alpha2: 'Agonist' },
  guanfacine:    { alpha2: 'Agonist' },
};

// Returns the binding action type string for a given drug and receptor.
function getReceptorAction(drugId, receptor) {
  return RECEPTOR_ACTION_OVERRIDES[drugId]?.[receptor]
      || RECEPTOR_DEFAULT_ACTION[receptor]
      || 'Antagonist';
}

// Abbreviated badge label and CSS class per action type.
const ACTION_BADGE = {
  'Reuptake Inhibitor':        { label: 'Reuptake Inhib.',  cls: 'act-reuptake'  },
  'Antagonist':                { label: 'Antagonist',        cls: 'act-ant'       },
  'Partial Agonist':           { label: 'Partial Agonist',   cls: 'act-partial'   },
  'Agonist':                   { label: 'Agonist',           cls: 'act-agonist'   },
  'Inverse Agonist':           { label: 'Inverse Agonist',   cls: 'act-inverse'   },
  'PAM':                       { label: 'PAM',               cls: 'act-pam'       },
  'Antagonist (Presynaptic)':  { label: 'Ant. (Pre)',        cls: 'act-ant-pre'   },
};

function actionBadge(drugId, receptor) {
  const action = getReceptorAction(drugId, receptor);
  const badge  = ACTION_BADGE[action] || { label: action, cls: 'act-ant' };
  return `<span class="action-badge ${badge.cls}">${badge.label}</span>`;
}

/* ── Utility Helpers ────────────────────────────────────────────────────── */
function classSlug(c) {
  return c.replace(/[^a-zA-Z0-9]/g, '');
}

function classBadge(cls) {
  const slug = classSlug(cls);
  return `<span class="class-badge class-${slug}">${cls}</span>`;
}

function pKi(ki) {
  if (!ki || ki >= 10000) return null;
  return 9 - Math.log10(ki);
}

function affinityLabel(ki) {
  if (!ki || ki >= 10000) return 'Negligible';
  if (ki < 1)    return 'Extremely High';
  if (ki < 10)   return 'Very High';
  if (ki < 100)  return 'High';
  if (ki < 1000) return 'Moderate';
  return 'Low';
}

// Compute 1/Ki normalized to percentages for pie chart
function receptorPieData(drug) {
  if (!drug.receptorKi) return null;
  const ki = drug.receptorKi;
  const receptors = Object.keys(ki).filter(r => ki[r] < 5000);
  if (receptors.length === 0) return null;
  const raw = receptors.map(r => 1 / ki[r]);
  const sum = raw.reduce((a, b) => a + b, 0);
  return {
    labels: receptors,
    values: raw.map(v => (v / sum) * 100),
    kiValues: receptors.map(r => ki[r])
  };
}

function getColor(receptor) {
  return RECEPTOR_COLORS[receptor] || '#64748b';
}

/* ── Navigation ─────────────────────────────────────────────────────────── */
// Map each section to its parent group
const SECTION_GROUP = {
  'drug-table': 'psychopharm', 'p450': 'psychopharm',
  'receptor-binding': 'psychopharm', 'glossary': 'psychopharm', 'pk-curves': 'psychopharm', 'price-compare': 'psychopharm',
  'similar-meds': 'psychopharm', 'complementary-meds': 'psychopharm',
  'psychiatry-glossary': 'glossary',
  'qt-risk': 'tools', 'refill-calendar': 'tools', 'med-compare': 'psychopharm', 'tolerability-compare': 'psychopharm', 'med-taper': 'tools',
  'cdr-tool': 'tools', 'slums-tool': 'tools', 'asd-tool': 'tools', 'aq-tool': 'tools',
  'adl-tool': 'tools', 'ace-tool': 'tools', 'asrs-tool': 'tools', 'cidi-tool': 'tools', 'ymrs-tool': 'tools',
  'phq9-tool': 'tools', 'gad7-tool': 'tools',
  'pcl5-tool': 'tools', 'ybocs-tool': 'tools', 'msibpd-tool': 'tools', 'panss-tool': 'tools',
  'bfcrs-tool': 'tools', 'aims-tool': 'tools', 'mda-tool': 'tools', 'bprs-tool': 'tools', 'suicide-risk-tools': 'tools',
  'ess-tool': 'tools', 'isi-tool': 'tools', 'bat-tool': 'tools', 'sud-tool': 'tools', 'med-history-tool': 'tools',
  'ciwa-tool': 'tools', 'cows-tool': 'tools', 'frailty-tool': 'tools',
  'caffeine-tool': 'tools', 'thc-tool': 'tools', 'alcohol-tool': 'tools',
  'anticholinergic-tool': 'tools',
  'print-forms': 'forms', 'question-bank': 'qbank',
  'cog-domains': 'insights', 'neuro-circuits': 'insights', 'brain-regions': 'insights', 'brain-explorer': 'insights',
  'cell-types': 'insights',
  'handouts': 'handouts',
  'fda-search': null, 'overview': null, 'blog-index': 'blog', 'blog-smoking': 'blog', 'blog-weight': 'blog'
};

// --- 3D Brain Explorer deep-linking helpers ---
window.__brainFocusQueue = window.__brainFocusQueue || null;
function ppOpenBrain(id){
  switchSection('brain-explorer');
  if(window.PPBrainExplorer && window.PPBrainExplorer.focus){ window.PPBrainExplorer.focus(id); }
  else { window.__brainFocusQueue = id; }
}
function ppGoSection(sectionId, anchorId){
  switchSection(sectionId);
  if(anchorId){ setTimeout(function(){ var el=document.getElementById(anchorId); if(el) el.scrollIntoView({behavior:'smooth', block:'center'}); }, 90); }
}
window.ppOpenBrain = ppOpenBrain;
window.ppGoSection = ppGoSection;

// --- Handouts category filtering ---
function handoutsFilter(cat) {
  cat = cat || 'all';
  document.querySelectorAll('#handouts .ho-group').forEach(function (g) {
    g.style.display = (cat === 'all' || g.dataset.cat === cat) ? '' : 'none';
  });
  document.querySelectorAll('#handouts .ho-cat-btn').forEach(function (b) {
    b.classList.toggle('active', b.dataset.cat === cat);
  });
}
function ppOpenHandouts(cat) {
  switchSection('handouts');
  handoutsFilter(cat || 'all');
}
window.handoutsFilter = handoutsFilter;
window.ppOpenHandouts = ppOpenHandouts;

function expandGroup(groupId) {
  document.querySelectorAll('.nav-group').forEach(g => {
    if (g.dataset.group === groupId) {
      g.classList.add('open');
    } else {
      g.classList.remove('open');
    }
  });
}

// When true, switchSection is responding to a browser history event
// (back/forward or hashchange) and must NOT push a new history entry.
var __suppressHistory = false;

function pushSectionState(id) {
  if (__suppressHistory) return;
  // Overview is the clean landing URL; other sections get a #hash so the
  // browser records a history entry we can return to with the Back button.
  var target = (id === 'overview')
    ? (window.location.pathname + window.location.search)
    : ('#' + id);
  var sameAsCurrent = (id === 'overview')
    ? (window.location.hash === '')
    : (window.location.hash === '#' + id);
  if (!sameAsCurrent) {
    history.pushState({ section: id }, '', target);
  } else if (!history.state) {
    history.replaceState({ section: id }, '', target);
  }
}

// Run fn the first time section `id` is shown (right away if it already is).
function whenSectionShown(id, fn) {
  const sec = document.getElementById(id);
  if (!sec || sec.classList.contains('active')) { fn(); return; }
  document.addEventListener('pp:sectionchange', function onShow(e) {
    if (e.detail.id !== id) return;
    document.removeEventListener('pp:sectionchange', onShow);
    fn();
  });
}
window.whenSectionShown = whenSectionShown;

// Fetch a section's body markup (fragments/<section-id>.html) and put it in
// place of its placeholder. Resolves once the markup is in the DOM.
function loadToolFragment(sec) {
  const holder = sec.querySelector('.tool-fragment[data-fragment]');
  if (!holder) return Promise.resolve();
  if (holder._loading) return holder._loading;
  holder._loading = fetch('fragments/' + holder.dataset.fragment + '.html')
    .then(function(r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    })
    .then(function(html) {
      holder.insertAdjacentHTML('beforebegin', html);
      holder.remove();
      document.dispatchEvent(new CustomEvent('pp:fragmentloaded', { detail: { id: sec.id } }));
    })
    .catch(function(err) {
      console.error('Failed to load tool markup for ' + sec.id, err);
      holder.removeAttribute('aria-busy');
      holder.querySelector('.tool-fragment-msg').textContent = 'This tool could not be loaded. Check your connection, then reload the page.';
      throw err;
    });
  return holder._loading;
}

// Show the shared newsletter CTA below interactive SPA tools. Keep it off the
// home hub (which already has its own signup), contact, and chapter stubs.
function updateSpaToolNewsletter(id) {
  var cta = document.getElementById('spa-tool-nl-cta');
  if (!cta) return;
  var group = SECTION_GROUP[id];
  var show = group === 'psychopharm' || group === 'tools' || group === 'glossary' ||
    group === 'insights' || group === 'forms' || group === 'qbank' || group === 'handouts';
  cta.hidden = !show;
}

function switchSection(id, skipGroupExpand) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const sec = document.getElementById(id);
  if (sec) sec.classList.add('active');
  const link = document.querySelector(`[data-section="${id}"]`);
  if (link) link.classList.add('active');
  // Merged/tabbed nav items cover several sub-sections; keep the single nav
  // item highlighted whenever any of its member sections is active.
  document.querySelectorAll('.nav-link[data-sections]').forEach(l => {
    if (l.dataset.sections.split(' ').indexOf(id) !== -1) l.classList.add('active');
  });

  // Expand the parent group for this section. When skipGroupExpand is set
  // (homepage landing / Home button) collapse all groups instead, so the
  // Psychopharmacology submenu doesn't drop down on the home page.
  expandGroup(skipGroupExpand ? null : SECTION_GROUP[id]);

  // Show filter panel only when drug-table is active
  const filterPanel = document.querySelector('.filter-panel');
  if (filterPanel) filterPanel.style.display = (id === 'drug-table') ? '' : 'none';

  // Lazy-render charts when section becomes active
  if (id === 'receptor-binding') renderBarChart();

  // Sections without tool JS can still keep their body in a fragment
  if (sec && !sec.dataset.lazyTool) loadToolFragment(sec).catch(function() {});

  // Lazy-load tool CSS/JS on first visit
  if (sec && sec.dataset.lazyTool && !sec.dataset.lazyLoaded) {
    const toolId = sec.dataset.lazyTool;
    // Load CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'css/tools/' + toolId + '.css?v=20260918a';
    document.head.appendChild(link);
    // Load shared tool-utils.js once (first tool activation), then the tool JS
    function loadToolScript() {
      // Question bank needs data file loaded first
      if (toolId === 'question-bank-tool' && !window.QBANK_DATA) {
        var dataScript = document.createElement('script');
        dataScript.src = 'js/qbank-data.js?v=20261008c';
        dataScript.onload = function() {
          var script = document.createElement('script');
          script.src = 'js/tools/' + toolId + '.js?v=20261203a';
          document.body.appendChild(script);
        };
        dataScript.onerror = function() {
          console.error('Failed to load qbank-data.js');
          window.__qbankLoadFailed = true;
          var sec = document.getElementById('question-bank');
          if (!sec || sec.querySelector('.qb-load-error')) return;
          var p = document.createElement('p');
          p.className = 'mt-warning qb-load-error';
          p.textContent = "Couldn't load the question bank. Please refresh.";
          var header = sec.querySelector('.section-header');
          if (header) header.insertAdjacentElement('afterend', p);
          else sec.insertBefore(p, sec.firstChild);
        };
        document.body.appendChild(dataScript);
      } else if (toolId === 'complementary-meds' && !window.CombinationStrategies) {
        // Complementary-meds needs curated overlays before the tool computes scores.
        var deps = [
          'js/combination-strategies.js?v=20260820a',
          'js/receptor-actions.js?v=20260719d',
          'js/mechanism-tiers.js?v=20260719d',
          'js/pair-safety.js?v=20260719d',
          'js/symptom-domains.js?v=20260719d'
        ];
        var pending = deps.length;
        deps.forEach(function(src) {
          var d = document.createElement('script');
          d.src = src;
          d.onload = function() {
            if (--pending === 0) {
              var script = document.createElement('script');
              script.src = 'js/tools/' + toolId + '.js?v=20261001b';
              document.body.appendChild(script);
            }
          };
          d.onerror = function() { console.error('Failed to load ' + src); };
          document.body.appendChild(d);
        });
      } else if (toolId === 'similar-meds' && !window.SymptomDomains) {
        // Similar-meds now shares complementary's action/tier/symptom overlays
        // (routes.js is already loaded globally). Load them before the tool JS.
        var smDeps = [
          'js/receptor-actions.js?v=20260719d',
          'js/mechanism-tiers.js?v=20260719d',
          'js/symptom-domains.js?v=20260719d'
        ];
        var smPending = smDeps.length;
        smDeps.forEach(function(src) {
          var d = document.createElement('script');
          d.src = src;
          d.onload = function() {
            if (--smPending === 0) {
              var script = document.createElement('script');
              script.src = 'js/tools/' + toolId + '.js?v=20261024a';
              document.body.appendChild(script);
            }
          };
          d.onerror = function() { console.error('Failed to load ' + src); };
          document.body.appendChild(d);
        });
      } else {
        var script = document.createElement('script');
        script.src = 'js/tools/' + toolId + '.js?v=' + (toolId === 'question-bank-tool' ? '20261203a' : '20261024a');
        document.body.appendChild(script);
      }
    }
    var toolUtilsRequirements = {
      'phq9-tool': ['createScaleTool'],
      'gad7-tool': ['createScaleTool'],
      'ess-tool': ['createScaleTool'],
      'msibpd-tool': ['createScaleTool'],
      'bprs-tool': ['loadClinicalScale'],
      'pcl5-tool': ['loadClinicalScale'],
      'ymrs-tool': ['loadClinicalScale'],
      'ybocs-tool': ['loadClinicalScale'],
      'aims-tool': ['loadClinicalScale'],
      'bfcrs-tool': ['loadClinicalScale'],
      'asrs-tool': ['loadClinicalScale'],
      'cidi-tool': ['loadClinicalScale'],
      'ciwa-tool': ['loadClinicalScale'],
      'cows-tool': ['loadClinicalScale'],
      'sud-tool': ['loadClinicalScale'],
      'cdr-tool': ['loadClinicalScale'],
      'slums-tool': ['loadClinicalScale'],
      'adl-tool': ['loadClinicalScale'],
      'ace-tool': ['loadClinicalScale']
    };

    function shouldLoadToolUtils() {
      if (!window.ToolUtils) return true;
      var requirements = toolUtilsRequirements[toolId] || [];
      for (var i = 0; i < requirements.length; i++) {
        if (typeof window.ToolUtils[requirements[i]] !== 'function') return true;
      }
      return false;
    }

    // The tool's markup lives in fragments/<section-id>.html; insert it before
    // the tool JS runs, since the JS binds to that markup on load.
    loadToolFragment(sec).then(function() {
      if (shouldLoadToolUtils()) {
        const utils = document.createElement('script');
        utils.src = 'js/tools/tool-utils.js?v=20261002a';
        utils.onload = loadToolScript;
        utils.onerror = function() { console.error('Failed to load tool-utils.js'); };
        document.body.appendChild(utils);
      } else {
        loadToolScript();
      }
    }, function() {});
    sec.dataset.lazyLoaded = 'true';
  }

  updateSpaToolNewsletter(id);

  document.dispatchEvent(new CustomEvent('pp:sectionchange', {
    detail: { id: id }
  }));

  // Scroll main content to top
  document.getElementById('content').scrollTop = 0;

  // Close sidebar on mobile after navigation
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('sidebar-open');
    document.getElementById('sidebar-overlay').classList.remove('overlay-visible');
    document.body.classList.remove('sidebar-is-open');
  }

  // Record a browser history entry so the Back button navigates within the
  // SPA (e.g. handout page → Back → home) instead of leaving the site.
  pushSectionState(id);
}

// Psychopharm merged-section tabs (Binding/Comparison, Similar/Complementary).
// Each tab just navigates to its target section; switchSection handles lazy
// loading and chart rendering, and the visible section carries its own tab bar
// with the correct tab pre-marked active.
document.querySelectorAll('.psy-tab').forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    switchSection(btn.dataset.target);
  });
});

// Parent nav button toggle
document.querySelectorAll('.nav-parent-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    const group = btn.closest('.nav-group');
    // QBank has a single item — navigate directly instead of toggling dropdown
    if (group.dataset.group === 'qbank') {
      switchSection('question-bank');
      return;
    }
    const isOpen = group.classList.contains('open');
    // Close all groups
    document.querySelectorAll('.nav-group').forEach(g => g.classList.remove('open'));
    // Toggle clicked group
    if (!isOpen) group.classList.add('open');
  });
});

// Sub-link navigation
document.querySelectorAll('.nav-sub-link').forEach(link => {
  link.addEventListener('click', e => {
    if (link.dataset.section) {
      e.preventDefault();
      switchSection(link.dataset.section);
    }
    // else: no data-section → href navigates normally to external blog page
  });
});

// Home link — the home hub (overview) is the landing page
document.querySelectorAll('.nav-link[data-section="overview"]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    switchSection('overview', true);
  });
});

/* ── Hash-based section navigation (deep links from blog posts, etc.) ──── */
function sectionFromHash() {
  var h = (window.location.hash || '').replace(/^#/, '').trim();
  if (!h) return null;
  var el = document.getElementById(h);
  if (el && el.classList && el.classList.contains('section')) return h;
  return null;
}

function applyHashNavigation() {
  var id = sectionFromHash();
  if (id) switchSection(id);
}

// On initial load: if the URL includes a valid #section-id (e.g., coming
// from a blog post sidebar link), activate that section; otherwise land on
// the home hub (overview), the site's navigation landing page. Suppress the
// history push here and seed the current entry with replaceState so the very
// first Back press has a state to return to.
__suppressHistory = true;
if (sectionFromHash()) {
  applyHashNavigation();
} else {
  switchSection('overview', true);
}
__suppressHistory = false;
history.replaceState({ section: sectionFromHash() || 'overview' }, '', window.location.href);

// Deep-link a specific 3D Brain Explorer structure from blog posts (e.g. the
// brain-lesion chapter's lesion picker): ?brain=<structure-id>. ppOpenBrain
// switches to the explorer and queues the focus until the 3D scene is ready.
try {
  var __brainParam = new URLSearchParams(window.location.search || '').get('brain');
  if (__brainParam) { ppOpenBrain(__brainParam); }
} catch (e) {}

// Keep the SPA in sync with browser-level hash changes (deep links, manual
// hash edits). Guarded so it never pushes a duplicate history entry.
window.addEventListener('hashchange', function () {
  __suppressHistory = true;
  applyHashNavigation();
  __suppressHistory = false;
});

// Back/Forward buttons: restore the section recorded in history state (or the
// hash / overview) without pushing a new entry.
window.addEventListener('popstate', function (e) {
  var id = (e.state && e.state.section) || sectionFromHash() || 'overview';
  __suppressHistory = true;
  switchSection(id, id === 'overview');
  __suppressHistory = false;
});

function medicationsReady() {
  return typeof MEDICATIONS !== 'undefined' && Array.isArray(MEDICATIONS);
}

/* ── Class Filter (sidebar checkboxes) ─────────────────────────────────── */
let activeClasses = new Set(medicationsReady() ? MEDICATIONS.map(m => m.class) : []);
// Route filter — every route ticked by default, so the table starts unfiltered.
// A medication is shown when ANY of its routes is still ticked.
let activeRoutes = new Set(window.Routes ? Object.keys(window.Routes.ROUTES) : []);

document.querySelectorAll('.class-filter').forEach(cb => {
  cb.addEventListener('change', () => {
    if (!medicationsReady()) return;
    // Hide only classes whose box is unticked, so classes without a checkbox stay visible.
    const unticked = new Set(
      [...document.querySelectorAll('.class-filter:not(:checked)')].map(c => c.value)
    );
    activeClasses = new Set(MEDICATIONS.map(m => m.class).filter(c => !unticked.has(c)));
    renderDrugTable();
    renderP450Table();
  });
});

/* ── Route Filter (sidebar checkboxes) ─────────────────────────────────── */
function syncRouteFilter() {
  activeRoutes = new Set(
    [...document.querySelectorAll('.route-filter:checked')].map(c => c.value)
  );
  renderDrugTable();
}
document.querySelectorAll('.route-filter').forEach(cb => {
  cb.addEventListener('change', syncRouteFilter);
});
function setRouteFilter(routes) {
  document.querySelectorAll('.route-filter').forEach(cb => {
    cb.checked = routes === null ? true : routes.indexOf(cb.value) !== -1;
  });
  syncRouteFilter();
}
const routeAllBtn = document.getElementById('route-filter-all');
if (routeAllBtn) routeAllBtn.addEventListener('click', () => setRouteFilter(null));
const routeParenteralBtn = document.getElementById('route-filter-parenteral');
if (routeParenteralBtn) routeParenteralBtn.addEventListener('click', () => setRouteFilter(['lai', 'im', 'iv']));

// A missing data.js must not throw here and skip the rest of startup. The
// drug table and its filters are the only pieces that depend on MEDICATIONS.
if (!medicationsReady()) {
  document.querySelectorAll('.class-filter, .route-filter').forEach(el => { el.disabled = true; });
  if (routeAllBtn) routeAllBtn.disabled = true;
  if (routeParenteralBtn) routeParenteralBtn.disabled = true;
  const drugSection = document.getElementById('drug-table');
  if (drugSection && !drugSection.querySelector('.meds-load-error')) {
    const note = document.createElement('p');
    note.className = 'mt-warning meds-load-error';
    note.textContent = "Couldn't load the medication list. Please refresh.";
    const header = drugSection.querySelector('.section-header');
    if (header) header.insertAdjacentElement('afterend', note);
    else drugSection.insertBefore(note, drugSection.firstChild);
  }
}

/* ── Overview Stats ─────────────────────────────────────────────────────── */
function renderStats() {
  const grid = document.getElementById('stats-grid');
  if (!grid || !medicationsReady()) return;
  const stats = [
    { label: 'Total Medications', value: MEDICATIONS.length },
    { label: 'Antidepressants',   value: MEDICATIONS.filter(m => m.category === 'Antidepressant').length },
    { label: 'Antipsychotics',    value: MEDICATIONS.filter(m => m.category === 'Antipsychotic').length },
    { label: 'Mood Stabilizers',  value: MEDICATIONS.filter(m => m.category === 'Mood Stabilizer').length },
    { label: 'Sleep Medications', value: MEDICATIONS.filter(m => m.category === 'Sleep').length },
    { label: 'QT Prolonging',     value: MEDICATIONS.filter(m => m.qtInterval).length },
  ];
  grid.innerHTML = stats.map(s =>
    `<div class="stat-card"><div class="stat-value">${s.value}</div><div class="stat-label">${s.label}</div></div>`
  ).join('');
}

/* ── Quick Search (overview) ────────────────────────────────────────────── */
function initQuickSearch() {
  const input = document.getElementById('quick-search');
  const dropdown = document.getElementById('search-results');
  // The home hub now uses the unified search widget instead of this drug-only
  // quick search, so these elements may not exist — bail out safely if so.
  if (!input || !dropdown) return;

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { dropdown.innerHTML = ''; return; }
    if (!medicationsReady()) {
      dropdown.innerHTML = '<div class="search-result-item"><div class="drug-meta">Couldn\'t load the medication list. Please refresh.</div></div>';
      return;
    }
    const matches = MEDICATIONS.filter(m =>
      m.name.toLowerCase().includes(q) || m.brandName.toLowerCase().includes(q) ||
      m.class.toLowerCase().includes(q)
    ).slice(0, 8);
    const safeQ = q.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    dropdown.innerHTML = matches.map(m => `
      <div class="search-result-item" data-id="${m.id}" data-drug-id="${m.id}">
        <div class="drug-name">${m.name} <span class="brand-name">(${m.brandName})</span></div>
        <div class="drug-meta">${m.class} &bull; ${m.category}</div>
      </div>
    `).join('') || '<div class="search-result-item"><div class="drug-meta">No matches for "' + safeQ + '"</div></div>';
  });

  dropdown.addEventListener('click', e => {
    const item = e.target.closest('.search-result-item');
    if (!item?.dataset.id) return;
    input.value = '';
    dropdown.innerHTML = '';
    switchSection('drug-table');
    openDrugModal(item.dataset.id);
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.overview-search')) dropdown.innerHTML = '';
  });
}

/* ── Drug-card visual scales (tolerability) & CYP450 fingerprint ─────────── */
const DX_TIER_POS = { none: '7%', minimal: '30%', low: '52%', moderate: '74%', high: '93%' };
function dxScaleRow(label, tier, title) {
  if (!tier) return '';
  const t = String(tier).toLowerCase();
  const pos = DX_TIER_POS[t] || '52%';
  const name = t.charAt(0).toUpperCase() + t.slice(1);
  const titleAttr = title ? ` title="${title}"` : '';
  return `<div class="dx-scale" data-tier="${t}" style="--v:${pos}">
      <span class="dx-scale-label"${titleAttr}>${label}</span>
      <span class="dx-scale-track"><span class="dx-scale-marker"></span></span>
      <span class="dx-scale-tier">${name}</span>
    </div>`;
}
function effectsSectionHTML(drug) {
  const e = drug.effects;
  if (!e) return '';
  const rows = [
    dxScaleRow('Weight gain', e.weight),
    dxScaleRow('Sedation', e.sedation),
    dxScaleRow('Anticholinergic', e.antichol, 'Dry mouth, constipation, urinary retention, blurred vision'),
    dxScaleRow('Sexual', e.sexual, 'Libido, arousal, and orgasm dysfunction'),
    dxScaleRow('QTc effect', e.qt)
  ].filter(Boolean).join('');
  if (!rows) return '';
  return `<div class="modal-section">
      <h4>Tolerability Profile</h4>
      <div class="dx-scales">${rows}</div>
      <div class="dx-scale-ends"><span><em>Lower</em><em>Higher</em></span></div>
      <div class="dx-scale-note">Relative, dose- and patient-dependent estimates; QTc risk is further modified by serum electrolytes, interacting medications, and cardiac history.</div>
      <div class="dx-scale-src">Tiers are PsychoPharmRef clinician-reviewed estimates synthesized from peer-reviewed meta-analyses, FDA labeling via DailyMed, and QT risk sources such as CredibleMeds.</div>
      ${e.review ? '<div class="dx-review-flag">&#9888; Investigator-assigned estimates &mdash; pending clinical review.</div>' : ''}
    </div>`;
}
// p450.induces is an object {enzyme: 'strong'|'moderate'|'weak'}; legacy arrays are
// treated as moderate. 'UGT' (glucuronidation) is modeled alongside the CYP enzymes.
function p450InducerMap(p450) {
  const v = p450 && p450.induces;
  if (!v) return {};
  if (Array.isArray(v)) { const o = {}; v.forEach(e => { o[e] = 'moderate'; }); return o; }
  return v;
}
const P450_EXTRA_KEYS = ['UGT'];
function strengthLetter(v) { return v === 'strong' ? 'S' : v === 'moderate' ? 'M' : 'W'; }

// Label-based notes the CYP model cannot express (PK_SPECIAL_INTERACTIONS in data.js).
function pkSpecialNotes(drugs) {
  const src = typeof PK_SPECIAL_INTERACTIONS !== 'undefined' ? PK_SPECIAL_INTERACTIONS : null;
  if (!src) return [];
  const ids = new Set(drugs.map(d => d.id));
  const out = [];
  (src.pairs || []).forEach(p => {
    if (!ids.has(p.a)) return;
    p.b.forEach(b => { if (ids.has(b)) out.push({ sev: p.sev, tag: p.tag, text: p.text }); });
  });
  (src.drugs || []).forEach(n => { if (ids.has(n.id)) out.push({ sev: n.sev, tag: n.tag, text: n.text }); });
  const rank = { high: 3, mod: 2, low: 1 };
  return out.sort((x, y) => (rank[y.sev] || 0) - (rank[x.sev] || 0));
}
function pkNotesHTML(drugs) {
  const notes = pkSpecialNotes(drugs);
  if (!notes.length) return '';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return notes.map(n => `
        <div class="mc-qt-flag mc-pk-note mc-pk-note--${n.sev}">
          <span class="mc-qt-flag-badge">${esc(n.tag)}</span>
          <div class="mc-qt-flag-text">${esc(n.text)}</div>
        </div>`).join('');
}
function cypFingerprintHTML(p450) {
  if (!p450) return '<span style="color:var(--text-muted)">No significant P450 interactions</span>';
  const sub = new Set(p450.substrate || []);
  const inh = p450.inhibits || {};
  const ind = p450InducerMap(p450);
  const rows = P450_ENZYMES.concat(P450_EXTRA_KEYS).filter(e => sub.has(e) || inh[e] || ind[e]);
  if (!rows.length) return '<span style="color:var(--text-muted)">No significant P450 interactions</span>';
  const none = '<div class="cypfp-cell" title="None">&mdash;</div>';
  const subCell = on => on ? '<div class="cypfp-cell cypfp-cell--sub" title="Substrate">&#10003;</div>' : none;
  const indCell = v => {
    if (!v) return none;
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    return `<div class="cypfp-cell cypfp-cell--ind" title="${cap} inducer">${strengthLetter(v)}</div>`;
  };
  const inhCell = v => {
    if (!v) return none;
    const letter = v === 'strong' ? 'S' : v === 'moderate' ? 'M' : 'W';
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    return `<div class="cypfp-cell cypfp-cell--${v}" title="${cap} inhibitor">${letter}</div>`;
  };
  const body = rows.map(e =>
    `<div class="cypfp-enz">${e.replace('CYP', '')}</div>${subCell(sub.has(e))}${inhCell(inh[e])}${indCell(ind[e])}`
  ).join('');
  return `<div class="cypfp">
      <div></div><div class="cypfp-col">Substrate</div><div class="cypfp-col">Inhibitor</div><div class="cypfp-col">Inducer</div>
      ${body}
    </div>
    <div class="cypfp-legend">
      <span class="cypfp-key"><span class="cypfp-swatch cypfp-swatch--sub"></span>Substrate</span>
      <span class="cypfp-key"><span class="cypfp-swatch cypfp-swatch--strong"></span>S&middot;strong</span>
      <span class="cypfp-key"><span class="cypfp-swatch cypfp-swatch--moderate"></span>M&middot;mod</span>
      <span class="cypfp-key"><span class="cypfp-swatch cypfp-swatch--weak"></span>W&middot;weak inhib.</span>
      <span class="cypfp-key"><span class="cypfp-swatch cypfp-swatch--ind"></span>Inducer (S/M/W)</span>
    </div>`;
}

/* ── Drug hover preview card ─────────────────────────────────────────────── */
function cypHoverSummary(p450) {
  if (!p450) return 'No significant CYP450 interactions';
  const inh = p450.inhibits || {};
  const strong = Object.keys(inh).filter(k => inh[k] === 'strong').map(s => s.replace('CYP', ''));
  const mod    = Object.keys(inh).filter(k => inh[k] === 'moderate').map(s => s.replace('CYP', ''));
  const indMap = p450InducerMap(p450);
  const ind    = Object.keys(indMap).map(s => s.replace('CYP', '') + ' (' + indMap[s] + ')');
  const sub    = (p450.substrate || []).map(s => s.replace('CYP', ''));
  const parts = [];
  if (strong.length) parts.push(`strong inhibitor of ${strong.join(', ')}`);
  if (mod.length)    parts.push(`moderate inhibitor of ${mod.join(', ')}`);
  if (ind.length)    parts.push(`inducer of ${ind.join(', ')}`);
  if (!parts.length && sub.length) parts.push(`substrate of ${sub.slice(0, 3).join(', ')}`);
  return parts.length ? parts.join('; ') : 'No significant CYP450 interactions';
}
function drugHovercardHTML(drug) {
  const e = drug.effects;
  const scales = e ? [
    dxScaleRow('Weight gain', e.weight),
    dxScaleRow('Sedation', e.sedation),
    dxScaleRow('Antichol.', e.antichol),
    dxScaleRow('Sexual', e.sexual),
    dxScaleRow('QTc effect', e.qt)
  ].filter(Boolean).join('') : '';
  return `
    <div class="dhc-head">
      <span class="dhc-name">${drug.name}</span>
      <span class="dhc-sub">${drug.brandName ? drug.brandName + ' &bull; ' : ''}${classBadge(drug.class)}</span>
    </div>
    ${scales ? `<div class="dx-scales dhc-scales">${scales}</div>` : ''}
    <div class="dhc-cyp"><span class="dhc-cyp-lab">CYP450</span> ${cypHoverSummary(drug.p450)}</div>
    ${drug.monitoring ? `<div class="dhc-cyp"><span class="dhc-cyp-lab">Monitor</span> ${escMonitoring(drug.monitoring.summary)}</div>` : ''}
    ${drug.elimination ? `<div class="dhc-cyp"><span class="dhc-cyp-lab">Elimination</span> ${escMonitoring(drug.elimination.summary)}</div>` : ''}
    <div class="dhc-hint">Click for full details</div>`;
}
function escMonitoring(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function eliminationFieldHTML(drug) {
  const e = drug && drug.elimination;
  const summary = e && e.summary ? escMonitoring(e.summary) : '—';
  const note = e && e.note
    ? `<br><small style="color:var(--text-muted)">${escMonitoring(e.note)}</small>`
    : '';
  const cite = e && e.sourceUrl
    ? `<div class="modal-cite">Elimination source: <a href="${escMonitoring(e.sourceUrl)}" target="_blank" rel="noopener">${escMonitoring(e.sourceLabel || 'FDA label')}</a></div>`
    : '';
  return `
      <div class="modal-row">
        <div class="modal-field" style="flex-basis:100%"><label>Elimination</label><div>${summary}${note}</div>${cite}</div>
      </div>`;
}
function monitoringScheduleHTML(drug) {
  const mon = drug && drug.monitoring;
  if (!mon || !mon.schedule || !mon.schedule.length) return '';
  const rows = mon.schedule.map(s =>
    `<li><strong>${escMonitoring(s.item)}</strong> — ${escMonitoring(s.timing)}</li>`
  ).join('');
  const clinical = mon.clinical
    ? `<div style="font-size:13px;color:var(--text-muted);line-height:1.6;margin-top:8px">${escMonitoring(mon.clinical)}</div>`
    : '';
  const source = mon.source ? `<div class="modal-cite">Basis: ${escMonitoring(mon.source)}</div>` : '';
  return `
    <div class="modal-section">
      <h4>Monitoring</h4>
      <ul style="margin:0;padding-left:18px;line-height:1.55;font-size:13px">${rows}</ul>
      ${clinical}
      ${source}
    </div>`;
}
(function initDrugHovercards() {
  // Hover previews are a pointer-only enhancement; tap still opens the modal on touch.
  if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
  let cardEl = null, anchor = null, showTimer = null, hideTimer = null;

  function ensureCard() {
    if (cardEl) return cardEl;
    cardEl = document.createElement('div');
    cardEl.className = 'drug-hovercard';
    cardEl.style.display = 'none';
    cardEl.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    cardEl.addEventListener('mouseleave', scheduleHide);
    document.body.appendChild(cardEl);
    return cardEl;
  }
  function position(a) {
    const r = a.getBoundingClientRect();
    cardEl.style.display = 'block';
    cardEl.style.visibility = 'hidden';
    const cw = cardEl.offsetWidth, ch = cardEl.offsetHeight, gap = 8;
    let left = r.left;
    let top  = r.bottom + gap;
    if (left + cw > window.innerWidth - 8) left = window.innerWidth - 8 - cw;
    if (left < 8) left = 8;
    if (top + ch > window.innerHeight - 8 && r.top - gap - ch > 8) top = r.top - gap - ch;
    cardEl.style.left = Math.round(left) + 'px';
    cardEl.style.top  = Math.round(top) + 'px';
    cardEl.style.visibility = 'visible';
  }
  function show(a) {
    const id = a.dataset.drugId;
    const drug = MEDICATIONS.find(m => m.id === id);
    if (!drug) return;
    ensureCard();
    cardEl.innerHTML = drugHovercardHTML(drug);
    anchor = a;
    position(a);
  }
  function scheduleHide() {
    clearTimeout(showTimer);
    hideTimer = setTimeout(() => { if (cardEl) cardEl.style.display = 'none'; anchor = null; }, 140);
  }
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const a = e.target.closest('[data-drug-id]');
    if (!a) return;
    if (a === anchor) { clearTimeout(hideTimer); return; }
    clearTimeout(showTimer); clearTimeout(hideTimer);
    showTimer = setTimeout(() => show(a), 220);
  });
  document.addEventListener('pointerout', e => {
    const a = e.target.closest('[data-drug-id]');
    if (!a) return;
    const to = e.relatedTarget;
    if (to && (a.contains(to) || (cardEl && cardEl.contains(to)))) return;
    clearTimeout(showTimer);
    scheduleHide();
  });
  window.addEventListener('scroll', () => {
    if (cardEl && cardEl.style.display !== 'none') { clearTimeout(showTimer); if (cardEl) cardEl.style.display = 'none'; anchor = null; }
  }, true);
})();

/* ── Drug Modal ─────────────────────────────────────────────────────────── */
function openDrugModal(id) {
  const drug = MEDICATIONS.find(m => m.id === id);
  if (!drug) return;

  const modal  = document.getElementById('drug-modal');
  const body   = document.getElementById('modal-body');

  const dev  = drug.development;
  const dose = drug.dosing;
  const devDosingHTML = (dev || dose) ? `
    <div class="modal-section">
      <h4>Development &amp; Dosing</h4>
      ${dev ? `
      <div class="modal-row">
        <div class="modal-field"><label>Discovered / Synthesized</label><div>${dev.discoveryYear ?? '—'}</div></div>
        <div class="modal-field"><label>First FDA Approval</label><div>${dev.fdaApprovalYear ?? '—'}</div></div>
      </div>
      <div class="modal-row">
        <div class="modal-field"><label>Originator (Developer / Patent Holder)</label><div>${dev.originator ?? '—'}</div></div>
      </div>` : ''}
      ${dose ? `
      <div class="modal-row">
        <div class="modal-field"><label>Starting Dose</label><div>${dose.start ?? '—'}</div></div>
        <div class="modal-field"><label>Usual Target</label><div>${dose.target ?? '—'}</div></div>
      </div>
      <div class="modal-row">
        <div class="modal-field"><label>Maximum</label><div>${dose.max ?? '—'}</div></div>
      </div>
      ${dose.formulations ? `<div class="modal-row"><div class="modal-field" style="flex-basis:100%"><label>Formulations</label><div>${dose.formulations}</div></div></div>` : ''}
      ${dose.citation ? `<div class="modal-cite">Dosing source: <a href="${dose.citation.url}" target="_blank" rel="noopener">${dose.citation.label}</a></div>` : ''}
      ` : ''}
    </div>` : '';

  body.innerHTML = `
    <div class="modal-drug-name">${drug.name}</div>
    <div class="modal-brand">${drug.brandName} &bull; ${classBadge(drug.class)}</div>

    ${devDosingHTML}
    ${buildAdministrationHTML(drug.id)}
    <div class="modal-section">
      <h4>Pharmacokinetics</h4>
      <div class="modal-row">
        <div class="modal-field"><label>Half-Life (Parent)</label><div>${drug.halfLife.drug}</div></div>
        <div class="modal-field"><label>Active Metabolites</label><div>${drug.halfLife.metabolites}</div></div>
      </div>
      ${eliminationFieldHTML(drug)}
      <div class="modal-row">
        <div class="modal-field"><label>Protein Binding</label><div>${drug.proteinBinding != null ? drug.proteinBinding + '%' + (drug.proteinBindingNote ? `<br><small style="color:var(--text-muted)">${drug.proteinBindingNote}</small>` : '') : (drug.proteinBindingNote || 'N/A')}</div></div>
        <div class="modal-field"><label>Active Enantiomer</label><div>${drug.activeEnantiomer.has ? '✓ ' + drug.activeEnantiomer.name : '—'}</div></div>
      </div>
    </div>

    ${effectsSectionHTML(drug)}

    <div class="modal-section">
      <h4>P450 Interactions</h4>
      ${cypFingerprintHTML(drug.p450)}
    </div>

    <div class="modal-section">
      <h4>Dosing Considerations</h4>
      <div class="modal-row">
        <div class="modal-field"><label>Renal Impairment</label><div>${drug.renalImpairment.modified ? `<span class="modified-yes">Requires adjustment</span><br><small>${[drug.renalImpairment.moderate && 'Moderate: '+drug.renalImpairment.moderate, drug.renalImpairment.severe && 'Severe: '+drug.renalImpairment.severe].filter(Boolean).join('<br>')}</small>` : '<span class="no-badge">No adjustment needed</span>'}</div></div>
        <div class="modal-field"><label>Hepatic Impairment</label><div>${drug.hepaticImpairment.modified ? `<span class="modified-yes">Requires adjustment</span><br><small>${drug.hepaticImpairment.notes}</small>` : '<span class="no-badge">No adjustment needed</span>'}</div></div>
      </div>
      <div class="modal-row">
        <div class="modal-field"><label>Geriatric Dosing</label><div>${drug.geriatricDosing.modified ? `<span class="modified-yes">Modified</span><br><small>${drug.geriatricDosing.notes}</small>` : '<span class="no-badge">No specific change</span>'}</div></div>
        <div class="modal-field"><label>QT Prolongation</label><div>${drug.qtInterval ? '<span class="yes-badge">Yes – monitor ECG</span>' : '<span class="no-badge">Not significant</span>'}</div></div>
      </div>
    </div>

    ${monitoringScheduleHTML(drug)}

    <div class="modal-section">
      <h4>Pre / Post-Synaptic Binding</h4>
      <div class="modal-syn-list">${synapticModalHTML(drug.id)}</div>
    </div>

    ${drug.indications?.length ? `
  <div class="modal-section">
    <h4>FDA-Approved Indications</h4>
    <div class="modal-indications">
      ${drug.indications.map(ind => `
        <div class="modal-ind-row">
          <span class="modal-ind-use">${ind.use}</span>
          <span class="modal-ind-year">${ind.year}</span>
        </div>`).join('')}
    </div>
  </div>` : ''}
    ${drug.mechanism ? `<div class="modal-section"><h4>Mechanism</h4><div style="font-size:13px;color:var(--text-muted);line-height:1.7">${drug.mechanism}</div></div>` : ''}
    ${buildPerinatalHTML(drug.id)}
    ${buildBlackBoxHTML(drug.id)}
    ${buildSideEffectsHTML(drug.id)}
  `;

  modal.classList.remove('hidden');
}

/* ── FDA Safety Data Helpers ──────────────────────────────────────────────── */
function buildAdministrationHTML(drugId) {
  const a = typeof ADMINISTRATION_DATA !== 'undefined' ? ADMINISTRATION_DATA[drugId] : null;
  if (!a) return '';
  const pearls = (a.pearls || []).map(p => `<li>${p}</li>`).join('');
  return `
  <div class="modal-section">
    <h4>How to Take</h4>
    <div class="modal-row">
      <div class="modal-field"><label>Food</label><div>${a.food || '\u2014'}</div></div>
      <div class="modal-field"><label>Timing</label><div>${a.timing || '\u2014'}</div></div>
    </div>
    ${pearls ? `<div class="modal-row"><div class="modal-field" style="flex-basis:100%"><label>Counseling Pearls</label><ul style="margin:6px 0 0 0;padding-left:18px;line-height:1.6;font-size:13px;color:var(--text)">${pearls}</ul></div></div>` : ''}
  </div>`;
}

function buildBlackBoxHTML(drugId) {
  const safety = typeof FDA_SAFETY_DATA !== 'undefined' ? FDA_SAFETY_DATA[drugId] : null;
  if (!safety) return '';
  const boxed = Array.isArray(safety.blackBoxWarnings) ? safety.blackBoxWarnings : [];
  const key   = Array.isArray(safety.keyWarnings) ? safety.keyWarnings : [];
  let html = '';
  if (boxed.length) html += `
  <div class="modal-section modal-bbw">
    <h4>&#9888; FDA Black Box Warnings</h4>
    <div class="bbw-container">
      ${boxed.map(w => `<div class="bbw-item">${w}</div>`).join('')}
    </div>
  </div>`;
  if (key.length) html += `
  <div class="modal-section modal-keywarn">
    <h4>Key Warnings (not boxed)</h4>
    <div class="kw-container">
      ${key.map(w => `<div class="kw-item">${w}</div>`).join('')}
    </div>
  </div>`;
  return html;
}

function buildSideEffectsHTML(drugId) {
  const safety = typeof FDA_SAFETY_DATA !== 'undefined' ? FDA_SAFETY_DATA[drugId] : null;
  if (!safety || !safety.sideEffects) return '';
  const systems = Object.keys(safety.sideEffects);
  if (!systems.length) return '';
  return `
  <div class="modal-section">
    <h4>Common Side Effects</h4>
    <div class="se-grid">
      ${systems.map(sys => `
        <div class="se-category">
          <div class="se-system">${sys}</div>
          <div class="se-list">${safety.sideEffects[sys].map(se => `<span class="se-tag">${se}</span>`).join('')}</div>
        </div>`).join('')}
    </div>
  </div>`;
}

document.getElementById('modal-close').addEventListener('click', () => {
  document.getElementById('drug-modal').classList.add('hidden');
});
document.getElementById('drug-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
});

/* ── BHI Medication Reference Card ──────────────────────────────────────── */
// Primary-care-facing reference. Dosing prose (starting / stopping / missed /
// converting), context, and the FDA package-insert link live in
// js/bhi-references.js keyed by the drug id. Additional clinical detail
// (mechanism, indications, dose adjustments, pregnancy/lactation, common side
// effects) is pulled LIVE from the existing database (MEDICATIONS,
// PERINATAL_DATA, FDA_SAFETY_DATA) so there is a single source of truth.
//
// The card (HTML) and the EMR copy (plain text) are both generated from one
// section model (bhiSections) so they can never drift apart.

function bhiEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Source attribution adapts to the link type: direct FDA PDF vs. DailyMed (NLM).
function bhiSourceParts(ref) {
  var isDailyMed = /dailymed\.nlm\.nih\.gov/i.test(ref.fdaLabel || '');
  if (isDailyMed) {
    return { prefix: 'Source (FDA prescribing information via DailyMed): ', linkText: 'DailyMed label' };
  }
  return {
    prefix: 'Source (FDA package insert' + (ref.fdaLabelDate ? ', ' + ref.fdaLabelDate : '') + '): ',
    linkText: 'FDA prescribing information (PDF)'
  };
}

function bhiSections(id, ref) {
  var med    = (typeof MEDICATIONS    !== 'undefined') ? MEDICATIONS.find(function(m){ return m.id === id; }) : null;
  var safety = (typeof FDA_SAFETY_DATA !== 'undefined') ? FDA_SAFETY_DATA[id] : null;
  var peri   = (typeof PERINATAL_DATA !== 'undefined') ? PERINATAL_DATA[id] : null;
  var S = [];

  // Overview (highlighted context box, from bhi-references.js)
  S.push({ label: 'Overview', text: ref.context, context: true });

  // FDA Black Box Warnings (from FDA_SAFETY_DATA) — surfaced prominently
  if (safety && safety.blackBoxWarnings && safety.blackBoxWarnings.length) {
    S.push({ label: 'FDA Black Box Warnings', bbw: safety.blackBoxWarnings });
  }
  if (safety && safety.keyWarnings && safety.keyWarnings.length) {
    S.push({ label: 'Key Warnings (not boxed)', text: safety.keyWarnings.join(' \u2022 ') });
  }

  // Mechanism (from MEDICATIONS)
  if (med && med.mechanism) S.push({ label: 'Mechanism', text: med.mechanism });

  // FDA-approved indications (from MEDICATIONS)
  if (med && med.indications && med.indications.length) {
    var ind = med.indications.map(function(i){ return i.use + (i.year ? ' (' + i.year + ')' : ''); });
    S.push({ label: 'FDA-Approved Indications', text: ind.join('; '), chips: ind });
  }

  // Dosing prose (from bhi-references.js)
  S.push({ label: 'Starting',    text: ref.starting });
  S.push({ label: 'Stopping',    text: ref.stopping });
  S.push({ label: 'Missed doses', text: ref.missed });
  S.push({ label: 'Converting to / from another medication', text: ref.converting });

  // Dose adjustments (from MEDICATIONS). Always prefer the notes field — the
  // `modified` boolean alone understates risk (many meds flagged false still
  // carry "use with caution / avoid in severe" guidance in their notes).
  if (med) {
    function adjLine(label, obj) {
      if (!obj) return label + ': Not specified';
      if (obj.notes) return label + ': ' + obj.notes;
      return label + ': ' + (obj.modified ? 'Requires adjustment' : 'No adjustment needed');
    }
    var adj = [];
    adj.push(adjLine('Renal', med.renalImpairment));
    adj.push(adjLine('Hepatic', med.hepaticImpairment));
    adj.push(adjLine('Geriatric', med.geriatricDosing));
    adj.push('QT: ' + (med.qtInterval ? 'Prolongs QT — consider ECG monitoring' : 'Not significant'));
    S.push({ label: 'Renal / Hepatic / Geriatric / QT', lines: adj });
  }

  if (med && med.monitoring && med.monitoring.schedule && med.monitoring.schedule.length) {
    var monLines = med.monitoring.schedule.map(function(s){ return s.item + ': ' + s.timing; });
    if (med.monitoring.clinical) monLines.push('Clinical: ' + med.monitoring.clinical);
    if (med.monitoring.source) monLines.push('Basis: ' + med.monitoring.source);
    S.push({ label: 'Monitoring', lines: monLines });
  }

  // Pregnancy & Lactation (from PERINATAL_DATA)
  if (peri) {
    var pl = [];
    if (peri.pregnancy) {
      pl.push('Pregnancy: former FDA Cat. ' + (peri.pregnancy.fdaCategory || '—') + ' (pre-2015)' +
              (peri.pregnancy.risk ? ' (' + peri.pregnancy.risk + ')' : '') +
              (peri.pregnancy.notes ? '. ' + peri.pregnancy.notes : ''));
    }
    if (peri.breastfeeding) {
      pl.push('Breastfeeding: Hale ' + (peri.breastfeeding.hale || '—') +
              (peri.breastfeeding.rid ? ', RID ' + peri.breastfeeding.rid : '') +
              (peri.breastfeeding.risk ? ' (' + peri.breastfeeding.risk + ')' : '') +
              (peri.breastfeeding.notes ? '. ' + peri.breastfeeding.notes : ''));
    }
    if (pl.length) S.push({ label: 'Pregnancy & Lactation', lines: pl });
  }

  // Common side effects (from FDA_SAFETY_DATA)
  if (safety && safety.sideEffects) {
    var sys = Object.keys(safety.sideEffects);
    if (sys.length) {
      var seText = sys.map(function(k){ return k + ': ' + safety.sideEffects[k].join(', '); });
      S.push({ label: 'Common Side Effects', text: seText.join('; '), se: safety.sideEffects });
    }
  }

  return S;
}

function bhiSectionHtml(s) {
  var head = '<h4>' + bhiEsc(s.label) + '</h4>';
  var cls  = s.context ? 'bhi-section bhi-context' : (s.bbw ? 'bhi-section bhi-bbw' : 'bhi-section');
  var inner;
  if (s.bbw) {
    head = '<h4>&#9888; ' + bhiEsc(s.label) + '</h4>';
    inner = s.bbw.map(function(w){ return '<div class="bhi-bbw-item">' + bhiEsc(w) + '</div>'; }).join('');
  } else if (s.se) {
    inner = '<div class="bhi-se-grid">' + Object.keys(s.se).map(function(k){
      return '<div class="bhi-se-cat"><span class="bhi-se-sys">' + bhiEsc(k) + '</span>' +
        s.se[k].map(function(x){ return '<span class="bhi-se-tag">' + bhiEsc(x) + '</span>'; }).join('') +
      '</div>';
    }).join('') + '</div>';
  } else if (s.chips) {
    inner = '<div class="bhi-chips">' + s.chips.map(function(c){ return '<span class="bhi-chip">' + bhiEsc(c) + '</span>'; }).join('') + '</div>';
  } else if (s.lines) {
    inner = '<p>' + s.lines.map(bhiEsc).join('<br>') + '</p>';
  } else {
    inner = '<p>' + bhiEsc(s.text) + '</p>';
  }
  return '<div class="' + cls + '">' + head + inner + '</div>';
}

function bhiPlainText(id, ref) {
  // Plain-text version for pasting into the EMR note (no markup, EMR-safe).
  var lines = [];
  lines.push('--------------------------------------------------');
  lines.push('General information about ' + ref.generic + ' (' + ref.brand + ').');
  lines.push('');
  lines.push(ref.generic + ' (' + ref.brand + ') — ' + ref.classLine);
  bhiSections(id, ref).forEach(function(s){
    lines.push('');
    if (s.bbw) {
      lines.push('** FDA BLACK BOX WARNINGS **');
      s.bbw.forEach(function(w){ lines.push('  - ' + w); });
    } else if (s.lines) {
      lines.push(s.label + ':');
      s.lines.forEach(function(l){ lines.push('  ' + l); });
    } else if (s.se) {
      lines.push(s.label + ': ' + Object.keys(s.se).map(function(k){ return k + ': ' + s.se[k].join(', '); }).join('; '));
    } else if (s.chips) {
      lines.push(s.label + ': ' + s.chips.join('; '));
    } else {
      lines.push(s.label + ': ' + s.text);
    }
  });
  lines.push('');
  lines.push(bhiSourceParts(ref).prefix + ref.fdaLabel);
  lines.push('--------------------------------------------------');
  return lines.join('\n');
}

function bhiRichHtml(id, ref) {
  // Rich-text (HTML) version — EMRs that accept formatting render real bold
  // labels/headers and horizontal rules; plain-text fields use bhiPlainText().
  var out = [];
  out.push('<hr>');
  out.push('<p><b>General information about ' + bhiEsc(ref.generic) + ' (' + bhiEsc(ref.brand) + ').</b></p>');
  out.push('<p><b>' + bhiEsc(ref.generic) + ' (' + bhiEsc(ref.brand) + ')</b> \u2014 ' + bhiEsc(ref.classLine) + '</p>');
  bhiSections(id, ref).forEach(function(s) {
    if (s.bbw) {
      out.push('<p><b>\u26A0 FDA Black Box Warnings</b><br>' +
        s.bbw.map(function(w) { return '&nbsp;&nbsp;\u2022 ' + bhiEsc(w); }).join('<br>') + '</p>');
    } else if (s.lines) {
      out.push('<p><b>' + bhiEsc(s.label) + ':</b><br>' +
        s.lines.map(function(l) { return '&nbsp;&nbsp;' + bhiEsc(l); }).join('<br>') + '</p>');
    } else if (s.se) {
      out.push('<p><b>' + bhiEsc(s.label) + ':</b> ' +
        bhiEsc(Object.keys(s.se).map(function(k) { return k + ': ' + s.se[k].join(', '); }).join('; ')) + '</p>');
    } else if (s.chips) {
      out.push('<p><b>' + bhiEsc(s.label) + ':</b> ' + bhiEsc(s.chips.join('; ')) + '</p>');
    } else {
      out.push('<p><b>' + bhiEsc(s.label) + ':</b> ' + bhiEsc(s.text) + '</p>');
    }
  });
  var sp = bhiSourceParts(ref);
  out.push('<p>' + bhiEsc(sp.prefix) + '<a href="' + bhiEsc(ref.fdaLabel) + '">' + bhiEsc(ref.fdaLabel) + '</a></p>');
  out.push('<hr>');
  return '<div>' + out.join('') + '</div>';
}

function openBhiCard(id) {
  var ref = (typeof BHI_REFERENCES !== 'undefined') ? BHI_REFERENCES[id] : null;
  if (!ref) return;

  var body = document.getElementById('bhi-modal-body');
  body.innerHTML =
    '<div class="bhi-card-name">' + bhiEsc(ref.generic) + '</div>' +
    '<div class="bhi-card-brand">' + bhiEsc(ref.brand) + ' &bull; ' + bhiEsc(ref.classLine) + '</div>' +
    '<div class="bhi-actions bhi-actions-top">' +
      '<button class="bhi-copy-btn" id="bhi-copy-btn">Copy for EMR</button>' +
      '<span class="bhi-copy-note">Copies a plain-text version to paste into your note.</span>' +
    '</div>' +
    bhiSections(id, ref).map(bhiSectionHtml).join('') +
    '<div class="bhi-source">' + bhiEsc(bhiSourceParts(ref).prefix) +
      '<a href="' + bhiEsc(ref.fdaLabel) + '" target="_blank" rel="noopener">' + bhiEsc(bhiSourceParts(ref).linkText) + '</a></div>';

  var copyBtn = document.getElementById('bhi-copy-btn');
  copyBtn.addEventListener('click', function() {
    bhiCopyToClipboard(bhiPlainText(id, ref), copyBtn, bhiRichHtml(id, ref));
  });

  document.getElementById('bhi-modal').classList.remove('hidden');
}

// Self-contained copy (ToolUtils is only lazy-loaded on tool pages, not here).
function bhiCopyToClipboard(text, btn, html) {
  var original = btn.textContent;
  function feedback(ok) {
    btn.textContent = ok ? 'Copied!' : 'Copy failed';
    btn.classList.toggle('bhi-copied', ok);
    setTimeout(function() {
      btn.textContent = original;
      btn.classList.remove('bhi-copied');
    }, 2000);
  }
  function legacy() {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function writePlain() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function() { feedback(true); })
        .catch(function() { feedback(legacy()); });
    } else {
      feedback(legacy());
    }
  }
  // Prefer copying rich text (real bold) + plain together: rich EMR note fields
  // render the formatting, plain-text fields fall back to the clean text version.
  if (html && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
    try {
      var item = new ClipboardItem({
        'text/html':  new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' })
      });
      navigator.clipboard.write([item]).then(function() { feedback(true); })
        .catch(function() { writePlain(); });
    } catch (e) {
      writePlain();
    }
  } else {
    writePlain();
  }
}

(function initBhiModal() {
  var modal = document.getElementById('bhi-modal');
  if (!modal) return;
  var closeBtn = document.getElementById('bhi-modal-close');
  if (closeBtn) closeBtn.addEventListener('click', function() { modal.classList.add('hidden'); });
  modal.addEventListener('click', function(e) {
    if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
  });
})();

/* ── Synaptic Binding Helpers ───────────────────────────────────────────── */
const LOC_META = {
  pre:  { label: 'PRE',  cls: 'syn-pre',  title: 'Pre-synaptic' },
  post: { label: 'POST', cls: 'syn-post', title: 'Post-synaptic' },
  both: { label: 'BOTH', cls: 'syn-both', title: 'Pre- & Post-synaptic' },
};

function synapticCell(drugId) {
  const entries = SYNAPTIC_BINDING[drugId];
  if (!entries || !entries.length) return '<span class="no-badge">—</span>';
  return entries.map(e => {
    const m = LOC_META[e.loc];
    return `<div class="syn-row" title="${e.detail}">
      <span class="syn-badge ${m.cls}">${m.label}</span>
      <span class="syn-targets">${e.label}</span>
    </div>`;
  }).join('');
}

function synapticModalHTML(drugId) {
  const entries = SYNAPTIC_BINDING[drugId];
  if (!entries || !entries.length) return '<span style="color:var(--text-muted)">No synaptic location data available</span>';
  return entries.map(e => {
    const m = LOC_META[e.loc];
    return `<div class="modal-syn-row">
      <span class="syn-badge ${m.cls}">${m.title}</span>
      <div>
        <div style="font-weight:600;font-size:13px;margin-bottom:2px">${e.label}</div>
        <div style="font-size:12px;color:var(--text-muted);line-height:1.5">${e.detail}</div>
      </div>
    </div>`;
  }).join('');
}

/* ── Perinatal Modal Section ────────────────────────────────────────────── */
function buildPerinatalHTML(drugId) {
  const p = typeof PERINATAL_DATA !== 'undefined' ? PERINATAL_DATA[drugId] : null;
  if (!p) return '';
  const badge = risk => {
    const b = PERINATAL_RISK_BADGE[risk] || PERINATAL_RISK_BADGE.unknown;
    return `<span class="peri-badge ${b.cls}">${b.label}</span>`;
  };
  const preg = p.pregnancy;
  const bf   = p.breastfeeding;
  const pregHTML = preg ? `
    <div class="modal-field">
      <label>Pregnancy</label>
      <div>${badge(preg.risk)}${preg.fdaCategory ? ` <span class="peri-cat" title="${PERI_FORMER_CAT_TITLE}">Former FDA Cat. ${preg.fdaCategory}</span>` : ''}
        ${preg.notes ? `<br><small>${preg.notes}</small>` : ''}
      </div>
    </div>` : '';
  const bfHTML = bf ? `
    <div class="modal-field">
      <label>Breastfeeding</label>
      <div>${badge(bf.risk)}${bf.hale && bf.hale !== 'unknown' ? ` <span class="peri-cat">Hale ${bf.hale}</span>` : ''}${bf.rid ? ` <span class="peri-rid">RID ${bf.rid}</span>` : ''}
        ${bf.notes ? `<br><small>${bf.notes}</small>` : ''}
      </div>
    </div>` : '';
  if (!pregHTML && !bfHTML) return '';
  return `
  <div class="modal-section">
    <h4>Pregnancy &amp; Lactation</h4>
    <div class="modal-row">${pregHTML}${bfHTML}</div>
    <div class="peri-source">RID = Relative Infant Dose (% of weight-adjusted maternal dose); &lt;10% generally considered compatible. Established published figures (Hale's, LactMed); verify against a current lactation reference before clinical decisions.</div>
  </div>`;
}

/* ── Perinatal Cell Helpers ─────────────────────────────────────────────── */
const PERINATAL_RISK_BADGE = {
  low:     { cls: 'peri-low',     label: 'Compatible'  },
  caution: { cls: 'peri-caution', label: 'Caution'     },
  avoid:   { cls: 'peri-avoid',   label: 'Avoid'       },
  unknown: { cls: 'peri-unknown', label: 'Unknown'     },
};

const PERI_FORMER_CAT_TITLE = 'Former FDA letter category (pre-2015). Letter categories were retired under the 2015 Pregnancy and Lactation Labeling Rule (PLLR); see notes and current labeling.';
function perinatalCell(data, isBF = false) {
  if (!data) return '<span class="no-badge">—</span>';
  const b = PERINATAL_RISK_BADGE[data.risk] || PERINATAL_RISK_BADGE.unknown;
  const cat = isBF
    ? (data.hale && data.hale !== 'unknown' ? `<span class="peri-cat">Hale ${data.hale}</span>` : '')
    : (data.fdaCategory ? `<span class="peri-cat" title="${PERI_FORMER_CAT_TITLE}">Former Cat. ${data.fdaCategory}</span>` : '');
  const rid = (isBF && data.rid)
    ? `<span class="peri-rid" title="Relative Infant Dose">RID ${data.rid}</span>`
    : '';
  const title = (data.notes || '').replace(/"/g, '&quot;');
  return `<div class="peri-cell" title="${title}">
    <span class="peri-badge ${b.cls}">${b.label}</span>${cat}${rid}
  </div>`;
}

/* ── Drug Database Table ────────────────────────────────────────────────── */
let sortCol = 'name';
let sortDir = 1;
let tableSearch = '';
let categoryFilter = '';
let sideEffectSort = ''; // key into SIDE_EFFECT_PROFILES, or ''
let sideEffectSort2 = ''; // optional second trait; orders within the primary risk band
let sortDir2 = 1;

function visibleMeds() {
  if (!medicationsReady()) return [];
  const filtered = MEDICATIONS.filter(m => {
    if (!activeClasses.has(m.class)) return false;
    if (categoryFilter && m.category !== categoryFilter) return false;
    if (window.Routes && activeRoutes.size) {
      const rts = window.Routes.routesFor(m.id);
      if (!rts.some(rt => activeRoutes.has(rt))) return false;
    }
    if (tableSearch) {
      const q = tableSearch.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.brandName.toLowerCase().includes(q) || m.class.toLowerCase().includes(q);
    }
    return true;
  });

  if (sideEffectSort) {
    // Scores are continuous 0–100, so an exact-tie secondary key almost never
    // fires. Group by the primary trait's risk band (riskLabel cutoffs), then
    // order by the secondary score inside each band.
    return filtered.sort((a, b) => {
      const sa = sideEffectScore(a, sideEffectSort);
      const sb = sideEffectScore(b, sideEffectSort);
      if (sa === null && sb === null) return a.name.localeCompare(b.name);
      if (sa === null) return 1;
      if (sb === null) return -1;
      if (!sideEffectSort2) return sortDir * (sa - sb) || a.name.localeCompare(b.name);
      const d1 = riskBand(sa) - riskBand(sb);
      if (d1) return sortDir * d1;
      const ta = sideEffectScore(a, sideEffectSort2);
      const tb = sideEffectScore(b, sideEffectSort2);
      if (ta === null && tb === null) return sortDir * (sa - sb) || a.name.localeCompare(b.name);
      if (ta === null) return 1;
      if (tb === null) return -1;
      return (sortDir2 * (ta - tb)) || (sortDir * (sa - sb)) || a.name.localeCompare(b.name);
    });
  }

  // Antipsychotic curated-risk sort (lipid / glucose / EPS columns)
  if (sortCol === 'apLipid' || sortCol === 'apGlucose' || sortCol === 'apEps') {
    const dim = sortCol === 'apLipid' ? 'lipid' : sortCol === 'apGlucose' ? 'glucose' : 'eps';
    const ORD = { vlow: 1, low: 2, mod: 3, high: 4, vhigh: 5 };
    return filtered.sort((a, b) => {
      const va = ORD[ANTIPSYCHOTIC_AE_RISK[a.id]?.[dim]] ?? 99;
      const vb = ORD[ANTIPSYCHOTIC_AE_RISK[b.id]?.[dim]] ?? 99;
      return va !== vb ? sortDir * (va - vb) : a.name.localeCompare(b.name);
    });
  }

  // Perinatal risk sort
  const RISK_ORDER = { low: 1, caution: 2, avoid: 3, unknown: 4 };
  if (sortCol === 'pregnancy' || sortCol === 'breastfeeding') {
    return filtered.sort((a, b) => {
      const pa = PERINATAL_DATA[a.id]?.[sortCol]?.risk ?? 'unknown';
      const pb = PERINATAL_DATA[b.id]?.[sortCol]?.risk ?? 'unknown';
      const diff = (RISK_ORDER[pa] ?? 4) - (RISK_ORDER[pb] ?? 4);
      return diff !== 0 ? sortDir * diff : a.name.localeCompare(b.name);
    });
  }

  return filtered.sort((a, b) => {
    let av = a[sortCol] ?? '';
    let bv = b[sortCol] ?? '';
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av < bv) return -sortDir;
    if (av > bv) return  sortDir;
    return 0;
  });
}

function seRiskCell(drug, seKey) {
  const score = sideEffectScore(drug, seKey);
  const risk = riskLabel(score);
  return risk
    ? `<td><span class="risk-badge ${risk.cls}">${risk.text}</span><span class="risk-score">${score}</span></td>`
    : `<td><span class="no-badge">N/A</span></td>`;
}

function renderDrugTable() {
  if (!medicationsReady()) return;
  const meds  = visibleMeds();
  const tbody = document.getElementById('main-tbody');
  const showSE = !!sideEffectSort;
  const showSE2 = !!(showSE && sideEffectSort2);
  const showAP = categoryFilter === 'Antipsychotic';
  const colCount = (showSE ? 17 : 16) + (showSE2 ? 1 : 0) + (showAP ? 3 : 0);
  const primaryProfile = showSE ? SIDE_EFFECT_PROFILES[sideEffectSort] : null;

  tbody.innerHTML = meds.map((m, i) => {
    const renal = m.renalImpairment.modified
      ? `<span class="modified-yes">Yes</span>`
      : `<span class="no-badge">No</span>`;
    const hepatic = m.hepaticImpairment.modified
      ? `<span class="modified-yes">Yes</span>`
      : `<span class="no-badge">No</span>`;
    const geriatric = m.geriatricDosing.modified
      ? `<span class="modified-yes">Yes</span>`
      : `<span class="no-badge">No</span>`;
    const qt = m.qtInterval
      ? `<span class="yes-badge">Yes</span>`
      : `<span class="no-badge">No</span>`;
    const pb = m.proteinBinding != null ? m.proteinBinding + '%' : (m.proteinBindingNote ? `<span title="${m.proteinBindingNote.replace(/"/g, '&quot;')}">—*</span>` : '—');
    const enan = m.activeEnantiomer.has
      ? `<span style="color:var(--accent)">Yes</span>`
      : `<span class="no-badge">No</span>`;

    const chartBtn = m.receptorKi
      ? `<button class="chart-btn" data-id="${m.id}" data-call="jumpToReceptorChart" data-arg="${m.id}">View Chart</button>`
      : `<span class="no-badge">${m.mechanism ? 'See mechanism' : '—'}</span>`;

    const synapticHTML = synapticCell(m.id);

    const routeHTML = window.Routes
      ? window.Routes.sorted(m.id).map(rt => {
          const note = window.Routes.noteFor(m.id, rt);
          const on = activeRoutes.has(rt) && activeRoutes.size < Object.keys(window.Routes.ROUTES).length;
          return `<span class="route-badge${on ? ' route-badge--on' : ''}"${note ? ` title="${note.replace(/"/g, '&quot;')}"` : ''}>${window.Routes.short(rt)}</span>`;
        }).join('')
      : '—';

    const seCell = showSE ? seRiskCell(m, sideEffectSort) : '';
    const seCell2 = showSE2 ? seRiskCell(m, sideEffectSort2) : '';

    const pData = PERINATAL_DATA[m.id];
    const pregCell = perinatalCell(pData?.pregnancy);
    const bfCell   = perinatalCell(pData?.breastfeeding, true);

    const hasBhi = typeof BHI_REFERENCES !== 'undefined' && BHI_REFERENCES[m.id];
    const bhiCell = hasBhi
      ? `<button class="bhi-btn" data-id="${m.id}" data-call="openBhiCard" data-arg="${m.id}">View / Copy</button>`
      : `<span class="no-badge">—</span>`;

    let bandRow = '';
    if (showSE2) {
      const band = riskBand(sideEffectScore(m, sideEffectSort));
      const prev = i === 0 ? null : riskBand(sideEffectScore(meds[i - 1], sideEffectSort));
      if (band !== prev) {
        const lab = riskLabel(sideEffectScore(m, sideEffectSort));
        bandRow = `<tr class="se-band-row"><td colspan="${colCount}">${lab ? lab.text : 'Unscored'} · ${primaryProfile.label}</td></tr>`;
      }
    }

    return bandRow + `<tr>
      <td class="drug-name-cell" data-drug-id="${m.id}" style="cursor:pointer" data-call="openDrugModal" data-arg="${m.id}">${m.name} <span class="brand-name">(${m.brandName})</span></td>
      ${seCell}
      ${seCell2}
      <td>${classBadge(m.class)}</td>
      <td class="col-bhi">${bhiCell}</td>
      <td>${enan}</td>
      <td style="white-space:nowrap">${m.halfLife.drug}</td>
      <td style="font-size:12px;color:var(--text-muted)">${m.halfLife.metabolites}</td>
      <td>${renal}</td>
      <td>${hepatic}</td>
      <td>${geriatric}</td>
      <td>${qt}</td>
      ${apRiskCell(m.id, 'lipid')}
      ${apRiskCell(m.id, 'glucose')}
      ${apRiskCell(m.id, 'eps')}
      <td>${pb}</td>
      <td>${pregCell}</td>
      <td>${bfCell}</td>
      <td class="col-route">${routeHTML}</td>
      <td>${synapticHTML}</td>
      <td>${chartBtn}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="${colCount}" style="text-align:center;padding:24px;color:var(--text-muted)">No medications match current filters.</td></tr>`;

  // Show/hide the SE risk column header
  const seHeader = document.getElementById('th-se-risk');
  seHeader.style.display = showSE ? '' : 'none';
  if (showSE) {
    const profile = SIDE_EFFECT_PROFILES[sideEffectSort];
    seHeader.textContent = profile.label + ' Risk';
  }
  const seHeader2 = document.getElementById('th-se-risk2');
  if (seHeader2) {
    seHeader2.style.display = showSE2 ? '' : 'none';
    if (showSE2) seHeader2.textContent = SIDE_EFFECT_PROFILES[sideEffectSort2].label + ' Risk';
  }

  // Show/hide the antipsychotic-only risk columns (lipid / glucose / EPS).
  // Both the <th>s and every <td class="col-ap-risk"> carry the class, so a
  // single toggled class on the table controls all of them.
  const mainTable = document.getElementById('main-table');
  if (mainTable) mainTable.classList.toggle('show-ap-cols', showAP);

  // Update sort arrows
  document.querySelectorAll('th.sortable').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (!sideEffectSort && th.dataset.col === sortCol) {
      th.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');
    }
  });

  // Update SE sort direction indicator
  const seBtn = document.getElementById('se-sort-dir');
  if (seBtn) seBtn.textContent = sortDir === 1 ? 'Least → Most risky' : 'Most → Least risky';
  const seBtn2 = document.getElementById('se-sort2-dir');
  if (seBtn2) seBtn2.textContent = sortDir2 === 1 ? 'Least → Most risky' : 'Most → Least risky';
}

// Sorting
document.querySelectorAll('th.sortable').forEach(th => {
  th.addEventListener('click', () => {
    if (sortCol === th.dataset.col) sortDir *= -1;
    else { sortCol = th.dataset.col; sortDir = 1; }
    renderDrugTable();
  });
});

// Search
document.getElementById('table-search').addEventListener('input', e => {
  tableSearch = e.target.value;
  renderDrugTable();
});

// Category filter
document.getElementById('category-filter').addEventListener('change', e => {
  categoryFilter = e.target.value;
  renderDrugTable();
});

function rebuildSecondarySortOptions() {
  const sel = document.getElementById('se-sort2');
  const label = document.getElementById('se-sort2-label');
  const primary = document.getElementById('se-sort');
  if (!sel || !primary) return;
  const show = !!sideEffectSort;
  if (label) label.style.display = show ? '' : 'none';
  sel.style.display = show ? '' : 'none';
  if (!show) {
    sideEffectSort2 = '';
    sortDir2 = 1;
    sel.innerHTML = '<option value="">— None —</option>';
    const dir = document.getElementById('se-sort2-dir');
    if (dir) dir.style.display = 'none';
    return;
  }
  if (sideEffectSort2 === sideEffectSort) {
    sideEffectSort2 = '';
    sortDir2 = 1;
  }
  const options = ['<option value="">— None —</option>'];
  Array.from(primary.options).forEach(opt => {
    if (!opt.value || opt.value === sideEffectSort) return;
    const selected = opt.value === sideEffectSort2 ? ' selected' : '';
    options.push(`<option value="${opt.value}"${selected}>${opt.textContent}</option>`);
  });
  sel.innerHTML = options.join('');
  if (sideEffectSort2 && ![...sel.options].some(o => o.value === sideEffectSort2)) sideEffectSort2 = '';
  const dir = document.getElementById('se-sort2-dir');
  if (dir) dir.style.display = sideEffectSort2 ? '' : 'none';
}

// Side effect sort dropdown
document.getElementById('se-sort').addEventListener('change', e => {
  sideEffectSort = e.target.value;
  sortDir = 1; // default least → most risky
  if (!sideEffectSort || sideEffectSort === sideEffectSort2) {
    sideEffectSort2 = '';
    sortDir2 = 1;
  }
  document.getElementById('se-sort-dir').style.display = sideEffectSort ? '' : 'none';
  rebuildSecondarySortOptions();
  renderDrugTable();
});

const seSort2El = document.getElementById('se-sort2');
if (seSort2El) seSort2El.addEventListener('change', e => {
  sideEffectSort2 = e.target.value === sideEffectSort ? '' : e.target.value;
  sortDir2 = 1;
  const dir = document.getElementById('se-sort2-dir');
  if (dir) dir.style.display = sideEffectSort2 ? '' : 'none';
  renderDrugTable();
});

// Side effect sort direction toggles. Each button flips only its own trait.
document.getElementById('se-sort-dir').addEventListener('click', () => {
  if (!sideEffectSort) return;
  sortDir *= -1;
  renderDrugTable();
});

const seSort2DirEl = document.getElementById('se-sort2-dir');
if (seSort2DirEl) seSort2DirEl.addEventListener('click', () => {
  if (!sideEffectSort2) return;
  sortDir2 *= -1;
  renderDrugTable();
});

// P450 category filter — the standalone P450 tab was folded into the Drug
// Database (per-drug detail modal), so this control may not exist.
(function () {
  const p450Cat = document.getElementById('p450-category');
  if (p450Cat) p450Cat.addEventListener('change', e => renderP450Table(e.target.value));
})();

/* ── P450 Table ─────────────────────────────────────────────────────────── */
function p450Cell(drug, enzyme) {
  const parts = [];
  if (drug.p450.substrate?.includes(enzyme))
    parts.push('<span class="badge badge-substrate">S</span>');
  if (drug.p450.inhibits?.[enzyme]) {
    const str = drug.p450.inhibits[enzyme];
    const cls = str === 'strong' ? 'strong' : str === 'moderate' ? 'moderate' : 'weak';
    const label = str === 'strong' ? 'Inh-S' : str === 'moderate' ? 'Inh-M' : 'Inh-W';
    parts.push(`<span class="badge badge-${cls}">${label}</span>`);
  }
  const indStr = p450InducerMap(drug.p450)[enzyme];
  if (indStr)
    parts.push(`<span class="badge badge-inducer" title="${indStr} inducer">Ind-${strengthLetter(indStr)}</span>`);
  return parts.length ? parts.join(' ') : `<span style="color:var(--border)">—</span>`;
}

function renderP450Table(catFilter = '') {
  const tbody = document.getElementById('p450-tbody');
  if (!tbody || !medicationsReady()) return;  // standalone P450 table removed; data now lives in the drug detail modal
  let meds = MEDICATIONS.filter(m => activeClasses.has(m.class));
  if (catFilter) meds = meds.filter(m => m.category === catFilter);

  tbody.innerHTML = meds.map(m => `
    <tr>
      <td class="drug-name-cell" data-drug-id="${m.id}" style="cursor:pointer;white-space:nowrap" data-call="openDrugModal" data-arg="${m.id}">${m.name} <span class="brand-name">(${m.brandName})</span></td>
      <td>${classBadge(m.class)}</td>
      ${P450_ENZYMES.map(e => `<td class="p450-cell">${p450Cell(m, e)}</td>`).join('')}
    </tr>
  `).join('');
}

/* ── Drug Selector for Receptor Charts ──────────────────────────────────── */
function populateDrugSelect() {
  if (!medicationsReady()) return;
  const sel = document.getElementById('drug-select');
  if (!sel) return;
  const groups = {};
  MEDICATIONS.forEach(m => {
    if (!groups[m.category]) groups[m.category] = [];
    groups[m.category].push(m);
  });
  sel.innerHTML = '<option value="">-- Choose a drug --</option>' +
    Object.entries(groups).map(([cat, meds]) =>
      `<optgroup label="${cat}">${meds.map(m =>
        `<option value="${m.id}">${m.name} (${m.brandName.toUpperCase()})</option>`
      ).join('')}</optgroup>`
    ).join('');
}

let pieChartInst = null;

function renderPieChart(drug) {
  const container = document.getElementById('pie-container');
  const noData    = document.getElementById('no-receptor-data');

  if (!drug.receptorKi) {
    container.classList.add('hidden');
    noData.classList.remove('hidden');
    noData.innerHTML = `<strong>${drug.name}</strong> — ${drug.mechanism || 'No receptor binding data available for this medication.'}`
      + (drug.receptorNote ? `<div class="ki-note" style="margin-top:8px;font-size:13px;color:var(--text-muted)">${drug.receptorNote}</div>` : '');
    return;
  }

  const data = receptorPieData(drug);
  if (!data) {
    container.classList.add('hidden');
    noData.classList.remove('hidden');
    noData.innerHTML = `<strong>${drug.name}</strong> — No significant receptor affinity data (Ki ≥ 5000 nM for all receptors).`;
    return;
  }

  noData.classList.add('hidden');
  container.classList.remove('hidden');

  // Header info
  document.getElementById('pie-drug-info').innerHTML = `
    <h3>${drug.name} <span style="font-weight:400;font-size:16px;color:var(--text-muted)">(${drug.brandName})</span></h3>
    <p>${classBadge(drug.class)} &bull; Relative receptor affinity (1/Ki normalized). Only receptors with Ki &lt; 5000 nM shown.</p>
    ${drug.receptorNote ? `<p class="ki-note" style="font-size:13px;color:var(--text-muted);margin:4px 0 0">&#9432; ${drug.receptorNote}</p>` : ''}
    <p class="ki-footnote" style="font-size:12px;color:var(--text-muted);margin:4px 0 0">Ki values vary 2–5&times; between studies; displayed values are representative human-receptor data (FDA labels where available). 10,000 nM = no meaningful binding.</p>
  `;

  // Ki table
  const allReceptors = Object.keys(drug.receptorKi).sort((a, b) => drug.receptorKi[a] - drug.receptorKi[b]);
  document.getElementById('ki-tbody').innerHTML = allReceptors.map(r => {
    const ki = drug.receptorKi[r];
    // pKi = -log10(Ki in M) = 9 - log10(Ki in nM)
    const pkiNum = ki < 10000 ? 9 - Math.log10(ki) : null;
    const pkiVal = pkiNum != null ? pkiNum.toFixed(2) : null;
    const barW = pkiNum != null ? Math.max(0, Math.min(100, (pkiNum / 11) * 100)) : 0;
    const color = getColor(r);
    const actBadge = ki < 10000 ? actionBadge(drug.id, r) : '<span style="color:var(--text-muted)">—</span>';
    return `<tr>
      <td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color};margin-right:6px;vertical-align:middle"></span>${r}</td>
      <td>${ki >= 10000 ? '>10,000' : ki.toLocaleString()}</td>
      <td>${actBadge}</td>
      <td>
        <span class="affinity-bar" style="width:${barW}px;background:${color}"></span>
        <span class="affinity-label">${affinityLabel(ki)} ${pkiVal ? '(pKi '+pkiVal+')' : ''}</span>
      </td>
    </tr>`;
  }).join('');

  // Pie chart
  const colors = data.labels.map(r => getColor(r));
  const ctx = document.getElementById('pie-chart').getContext('2d');
  if (pieChartInst) { pieChartInst.destroy(); pieChartInst = null; }
  pieChartInst = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: data.labels,
      datasets: [{ data: data.values, backgroundColor: colors, borderColor: '#f5f0e8', borderWidth: 2 }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#6b6050', font: { size: 11 }, padding: 10 }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              const r      = ctx.label;
              const ki     = drug.receptorKi[r];
              const action = getReceptorAction(drug.id, r);
              return ` ${r}: Ki = ${ki} nM | ${action} (${ctx.parsed.toFixed(1)}%)`;
            }
          }
        }
      }
    }
  });
}

document.getElementById('drug-select').addEventListener('change', e => {
  const drug = MEDICATIONS.find(m => m.id === e.target.value);
  const emptyState = document.getElementById('pie-empty-state');
  if (drug) {
    if (emptyState) emptyState.classList.add('hidden');
    renderPieChart(drug);
  } else {
    if (emptyState) emptyState.classList.remove('hidden');
    document.getElementById('pie-container').classList.add('hidden');
    document.getElementById('no-receptor-data').classList.add('hidden');
  }
});

/* ── Class Bar Chart ────────────────────────────────────────────────────── */
let barChartInst = null;
let activeReceptors = new Set(typeof RECEPTOR_LIST !== 'undefined' ? RECEPTOR_LIST : []);

function renderReceptorToggles() {
  if (typeof RECEPTOR_LIST === 'undefined') return;
  const wrap = document.getElementById('receptor-toggles');
  if (!wrap) return;
  wrap.innerHTML = RECEPTOR_LIST.map(r => {
    const color = getColor(r);
    return `<button class="receptor-toggle-btn active" data-receptor="${r}"
      style="background:${color}22;color:${color};border-color:${color}66"
      data-call="toggleReceptor" data-arg="${r}" data-with-el="last">${r}</button>`;
  }).join('');
}

function toggleReceptor(receptor, btn) {
  if (activeReceptors.has(receptor)) {
    activeReceptors.delete(receptor);
    btn.classList.remove('active');
  } else {
    activeReceptors.add(receptor);
    btn.classList.add('active');
  }
  renderBarChart();
}

// pKi for a drug/receptor pair, or null if binding is negligible (Ki ≥ 10,000 nM).
function classPki(m, r) {
  const ki = m.receptorKi?.[r];
  return (ki && ki < 10000) ? (9 - Math.log10(ki)) : null;
}

// Order receptor columns so the ones a class is MOST active at sit on the left:
// primary key = how many drugs in the class bind it, secondary = total affinity,
// tie-break = canonical RECEPTOR_LIST order. Receptors the class never binds
// fall to the right, keeping every column present but relevance-sorted.
function sortReceptorsByClassActivity(meds, receptors) {
  return receptors.slice().sort((a, b) => {
    let na = 0, sa = 0, nb = 0, sb = 0;
    meds.forEach(m => {
      const pa = classPki(m, a); if (pa != null) { na++; sa += pa; }
      const pb = classPki(m, b); if (pb != null) { nb++; sb += pb; }
    });
    if (nb !== na) return nb - na;
    if (sb !== sa) return sb - sa;
    return RECEPTOR_LIST.indexOf(a) - RECEPTOR_LIST.indexOf(b);
  });
}

// Classes whose targets aren't part of the monoamine/receptor-Ki panel. Shown as
// an explanatory note instead of an empty grid (no fabricated affinity values).
const CLASS_MECH_NOTE = {
  'Gabapentinoid': 'Gabapentin and pregabalin bind the α2δ auxiliary subunit of voltage-gated calcium channels — not classic neurotransmitter receptors. No receptor-affinity (Ki) data applies, so this class has no heat-map columns.',
  'Neuroactive Steroid': 'Brexanolone and zuranolone are positive allosteric modulators at synaptic and extrasynaptic GABA-A receptors. Their action is functional modulation rather than competitive (orthosteric) binding, so no receptor Ki values are represented here.',
  'NMDA Antagonist': 'Esketamine is an uncompetitive NMDA-receptor channel blocker, with additional σ-1 and μ/κ-opioid activity. These targets are not part of the monoamine Ki panel, so no heat-map columns apply.',
  'MAOI': 'Phenelzine and tranylcypromine irreversibly inhibit monoamine oxidase A and B (an enzyme, not a receptor), raising synaptic serotonin, norepinephrine, and dopamine. No receptor-affinity (Ki) data applies.',
  'Mood Stabilizer': 'This class acts on ion channels, second-messenger enzymes (e.g., GSK-3, inositol monophosphatase), and GABA/glutamate signaling rather than the monoamine receptors in this panel, so no Ki values are charted.',
  'Beta Blocker': 'Propranolol blocks β1/β2-adrenergic receptors; β-receptors are not part of this panel, so no Ki values are charted.',
  'Combination': 'Auvelity: dextromethorphan is an NMDA-receptor antagonist and σ-1 agonist; bupropion inhibits NET/DAT and CYP2D6 (raising dextromethorphan levels). See bupropion (NDRI) for its transporter Ki values.',
  'Muscarinic Agonist': 'Cobenfy: xanomeline is an M1/M4-preferring muscarinic AGONIST (M1–M5 Ki 10, 12, 17, 7, 22 nM); trospium is a peripherally restricted muscarinic antagonist. Agonist binding is not charted so it is not mistaken for anticholinergic activity.',
  'NRI': 'Atomoxetine and viloxazine are norepinephrine reuptake inhibitors (viloxazine also has 5-HT2B antagonist / 5-HT2C agonist activity). Their binding values are pending source verification and are not yet charted.',
  'VMAT2 Inhibitor': 'Valbenazine and deutetrabenazine inhibit the vesicular monoamine transporter 2 (VMAT2), which is not in this panel. Valbenazine Ki ~150 nM (active metabolite [+]-α-HTBZ ~3 nM), with no appreciable binding at D2, 5-HT, adrenergic, H1, or muscarinic receptors.',
  'Opioid Antagonist': 'Naltrexone is a competitive mu-opioid (and kappa/delta) receptor antagonist; opioid receptors are not part of this panel.',
  'Partial Opioid Agonist': 'Buprenorphine is a high-affinity partial mu-opioid agonist and kappa antagonist; opioid receptors are not part of this panel.',
};

function renderBarChart() {
  const cls  = document.getElementById('class-select').value;
  const meds = MEDICATIONS.filter(m => m.class === cls && m.receptorKi);
  const receptors = sortReceptorsByClassActivity(
    meds, RECEPTOR_LIST.filter(r => activeReceptors.has(r)));

  // Classes with no Ki data: clear the old chart and explain instead of leaving it stale.
  const barCanvas = document.getElementById('bar-chart');
  let barEmpty = document.getElementById('bar-chart-empty');
  if (!barEmpty && barCanvas) {
    barEmpty = document.createElement('div');
    barEmpty.id = 'bar-chart-empty';
    barEmpty.style.cssText = 'display:none;padding:18px 20px;color:#6b6050;line-height:1.6;font-size:13px';
    barCanvas.parentNode.insertBefore(barEmpty, barCanvas);
  }
  if (!meds.length) {
    if (barChartInst) { barChartInst.destroy(); barChartInst = null; }
    if (barCanvas) barCanvas.style.display = 'none';
    if (barEmpty) {
      const note = CLASS_MECH_NOTE[cls];
      barEmpty.innerHTML = '<strong>No receptor-affinity data for this class.</strong>' + (note ? '<br>' + note : '');
      barEmpty.style.display = '';
    }
    return;
  }
  if (barCanvas) barCanvas.style.display = '';
  if (barEmpty) barEmpty.style.display = 'none';
  if (!receptors.length) return;

  const ctx = barCanvas.getContext('2d');
  if (barChartInst) { barChartInst.destroy(); barChartInst = null; }

  barChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: meds.map(m => m.name),
      datasets: receptors.map(r => ({
        label: r,
        data: meds.map(m => {
          const ki = m.receptorKi?.[r];
          return (ki && ki < 10000) ? parseFloat((9 - Math.log10(ki)).toFixed(2)) : null;
        }),
        backgroundColor: getColor(r) + 'cc',
        borderColor: getColor(r),
        borderWidth: 1,
        borderRadius: 3,
      }))
    },
    options: {
      responsive: true,
      scales: {
        x: {
          ticks: { color: '#6b6050', font: { size: 12 } },
          grid: { color: '#e2dbd0' }
        },
        y: {
          min: 4,
          title: {
            display: true,
            text: 'pKi (−log₁₀ Ki nM) — Higher = Stronger Affinity',
            color: '#6b6050',
            font: { size: 12 }
          },
          ticks: { color: '#6b6050', font: { size: 11 } },
          grid: { color: '#e2dbd0' }
        }
      },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#6b6050', font: { size: 11 }, padding: 10, boxWidth: 14 }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              const drug   = meds[ctx.dataIndex];
              const r      = ctx.dataset.label;
              const ki     = drug.receptorKi?.[r];
              const action = ki ? getReceptorAction(drug.id, r) : null;
              return ki ? ` ${r}: pKi ${ctx.parsed.y.toFixed(2)} (Ki = ${ki} nM) | ${action}` : null;
            }
          }
        }
      }
    }
  });
}

document.getElementById('class-select').addEventListener('change', renderBarChart);

/* ── Class Heatmap (pKi by receptor) ────────────────────────────────────── */
// Sequential green scale mapped to pKi. Solves the tall-bar dynamic-range
// problem: SERT (pKi ~9) and weak off-targets (pKi ~5) both read clearly
// because intensity, not height, encodes affinity.
const HM_PKI_MIN = 4;      // floor of the color scale
const HM_PKI_MAX = 9.5;    // ceiling of the color scale

// Three-stop gradient: pale cream (weak) → gold (moderate) → deep green
// (strong). Distinct hues make mid-range affinities easier to tell apart
// than a single-hue ramp, and it stays on-brand (--accent2 gold, --accent green).
const HM_STOPS = [
  { t: 0,   rgb: [244, 239, 216] },   // pale cream
  { t: 0.5, rgb: [224, 168, 40]  },   // gold
  { t: 1,   rgb: [45, 94, 30]    }    // deep green
];

function hmColor(pki) {
  let t = (pki - HM_PKI_MIN) / (HM_PKI_MAX - HM_PKI_MIN);
  t = Math.max(0, Math.min(1, t));
  const a = t <= 0.5 ? HM_STOPS[0] : HM_STOPS[1];
  const b = t <= 0.5 ? HM_STOPS[1] : HM_STOPS[2];
  const lt = (t - a.t) / (b.t - a.t);
  const rgb = a.rgb.map((c, i) => Math.round(c + (b.rgb[i] - c) * lt));
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return { css: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`, dark: lum < 0.55 };
}

function renderHeatmap() {
  const cls  = document.getElementById('class-select').value;
  const meds = MEDICATIONS.filter(m => m.class === cls && m.receptorKi);
  const table = document.getElementById('rb-hm-table');
  const legend = document.getElementById('rb-hm-legend');
  if (!table) return;

  // Class exists in the dropdown but no drug in it has receptor-Ki data
  // (targets outside the monoamine panel). Explain rather than show blanks.
  if (!meds.length) {
    const note = CLASS_MECH_NOTE[cls];
    table.innerHTML = '<tbody><tr><td style="padding:18px 20px;color:#6b6050;line-height:1.6;font-size:13px">' +
      (note
        ? '<strong>No receptor-affinity data for this class.</strong><br>' + note
        : 'Select at least one drug class and receptor to display the heatmap.') +
      '</td></tr></tbody>';
    if (legend) legend.innerHTML = '';
    return;
  }

  // All toggled receptors, ordered so the class's most-active columns lead.
  const receptors = sortReceptorsByClassActivity(
    meds, RECEPTOR_LIST.filter(r => activeReceptors.has(r)));

  if (!receptors.length) {
    table.innerHTML = '<tbody><tr><td style="padding:20px;color:#8a8172">' +
      'Select at least one receptor to display the heatmap.</td></tr></tbody>';
    if (legend) legend.innerHTML = '';
    return;
  }

  const pkiOf = classPki;

  let head = '<thead><tr><th class="rb-hm-corner">Drug</th>';
  receptors.forEach(r => {
    head += `<th style="border-bottom-color:${getColor(r)}">${r}</th>`;
  });
  head += '</tr></thead>';

  let body = '<tbody>';
  meds.forEach(m => {
    body += `<tr><th>${m.name}</th>`;
    receptors.forEach(r => {
      const pki = pkiOf(m, r);
      if (pki == null) {
        body += '<td class="rb-hm-cell rb-hm-empty" title="' +
          `${m.name} — ${r}: no significant binding (Ki ≥ 10,000 nM)">·</td>`;
      } else {
        const c = hmColor(pki);
        const ki = m.receptorKi[r];
        const action = getReceptorAction(m.id, r);
        const tip = `${m.name} — ${r}: pKi ${pki.toFixed(2)} (Ki = ${ki} nM)` +
          (action ? ` | ${action}` : '');
        body += `<td class="rb-hm-cell" style="background:${c.css};color:${c.dark ? '#fff' : '#3a3222'}" ` +
          `title="${tip.replace(/"/g, '&quot;')}">${pki.toFixed(1)}</td>`;
      }
    });
    body += '</tr>';
  });
  body += '</tbody>';

  table.innerHTML = head + body;

  // Legend: gradient bar + N/A swatch
  if (legend) {
    const grad = `linear-gradient(to right, ${hmColor(HM_PKI_MIN).css}, ` +
      `${hmColor((HM_PKI_MIN + HM_PKI_MAX) / 2).css}, ${hmColor(HM_PKI_MAX).css})`;
    legend.innerHTML =
      `<span>Weaker</span>` +
      `<span class="rb-hm-bar" style="background:${grad}"></span>` +
      `<span>Stronger&nbsp;&nbsp;(pKi ${HM_PKI_MIN} → ${HM_PKI_MAX}+)</span>` +
      `<span class="rb-hm-na"><span></span>&nbsp;= Ki ≥ 10,000 nM (negligible)</span>`;
  }
}
window.renderHeatmap = renderHeatmap;

/* ── Side-by-Side Drug Comparison ───────────────────────────────────────── */
let compareChartInst = null;
let comparePieInstA = null;
let comparePieInstB = null;
let compareView = 'bar';           // 'bar' | 'pie' | 'heat' | 'tree'
let compareDrugs = { a: null, b: null };

function populateCompareSelects() {
  if (!medicationsReady()) return;
  const selA = document.getElementById('compare-a');
  const selB = document.getElementById('compare-b');
  if (!selA || !selB) return;
  const sorted = [...MEDICATIONS].filter(m => m.receptorKi).sort((a,b) => a.name.localeCompare(b.name));
  const opts = sorted.map(m => `<option value="${m.id}">${m.name} (${m.brandName.toUpperCase()})</option>`).join('');
  selA.innerHTML = '<option value="">-- Select drug --</option>' + opts;
  selB.innerHTML = '<option value="">-- Select drug --</option>' + opts;
}

// Receptors where at least one of the two drugs has meaningful affinity.
function compareReceptors(drugA, drugB) {
  return RECEPTOR_LIST.filter(r =>
    (drugA.receptorKi[r] && drugA.receptorKi[r] < 10000) ||
    (drugB.receptorKi[r] && drugB.receptorKi[r] < 10000)
  );
}

// Entry point: reads the two selects, stores state, shows/hides the container.
function renderCompareChart() {
  const idA = document.getElementById('compare-a').value;
  const idB = document.getElementById('compare-b').value;
  const container = document.getElementById('compare-container');
  const empty     = document.getElementById('compare-empty');

  if (!idA || !idB) {
    container.classList.add('hidden');
    empty.classList.toggle('hidden', !idA && !idB);
    if (compareChartInst) { compareChartInst.destroy(); compareChartInst = null; }
    if (comparePieInstA) { comparePieInstA.destroy(); comparePieInstA = null; }
    if (comparePieInstB) { comparePieInstB.destroy(); comparePieInstB = null; }
    compareDrugs = { a: null, b: null };
    return;
  }

  const drugA = MEDICATIONS.find(m => m.id === idA);
  const drugB = MEDICATIONS.find(m => m.id === idB);
  if (!drugA?.receptorKi || !drugB?.receptorKi) return;

  compareDrugs = { a: drugA, b: drugB };
  container.classList.remove('hidden');
  empty.classList.add('hidden');

  renderCompareViews();
  renderCompareFlags(drugA, drugB);
  renderCompareTable(drugA, drugB);
}

/* ── Interaction flags: additive QT + CYP450 conflicts between the pair ───── */
// A pharmacokinetic conflict exists when one drug inhibits or induces a CYP
// enzyme that the OTHER drug is a substrate of (so its levels rise or fall).
const CMP_SEV_RANK = { strong: 3, moderate: 2, weak: 1 };
function cmpP450Fields(med) {
  const p = med.p450 || {};
  return { substrate: p.substrate || [], inhibits: p.inhibits || {}, induces: p450InducerMap(p) };
}
function cmpP450Conflicts(drugA, drugB) {
  const out = [];
  const scan = (actor, target) => {
    const a = cmpP450Fields(actor), b = cmpP450Fields(target);
    for (const e in a.inhibits) {
      if (b.substrate.indexOf(e) !== -1) {
        out.push({ enzyme: e, actor: actor.name, target: target.name, effect: 'inhibits', strength: a.inhibits[e] });
      }
    }
    for (const e in a.induces) {
      if (b.substrate.indexOf(e) !== -1) {
        out.push({ enzyme: e, actor: actor.name, target: target.name, effect: 'induces', strength: a.induces[e] });
      }
    }
  };
  scan(drugA, drugB);
  scan(drugB, drugA);
  out.sort((x, y) => {
    const rx = CMP_SEV_RANK[x.strength] || 0;
    const ry = CMP_SEV_RANK[y.strength] || 0;
    return ry - rx;
  });
  return out;
}
function cmpConflictSeverity(list) {
  let max = 0;
  list.forEach(c => {
    const r = CMP_SEV_RANK[c.strength] || 0;
    if (r > max) max = r;
  });
  return max;
}
function renderCompareFlags(drugA, drugB) {
  const wrap = document.getElementById('compare-flags-wrap');
  if (!wrap) return;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const conflicts = cmpP450Conflicts(drugA, drugB);
  const qt = !!drugA.qtInterval && !!drugB.qtInterval;
  const notes = pkSpecialNotes([drugA, drugB]);

  if (!qt && !conflicts.length && !notes.length) {
    wrap.innerHTML = '<div class="cmp-flags cmp-flags--clear"><span class="cmp-flag-dot">&#10003;</span>'
      + 'No additive QT or known P450 interaction between ' + esc(drugA.name) + ' and ' + esc(drugB.name) + '.</div>';
    return;
  }
  const NOTE_RANK = { high: 3, mod: 2, low: 1 };
  const sev = Math.max(cmpConflictSeverity(conflicts), ...notes.map(n => NOTE_RANK[n.sev] || 0), 0);
  const lvl = qt ? 'high' : (sev >= 3 ? 'high' : (sev === 2 ? 'mod' : 'low'));
  let html = '<div class="cmp-flags cmp-flags--' + lvl + '">';
  html += '<div class="cmp-flags-title">&#9888; Interaction flags</div>';
  if (qt) {
    html += '<div class="cmp-flag"><span class="cmp-flag-badge cmp-flag-badge--qt">QT</span>'
      + 'Additive QT prolongation &mdash; both agents prolong QT. Avoid combining or monitor ECG and electrolytes.</div>';
  }
  notes.forEach(n => {
    html += '<div class="cmp-flag"><span class="cmp-flag-badge cmp-flag-badge--' + n.sev + '">' + esc(n.tag) + '</span>' + esc(n.text) + '</div>';
  });
  conflicts.forEach(c => {
    const bsev = c.strength === 'strong' ? 'high' : (c.strength === 'moderate' ? 'mod' : 'low');
    html += '<div class="cmp-flag"><span class="cmp-flag-badge cmp-flag-badge--' + bsev + '">' + esc(c.enzyme) + '</span>'
      + esc(c.actor) + (c.effect === 'induces'
          ? ' (' + esc(c.strength) + ' ' + esc(c.enzyme) + ' inducer) &rarr; &darr; ' + esc(c.target) + ' levels'
          : ' (' + esc(c.strength) + ' ' + esc(c.enzyme) + ' inhibitor) &rarr; &uarr; ' + esc(c.target) + ' levels')
      + '</div>';
  });
  wrap.innerHTML = html + '</div>';
}

// Toggle between bar / pie / heatmap / treemap views.
function switchCompareView(view) {
  compareView = view;
  const barWrap  = document.getElementById('compare-bar-wrap');
  const pieWrap  = document.getElementById('compare-pie-wrap');
  const heatWrap = document.getElementById('compare-heatmap-wrap');
  const treeWrap = document.getElementById('compare-treemap-wrap');
  const btnBar  = document.getElementById('cmp-view-bar');
  const btnPie  = document.getElementById('cmp-view-pie');
  const btnHeat = document.getElementById('cmp-view-heat');
  const btnTree = document.getElementById('cmp-view-tree');
  [barWrap, pieWrap, heatWrap, treeWrap].forEach(el => { if (el) el.style.display = 'none'; });
  [btnBar, btnPie, btnHeat, btnTree].forEach(el => { if (el) el.classList.remove('rb-vt-active'); });
  if (view === 'pie')       { pieWrap.style.display = '';  btnPie.classList.add('rb-vt-active'); }
  else if (view === 'heat') { heatWrap.style.display = ''; btnHeat.classList.add('rb-vt-active'); }
  else if (view === 'tree') { treeWrap.style.display = ''; btnTree.classList.add('rb-vt-active'); }
  else                      { barWrap.style.display = '';  btnBar.classList.add('rb-vt-active'); }
  renderCompareViews();
}
window.switchCompareView = switchCompareView;

// Renders whichever view is currently active (only the visible one — Chart.js
// and the treemap need real layout dimensions, which display:none removes).
function renderCompareViews() {
  const drugA = compareDrugs.a, drugB = compareDrugs.b;
  if (!drugA || !drugB) return;
  const receptors = compareReceptors(drugA, drugB);
  if (compareView === 'pie')       renderComparePie(drugA, drugB);
  else if (compareView === 'heat') renderCompareHeatmap(drugA, drugB, receptors);
  else if (compareView === 'tree') { if (window.renderCompareTreemap) window.renderCompareTreemap(drugA, drugB); }
  else                             renderCompareBar(drugA, drugB, receptors);
}

// Two side-by-side pie charts — same 1/Ki normalization & colors as the
// single-drug Receptor Binding Profiles pie.
function renderComparePie(drugA, drugB) {
  const build = (drug, canvasId, titleId, prevInst) => {
    if (prevInst) { prevInst.destroy(); }
    const titleEl = document.getElementById(titleId);
    if (titleEl) titleEl.innerHTML =
      `${drug.name} <span style="font-weight:400;color:var(--text-muted)">(${drug.brandName})</span>`;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const data = receptorPieData(drug);
    const ctx = canvas.getContext('2d');
    if (!data) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return null;
    }
    const colors = data.labels.map(r => getColor(r));
    return new Chart(ctx, {
      type: 'pie',
      data: {
        labels: data.labels,
        datasets: [{ data: data.values, backgroundColor: colors, borderColor: '#f5f0e8', borderWidth: 2 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#6b6050', font: { size: 11 }, padding: 8 } },
          tooltip: {
            callbacks: {
              label: ctx => {
                const r      = ctx.label;
                const ki     = drug.receptorKi[r];
                const action = getReceptorAction(drug.id, r);
                return ` ${r}: Ki = ${ki} nM | ${action} (${ctx.parsed.toFixed(1)}%)`;
              }
            }
          }
        }
      }
    });
  };
  comparePieInstA = build(drugA, 'compare-pie-a', 'compare-pie-title-a', comparePieInstA);
  comparePieInstB = build(drugB, 'compare-pie-b', 'compare-pie-title-b', comparePieInstB);
}

function renderCompareBar(drugA, drugB, receptors) {
  const toBar = (drug, r) => {
    const ki = drug.receptorKi?.[r];
    return (ki && ki < 10000) ? parseFloat((9 - Math.log10(ki)).toFixed(2)) : null;
  };

  const ctx = document.getElementById('compare-chart').getContext('2d');
  if (compareChartInst) { compareChartInst.destroy(); compareChartInst = null; }

  const colorA = '#4a7c35';
  const colorB = '#8b6914';

  compareChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: receptors,
      datasets: [
        {
          label: drugA.name,
          data: receptors.map(r => toBar(drugA, r)),
          backgroundColor: colorA + 'cc',
          borderColor: colorA,
          borderWidth: 1,
          borderRadius: 3,
        },
        {
          label: drugB.name,
          data: receptors.map(r => toBar(drugB, r)),
          backgroundColor: colorB + 'cc',
          borderColor: colorB,
          borderWidth: 1,
          borderRadius: 3,
        }
      ]
    },
    options: {
      responsive: true,
      // Fill the fixed-height .compare-canvas-box wrapper instead of growing
      // the canvas to width/2 (which overflowed the viewport).
      maintainAspectRatio: false,
      scales: {
        x: {
          ticks: { color: '#6b6050', font: { size: 12 } },
          grid:  { color: '#e2dbd0' }
        },
        y: {
          min: 4,
          title: { display: true, text: 'pKi (−log₁₀ Ki nM) — Higher = Stronger Affinity', color: '#6b6050', font: { size: 12 } },
          ticks: { color: '#6b6050', font: { size: 11 } },
          grid:  { color: '#e2dbd0' }
        }
      },
      plugins: {
        legend: { position: 'top', labels: { color: '#6b6050', font: { size: 12 }, padding: 16, boxWidth: 14 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const drug   = ctx.datasetIndex === 0 ? drugA : drugB;
              const r      = receptors[ctx.dataIndex];
              const ki     = drug.receptorKi?.[r];
              const action = ki ? getReceptorAction(drug.id, r) : null;
              return ki ? ` ${drug.name} — ${r}: pKi ${ctx.parsed.y.toFixed(2)} (Ki = ${ki} nM) | ${action}` : null;
            }
          }
        }
      }
    }
  });
}

// Two-drug heatmap: rows = drugs, columns = receptors, color intensity = pKi.
function renderCompareHeatmap(drugA, drugB, receptors) {
  const table  = document.getElementById('compare-hm-table');
  const legend = document.getElementById('compare-hm-legend');
  if (!table) return;

  if (!receptors.length) {
    table.innerHTML = '<tbody><tr><td style="padding:20px;color:#8a8172">' +
      'Neither drug has significant receptor-Ki data to compare.</td></tr></tbody>';
    if (legend) legend.innerHTML = '';
    return;
  }

  const pkiOf = (m, r) => {
    const ki = m.receptorKi?.[r];
    return (ki && ki < 10000) ? (9 - Math.log10(ki)) : null;
  };

  let head = '<thead><tr><th class="rb-hm-corner">Drug</th>';
  receptors.forEach(r => { head += `<th style="border-bottom-color:${getColor(r)}">${r}</th>`; });
  head += '</tr></thead>';

  let body = '<tbody>';
  [drugA, drugB].forEach(m => {
    body += `<tr><th>${m.name}</th>`;
    receptors.forEach(r => {
      const pki = pkiOf(m, r);
      if (pki == null) {
        body += '<td class="rb-hm-cell rb-hm-empty" title="' +
          `${m.name} — ${r}: no significant binding (Ki ≥ 10,000 nM)">·</td>`;
      } else {
        const c = hmColor(pki);
        const ki = m.receptorKi[r];
        const action = getReceptorAction(m.id, r);
        const tip = `${m.name} — ${r}: pKi ${pki.toFixed(2)} (Ki = ${ki} nM)` +
          (action ? ` | ${action}` : '');
        body += `<td class="rb-hm-cell" style="background:${c.css};color:${c.dark ? '#fff' : '#3a3222'}" ` +
          `title="${tip.replace(/"/g, '&quot;')}">${pki.toFixed(1)}</td>`;
      }
    });
    body += '</tr>';
  });
  body += '</tbody>';
  table.innerHTML = head + body;

  if (legend) {
    const grad = `linear-gradient(to right, ${hmColor(HM_PKI_MIN).css}, ` +
      `${hmColor((HM_PKI_MIN + HM_PKI_MAX) / 2).css}, ${hmColor(HM_PKI_MAX).css})`;
    legend.innerHTML =
      `<span>Weaker</span>` +
      `<span class="rb-hm-bar" style="background:${grad}"></span>` +
      `<span>Stronger&nbsp;&nbsp;(pKi ${HM_PKI_MIN} → ${HM_PKI_MAX}+)</span>` +
      `<span class="rb-hm-na"><span></span>&nbsp;= Ki ≥ 10,000 nM (negligible)</span>`;
  }
}
window.renderCompareHeatmap = renderCompareHeatmap;

function renderCompareTable(drugA, drugB) {
  const allReceptors = RECEPTOR_LIST.filter(r =>
    (drugA.receptorKi?.[r] || drugB.receptorKi?.[r])
  );

  const rows = allReceptors.map(r => {
    const kiA = drugA.receptorKi?.[r];
    const kiB = drugB.receptorKi?.[r];
    const fmt = (ki, drugId) => {
      if (!ki || ki >= 10000) return '<span style="color:var(--text-muted)">—</span>';
      const actB = actionBadge(drugId, r);
      return `<div>${ki} nM <span style="color:var(--text-muted);font-size:11px">(${affinityLabel(ki)})</span></div><div style="margin-top:3px">${actB}</div>`;
    };
    const highlight = (kiA && kiB && kiA < 10000 && kiB < 10000)
      ? (kiA < kiB ? 'compare-win-a' : kiA > kiB ? 'compare-win-b' : '')
      : '';
    return `<tr class="${highlight}">
      <td class="compare-receptor-cell"><span class="receptor-dot" style="background:${getColor(r)}"></span>${r}</td>
      <td>${fmt(kiA, drugA.id)}</td>
      <td>${fmt(kiB, drugB.id)}</td>
    </tr>`;
  }).join('');

  document.getElementById('compare-table-wrap').innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th>Receptor</th>
          <th style="color:#4a7c35">${drugA.name}</th>
          <th style="color:#8b6914">${drugB.name}</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

document.getElementById('compare-a').addEventListener('change', renderCompareChart);
document.getElementById('compare-b').addEventListener('change', renderCompareChart);

/* ── Jump from Drug Table to Receptor Chart ─────────────────────────────── */
function jumpToReceptorChart(drugId) {
  switchSection('receptor-binding');
  const sel = document.getElementById('drug-select');
  sel.value = drugId;
  const drug = MEDICATIONS.find(m => m.id === drugId);
  if (drug) renderPieChart(drug);
}

/* ── Receptor Glossary ──────────────────────────────────────────────────── */
let glossarySearch = '';

function renderGlossaryTypeFilters() {
  if (typeof RECEPTOR_GLOSSARY === 'undefined' || !Array.isArray(RECEPTOR_GLOSSARY)) return;
  const types = [...new Set(RECEPTOR_GLOSSARY.map(r => r.type.split(' (')[0]))];
  const wrap = document.getElementById('glossary-type-filters');
  if (!wrap) return;
  wrap.innerHTML = types.map(t =>
    `<button class="gtype-btn active" data-type="${t}">${t}</button>`
  ).join('');
  wrap.querySelectorAll('.gtype-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      renderGlossary();
    });
  });
}

function activeGlossaryTypes() {
  return new Set(
    [...document.querySelectorAll('.gtype-btn.active')].map(b => b.dataset.type)
  );
}

function glossaryMatchesSearch(entry, q) {
  if (!q) return true;
  const haystack = [
    entry.receptor, entry.fullName, entry.type, entry.description,
    ...entry.actions.flatMap(a => [
      a.action,
      ...a.drugExamples,
      ...a.benefits,
      ...a.sideEffects
    ])
  ].join(' ').toLowerCase();
  return haystack.includes(q);
}

function highlight(text, q) {
  if (!q) return text;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(re, '<mark>$1</mark>');
}

function renderGlossary() {
  const q      = glossarySearch.toLowerCase();
  const types  = activeGlossaryTypes();
  const grid   = document.getElementById('glossary-grid');

  const entries = RECEPTOR_GLOSSARY.filter(entry => {
    const typeKey = entry.type.split(' (')[0];
    return types.has(typeKey) && glossaryMatchesSearch(entry, q);
  });

  if (!entries.length) {
    grid.innerHTML = `<div class="glossary-empty">No receptors match your search.</div>`;
    return;
  }

  grid.innerHTML = entries.map(entry => {
    const actionsHTML = entry.actions.map(action => `
      <div class="glossary-action">
        <div class="glossary-action-title">
          <span class="action-tag">${highlight(action.action, q)}</span>
          <span class="action-drugs">${action.drugExamples.map(d => `<span class="drug-chip">${highlight(d, q)}</span>`).join('')}</span>
        </div>
        <div class="glossary-columns">
          <div class="glossary-col benefits-col">
            <div class="col-header benefit-header">Benefits / Therapeutic Uses</div>
            <ul>${action.benefits.map(b => `<li>${highlight(b, q)}</li>`).join('')}</ul>
          </div>
          <div class="glossary-col effects-col">
            <div class="col-header effect-header">Side Effects / Risks</div>
            <ul>${action.sideEffects.map(s => `<li>${highlight(s, q)}</li>`).join('')}</ul>
          </div>
        </div>
      </div>
    `).join('');

    return `
      <div class="glossary-card" id="glossary-${entry.receptor}">
        <div class="glossary-card-header" data-call="toggleGlossaryCard" data-arg="${entry.receptor}">
          <div class="glossary-receptor-name">
            <span class="receptor-dot" style="background:${entry.color}"></span>
            <span class="receptor-symbol">${entry.receptor}</span>
            <span class="receptor-fullname">${entry.fullName}</span>
          </div>
          <div class="glossary-meta">
            <span class="receptor-type-badge">${entry.type.split(' (')[0]}</span>
            <span class="glossary-chevron" id="chev-${entry.receptor}">&#9660;</span>
          </div>
        </div>
        <div class="glossary-card-body" id="body-${entry.receptor}">
          <p class="glossary-description">${highlight(entry.description, q)}</p>
          ${actionsHTML}
        </div>
      </div>`;
  }).join('');

  // If searching, expand all cards
  if (q) {
    document.querySelectorAll('.glossary-card-body').forEach(b => b.classList.add('open'));
    document.querySelectorAll('.glossary-chevron').forEach(c => c.classList.add('rotated'));
  }
}

function toggleGlossaryCard(receptor) {
  const body = document.getElementById(`body-${receptor}`);
  const chev = document.getElementById(`chev-${receptor}`);
  body.classList.toggle('open');
  chev.classList.toggle('rotated');
}

document.getElementById('glossary-search').addEventListener('input', e => {
  glossarySearch = e.target.value.trim();
  renderGlossary();
});

/* ── Clinical Warning ───────────────────────────────────────────────────── */
function dismissWarning() {
  document.getElementById('warning-modal').classList.add('hidden');
  try { sessionStorage.setItem('warningDismissed', '1'); } catch(e) {}
}

/* ── FDA Reference Search ───────────────────────────────────────────────── */
function initFDASearch() {
  const input = document.getElementById('fda-filter');
  const btn = document.getElementById('fda-go-btn');

  function openFDA() {
    const query = input.value.trim();
    if (!query) return;
    const url = `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=BasicSearch.process&query=${encodeURIComponent(query)}`;
    window.open(url, '_blank', 'noopener');
  }

  btn.addEventListener('click', openFDA);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') openFDA(); });
}

/* ── QT Risk Tool ───────────────────────────────────────────────────────── */

// Non-psychiatric medications with QT prolongation risk.
// Risk tiers based on CredibleMeds / AZCERT classifications and published literature.
const QT_NONPSYCH_DRUGS = [
  // ── Antibiotics ────────────────────────────────────────────────────────
  { category: 'Antibiotics', name: 'Azithromycin (Zithromax)', risk: 'known', notes: 'Dose-dependent; IV route higher risk. Use with caution in cardiac patients.' },
  { category: 'Antibiotics', name: 'Clarithromycin (Biaxin)', risk: 'known', notes: 'Significant QT prolongation, particularly with CYP3A4 inhibitors.' },
  { category: 'Antibiotics', name: 'Erythromycin', risk: 'known', notes: 'IV formulation highest risk. Well-established TdP risk.' },
  { category: 'Antibiotics', name: 'Moxifloxacin (Avelox)', risk: 'known', notes: 'Fluoroquinolone with highest QT risk in class.' },
  { category: 'Antibiotics', name: 'Levofloxacin (Levaquin)', risk: 'conditional', notes: 'QT risk higher with hypokalemia, renal impairment, or concurrent QT drugs.' },
  { category: 'Antibiotics', name: 'Ciprofloxacin (Cipro)', risk: 'conditional', notes: 'Lower risk than moxifloxacin/levofloxacin; caution in high-risk patients.' },
  { category: 'Antibiotics', name: 'Trimethoprim-Sulfamethoxazole (Bactrim)', risk: 'conditional', notes: 'Risk increases with renal impairment and when combined with other QT drugs.' },
  { category: 'Antibiotics', name: 'Clindamycin (Cleocin)', risk: 'possible', notes: 'Rare case reports; generally low risk in otherwise healthy patients.' },

  // ── Antifungals ─────────────────────────────────────────────────────────
  { category: 'Antifungals', name: 'Fluconazole (Diflucan)', risk: 'known', notes: 'CYP3A4 inhibitor — markedly increases levels of co-administered QT drugs. Dose-dependent QT effect.' },
  { category: 'Antifungals', name: 'Voriconazole (Vfend)', risk: 'known', notes: 'Strong CYP inhibitor. Avoid with other QT-prolonging agents.' },
  { category: 'Antifungals', name: 'Itraconazole (Sporanox)', risk: 'possible', notes: 'CYP3A4 inhibitor; indirect risk via increased drug levels.' },
  { category: 'Antifungals', name: 'Ketoconazole', risk: 'known', notes: 'Strong CYP3A4 inhibitor; significantly increases QT-prolonging drug concentrations.' },

  // ── Antimalarials / Antiparasitics ──────────────────────────────────────
  { category: 'Antimalarials / Antiparasitics', name: 'Hydroxychloroquine (Plaquenil)', risk: 'known', notes: 'Risk increases with higher doses, renal impairment, or concurrent QT drugs.' },
  { category: 'Antimalarials / Antiparasitics', name: 'Chloroquine', risk: 'known', notes: 'Greater QT risk than hydroxychloroquine at equivalent doses.' },
  { category: 'Antimalarials / Antiparasitics', name: 'Quinine', risk: 'known', notes: 'Class Ia-like cardiac effects; significant TdP risk.' },

  // ── Cardiac Drugs ───────────────────────────────────────────────────────
  { category: 'Cardiac / Antiarrhythmics', name: 'Amiodarone (Cordarone, Pacerone)', risk: 'known', notes: 'Paradoxically low TdP rate despite QTc prolongation due to multichannel blockade; still monitor.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Sotalol (Betapace)', risk: 'known', notes: 'Beta-blocker + K+ channel blocker. Major TdP risk, especially with renal impairment.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Quinidine', risk: 'known', notes: 'Classic class Ia agent; one of the highest TdP risks of any antiarrhythmic.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Procainamide (Procanbid)', risk: 'known', notes: 'Class Ia; active metabolite NAPA also prolongs QTc.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Disopyramide (Norpace)', risk: 'known', notes: 'Class Ia; additionally has anticholinergic effects.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Dofetilide (Tikosyn)', risk: 'known', notes: 'Restricted distribution; requires hospitalized initiation and QTc monitoring.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Dronedarone (Multaq)', risk: 'known', notes: 'Non-iodinated amiodarone analogue; QTc prolongation without iodine toxicity.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Ibutilide (Corvert)', risk: 'known', notes: 'IV only; high TdP rate (up to 8%) — requires monitored setting.' },
  { category: 'Cardiac / Antiarrhythmics', name: 'Flecainide (Tambocor)', risk: 'possible', notes: 'QRS widening more than QT; risk in structural heart disease.' },

  // ── GI Medications ──────────────────────────────────────────────────────
  { category: 'GI Medications', name: 'Ondansetron (Zofran)', risk: 'known', notes: 'Dose-dependent. IV 32 mg single dose withdrawn from market due to QTc. Max IV 16 mg per dose.' },
  { category: 'GI Medications', name: 'Granisetron (Kytril)', risk: 'conditional', notes: 'Less well-documented than ondansetron; caution in high-risk patients.' },
  { category: 'GI Medications', name: 'Metoclopramide (Reglan)', risk: 'conditional', notes: 'D2 antagonist with QT risk; also causes EPS with prolonged use.' },
  { category: 'GI Medications', name: 'Domperidone', risk: 'known', notes: 'Not available in US; significant QT risk; associated with sudden cardiac death.' },
  { category: 'GI Medications', name: 'Pantoprazole (Protonix)', risk: 'possible', notes: 'Rare case reports with IV formulation; generally low risk.' },

  // ── Pain / Addiction Medicine ────────────────────────────────────────────
  { category: 'Pain / Addiction Medicine', name: 'Methadone (Dolophine, Methadose)', risk: 'known', notes: 'Highest QT risk of any opioid. Dose-dependent; risk increases >100 mg/day. ECG monitoring required.' },
  { category: 'Pain / Addiction Medicine', name: 'Buprenorphine (Suboxone, Subutex)', risk: 'possible', notes: 'Lower risk than methadone; mainly at supratherapeutic doses.' },
  { category: 'Pain / Addiction Medicine', name: 'Tramadol (Ultram)', risk: 'conditional', notes: 'QT effect mainly relevant in overdose or with CYP2D6 poor metabolizers.' },

  // ── Oncology ────────────────────────────────────────────────────────────
  { category: 'Oncology', name: 'Oxaliplatin (Eloxatin)', risk: 'known', notes: 'Platinum-based; QT monitoring recommended.' },
  { category: 'Oncology', name: 'Vandetanib (Caprelsa)', risk: 'known', notes: 'REMS program required due to QT risk.' },
  { category: 'Oncology', name: 'Sunitinib (Sutent)', risk: 'known', notes: 'Tyrosine kinase inhibitor; dose-dependent QTc prolongation.' },
  { category: 'Oncology', name: 'Vemurafenib (Zelboraf)', risk: 'known', notes: 'BRAF inhibitor; QT monitoring required.' },
  { category: 'Oncology', name: 'Ribociclib (Kisqali)', risk: 'known', notes: 'CDK4/6 inhibitor; ECG and electrolyte monitoring protocol required.' },
  { category: 'Oncology', name: 'Arsenic trioxide (Trisenox)', risk: 'known', notes: 'Significant QTc prolongation; may cause TdP.' },

  // ── Endocrine / Hormonal ────────────────────────────────────────────────
  { category: 'Endocrine / Hormonal', name: 'Goserelin (Zoladex)', risk: 'known', notes: 'GnRH agonist; androgen deprivation therapy prolongs QT.' },
  { category: 'Endocrine / Hormonal', name: 'Leuprolide (Lupron)', risk: 'known', notes: 'GnRH agonist; same class effect as goserelin.' },
  { category: 'Endocrine / Hormonal', name: 'Degarelix (Firmagon)', risk: 'conditional', notes: 'GnRH antagonist used in prostate cancer.' },

  // ── Antivirals ──────────────────────────────────────────────────────────
  { category: 'Antivirals', name: 'Lopinavir/ritonavir (Kaletra)', risk: 'known', notes: 'HIV protease inhibitor combination; significant QTc prolongation.' },
  { category: 'Antivirals', name: 'Atazanavir (Reyataz)', risk: 'conditional', notes: 'PR interval prolongation predominant; QTc effect at higher exposures.' },
  { category: 'Antivirals', name: 'Ribavirin', risk: 'possible', notes: 'Limited evidence; monitor in cardiac patients.' },

  // ── Miscellaneous ───────────────────────────────────────────────────────
  { category: 'Miscellaneous', name: 'Tacrolimus (Prograf)', risk: 'known', notes: 'Immunosuppressant; QT prolongation well-documented, particularly at high levels.' },
  { category: 'Miscellaneous', name: 'Probucol (withdrawn in US)', risk: 'known', notes: 'Formerly used for hypercholesterolemia; significant TdP risk; withdrawn.' },
  { category: 'Miscellaneous', name: 'Vardenafil (Levitra)', risk: 'known', notes: 'PDE5 inhibitor; QT prolongation at therapeutic doses. Avoid with Class Ia/III antiarrhythmics.' },
  { category: 'Miscellaneous', name: 'Papaverine (IV)', risk: 'conditional', notes: 'Used in vasospasm; IV formulation associated with QTc prolongation.' },
];

function renderQTNonPsychList() {
  const container = document.getElementById('qt-nonpsych-list');
  const cats = [...new Set(QT_NONPSYCH_DRUGS.map(d => d.category))];
  container.innerHTML = cats.map(cat => {
    const drugs = QT_NONPSYCH_DRUGS.filter(d => d.category === cat);
    const items = drugs.map(d => `
      <div class="qt-drug-item">
        <div class="qt-drug-item-top">
          <span class="qt-drug-name">${d.name}</span>
          <span class="qt-risk-pill qt-${d.risk}">${d.risk === 'known' ? 'Known Risk' : d.risk === 'conditional' ? 'Conditional' : 'Possible'}</span>
        </div>
        <div class="qt-drug-notes">${d.notes}</div>
      </div>`).join('');
    return `<div class="qt-cat-block">
      <div class="qt-cat-header">${cat}</div>
      <div class="qt-cat-drugs">${items}</div>
    </div>`;
  }).join('');
}

function renderQTPsychList() {
  const container = document.getElementById('qt-psych-list');
  if (!container || !medicationsReady()) return;
  const qtMeds = MEDICATIONS.filter(m => m.qtInterval);
  if (!qtMeds.length) { container.innerHTML = '<p style="color:var(--text-muted)">No medications flagged for QT prolongation in the database.</p>'; return; }
  container.innerHTML = qtMeds.map(m => `
    <div class="qt-psych-item" data-drug-id="${m.id}" data-call="openDrugModal" data-arg="${m.id}" title="Click to open drug detail">
      <div class="qt-psych-name">${m.name}</div>
      <div class="qt-psych-sub">${m.brandName} &bull; ${m.class}</div>
      ${classBadge(m.class)}
    </div>`).join('');
}

function calcQTc() {
  const qt  = parseFloat(document.getElementById('qt-interval').value);
  const hr  = parseFloat(document.getElementById('qt-hr').value);
  const sex = document.getElementById('qt-sex').value;
  const res = document.getElementById('qtc-result');

  if (!qt || !hr || qt < 200 || qt > 700 || hr < 20 || hr > 200) {
    res.className = 'qtc-result qtc-error';
    res.innerHTML = 'Please enter a valid QT interval (200–700 ms) and heart rate (20–200 bpm).';
    return;
  }

  const rr       = 60 / hr;                          // RR in seconds
  const bazett   = Math.round(qt / Math.sqrt(rr));
  const frideric = Math.round(qt / Math.cbrt(rr));

  const threshold = sex === 'female' ? { normal: 450, borderline: 470, high: 500 }
                  : sex === 'male'   ? { normal: 440, borderline: 450, high: 500 }
                  : { normal: 450, borderline: 460, high: 500 };

  function interp(qtc) {
    if (qtc >= 500)              return { label: 'High Risk (≥500 ms)',      cls: 'qtc-high' };
    if (qtc > threshold.borderline) return { label: 'Prolonged — Review Agents', cls: 'qtc-concern' };
    if (qtc > threshold.normal)  return { label: 'Borderline — Monitor',    cls: 'qtc-border' };
    return                              { label: 'Normal',                   cls: 'qtc-normal' };
  }

  const iB = interp(bazett);
  const iF = interp(frideric);

  res.className = 'qtc-result';
  res.innerHTML = `
    <div class="qtc-row">
      <div class="qtc-method-box ${iB.cls}">
        <div class="qtc-method-name">Bazett</div>
        <div class="qtc-value">${bazett} ms</div>
        <div class="qtc-interp-label">${iB.label}</div>
      </div>
      <div class="qtc-method-box ${iF.cls}">
        <div class="qtc-method-name">Fridericia</div>
        <div class="qtc-value">${frideric} ms</div>
        <div class="qtc-interp-label">${iF.label}</div>
      </div>
    </div>
    <div class="qtc-note">${hr < 50 || hr > 100 ? '<strong>Fridericia preferred</strong> at this heart rate (' + hr + ' bpm). Bazett overcorrects at rate extremes.' : 'Both formulas are appropriate at this heart rate (' + hr + ' bpm).'}</div>
    ${sex ? '' : '<div class="qtc-note" style="color:var(--yellow)">Select patient sex for sex-specific interpretation thresholds.</div>'}
  `;
}

function updateTisdaleScore() {
  const checks = document.querySelectorAll('.tisdale-cb');
  let total = 0;
  const checkedItems = [];
  checks.forEach(cb => {
    if (cb.checked) {
      total += parseInt(cb.dataset.pts);
      // Extract clean text from the label
      const label = cb.parentElement;
      let text = label.textContent.replace(/\+\d+/g, '').trim();
      checkedItems.push({ text: text, pts: parseInt(cb.dataset.pts) });
    }
  });

  const scoreEl = document.getElementById('tisdale-score');
  const badge   = document.getElementById('tisdale-risk-badge');
  const interp  = document.getElementById('tisdale-interp');

  scoreEl.textContent = total;

  let riskLevel, interpText, recs;

  if (total <= 6) {
    riskLevel = 'LOW RISK';
    badge.textContent = 'Low Risk';
    badge.className   = 'tisdale-risk-badge tisdale-low';
    interpText = 'Low risk of QT prolongation. Routine monitoring appropriate; reassess if clinical status changes.';
    recs = 'Routine ECG monitoring per standard of care\nReassess if clinical status changes or new QT-prolonging agents added';
  } else if (total <= 10) {
    riskLevel = 'MODERATE RISK';
    badge.textContent = 'Moderate Risk';
    badge.className   = 'tisdale-risk-badge tisdale-mod';
    interpText = 'Moderate risk. Obtain ECG; correct electrolytes; review all QT-prolonging agents; consider alternatives where possible.';
    recs = 'Obtain baseline ECG and repeat in 48-72 hours\nCorrect electrolytes (K+ >4.0, Mg2+ >2.0)\nReview all QT-prolonging agents and consider alternatives\nMonitor for symptoms (palpitations, syncope, dizziness)';
  } else {
    riskLevel = 'HIGH RISK';
    badge.textContent = 'High Risk';
    badge.className   = 'tisdale-risk-badge tisdale-high';
    interpText = 'High risk of QT prolongation. Obtain ECG; correct electrolytes aggressively; minimize QT-prolonging agents; consider cardiology consultation.';
    recs = 'Obtain ECG immediately; continuous telemetry if available\nAggressively correct electrolytes (K+ >4.0, Mg2+ >2.0)\nMinimize or discontinue QT-prolonging agents\nConsider cardiology consultation\nAvoid additional QT-prolonging medications\nMonitor QTc serially (at minimum daily)';
  }

  interp.textContent = interpText;

  // Build plain-text summary
  const summaryWrap = document.getElementById('tisdale-summary-wrap');
  if (total > 0) {
    const today = new Date();
    const dateStr = (today.getMonth()+1)+'/'+today.getDate()+'/'+today.getFullYear();
    const line = '────────────────────────────────────────';
    let txt = '';
    txt += 'TISDALE QT RISK SCORE SUMMARY\n';
    txt += line + '\n';
    txt += 'Date: ' + dateStr + '\n\n';
    txt += 'TOTAL SCORE:   ' + total + ' — ' + riskLevel + '\n';
    txt += '  (≤6 = Low | 7-10 = Moderate | ≥11 = High)\n\n';
    txt += 'RISK FACTORS PRESENT\n';
    if (checkedItems.length === 0) {
      txt += '  None selected\n';
    } else {
      checkedItems.forEach(function(item) {
        txt += '  [+' + item.pts + ']  ' + item.text + '\n';
      });
    }
    txt += '\n' + line + '\n';
    txt += 'INTERPRETATION\n\n';
    txt += interpText + '\n';
    txt += '\nRECOMMENDATIONS\n\n';
    recs.split('\n').forEach(function(r) { txt += '  - ' + r + '\n'; });
    txt += '\n' + line + '\n';
    txt += 'Reference: Tisdale JE, et al. Circ Cardiovasc Qual Outcomes. 2013;6(4):479-487.\n';
    txt += '';

    document.getElementById('tisdale-summary-text').textContent = txt;
    summaryWrap.style.display = 'block';
  } else {
    summaryWrap.style.display = 'none';
  }
}

// Wire Tisdale checkboxes
document.querySelectorAll('.tisdale-cb').forEach(cb => {
  cb.addEventListener('change', updateTisdaleScore);
});

// Tisdale copy button
document.getElementById('tisdale-copy-btn').addEventListener('click', function(){
  const text = document.getElementById('tisdale-summary-text').textContent;
  navigator.clipboard.writeText(text).then(function(){
    const msg = document.getElementById('tisdale-copy-msg');
    msg.style.display = 'block';
    setTimeout(function(){ msg.style.display = 'none'; }, 2000);
  });
});

// Wire QTc calculator on Enter key
['qt-interval','qt-hr'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => {
    if (e.key === 'Enter') calcQTc();
  });
});

/* ── Home ticker: duplicate the item set for a seamless marquee loop ─────── */
function initHomeTicker() {
  const track = document.getElementById('home-ticker-track');
  if (!track) return;
  const set = track.querySelector('.tk-set');
  if (!set) return;
  track.appendChild(set.cloneNode(true));
}

/* ── Init ───────────────────────────────────────────────────────────────── */
function runInit(fn) {
  try { fn(); }
  catch (err) { console.error(err); }
}
runInit(renderStats);
runInit(initQuickSearch);
runInit(initHomeTicker);
// The drug, P450 and receptor-glossary tables hold thousands of elements, so
// they are built the first time their section is shown, not at page load.
runInit(function() { whenSectionShown('drug-table', renderDrugTable); });
runInit(function() { whenSectionShown('p450', renderP450Table); });
runInit(populateDrugSelect);
runInit(renderReceptorToggles);
runInit(populateCompareSelects);
runInit(renderGlossaryTypeFilters);
runInit(function() { whenSectionShown('glossary', renderGlossary); });
runInit(initFDASearch);
runInit(renderQTNonPsychList);
runInit(renderQTPsychList);
runInit(initMedCompare);
runInit(initMedTaper);

/* ── Refill Calendar ────────────────────────────────────────────────────── */

// Shared helpers
function parseLocalDate(str) {
  // Parse YYYY-MM-DD as local time (avoids UTC off-by-one)
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function fmtDate(date) {
  return date.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

function daysBetween(a, b) {
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// 1. Days Between
function calcDaysBetween() {
  const v1 = document.getElementById('db-date1').value;
  const v2 = document.getElementById('db-date2').value;
  const res = document.getElementById('db-result');
  if (!v1 || !v2) { showRCError(res, 'Please select both dates.'); return; }

  const d1   = parseLocalDate(v1);
  const d2   = parseLocalDate(v2);
  const diff = Math.abs(daysBetween(d1, d2));
  const earlier = d1 <= d2 ? d1 : d2;
  const later   = d1 <= d2 ? d2 : d1;

  const copyText = `Days Between Dates\n${diff} days\nFrom ${fmtDate(earlier)} to ${fmtDate(later)}\n${Math.floor(diff / 7)} weeks and ${diff % 7} days — ~${(diff / 30.44).toFixed(1)} months`;

  res.className = 'rc-result';
  res.innerHTML = `
    <div class="rc-big-num">${diff} <span class="rc-big-unit">days</span></div>
    <div class="rc-detail">From <strong>${fmtDate(earlier)}</strong> to <strong>${fmtDate(later)}</strong></div>
    <div class="rc-detail">${Math.floor(diff / 7)} weeks and ${diff % 7} days &bull; ~${(diff / 30.44).toFixed(1)} months</div>
    <button class="rc-copy-btn" data-call="rcCopy" data-with-el="first" data-arg="${escAttr(copyText)}">Copy</button>
  `;
}

// 2. Usage Calculator
function calcUsage() {
  const startVal  = document.getElementById('uc-start').value;
  const endVal    = document.getElementById('uc-end').value;
  const qty       = parseFloat(document.getElementById('uc-qty').value);
  const dose      = parseFloat(document.getElementById('uc-dose').value);
  const unit      = document.getElementById('uc-unit').value;
  const rxRate    = parseFloat(document.getElementById('uc-rxrate').value) || 0;
  const remaining = parseFloat(document.getElementById('uc-remaining').value) || 0;
  const res       = document.getElementById('uc-result');

  if (!startVal || !endVal || !qty || !dose) {
    showRCError(res, 'Please fill in all required fields (fill date, end date, quantity, and dose strength).');
    return;
  }

  const start = parseLocalDate(startVal);
  const end   = parseLocalDate(endVal);
  const days  = daysBetween(start, end);

  if (days <= 0) { showRCError(res, 'End date must be after fill date.'); return; }

  const pillsUsed     = qty - remaining;
  const totalMg       = pillsUsed * dose;
  const avgPerDay     = totalMg / days;
  const pillsPerDay   = pillsUsed / days;
  const perMonth      = avgPerDay * 30.44;
  const pillsPerMonth = pillsPerDay * 30.44;

  // Over/underuse percentage
  let usageBannerHTML = '';
  let usagePctCopy = '';
  if (rxRate > 0) {
    const expectedPills = rxRate * days;
    const pctDiff = ((pillsUsed - expectedPills) / expectedPills) * 100;
    const absPct = Math.abs(pctDiff).toFixed(1);
    let label, cls, icon;
    if (Math.abs(pctDiff) < 3) {
      label = 'On track'; cls = 'rc-usage-on'; icon = '\u2713';
    } else if (pctDiff > 0) {
      label = absPct + '% overuse'; cls = 'rc-usage-over'; icon = '\u25B2';
    } else {
      label = absPct + '% underuse'; cls = 'rc-usage-under'; icon = '\u25BC';
    }
    usageBannerHTML = `
      <div class="rc-usage-banner ${cls}">
        <span class="rc-usage-icon">${icon}</span>
        <span class="rc-usage-pct">${label}</span>
        <span class="rc-usage-detail">\u2014 used ${pillsUsed.toFixed(1)} pills over ${days} days vs. expected ${expectedPills.toFixed(1)} at ${rxRate}/day</span>
      </div>`;
    usagePctCopy = `\nPrescribed Rate: ${rxRate} pills/day (${(rxRate * dose).toFixed(1)} ${unit}/day)\nExpected: ${expectedPills.toFixed(1)} pills over ${days} days\nActual: ${pillsUsed.toFixed(1)} pills\nAdherence: ${label}`;
  }

  const ucCopy = `Usage Calculator\nPeriod: ${fmtDate(start)} to ${fmtDate(end)} (${days} days)\nPrescribed: ${qty} pills x ${dose} ${unit}${remaining > 0 ? ' | Remaining: ' + remaining + ' pills' : ''}\nPills Used: ${pillsUsed.toFixed(1)}\nAvg Daily Dose: ${avgPerDay.toFixed(2)} ${unit}/day\nPills/Day Avg: ${pillsPerDay.toFixed(2)}\nProjected Monthly Total: ${perMonth.toFixed(1)} ${unit}\nProjected Pills/Month: ${pillsPerMonth.toFixed(1)}${usagePctCopy}`;

  res.className = 'rc-result';
  res.innerHTML = `
    ${usageBannerHTML}
    <div class="rc-stats-grid">
      <div class="rc-stat"><div class="rc-stat-val">${days}</div><div class="rc-stat-lbl">Days in Period</div></div>
      <div class="rc-stat"><div class="rc-stat-val">${pillsUsed.toFixed(1)}</div><div class="rc-stat-lbl">Pills Used</div></div>
      <div class="rc-stat"><div class="rc-stat-val">${avgPerDay.toFixed(2)} <span class="rc-stat-unit">${unit}/day</span></div><div class="rc-stat-lbl">Avg Daily Dose</div></div>
      <div class="rc-stat"><div class="rc-stat-val">${pillsPerDay.toFixed(2)}</div><div class="rc-stat-lbl">Pills/Day Avg</div></div>
      <div class="rc-stat"><div class="rc-stat-val">${perMonth.toFixed(1)} <span class="rc-stat-unit">${unit}</span></div><div class="rc-stat-lbl">Projected Monthly Total</div></div>
      <div class="rc-stat"><div class="rc-stat-val">${pillsPerMonth.toFixed(1)}</div><div class="rc-stat-lbl">Projected Pills/Month</div></div>
    </div>
    <div class="rc-detail" style="margin-top:10px">
      Period: <strong>${fmtDate(start)}</strong> \u2192 <strong>${fmtDate(end)}</strong> &bull;
      Prescribed: <strong>${qty} pills \u00d7 ${dose} ${unit}</strong>
      ${rxRate > 0 ? `&bull; Rx rate: <strong>${rxRate} pills/day</strong>` : ''}
      ${remaining > 0 ? `&bull; Remaining: <strong>${remaining} pills</strong>` : ''}
    </div>
    <button class="rc-copy-btn" data-call="rcCopy" data-with-el="first" data-arg="${escAttr(ucCopy)}">Copy</button>
  `;
}

// 3. Forward Refill Dates
function calcForwardRefills() {
  const dateVal = document.getElementById('fwd-date').value;
  const daysVal = parseInt(document.getElementById('fwd-days').value);
  const res     = document.getElementById('fwd-result');

  if (!dateVal || !daysVal || daysVal < 1) {
    showRCError(res, 'Please enter a fill date and days supply.');
    return;
  }

  const start = parseLocalDate(dateVal);
  const rows  = Array.from({ length: 6 }, (_, i) => {
    const n    = i + 1;
    const date = addDays(start, daysVal * n);
    const from = addDays(start, daysVal * (n - 1));
    return `<tr>
      <td class="rc-fill-num">Fill #${n}</td>
      <td class="rc-fill-date">${fmtDate(date)}</td>
      <td class="rc-fill-note">${daysVal} days after ${fmtDate(from)}</td>
    </tr>`;
  }).join('');

  const fwdCopyLines = Array.from({ length: 6 }, (_, i) => {
    const n = i + 1;
    return `Fill #${n}: ${fmtDate(addDays(start, daysVal * n))} (${daysVal} days after ${fmtDate(addDays(start, daysVal * (n - 1)))})`;
  }).join('\n');
  const fwdCopy = `Forward Refill Dates\nStarting from fill on ${fmtDate(start)}, every ${daysVal} days:\n${fwdCopyLines}`;

  res.className = 'rc-result';
  res.innerHTML = `
    <div class="rc-detail" style="margin-bottom:10px">Starting from fill on <strong>${fmtDate(start)}</strong>, every <strong>${daysVal} days</strong>:</div>
    <table class="rc-fill-table"><tbody>${rows}</tbody></table>
    <button class="rc-copy-btn" data-call="rcCopy" data-with-el="first" data-arg="${escAttr(fwdCopy)}">Copy</button>
  `;
}

// 4. Reverse Refill Tracker
function calcReverseRefills() {
  const dateVal = document.getElementById('rev-date').value;
  const daysVal = parseInt(document.getElementById('rev-days').value);
  const res     = document.getElementById('rev-result');

  if (!dateVal || !daysVal || daysVal < 1) {
    showRCError(res, 'Please enter the most recent fill date and days between fills.');
    return;
  }

  const latest = parseLocalDate(dateVal);
  const rows   = Array.from({ length: 6 }, (_, i) => {
    const n    = i + 1;
    const date = addDays(latest, -daysVal * n);
    return `<tr>
      <td class="rc-fill-num">Fill −${n}</td>
      <td class="rc-fill-date">${fmtDate(date)}</td>
      <td class="rc-fill-note">${daysVal} days before ${fmtDate(addDays(latest, -daysVal * (n - 1)))}</td>
    </tr>`;
  }).join('');

  const revCopyLines = Array.from({ length: 6 }, (_, i) => {
    const n = i + 1;
    return `Fill -${n}: ${fmtDate(addDays(latest, -daysVal * n))} (${daysVal} days before ${fmtDate(addDays(latest, -daysVal * (n - 1)))})`;
  }).join('\n');
  const revCopy = `Reverse Refill Tracker\nWorking back from ${fmtDate(latest)}, every ${daysVal} days:\n${revCopyLines}\nNote: Expected dates based on consistent fill interval. Actual fill dates may vary.`;

  res.className = 'rc-result';
  res.innerHTML = `
    <div class="rc-detail" style="margin-bottom:10px">Working back from <strong>${fmtDate(latest)}</strong>, every <strong>${daysVal} days</strong>:</div>
    <table class="rc-fill-table"><tbody>${rows}</tbody></table>
    <div class="rc-detail" style="margin-top:10px;font-style:italic;color:var(--text-muted)">These are <em>expected</em> dates based on a consistent fill interval. Actual fill dates may vary.</div>
    <button class="rc-copy-btn" data-call="rcCopy" data-with-el="first" data-arg="${escAttr(revCopy)}">Copy</button>
  `;
}

// 5. Medication Sync
function calcMedSync() {
  const res = document.getElementById('ms-result');

  const nameA  = document.getElementById('ms-nameA').value.trim() || 'Med A';
  const fillAv = document.getElementById('ms-fillA').value;
  const daysA  = parseInt(document.getElementById('ms-daysA').value);
  const qtyA   = parseFloat(document.getElementById('ms-qtyA').value);
  const doseA  = parseFloat(document.getElementById('ms-doseA').value);

  const nameB  = document.getElementById('ms-nameB').value.trim() || 'Med B';
  const fillBv = document.getElementById('ms-fillB').value;
  const daysB  = parseInt(document.getElementById('ms-daysB').value);
  const qtyB   = parseFloat(document.getElementById('ms-qtyB').value);
  const doseB  = parseFloat(document.getElementById('ms-doseB').value);

  if (!fillAv || !fillBv || !daysA || !daysB || !qtyA || !qtyB || !doseA || !doseB) {
    showRCError(res, 'Please fill in all required fields for both medications (fill date, days supply, quantity, and daily dose).');
    return;
  }

  const fillA = parseLocalDate(fillAv);
  const fillB = parseLocalDate(fillBv);
  const dueA  = addDays(fillA, daysA);
  const dueB  = addDays(fillB, daysB);

  const targetVal = document.getElementById('ms-target').value;
  let target;
  if (targetVal) {
    target = parseLocalDate(targetVal);
    if (target <= dueA && target <= dueB) {
      showRCError(res, 'Preferred sync date must be after at least one medication\'s current depletion date (' + fmtDate(dueA < dueB ? dueA : dueB) + ').');
      return;
    }
  } else {
    target = dueA > dueB ? dueA : dueB;
  }

  const futureCount = parseInt(document.getElementById('ms-future').value) || 4;

  // Build sync plan for each med
  function buildPlan(name, fillDate, daysSupply, qty, dailyDose, dueDate) {
    const shortDays = daysBetween(dueDate, target);
    let syncFill = null;
    let firstFullDate;

    if (shortDays > 0 && shortDays < daysSupply) {
      // Needs a short fill
      const shortQty = Math.ceil(dailyDose * shortDays);
      syncFill = {
        date: dueDate,
        days: shortDays,
        qty: shortQty,
        isShort: true
      };
      firstFullDate = target;
    } else if (shortDays <= 0) {
      // Already aligns or is the latest — full fill on target
      firstFullDate = target;
    } else {
      // shortDays >= daysSupply — too far, just do a full fill at due
      firstFullDate = dueDate;
    }

    // Build future fills from the target date onward
    const fills = [];
    if (syncFill) fills.push(syncFill);
    for (let i = 0; i < futureCount; i++) {
      const d = addDays(firstFullDate, i * daysSupply);
      fills.push({ date: d, days: daysSupply, qty: qty, isShort: false });
    }

    return { name, dueDate, fills, syncFill, daysSupply, dailyDose };
  }

  const planA = buildPlan(nameA, fillA, daysA, qtyA, doseA, dueA);
  const planB = buildPlan(nameB, fillB, daysB, qtyB, doseB, dueB);

  // Render results
  function renderPlan(plan) {
    let html = '<div style="margin-bottom:16px">';
    html += '<strong style="color:var(--accent)">' + plan.name + '</strong>';
    html += '<div class="rc-detail">Current depletion: <strong>' + fmtDate(plan.dueDate) + '</strong></div>';
    if (plan.syncFill) {
      html += '<div class="rc-detail" style="color:var(--accent2);font-weight:600">&#9888; Short fill needed: <strong>' + plan.syncFill.qty + ' units</strong> (' + plan.syncFill.days + ' days) on <strong>' + fmtDate(plan.syncFill.date) + '</strong></div>';
    }
    html += '<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:0.88rem">';
    html += '<tr style="background:var(--bg2);font-weight:600"><td style="padding:6px 8px;border:1px solid var(--border)">Fill #</td><td style="padding:6px 8px;border:1px solid var(--border)">Date</td><td style="padding:6px 8px;border:1px solid var(--border)">Days</td><td style="padding:6px 8px;border:1px solid var(--border)">Qty</td><td style="padding:6px 8px;border:1px solid var(--border)">Type</td></tr>';
    plan.fills.forEach(function(f, idx) {
      var bg = f.isShort ? 'background:rgba(139,105,20,0.1)' : '';
      html += '<tr style="' + bg + '"><td style="padding:6px 8px;border:1px solid var(--border)">' + (idx + 1) + '</td><td style="padding:6px 8px;border:1px solid var(--border)">' + fmtDate(f.date) + '</td><td style="padding:6px 8px;border:1px solid var(--border)">' + f.days + '</td><td style="padding:6px 8px;border:1px solid var(--border)">' + f.qty + '</td><td style="padding:6px 8px;border:1px solid var(--border)">' + (f.isShort ? 'Short Fill' : 'Full') + '</td></tr>';
    });
    html += '</table></div>';
    return html;
  }

  // Build plain text for copy
  function planText(plan) {
    var lines = plan.name + '\n';
    lines += 'Current depletion: ' + fmtDate(plan.dueDate) + '\n';
    if (plan.syncFill) {
      lines += 'SHORT FILL: ' + plan.syncFill.qty + ' units (' + plan.syncFill.days + ' days) on ' + fmtDate(plan.syncFill.date) + '\n';
    }
    lines += 'Fill #  Date                    Days  Qty   Type\n';
    plan.fills.forEach(function(f, idx) {
      var dateStr = fmtDate(f.date);
      lines += (idx + 1) + '       ' + dateStr + '  ' + f.days + '    ' + f.qty + '    ' + (f.isShort ? 'Short' : 'Full') + '\n';
    });
    return lines;
  }

  var copyText = 'Medication Sync Plan\nDate: ' + fmtDate(new Date()) + '\nTarget Sync Date: ' + fmtDate(target) + '\n\n' + planText(planA) + '\n' + planText(planB) + '\nAfter the sync fill, both medications align on ' + fmtDate(target) + ' and remain synced going forward.';

  res.className = 'rc-result';
  res.innerHTML = '<div class="rc-detail" style="font-weight:600;margin-bottom:12px">&#128197; Target Sync Date: <strong>' + fmtDate(target) + '</strong></div>' + renderPlan(planA) + renderPlan(planB) + '<div class="rc-detail" style="margin-top:12px;font-style:italic">After the sync fill, both medications align on <strong>' + fmtDate(target) + '</strong> and stay synced every ' + (daysA === daysB ? daysA + ' days' : daysA + '/' + daysB + ' days') + '.</div>' + '<button class="rc-copy-btn" data-call="rcCopy" data-with-el="first" data-arg="' + escAttr(copyText) + '">Copy</button>';
}

// Escape text for use inside a double-quoted HTML attribute
function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function rcCopy(btn, text) {
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = orig; }, 2000);
  });
}

function showRCError(el, msg) {
  el.className = 'rc-result rc-error';
  el.innerHTML = msg;
}

/* ── Medication Comparison ─────────────────────────────────────────────── */
function initMedCompare() {
  if (!medicationsReady()) return;
  const KI_SIG = 1000;   // nM threshold for "significant" receptor affinity
  const KI_CHART = 5000; // show receptor in chart if any drug ≤ this Ki

  let mcCount = 2;
  let mcChart = null;

  const drugOptions = MEDICATIONS.slice().sort((a,b) => a.name.localeCompare(b.name))
    .map(m => `<option value="${m.name}">${m.name} (${m.brandName.toUpperCase()})</option>`).join('');

  function buildSelectors() {
    const container = document.getElementById('mc-selectors');
    if (!container) return;
    // Preserve any medications already chosen so changing the count doesn't reset them
    const prev = Array.from(container.querySelectorAll('.mc-select')).map(s => s.value);
    container.innerHTML = '';
    for (let i = 0; i < mcCount; i++) {
      const wrap = document.createElement('div');
      wrap.className = 'mc-select-wrap';
      const label = document.createElement('label');
      label.className = 'mc-select-label';
      label.textContent = `Drug ${i + 1}`;
      const sel = document.createElement('select');
      sel.className = 'mc-select';
      sel.id = `mc-sel-${i}`;
      sel.innerHTML = `<option value="">— Select —</option>` + drugOptions;
      if (prev[i]) sel.value = prev[i];
      wrap.appendChild(label);
      wrap.appendChild(sel);
      container.appendChild(wrap);
    }
  }

  // Count pill buttons
  document.querySelectorAll('.mc-count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mc-count-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mcCount = parseInt(btn.dataset.n);
      buildSelectors();
      document.getElementById('mc-results').style.display = 'none';
    });
  });

  buildSelectors();

  // Stacked report layout — clicking an inline P450 badge scrolls to that section
  const mcResultsEl = document.getElementById('mc-results');
  if (mcResultsEl) {
    mcResultsEl.addEventListener('click', (ev) => {
      const badge = ev.target.closest('[data-jump]');
      if (badge) {
        ev.preventDefault();
        const sec = document.getElementById(`mc-section-${badge.dataset.jump}`);
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  // Track current drugs for print
  let mcCurrentDrugs = [];

  // Compare button
  document.getElementById('mc-go-btn').addEventListener('click', () => {
    const drugs = [];
    for (let i = 0; i < mcCount; i++) {
      const val = document.getElementById(`mc-sel-${i}`)?.value;
      if (val) {
        const drug = MEDICATIONS.find(m => m.name === val);
        if (drug && !drugs.find(d => d.name === val)) drugs.push(drug);
      }
    }
    if (drugs.length < 2) {
      // Do not replace #mc-results innerHTML. That node holds the report
      // template (chart, side effects, P450). Wiping it makes every later
      // comparison throw and leaves stale sections on screen.
      const host = document.querySelector('.mc-setup-card') || document.getElementById('med-compare');
      let note = document.getElementById('mc-select-warning');
      if (!note && host) {
        note = document.createElement('div');
        note.id = 'mc-select-warning';
        note.className = 'mt-warning';
        note.style.margin = '12px 0';
        host.appendChild(note);
      }
      if (note) {
        note.hidden = false;
        note.textContent = 'Please select at least 2 medications to compare.';
      }
      return;
    }
    const selectNote = document.getElementById('mc-select-warning');
    if (selectNote) selectNote.hidden = true;
    mcCurrentDrugs = drugs;
    // Show the report before drawing so a chart created inside a
    // display:none panel is not left at 0×0, and so a later render
    // error cannot leave the previous report hidden.
    document.getElementById('mc-results').style.display = '';
    renderComparison(drugs);
  });

  document.getElementById('mc-print-btn').addEventListener('click', () => {
    if (mcCurrentDrugs.length >= 2) printMedComparison(mcCurrentDrugs);
  });

  // Drug color palette (up to 6)
  const DRUG_COLORS = ['#5b8dee','#f47560','#57c785','#f0c040','#b57bee','#f07090'];

  // P450 interaction state — computed once per comparison, used by header badges + P450 tab
  let mcP450Interactions = [];
  let mcP450ByDrug = {}; // { drugName: { count, maxSev: 'strong'|'moderate'|'weak' } }

  function computeP450Interactions(drugs) {
    const SEV_RANK = { weak: 1, moderate: 2, strong: 3 };
    const edges = [];
    for (let i = 0; i < drugs.length; i++) {
      for (let j = 0; j < drugs.length; j++) {
        if (i === j) continue;
        const A = drugs[i], B = drugs[j];
        if (!A.p450 || !B.p450) continue;
        const aInh = A.p450.inhibits || {};
        const aInd = p450InducerMap(A.p450);
        const bSub = B.p450.substrate || [];
        // A inhibits an enzyme that metabolizes B → ↑ B
        for (const enz of bSub) {
          if (aInh[enz]) {
            edges.push({ from: A.name, to: B.name, enzyme: enz, mechanism: 'inhibition', severity: aInh[enz], direction: 'up' });
          }
          if (aInd[enz]) {
            edges.push({ from: A.name, to: B.name, enzyme: enz, mechanism: 'induction', severity: aInd[enz], direction: 'down' });
          }
        }
      }
    }
    // Aggregate per drug
    const byDrug = {};
    drugs.forEach(d => byDrug[d.name] = { count: 0, maxSev: null });
    edges.forEach(e => {
      [e.from, e.to].forEach(name => {
        const slot = byDrug[name];
        if (!slot) return;
        slot.count++;
        if (!slot.maxSev || SEV_RANK[e.severity] > SEV_RANK[slot.maxSev]) slot.maxSev = e.severity;
      });
    });
    return { edges, byDrug };
  }

  /* ── Report header chips ── */
  function renderDrugChips(drugs) {
    const el = document.getElementById('mc-drug-chips');
    if (!el) return;
    el.innerHTML = drugs.map((d, idx) =>
      `<span class="mc-drug-chip" style="background:${DRUG_COLORS[idx]}">${d.name}</span>`
    ).join('');
  }

  /* ── Drug Summary section (mirrors print report) ── */
  function renderDrugSummary(drugs) {
    const container = document.getElementById('mc-summary-content');
    if (!container) return;
    const rows = drugs.map((d, idx) => `
      <tr>
        <td class="mc-sum-name" style="color:${DRUG_COLORS[idx]}">${d.name}</td>
        <td>${d.class || '—'}</td>
        <td>${d.halfLife?.drug || '—'}</td>
        <td>${d.elimination ? escMonitoring(d.elimination.summary) : '—'}</td>
        <td class="mc-sum-mech">${d.mechanism || (d.receptorKi ? 'Receptor-mediated (see binding)' : '—')}</td>
      </tr>`).join('');
    container.innerHTML = `
      <table class="mc-summary-table">
        <thead><tr><th>Drug</th><th>Class</th><th>Half-Life</th><th>Elimination</th><th>Mechanism</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  function renderComparison(drugs) {
    const { edges, byDrug } = computeP450Interactions(drugs);
    mcP450Interactions = edges;
    mcP450ByDrug = byDrug;

    renderDrugChips(drugs);
    renderDrugSummary(drugs);
    renderReceptorTab(drugs);
    renderSETab(drugs);
    renderCircuitTab(drugs);
    renderP450Tab(drugs);

    // Tab count indicator
    const countEl = document.getElementById('mc-tab-count-p450');
    if (countEl) {
      // Each interaction is directional, so the unique pair count is edges.length / 1 (we keep all)
      const pairs = edges.length;
      if (pairs > 0) {
        countEl.style.display = '';
        countEl.textContent = pairs;
      } else {
        countEl.style.display = 'none';
      }
    }
  }

  /* ── P450 Interactions Tab ── */
  function renderP450Tab(drugs) {
    const container = document.getElementById('mc-p450-content');
    if (!container) return;

    // Additive QT prolongation — independent of CYP metabolism. Two or more
    // selected agents that each prolong QT carry additive torsades risk.
    const qtNames = drugs.filter(d => d.qtInterval).map(d => d.name);
    let qtBlock = '';
    if (qtNames.length >= 2) {
      const namesStr = qtNames.length === 2
        ? qtNames.join(' and ')
        : qtNames.slice(0, -1).join(', ') + ', and ' + qtNames[qtNames.length - 1];
      qtBlock = `
        <div class="mc-qt-flag">
          <span class="mc-qt-flag-badge">QT</span>
          <div class="mc-qt-flag-text"><strong>Additive QT prolongation.</strong> ${namesStr} each prolong the QT interval. Combining them raises the risk of torsades de pointes &mdash; avoid co-prescribing where possible, or monitor ECG and correct electrolytes (K<sup>+</sup>, Mg<sup>2+</sup>).</div>
        </div>`;
    }

    if (mcP450Interactions.length === 0) {
      const hasAnyData = drugs.some(d => d.p450);
      if (!hasAnyData) {
        container.innerHTML = qtBlock + pkNotesHTML(drugs) + '<div class="mt-warning" style="margin:12px 0">No P450 metabolism data available for the selected medications.</div>';
      } else {
        container.innerHTML = qtBlock + pkNotesHTML(drugs) + '<div class="mc-p450-clear"><span class="mc-p450-clear-icon">&#10003;</span> <strong>No CYP450-mediated interactions detected</strong> between the selected medications based on substrate / inhibitor / inducer data on file. This does not rule out non-CYP interactions (UGT, transporter, pharmacodynamic).</div>';
      }
      return;
    }

    const SEV_LABEL = { strong: 'Strong', moderate: 'Moderate', weak: 'Weak' };
    const SEV_RANK  = { strong: 3, moderate: 2, weak: 1 };
    const SEV_ORDER = ['strong', 'moderate', 'weak'];

    // Severity- and direction-aware action text
    const ACTION = {
      'strong-up':     'Substantial dose reduction often required &mdash; or switch to a non-interacting alternative',
      'strong-down':   'Significantly reduced efficacy &mdash; may need higher dose or alternative agent',
      'moderate-up':   'Consider dose reduction; monitor for {to} toxicity or new side effects',
      'moderate-down': 'Monitor for reduced {to} efficacy; dose increase may be needed',
      'weak-up':       'Usually clinically minor &mdash; monitor only at high doses or in sensitive patients',
      'weak-down':     'Usually clinically minor &mdash; rare clinical impact'
    };

    // Helper for "A, B, and C" lists
    function listAnd(arr) {
      if (arr.length === 0) return '';
      if (arr.length === 1) return arr[0];
      if (arr.length === 2) return arr[0] + ' and ' + arr[1];
      return arr.slice(0, -1).join(', ') + ', and ' + arr[arr.length - 1];
    }

    // Build TL;DR summary: per affected drug, find max-severity incoming effect
    // {DrugName: { up: 'strong'|null, down: 'strong'|null }}
    const drugMaxSev = {};
    mcP450Interactions.forEach(e => {
      if (!drugMaxSev[e.to]) drugMaxSev[e.to] = { up: null, down: null };
      const slot = drugMaxSev[e.to];
      if (slot[e.direction] == null || SEV_RANK[e.severity] > SEV_RANK[slot[e.direction]]) {
        slot[e.direction] = e.severity;
      }
    });
    // Group: { 'strong-up': ['Drug1', 'Drug2'], ... }
    const sumGroups = {};
    Object.entries(drugMaxSev).forEach(([drug, dirs]) => {
      ['up', 'down'].forEach(d => {
        if (dirs[d]) {
          const key = `${dirs[d]}-${d}`;
          (sumGroups[key] = sumGroups[key] || []).push(drug);
        }
      });
    });
    const SUM_PHRASE = {
      'strong-up':     'levels rise significantly',
      'moderate-up':   'levels rise moderately',
      'weak-up':       'mildly elevated',
      'strong-down':   'levels fall significantly',
      'moderate-down': 'levels fall moderately',
      'weak-down':     'mildly reduced'
    };
    const sumPhrases = [];
    SEV_ORDER.forEach(sev => ['up', 'down'].forEach(d => {
      const k = `${sev}-${d}`;
      if (sumGroups[k]) {
        sumPhrases.push(`<span class="mc-p450-sum-${sev}"><strong>${listAnd(sumGroups[k])}</strong> ${SUM_PHRASE[k]}</span>`);
      }
    }));
    const summaryHTML = sumPhrases.length
      ? `<div class="mc-p450-summary mc-p450-summary--${SEV_ORDER.find(s => sumGroups[s+'-up'] || sumGroups[s+'-down'])}">
           <span class="mc-p450-summary-icon">&#9888;</span>
           <span class="mc-p450-summary-text">Because of these interactions, ${sumPhrases.join('; ')}.</span>
         </div>`
      : '';

    // Tally severities for the overview bar
    const sevCounts = { strong: 0, moderate: 0, weak: 0 };
    mcP450Interactions.forEach(e => sevCounts[e.severity]++);

    // Group by enzyme; within each enzyme, group by severity tier
    const byEnzyme = {};
    mcP450Interactions.forEach(e => {
      if (!byEnzyme[e.enzyme]) byEnzyme[e.enzyme] = { strong: [], moderate: [], weak: [] };
      byEnzyme[e.enzyme][e.severity].push(e);
    });

    const enzymeBlocks = Object.entries(byEnzyme).sort().map(([enz, tiers]) => {
      const tierBlocks = SEV_ORDER.filter(s => tiers[s].length > 0).map(sev => {
        const cards = tiers[sev].map(e => {
          const dirClass = e.direction === 'up' ? 'mc-p450-up' : 'mc-p450-down';
          const dirArrow = e.direction === 'up' ? '&uarr;' : '&darr;';
          const dirLabel = e.direction === 'up'
            ? `${dirArrow} ${e.to} levels rise`
            : `${dirArrow} ${e.to} levels fall`;
          const mechText = e.mechanism === 'inhibition'
            ? `via ${enz} <span class="mc-p450-mech-action">(${SEV_LABEL[e.severity].toLowerCase()} inhibition)</span>`
            : `via ${enz} <span class="mc-p450-mech-action">(${SEV_LABEL[e.severity].toLowerCase()} induction)</span>`;
          const action = (ACTION[`${e.severity}-${e.direction}`] || '').replace(/\{to\}/g, e.to);
          return `
            <div class="mc-p450-card mc-p450-card--${e.severity}">
              <div class="mc-p450-card-bar">
                <span class="mc-p450-sev mc-p450-sev--${e.severity}">${SEV_LABEL[e.severity]}</span>
                <span class="mc-p450-impact ${dirClass}">${dirLabel}</span>
              </div>
              <div class="mc-p450-card-pair">
                <span class="mc-p450-from">${e.from}</span>
                <span class="mc-p450-arrow">&rarr;</span>
                <span class="mc-p450-to">${e.to}</span>
              </div>
              <div class="mc-p450-card-mech">${mechText}</div>
              <div class="mc-p450-card-action">${action}</div>
            </div>`;
        }).join('');
        return `
          <div class="mc-p450-tier mc-p450-tier--${sev}">
            <div class="mc-p450-tier-divider">
              <span class="mc-p450-tier-label mc-p450-tier-label--${sev}">${SEV_LABEL[sev]} &middot; ${tiers[sev].length}</span>
              <span class="mc-p450-tier-line"></span>
            </div>
            ${cards}
          </div>`;
      }).join('');
      const totalForEnzyme = tiers.strong.length + tiers.moderate.length + tiers.weak.length;
      return `
        <div class="mc-p450-enzyme-section">
          <h4 class="mc-p450-enzyme-header">
            <span class="mc-p450-enzyme-pill">&#9879; ${enz}</span>
            <span class="mc-p450-enzyme-meta">${totalForEnzyme} interaction${totalForEnzyme === 1 ? '' : 's'}</span>
          </h4>
          ${tierBlocks}
        </div>`;
    }).join('');

    // Severity bar
    const sevBarSegs = SEV_ORDER
      .filter(s => sevCounts[s] > 0)
      .map(s => `<span class="mc-p450-sev-bar-seg mc-p450-sev-bar-seg--${s}" style="flex:${sevCounts[s]}" title="${sevCounts[s]} ${s}"></span>`)
      .join('');
    const sevPills = SEV_ORDER
      .filter(s => sevCounts[s] > 0)
      .map(s => `<span class="mc-p450-sev-mini-pill mc-p450-sev-mini-pill--${s}">${sevCounts[s]} ${s}</span>`)
      .join('');

    const total = mcP450Interactions.length;
    const enzymeCount = Object.keys(byEnzyme).length;

    container.innerHTML = `
      ${qtBlock}
      ${pkNotesHTML(drugs)}
      ${summaryHTML}
      <div class="mc-p450-overview">
        <div class="mc-p450-overview-stat">
          <div class="mc-p450-overview-num">${total}</div>
          <div class="mc-p450-overview-lbl">Interaction${total === 1 ? '' : 's'}</div>
        </div>
        <div class="mc-p450-overview-stat">
          <div class="mc-p450-overview-num">${enzymeCount}</div>
          <div class="mc-p450-overview-lbl">Enzyme${enzymeCount === 1 ? '' : 's'} (CYP/UGT)</div>
        </div>
        <div class="mc-p450-overview-severity">
          <div class="mc-p450-sev-bar">${sevBarSegs}</div>
          <div class="mc-p450-sev-summary">${sevPills}</div>
        </div>
      </div>
      ${enzymeBlocks}
      <p class="mc-p450-disclaimer">CYP/UGT-based predictions plus selected label-based notes (renal, P-gp, smoking) &mdash; not a complete interaction screen. Clinical impact depends on dose, genetics (poor/ultra-rapid metabolizers), comorbidity, and other concurrent medications. Always verify with a current interaction reference before prescribing.</p>
    `;
  }

  /* ── Print / PDF ── */
  function printMedComparison(drugs) {
    const KI_SIG = 1000;
    const date = new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });

    // ── Receptor rows
    const receptorRows = RECEPTOR_LIST.map(r => {
      const cells = drugs.map(d => {
        if (!d.receptorKi) return null;
        const ki = d.receptorKi[r] || 10000;
        return ki < 10000 ? ki : null;
      });
      if (cells.every(c => c === null)) return null;
      const sharedSig = cells.filter(c => c !== null && c <= KI_SIG).length;
      return { r, cells, sharedSig };
    }).filter(Boolean);

    const receptorTableRows = receptorRows.map(({r, cells, sharedSig}) => `
      <tr>
        <td style="font-weight:600;padding:5px 8px;border-bottom:1px solid #e0e0e0">${r}</td>
        ${drugs.map((_d, idx) => {
          const ki = cells[idx];
          if (ki === null) return `<td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;color:#aaa;text-align:center">—</td>`;
          const col = ki < 10 ? '#d94f30' : ki < 100 ? '#c07000' : ki < 1000 ? '#2060b0' : '#888';
          return `<td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;color:${col};font-weight:${ki<1000?'600':'400'}">${ki} nM</td>`;
        }).join('')}
        <td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;font-size:11px;color:${sharedSig>=2?'#2a7a2a':'#aaa'}">${sharedSig >= 2 ? `${sharedSig}/${drugs.length}` : '—'}</td>
      </tr>`).join('');

    // ── Side effect rows
    const seRows = Object.entries(SIDE_EFFECT_PROFILES).map(([key, profile]) => {
      const scores = drugs.map(d => sideEffectScore(d, key));
      const sigCount = scores.filter(s => s !== null && s >= 25).length;
      return { label: profile.label, scores, sigCount };
    }).sort((a,b) => b.sigCount - a.sigCount || b.scores.reduce((x,s)=>x+(s||0),0) - a.scores.reduce((x,s)=>x+(s||0),0));

    const seTableRows = seRows.map(({label, scores, sigCount}) => `
      <tr>
        <td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;font-size:12px">${label}</td>
        ${scores.map(s => {
          if (s === null) return `<td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;color:#aaa;font-size:12px">N/A</td>`;
          const col = s < 25 ? '#888' : s < 50 ? '#c07000' : s < 75 ? '#d06000' : '#c02020';
          return `<td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;font-weight:600;color:${col};font-size:12px">${s}</td>`;
        }).join('')}
        <td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;font-size:11px;color:${sigCount>=2?'#2a7a2a':'#aaa'}">${sigCount >= 2 ? `${sigCount}/${drugs.length}` : '—'}</td>
      </tr>`).join('');

    // ── Circuit rows
    const drugCircuits = drugs.map(drug => {
      const circuits = new Set();
      if (drug.receptorKi) {
        for (const [r, ki] of Object.entries(drug.receptorKi)) {
          if (ki <= KI_SIG && RECEPTOR_CIRCUIT_MAP[r]) RECEPTOR_CIRCUIT_MAP[r].forEach(c => circuits.add(c));
        }
      }
      return { drug, circuits };
    });
    const allCircuits = new Set();
    drugCircuits.forEach(dc => dc.circuits.forEach(c => allCircuits.add(c)));
    const circuitData = [...allCircuits].map(circuit => {
      const mods = drugCircuits.filter(dc => dc.circuits.has(circuit));
      return { circuit, count: mods.length, drugs: mods.map(dc => dc.drug) };
    }).sort((a,b) => b.count - a.count);

    const circuitTableRows = circuitData.map(({circuit, count, drugs: mods}) => `
      <tr>
        <td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;font-size:12px;font-weight:${count>=2?'600':'400'}">${circuit}</td>
        ${drugs.map(d => {
          const mod = mods.find(m => m.name === d.name);
          return `<td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;font-size:13px">${mod ? '&#10003;' : ''}</td>`;
        }).join('')}
        <td style="padding:5px 8px;border-bottom:1px solid #e0e0e0;text-align:center;font-size:11px;color:${count>=2?'#2a7a2a':'#aaa'}">${count >= 2 ? `${count}/${drugs.filter(d=>d.receptorKi).length}` : '—'}</td>
      </tr>`).join('');

    // ── Conditions
    const sharedConds = new Map();
    circuitData.filter(c => c.count >= 2).forEach(c => {
      (CIRCUIT_CONDITIONS_MAP[c.circuit] || []).forEach(cond => {
        const ex = sharedConds.get(cond) || 0;
        sharedConds.set(cond, ex + 1);
      });
    });
    const condList = [...sharedConds.entries()].sort((a,b)=>b[1]-a[1])
      .map(([cond]) => `<span style="display:inline-block;margin:3px 4px;padding:3px 9px;background:#eaf2ea;border:1px solid #8aba8a;border-radius:12px;font-size:11px;color:#2a5a2a">${cond}</span>`)
      .join('');

    // ── P450 interactions: TL;DR + table (uses mcP450Interactions closure state)
    const P450_SEV_RANK = { strong: 3, moderate: 2, weak: 1 };
    const P450_SEV_LBL  = { strong: 'STRONG', moderate: 'MOD', weak: 'WEAK' };
    const P450_SEV_TXT_COL = { strong: '#fff', moderate: '#fff', weak: '#fff' };
    const P450_SEV_BG_COL  = { strong: '#d94f30', moderate: '#c07000', weak: '#9a9085' };
    const P450_ROW_BG_COL  = { strong: '#fde6e0', moderate: '#fdf0d8', weak: '#f5f3ee' };
    const P450_ACTION_PRINT = {
      'strong-up':     'Substantial dose reduction often required, or switch to alternative',
      'strong-down':   'Significantly reduced efficacy &mdash; may need higher dose or alternative',
      'moderate-up':   'Consider dose reduction; monitor for {to} toxicity',
      'moderate-down': 'Monitor for reduced {to} efficacy; dose increase may be needed',
      'weak-up':       'Usually clinically minor; monitor only at high doses',
      'weak-down':     'Usually clinically minor'
    };

    // Defer building the P450 HTML until after thStyle/thCenterStyle are declared
    // (mcP450Interactions and these constants are captured by reference)
    function buildP450Section(thStyle, thCenterStyle) {
    if (mcP450Interactions && mcP450Interactions.length > 0) {
      // TL;DR summary — same logic as on-screen
      const drugMaxSev = {};
      mcP450Interactions.forEach(e => {
        if (!drugMaxSev[e.to]) drugMaxSev[e.to] = { up: null, down: null };
        const slot = drugMaxSev[e.to];
        if (slot[e.direction] == null || P450_SEV_RANK[e.severity] > P450_SEV_RANK[slot[e.direction]]) {
          slot[e.direction] = e.severity;
        }
      });
      const sumGroups = {};
      Object.entries(drugMaxSev).forEach(([drug, dirs]) => {
        ['up','down'].forEach(d => {
          if (dirs[d]) (sumGroups[`${dirs[d]}-${d}`] = sumGroups[`${dirs[d]}-${d}`] || []).push(drug);
        });
      });
      const SUM_PHRASE = {
        'strong-up':'levels rise significantly','moderate-up':'levels rise moderately','weak-up':'mildly elevated',
        'strong-down':'levels fall significantly','moderate-down':'levels fall moderately','weak-down':'mildly reduced'
      };
      function listAndPrint(arr) {
        if (arr.length === 1) return arr[0];
        if (arr.length === 2) return arr.join(' and ');
        return arr.slice(0,-1).join(', ') + ', and ' + arr[arr.length-1];
      }
      const sumPhrases = [];
      ['strong','moderate','weak'].forEach(sev => ['up','down'].forEach(d => {
        const k = `${sev}-${d}`;
        if (sumGroups[k]) {
          const col = P450_SEV_BG_COL[sev];
          sumPhrases.push(`<span style="color:${col};font-weight:600">${listAndPrint(sumGroups[k])}</span> ${SUM_PHRASE[k]}`);
        }
      }));
      const topSev = ['strong','moderate','weak'].find(s => sumGroups[s+'-up'] || sumGroups[s+'-down']);
      const summaryBg = topSev === 'strong' ? '#fde6e0' : topSev === 'moderate' ? '#fdf0d8' : '#f5f3ee';
      const summaryBorder = topSev === 'strong' ? '#d94f30' : topSev === 'moderate' ? '#c07000' : '#9a9085';
      const summaryLine = `<div style="margin:6px 0 12px;padding:10px 14px;background:${summaryBg};border-left:4px solid ${summaryBorder};border-radius:4px;font-size:12.5px;line-height:1.55"><strong>Key takeaway:</strong> Because of these interactions, ${sumPhrases.join('; ')}.</div>`;

      // Sort all interactions: strong → moderate → weak, then by enzyme, then by 'to' drug
      const sortedInteractions = [...mcP450Interactions].sort((a, b) => {
        if (P450_SEV_RANK[a.severity] !== P450_SEV_RANK[b.severity]) return P450_SEV_RANK[b.severity] - P450_SEV_RANK[a.severity];
        if (a.enzyme !== b.enzyme) return a.enzyme.localeCompare(b.enzyme);
        return a.to.localeCompare(b.to);
      });

      const p450TableRows = sortedInteractions.map(e => {
        const arrow = e.direction === 'up' ? '&uarr;' : '&darr;';
        const arrowCol = e.direction === 'up' ? '#d94f30' : '#2060b0';
        const effect = e.direction === 'up' ? `${e.to} rises` : `${e.to} falls`;
        const mech = e.mechanism === 'inhibition'
          ? `${e.from} inhibits (${e.severity})`
          : `${e.from} induces`;
        const action = (P450_ACTION_PRINT[`${e.severity}-${e.direction}`] || '').replace(/\{to\}/g, e.to);
        const sevPill = `<span style="display:inline-block;padding:2px 7px;background:${P450_SEV_BG_COL[e.severity]};color:${P450_SEV_TXT_COL[e.severity]};font-size:10px;font-weight:700;letter-spacing:0.08em;border-radius:3px">${P450_SEV_LBL[e.severity]}</span>`;
        return `<tr style="background:${P450_ROW_BG_COL[e.severity]}">
          <td style="padding:6px 8px;border-bottom:1px solid #e0e0e0;text-align:center">${sevPill}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e0e0e0;font-size:12px;font-weight:600;color:${arrowCol};white-space:nowrap">${arrow} ${effect}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e0e0e0;font-size:12px">${mech}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e0e0e0;font-size:12px;text-align:center;font-weight:600">${e.enzyme}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e0e0e0;font-size:11.5px;line-height:1.45">${action}</td>
        </tr>`;
      }).join('');

      return `
  <h2>P450 Interactions</h2>
  ${summaryLine}
  <table>
    <thead><tr>
      <th style="${thCenterStyle};width:75px">Severity</th>
      <th style="${thStyle};width:160px">Effect</th>
      <th style="${thStyle};width:170px">Source</th>
      <th style="${thCenterStyle};width:75px">Enzyme</th>
      <th style="${thStyle}">Recommended action</th>
    </tr></thead>
    <tbody>${p450TableRows}</tbody>
  </table>
  <p style="font-size:10px;color:#888;margin-top:4px">Sorted by severity. CYP-based predictions only; clinical impact depends on dose, genetics (poor/ultra-rapid metabolizers), comorbidity, and other concurrent medications. Always verify with a current interaction reference before prescribing.</p>`;
    } else if (drugs.some(d => d.p450)) {
      return `
  <h2>P450 Interactions</h2>
  <div style="margin:6px 0;padding:10px 14px;background:#eaf2ea;border-left:4px solid #2a7a2a;border-radius:4px;font-size:12.5px;line-height:1.55">
    <strong>No CYP450-mediated interactions detected</strong> between the selected medications based on substrate / inhibitor / inducer data on file. This does not rule out non-CYP interactions (UGT, transporter, pharmacodynamic).
  </div>`;
    }
    return '';
    } // end buildP450Section

    // ── Drug summary rows
    const drugSummaryRows = drugs.map((d, idx) => {
      const color = DRUG_COLORS[idx];
      return `<tr>
        <td style="padding:6px 10px;font-weight:700;color:${color};border-bottom:1px solid #e0e0e0">${d.name}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e0e0e0;font-size:12px">${d.class || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e0e0e0;font-size:12px">${d.halfLife?.drug || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e0e0e0;font-size:12px">${d.elimination ? escMonitoring(d.elimination.summary) : '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e0e0e0;font-size:12px">${d.mechanism || (d.receptorKi ? 'Receptor-mediated (see binding)' : '—')}</td>
      </tr>`;
    }).join('');

    const thStyle = 'padding:6px 8px;background:#f0f4f0;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#555;border-bottom:2px solid #c8d8c8';
    const thCenterStyle = thStyle + ';text-align:center';

    // Build P450 section now that th styles are available
    const p450SectionHTML = buildP450Section(thStyle, thCenterStyle);

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Medication Comparison — ${drugs.map(d=>d.name).join(', ')}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 13px; color: #1a1a1a; background: #fff; padding: 28px 32px; }
  h1 { font-size: 20px; font-weight: 700; color: #1a3a1a; margin-bottom: 4px; }
  .subtitle { font-size: 12px; color: #666; margin-bottom: 6px; }
  .drugs-header { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 2px solid #2a7a2a; }
  .drug-chip { padding: 4px 14px; border-radius: 16px; font-size: 13px; font-weight: 700; color: #fff; }
  h2 { font-size: 14px; font-weight: 700; color: #1a3a1a; margin: 20px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #c8d8c8; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .caveat { font-size: 10px; color: #888; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; line-height: 1.5; }
  @media print {
    body { padding: 16px 20px; }
    @page { margin: 1.5cm; size: A4 landscape; }
  }
</style>
</head>
<body>
  <h1>Medication Comparison Report</h1>
  <div class="subtitle">Generated ${date} &nbsp;|&nbsp; PsychoPharmRef</div>
  <div class="drugs-header">
    ${drugs.map((d, idx) => `<span class="drug-chip" style="background:${DRUG_COLORS[idx]}">${d.name}</span>`).join('')}
  </div>

  <h2>Drug Summary</h2>
  <table>
    <thead><tr>
      <th style="${thStyle}">Drug</th>
      <th style="${thStyle}">Class</th>
      <th style="${thStyle}">Half-Life</th>
      <th style="${thStyle}">Elimination</th>
      <th style="${thStyle}">Mechanism</th>
    </tr></thead>
    <tbody>${drugSummaryRows}</tbody>
  </table>

  ${p450SectionHTML}

  <h2>Receptor Binding (Ki, nM)</h2>
  <table>
    <thead><tr>
      <th style="${thStyle}">Receptor</th>
      ${drugs.map((d, idx) => `<th style="${thCenterStyle};color:${DRUG_COLORS[idx]}">${d.name}</th>`).join('')}
      <th style="${thCenterStyle}">Shared (&le;1000 nM)</th>
    </tr></thead>
    <tbody>${receptorTableRows}</tbody>
  </table>
  <p style="font-size:10px;color:#888;margin-top:4px">Ki color: <span style="color:#d94f30;font-weight:600">very high &lt;10</span> &nbsp; <span style="color:#c07000;font-weight:600">high &lt;100</span> &nbsp; <span style="color:#2060b0;font-weight:600">moderate &lt;1000</span></p>

  <h2>Predicted Side Effect Risk (0–100)</h2>
  <table>
    <thead><tr>
      <th style="${thStyle}">Side Effect</th>
      ${drugs.map((d, idx) => `<th style="${thCenterStyle};color:${DRUG_COLORS[idx]}">${d.name}</th>`).join('')}
      <th style="${thCenterStyle}">Shared Risk (&ge;25)</th>
    </tr></thead>
    <tbody>${seTableRows}</tbody>
  </table>
  <p style="font-size:10px;color:#888;margin-top:4px">Scores based on receptor binding profile and receptor–side effect weight mapping. Higher score = greater predicted risk.</p>

  <h2>Neuropsychiatric Circuits Modulated</h2>
  <table>
    <thead><tr>
      <th style="${thStyle}">Circuit</th>
      ${drugs.map((d, idx) => `<th style="${thCenterStyle};color:${DRUG_COLORS[idx]}">${d.name}</th>`).join('')}
      <th style="${thCenterStyle}">Overlap</th>
    </tr></thead>
    <tbody>${circuitTableRows}</tbody>
  </table>

  ${condList ? `<h2>Conditions Suggested by Shared Circuit Targets</h2>
  <div style="margin-top:6px">${condList}</div>` : ''}

  <p class="caveat">This report is generated for educational and clinical reference purposes only. Receptor binding values (Ki) are derived from in vitro pharmacology data and may not directly predict in vivo clinical effects. Side effect scores are modeled estimates based on receptor profiles and do not substitute for clinical judgment or individualized assessment. Circuit mapping is based on established neuroscience literature. Always verify with current FDA-approved labeling, clinical practice guidelines, and patient-specific factors. PsychoPharmRef assumes no liability for clinical decisions based on this report.</p>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=1000,height=800');
    win.document.documentElement.innerHTML = html;
    win.focus();
    setTimeout(() => win.print(), 500);
  }

  /* ── Receptor Binding Tab ── */
  function renderReceptorTab(drugs) {
    // Find receptors where at least one drug has Ki ≤ KI_CHART
    const activeReceptors = RECEPTOR_LIST.filter(r =>
      drugs.some(d => d.receptorKi && (d.receptorKi[r] || 10000) <= KI_CHART)
    );

    // Rebuild chart. The empty-data path used to replace the canvas and
    // leave no #mc-bar-chart node, so the next comparison threw on
    // ctx.closest(...) and never refreshed side effects, circuits, or P450.
    if (mcChart) { mcChart.destroy(); mcChart = null; }
    const section = document.getElementById('mc-section-receptors');
    if (!section) return;
    let wrap = section.querySelector('.mc-chart-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'mc-chart-wrap';
      section.insertBefore(wrap, document.getElementById('mc-receptor-table'));
    }

    if (activeReceptors.length === 0) {
      wrap.innerHTML = '<p style="color:var(--text-muted);padding:20px">No receptor Ki data available for selected medications.</p>';
    } else {
      wrap.innerHTML = '<canvas id="mc-bar-chart"></canvas>';
      const newCtx = document.getElementById('mc-bar-chart');
      const datasets = drugs.map((drug, idx) => ({
        label: drug.name,
        data: activeReceptors.map(r => {
          if (!drug.receptorKi) return 0;
          const ki = drug.receptorKi[r] || 10000;
          const pki = ki < 10000 ? Math.max(0, 9 - Math.log10(ki)) : 0;
          return Math.round(pki * 100) / 100;
        }),
        backgroundColor: DRUG_COLORS[idx] + 'cc',
        borderColor: DRUG_COLORS[idx],
        borderWidth: 1,
        borderRadius: 3,
      }));
      mcChart = new Chart(newCtx, {
        type: 'bar',
        data: { labels: activeReceptors, datasets },
        options: {
          responsive: true,
          plugins: {
            legend: { labels: { color: '#c8bfb0', font: { size: 12 } } },
            tooltip: {
              callbacks: {
                label: ctx => {
                  const drug = drugs[ctx.datasetIndex];
                  if (!drug.receptorKi) return `${drug.name}: no data`;
                  const r = activeReceptors[ctx.dataIndex];
                  const ki = drug.receptorKi[r] || 10000;
                  return `${drug.name}: pKi ${ctx.parsed.y.toFixed(2)} (Ki=${ki} nM)`;
                }
              }
            }
          },
          scales: {
            x: { ticks: { color: '#9a9080' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: {
              title: { display: true, text: 'pKi (−log₁₀ Ki)', color: '#9a9080' },
              ticks: { color: '#9a9080' },
              grid: { color: 'rgba(255,255,255,0.05)' },
              min: 0, max: 9
            }
          }
        }
      });
    }

    // Render Ki table
    const tableDiv = document.getElementById('mc-receptor-table');
    const rows = RECEPTOR_LIST.map(r => {
      const cells = drugs.map(d => {
        if (!d.receptorKi) return { ki: null, pki: 0, sig: false };
        const ki = d.receptorKi[r] || 10000;
        const pki = ki < 10000 ? (9 - Math.log10(ki)) : 0;
        return { ki, pki, sig: ki <= KI_SIG };
      });
      const anySig = cells.some(c => c.sig);
      return { r, cells, anySig };
    }).filter(row => row.cells.some(c => c.ki && c.ki < 10000));

    if (rows.length === 0) { tableDiv.innerHTML = ''; return; }

    tableDiv.innerHTML = `
      <table class="mc-ki-table">
        <thead>
          <tr>
            <th>Receptor</th>
            ${drugs.map((d,i) => {
              const ix = mcP450ByDrug[d.name];
              let badge = '';
              if (ix && ix.count > 0) {
                const sevCls = ix.maxSev === 'strong' ? 'mc-cyp-badge-strong' : ix.maxSev === 'moderate' ? 'mc-cyp-badge-mod' : 'mc-cyp-badge-weak';
                badge = `<span class="mc-cyp-badge ${sevCls}" data-jump="p450" title="${ix.count} CYP interaction${ix.count===1?'':'s'} — click for details">&#9879;${ix.count}</span>`;
              }
              return `<th style="color:${DRUG_COLORS[i]}">${d.name}${badge}</th>`;
            }).join('')}
            <th>Shared High Affinity</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(({r, cells, anySig}) => {
            const sharedSig = cells.filter(c => c.sig).length;
            return `<tr class="${anySig ? 'mc-row-sig' : ''}">
              <td class="mc-r-name">${r}</td>
              ${cells.map(c => {
                if (!c.ki || c.ki >= 10000) return `<td class="mc-ki-cell mc-ki-none">—</td>`;
                const level = c.ki < 10 ? 'mc-ki-vhigh' : c.ki < 100 ? 'mc-ki-high' : c.ki < 1000 ? 'mc-ki-mod' : 'mc-ki-low';
                return `<td class="mc-ki-cell ${level}">${c.ki} nM</td>`;
              }).join('')}
              <td class="mc-shared-cell">${sharedSig >= 2 ? `<span class="mc-shared-badge">${sharedSig}/${drugs.length}</span>` : '<span class="mc-no-share">—</span>'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      <p class="mc-ki-legend">pKi bars show binding strength (higher = tighter). Ki threshold: <span class="mc-ki-vhigh" style="padding:1px 5px;border-radius:3px">very high &lt;10 nM</span> <span class="mc-ki-high" style="padding:1px 5px;border-radius:3px">high &lt;100</span> <span class="mc-ki-mod" style="padding:1px 5px;border-radius:3px">moderate &lt;1000</span></p>
    `;
  }

  /* ── Side Effects Tab ── */
  function renderSETab(drugs) {
    const container = document.getElementById('mc-se-content');
    const entries = Object.entries(SIDE_EFFECT_PROFILES).map(([key, profile]) => {
      const scores = drugs.map(d => ({ drug: d, score: sideEffectScore(d, key) }));
      const sigDrugs = scores.filter(s => s.score !== null && s.score >= 25);
      return { key, label: profile.label, scores, sigCount: sigDrugs.length,
               avgSig: sigDrugs.length ? Math.round(sigDrugs.reduce((a,b) => a + b.score, 0) / sigDrugs.length) : 0 };
    }).sort((a, b) => b.sigCount - a.sigCount || b.avgSig - a.avgSig);

    container.innerHTML = `
      <div class="mc-se-grid">
        ${entries.map(e => {
          const overlapClass = e.sigCount >= drugs.length ? 'mc-overlap-all' :
                               e.sigCount >= 2 ? 'mc-overlap-partial' : 'mc-overlap-none';
          return `
          <div class="mc-se-card ${overlapClass}">
            <div class="mc-se-header">
              <span class="mc-se-label">${e.label}</span>
              ${e.sigCount >= 2 ? `<span class="mc-overlap-badge">${e.sigCount === drugs.length ? 'All drugs' : `${e.sigCount}/${drugs.length} drugs`}</span>` : ''}
            </div>
            <div class="mc-se-bars">
              ${drugs.map((d, idx) => {
                const s = e.scores.find(x => x.drug === d);
                const score = s?.score ?? null;
                if (score === null) return `<div class="mc-se-bar-row"><span class="mc-se-bar-name" style="color:${DRUG_COLORS[idx]}">${d.name}</span><span class="mc-se-bar-na">no data</span></div>`;
                const rl = riskLabel(score);
                return `<div class="mc-se-bar-row">
                  <span class="mc-se-bar-name" style="color:${DRUG_COLORS[idx]}">${d.name}</span>
                  <div class="mc-se-bar-track"><div class="mc-se-bar-fill" style="width:${score}%;background:${DRUG_COLORS[idx]}66;border-right:2px solid ${DRUG_COLORS[idx]}"></div></div>
                  <span class="mc-se-bar-score ${rl.cls}">${score}</span>
                </div>`;
              }).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
      <p class="mc-ki-legend">Scores 0–100 based on receptor affinity vs. side-effect receptor weights. Cards highlighted when ≥2 drugs share moderate+ risk.</p>
    `;
  }

  /* ── Circuits & Conditions Tab ── */
  function renderCircuitTab(drugs) {
    const container = document.getElementById('mc-circuit-content');

    // Build circuit sets per drug
    const drugCircuits = drugs.map(drug => {
      const circuits = new Set();
      if (drug.receptorKi) {
        for (const [receptor, ki] of Object.entries(drug.receptorKi)) {
          if (ki <= KI_SIG && RECEPTOR_CIRCUIT_MAP[receptor]) {
            RECEPTOR_CIRCUIT_MAP[receptor].forEach(c => circuits.add(c));
          }
        }
      }
      return { drug, circuits };
    });

    // Find all circuits mentioned
    const allCircuits = new Set();
    drugCircuits.forEach(dc => dc.circuits.forEach(c => allCircuits.add(c)));

    // For each circuit, which drugs modulate it
    const circuitData = [...allCircuits].map(circuit => {
      const mods = drugCircuits.filter(dc => dc.circuits.has(circuit)).map(dc => dc.drug);
      const conditions = CIRCUIT_CONDITIONS_MAP[circuit] || [];
      return { circuit, mods, conditions };
    }).sort((a, b) => b.mods.length - a.mods.length);

    // Conditions implied by overlap (circuits shared by 2+ drugs)
    const sharedConditions = new Map();
    circuitData.filter(c => c.mods.length >= 2).forEach(c => {
      c.conditions.forEach(cond => {
        const existing = sharedConditions.get(cond) || { circuits: [], drugCount: 0 };
        existing.circuits.push(c.circuit);
        existing.drugCount = Math.max(existing.drugCount, c.mods.length);
        sharedConditions.set(cond, existing);
      });
    });

    const sortedConditions = [...sharedConditions.entries()]
      .sort((a, b) => b[1].circuits.length - a[1].circuits.length || b[1].drugCount - a[1].drugCount);

    const noDataDrugs = drugs.filter(d => !d.receptorKi);

    container.innerHTML = `
      ${noDataDrugs.length ? `<p class="ref-caveat" style="margin-bottom:16px">Note: ${noDataDrugs.map(d=>d.name).join(', ')} ${noDataDrugs.length===1?'does':'do'} not have Ki receptor data and ${noDataDrugs.length===1?'is':'are'} excluded from circuit analysis.</p>` : ''}

      <div class="mc-circuit-grid">
        ${circuitData.length === 0 ? '<p style="color:var(--text-muted)">No receptor binding data available for circuit mapping.</p>' :
          circuitData.map(c => {
            const overlapClass = c.mods.length >= drugs.filter(d=>d.receptorKi).length ? 'mc-overlap-all' :
                                 c.mods.length >= 2 ? 'mc-overlap-partial' : '';
            return `
            <div class="mc-circuit-card ${overlapClass}">
              <div class="mc-circuit-head">
                <span class="mc-circuit-name">${c.circuit}</span>
                <span class="mc-circuit-badge">${c.mods.length}/${drugs.filter(d=>d.receptorKi).length} drugs</span>
              </div>
              <div class="mc-circuit-drugs">
                ${c.mods.map(d => {
                  const idx = drugs.indexOf(d);
                  return `<span class="mc-circuit-drug" style="background:${DRUG_COLORS[idx]}22;color:${DRUG_COLORS[idx]};border-color:${DRUG_COLORS[idx]}55">${d.name}</span>`;
                }).join('')}
              </div>
              ${c.conditions.length ? `<div class="mc-circuit-conditions">${c.conditions.map(cond => `<span class="mc-cond-pill">${cond}</span>`).join('')}</div>` : ''}
            </div>`;
          }).join('')}
      </div>

      ${sortedConditions.length >= 1 ? `
      <div class="mc-conditions-summary">
        <h4 class="mc-summary-title">&#129504; Conditions Suggested by Circuit Overlap</h4>
        <p class="ref-card-sub" style="margin-bottom:14px">These conditions are linked to circuits modulated by 2 or more of the selected medications. A shared circuit target suggests potential efficacy or mechanistic relevance across these agents.</p>
        <div class="mc-cond-grid">
          ${sortedConditions.map(([cond, data]) => `
            <div class="mc-cond-card">
              <div class="mc-cond-name">${cond}</div>
              <div class="mc-cond-detail">${data.circuits.length} shared circuit${data.circuits.length > 1 ? 's' : ''}</div>
            </div>`).join('')}
        </div>
      </div>` : ''}
    `;
  }
}

/* ── Medication Taper / Start Scheduler ─────────────────────────────────── */
function initMedTaper() {
  if (!medicationsReady()) return;

  // Populate drug dropdowns
  const taperOptions = MEDICATIONS.slice().sort((a,b) => a.name.localeCompare(b.name))
    .map(m => `<option value="${m.name}">${m.name} (${m.brandName.toUpperCase()})</option>`).join('');
  ['mt-drug-single','mt-drug-a','mt-drug-b'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<option value="">— Select —</option>' + taperOptions;
  });

  // Set today as default date
  const today = new Date().toISOString().split('T')[0];
  ['mt-start-date','mt-cross-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });

  // Mode toggle
  document.querySelectorAll('.mt-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mt-mode-btn').forEach(b => b.classList.remove('mt-mode-btn--active'));
      btn.classList.add('mt-mode-btn--active');
      const mode = btn.dataset.mode;
      document.getElementById('mt-single-panel').style.display = mode === 'single' ? '' : 'none';
      document.getElementById('mt-cross-panel').style.display  = mode === 'cross'  ? '' : 'none';
    });
  });

  // Parse half-life string → hours (takes first numeric range midpoint)
  function parseHalfLifeHours(drug) {
    if (!drug || !drug.halfLife || !drug.halfLife.drug) return 24; // default 24h
    const str = drug.halfLife.drug;
    const nums = str.match(/[\d.]+/g);
    if (!nums) return 24;
    const values = nums.map(Number).filter(n => n > 0);
    if (values.length === 0) return 24;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    // Convert to hours if string contains 'day'
    return str.toLowerCase().includes('day') ? avg * 24 : avg;
  }

  // Convert interval to days
  function intervalToDays(interval, unit, drugForHL) {
    if (unit === 'hours')    return interval / 24;
    if (unit === 'days')     return interval;
    if (unit === 'halflife') return (interval * parseHalfLifeHours(drugForHL)) / 24;
    return interval;
  }

  // Convert dose to mg (canonical unit for storage)
  function toMg(val, unit) {
    if (unit === 'mcg') return val / 1000;
    if (unit === 'g')   return val * 1000;
    return val; // mg
  }

  // Format dose: auto-choose best unit for display
  function formatDose(mg) {
    if (mg === 0) return '0 mg';
    if (mg < 0.1)    return (mg * 1000).toFixed(1) + ' mcg';
    if (mg >= 1000)  return (mg / 1000).toFixed(3).replace(/\.?0+$/, '') + ' g';
    // Round to avoid floating point noise
    const rounded = Math.round(mg * 1000) / 1000;
    return rounded + ' mg';
  }

  // Compute step delta in mg — percent always calculated from original starting dose
  function stepDeltaMg(currentMg, stepSize, stepType, startMg) {
    if (stepType === 'percent') return (startMg ?? currentMg) * (stepSize / 100);
    return toMg(stepSize, stepType);
  }

  // Generate a dose sequence (always auto-calculated from start → target)
  function generateSequence(startMg, targetMg, stepSize, stepType, direction) {
    // direction: 'taper' (down) or 'start' (up)
    const doses = [startMg];
    let current = startMg;
    const goingDown = direction === 'taper';
    const CAP = 200; // safety cap to prevent runaway loops

    for (let i = 0; i < CAP; i++) {
      const delta = stepDeltaMg(current, stepSize, stepType, startMg);
      if (delta <= 0) break;
      let next = goingDown ? current - delta : current + delta;
      if (goingDown) {
        next = Math.max(0, next);
        if (next <= targetMg + 0.0001) { doses.push(targetMg); break; }
      } else {
        if (next >= targetMg - 0.0001) { doses.push(targetMg); break; }
      }
      current = next;
      doses.push(Math.round(current * 10000) / 10000);
    }
    return doses;
  }

  // Build date list from start + intervalDays
  function buildDates(startDateStr, intervalDays, count) {
    const dates = [];
    const start = new Date(startDateStr + 'T00:00:00');
    for (let i = 0; i < count; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + Math.round(i * intervalDays));
      dates.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
    }
    return dates;
  }

  // Render single schedule output
  function renderSingleOutput(containerId, drugName, direction, doses, dates, intervalLabel) {
    const container = document.getElementById(containerId);
    const dirLabel  = direction === 'taper' ? '&#8595; Tapering Down' : '&#8593; Titrating Up';
    const lastDose  = doses[doses.length - 1];

    container.style.display = '';
    container.innerHTML = `
      <div class="mt-output-card">
        <div class="mt-output-header">
          <div>
            <span class="mt-output-drug">${drugName}</span>
            <span class="mt-output-dir">${dirLabel}</span>
          </div>
          <div class="mt-output-meta">
            ${doses.length} step${doses.length !== 1 ? 's' : ''} &nbsp;|&nbsp;
            ${intervalLabel} per step &nbsp;|&nbsp;
            Final dose: <strong>${formatDose(lastDose)}</strong>
          </div>
          <button class="mt-print-btn" data-print>&#128438; Print / Save PDF</button>
        </div>
        <div class="mt-table-wrap">
          <table class="mt-schedule-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Date</th>
                <th>Daily Dose</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${doses.map((dose, i) => `
                <tr class="${dose === 0 ? 'mt-row-zero' : i === 0 ? 'mt-row-first' : ''}">
                  <td class="mt-step-num">${i === 0 ? 'Start' : i}</td>
                  <td>${dates[i] || '—'}</td>
                  <td class="mt-dose-cell"><strong>${formatDose(dose)}</strong></td>
                  <td class="mt-notes-cell">${dose === 0 ? 'Discontinue' : i === 0 ? 'Initial dose' : ''}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="ref-caveat mt-output-caveat">This schedule is generated for reference only. Adjust timing and doses based on clinical response, tolerability, and patient-specific factors. Consult current prescribing guidelines.</p>
      </div>
    `;
  }

  // Render cross-taper output
  function renderCrossOutput(containerId, drugA, drugB, dosesA, dosesB, dates, intervalLabel) {
    const container = document.getElementById(containerId);
    const count = Math.max(dosesA.length, dosesB.length);
    container.style.display = '';
    container.innerHTML = `
      <div class="mt-output-card">
        <div class="mt-output-header">
          <div>
            <span class="mt-output-drug" style="color:#f47560">${drugA} &#8595;</span>
            <span style="color:var(--text-muted);margin:0 8px">/</span>
            <span class="mt-output-drug" style="color:#57c785">${drugB} &#8593;</span>
          </div>
          <div class="mt-output-meta">${count} steps &nbsp;|&nbsp; ${intervalLabel} per step</div>
          <button class="mt-print-btn" data-print>&#128438; Print / Save PDF</button>
        </div>
        <div class="mt-table-wrap">
          <table class="mt-schedule-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Date</th>
                <th style="color:#f47560">${drugA} (&#8595; taper)</th>
                <th style="color:#57c785">${drugB} (&#8593; start)</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${Array.from({length: count}, (_, idx) => {
                const dA = dosesA[Math.min(idx, dosesA.length-1)];
                const dB = dosesB[Math.min(idx, dosesB.length-1)];
                return `
                <tr class="${idx === 0 ? 'mt-row-first' : ''}">
                  <td class="mt-step-num">${idx === 0 ? 'Start' : idx}</td>
                  <td>${dates[idx] || '—'}</td>
                  <td class="mt-dose-cell" style="color:#f47560"><strong>${formatDose(dA)}</strong></td>
                  <td class="mt-dose-cell" style="color:#57c785"><strong>${formatDose(dB)}</strong></td>
                  <td class="mt-notes-cell">${idx === 0 ? 'Cross-taper begins' : ''}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <p class="ref-caveat mt-output-caveat">Cross-taper schedules require close clinical monitoring. Overlap duration and dose ratio should be adjusted based on each drug's receptor profile, pharmacokinetics, and the patient's clinical response.</p>
      </div>
    `;
  }

  // ── Single Drug Generate ──
  document.getElementById('mt-generate-single').addEventListener('click', () => {
    const drugName   = document.getElementById('mt-drug-single').value;
    const direction  = document.querySelector('input[name="mt-dir"]:checked')?.value || 'taper';
    const startVal   = parseFloat(document.getElementById('mt-start-dose').value);
    const startUnit  = document.getElementById('mt-start-unit').value;
    const targetVal  = parseFloat(document.getElementById('mt-target-dose').value);
    const targetUnit = document.getElementById('mt-target-unit').value;
    const stepSize   = parseFloat(document.getElementById('mt-step-size').value);
    const stepType   = document.getElementById('mt-step-type').value;
    const interval   = parseFloat(document.getElementById('mt-interval').value);
    const intUnit    = document.getElementById('mt-interval-unit').value;
    const startDate  = document.getElementById('mt-start-date').value;

    if (!drugName || isNaN(startVal) || isNaN(stepSize) || isNaN(interval) || !startDate) {
      const mtRes = document.getElementById('mt-result');
      if (mtRes) { mtRes.className = 'mt-result'; mtRes.innerHTML = '<div class="mt-warning">Please fill in: Medication, Starting Dose, Step Size, Interval, and Start Date.</div>'; }
      return;
    }

    const drug      = MEDICATIONS.find(m => m.name === drugName);
    const startMg   = toMg(startVal, startUnit);
    const targetMg  = isNaN(targetVal) ? 0 : toMg(targetVal, targetUnit);
    const intervalDays = intervalToDays(interval, intUnit, drug);

    const doses = generateSequence(startMg, targetMg, stepSize, stepType, direction);
    const dates = buildDates(startDate, intervalDays, doses.length);
    const intLabel = `${interval} ${intUnit}${intUnit === 'halflife' ? ` (≈${(intervalDays).toFixed(1)} days)` : ''}`;

    renderSingleOutput('mt-single-output', drugName, direction, doses, dates, intLabel);
    document.getElementById('mt-single-output').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ── Cross-Taper Generate ──
  document.getElementById('mt-generate-cross').addEventListener('click', () => {
    const drugAName  = document.getElementById('mt-drug-a').value;
    const drugBName  = document.getElementById('mt-drug-b').value;
    const aStart     = parseFloat(document.getElementById('mt-a-start').value);
    const aStartUnit = document.getElementById('mt-a-start-unit').value;
    const aTarget    = parseFloat(document.getElementById('mt-a-target').value);
    const aTargetUnit= document.getElementById('mt-a-target-unit').value;
    const aStep      = parseFloat(document.getElementById('mt-a-step').value);
    const aStepType  = document.getElementById('mt-a-step-type').value;
    const bStart     = parseFloat(document.getElementById('mt-b-start').value);
    const bStartUnit = document.getElementById('mt-b-start-unit').value;
    const bTarget    = parseFloat(document.getElementById('mt-b-target').value);
    const bTargetUnit= document.getElementById('mt-b-target-unit').value;
    const bStep      = parseFloat(document.getElementById('mt-b-step').value);
    const bStepType  = document.getElementById('mt-b-step-type').value;
    const interval   = parseFloat(document.getElementById('mt-cross-interval').value);
    const intUnit    = document.getElementById('mt-cross-interval-unit').value;
    const startDate  = document.getElementById('mt-cross-date').value;

    if (!drugAName || !drugBName || isNaN(aStart) || isNaN(bStart) || isNaN(aStep) || isNaN(bStep) || isNaN(interval) || !startDate) {
      const ctRes = document.getElementById('mt-cross-result');
      if (ctRes) { ctRes.className = 'mt-result'; ctRes.innerHTML = '<div class="mt-warning">Please fill in all required fields for both drugs.</div>'; }
      return;
    }

    const drugA      = MEDICATIONS.find(m => m.name === drugAName);
    const aStartMg   = toMg(aStart, aStartUnit);
    const aTargetMg  = isNaN(aTarget) ? 0 : toMg(aTarget, aTargetUnit);
    const bStartMg   = toMg(bStart, bStartUnit);
    const bTargetMg  = isNaN(bTarget) ? aStartMg : toMg(bTarget, bTargetUnit);
    const intervalDays = intervalToDays(interval, intUnit, drugA);

    const dosesA = generateSequence(aStartMg, aTargetMg, aStep, aStepType, 'taper');
    const dosesB = generateSequence(bStartMg, bTargetMg, bStep, bStepType, 'start');
    const count  = Math.max(dosesA.length, dosesB.length);
    const dates  = buildDates(startDate, intervalDays, count);
    const intLabel = `${interval} ${intUnit}${intUnit === 'halflife' ? ` (≈${(intervalDays).toFixed(1)} days)` : ''}`;

    renderCrossOutput('mt-cross-output', drugAName, drugBName, dosesA, dosesB, dates, intLabel);
    document.getElementById('mt-cross-output').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ── Price Comparison Tool ──────────────────────────────────────────── */
(function() {
  const section = document.getElementById('price-compare');
  if (!section) return;

  let pricesData = null;        // cached after first fetch
  let pricesLoadAttempted = false;

  function ensurePricesLoaded() {
    if (!pricesLoadAttempted) loadPrices();
  }

  // Lazy-load when user first navigates to the section
  const navLinks = document.querySelectorAll('[data-section="price-compare"]');
  navLinks.forEach(a => a.addEventListener('click', () => {
    ensurePricesLoaded();
  }));

  document.addEventListener('pp:sectionchange', function(event) {
    if (event.detail && event.detail.id === 'price-compare') {
      ensurePricesLoaded();
    }
  });

  if (section.classList.contains('active')) {
    ensurePricesLoaded();
  }

  // Search input
  const searchInput = document.getElementById('pc-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      filterTable(q);
    });
  }

  function loadPrices() {
    pricesLoadAttempted = true;
    fetch('data/prices.json', { cache: 'no-cache' })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then(data => { pricesData = data; renderTable(); })
      .catch(err => {
        console.error('Failed to load prices.json', err);
        renderError(err.message);
      });
  }

  function renderError(msg) {
    const c = document.getElementById('pc-table-container');
    if (c) c.innerHTML = `<div class="mt-warning" style="margin:12px 0">Could not load pricing data: ${msg}. The weekly scraper may not have run yet, or the data file is missing.</div>`;
  }

  function fmtMoney(n) {
    if (typeof n !== 'number' || Number.isNaN(n)) return '—';
    return '$' + n.toFixed(2);
  }

  function fmtRelativeDate(isoDate) {
    if (!isoDate) return 'Not yet scraped';
    // Date-only stamps are noon local, same as the price cells, so a US timezone
    // does not show the previous calendar day. A future CMS snapshot is not "today".
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate + 'T12:00:00' : isoDate;
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return 'Unknown';
    const diffMs = Date.now() - d.getTime();
    const days = Math.floor(diffMs / 86400000);
    const human = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    if (days < 0) return human;
    if (days < 1) return `${human} (today)`;
    if (days === 1) return `${human} (yesterday)`;
    if (days < 14) return `${human} (${days} days ago)`;
    return human;
  }

  function renderTable() {
    const container = document.getElementById('pc-table-container');
    const lastUpdEl = document.getElementById('pc-last-updated-date');
    if (!container || !pricesData) return;

    if (lastUpdEl) {
      // Show when each source was actually scraped, not just when the file was written
      const asOfRange = key => {
        const ds = Object.values(pricesData.prices || {}).map(e => e && e[key] && e[key].available && e[key].asOf).filter(Boolean).sort();
        return ds.length ? [ds[0], ds[ds.length - 1]] : null;
      };
      const short = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const parts = [['NADAC', 'NADAC'], ['CostPlusDrugs', 'Cost Plus'], ['HealthWarehouse', 'HealthWarehouse']]
        .map(([k, label]) => {
          const r = asOfRange(k);
          if (!r) return null;
          return r[0] === r[1] ? `${label} ${fmtRelativeDate(r[1])}` : `${label} ${short(r[0])}–${short(r[1])}`;
        })
        .filter(Boolean);
      lastUpdEl.textContent = parts.length ? parts.join(' · ') : fmtRelativeDate(pricesData.lastUpdated);
    }

    const sources = pricesData.sources || [];
    const prices = pricesData.prices || {};

    if (typeof MEDICATIONS === 'undefined') {
      container.innerHTML = '<div class="mt-warning">Drug list not loaded. Refresh the page.</div>';
      return;
    }

    // Group MEDICATIONS by category, then sort by class then name within each group
    const CATEGORY_ORDER = ['Antidepressant', 'Antipsychotic', 'Anxiolytic', 'Mood Stabilizer', 'Stimulant', 'ADHD (non-stimulant)', 'Sleep', 'Movement Disorder (VMAT2)', 'Substance Use', 'Other'];
    const byCategory = {};
    MEDICATIONS.forEach(m => {
      const cat = m.category || 'Other';
      (byCategory[cat] = byCategory[cat] || []).push(m);
    });
    Object.values(byCategory).forEach(arr => arr.sort((a, b) => {
      if (a.class !== b.class) return (a.class || '').localeCompare(b.class || '');
      return a.name.localeCompare(b.name);
    }));

    // Build the table — single table with category header rows
    const colCount = 1 + sources.length + 1; // drug + N sources + best
    let html = `<table class="pc-table">
      <colgroup>
        <col class="pc-col-drug">
        ${sources.map(() => '<col class="pc-col-price">').join('')}
        <col class="pc-col-best">
      </colgroup>
      <thead>
        <tr>
          <th class="pc-th-drug">Drug</th>
          ${sources.map(s => {
            const wholesale = s.excludeFromBest;
            const tag = wholesale ? ' <span class="pc-source-tag" title="Wholesale acquisition cost — what pharmacies pay, not a buyable patient price.">wholesale</span>' : '';
            return `<th class="pc-th-price${wholesale ? ' pc-th-wholesale' : ''}"><a href="${s.url}" target="_blank" rel="noopener" class="pc-source-link">${s.displayName}</a>${tag}</th>`;
          }).join('')}
          <th class="pc-th-best">Best</th>
        </tr>
      </thead>
      <tbody>`;

    const orderedCats = [...new Set([...CATEGORY_ORDER, ...Object.keys(byCategory)])].filter(c => byCategory[c]);
    orderedCats.forEach(cat => {
      const meds = byCategory[cat];
      // Category header row
      html += `<tr class="pc-cat-row" data-cat="${cat}">
        <td colspan="${colCount}"><span class="pc-cat-label">${cat}</span> <span class="pc-cat-count">${meds.length}</span></td>
      </tr>`;
      // One row per drug
      meds.forEach(m => {
        const drugPrices = prices[m.name] || {};
        // Determine best price among RETAIL sources only (exclude wholesale anchors like NADAC)
        const sourcePriceObjs = sources.map(s => {
          const p = drugPrices[s.key];
          if (!p || !p.available || typeof p.price !== 'number') return null;
          return { key: s.key, price: p.price, url: p.url, excludeFromBest: !!s.excludeFromBest };
        });
        const retailPriceObjs = sourcePriceObjs.filter(p => p !== null && !p.excludeFromBest);
        const numericPrices = retailPriceObjs.map(p => p.price);
        const bestPrice = numericPrices.length ? Math.min(...numericPrices) : null;

        const priceCells = sources.map(s => {
          const p = drugPrices[s.key];
          const wholesaleCls = s.excludeFromBest ? ' pc-cell-wholesale' : '';
          if (!p) return `<td class="pc-cell pc-cell-empty${wholesaleCls}">&mdash;</td>`;
          if (p.available === false) {
            const reason = p.reason || `Not available at ${s.displayName}`;
            // Show the reason itself (short form); full text on hover
            const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
            const short = /^Not sold \(controlled\)/i.test(reason) ? 'Not sold (controlled)'
              : /^No NADAC/i.test(reason) ? 'No NADAC listing'
              : reason.replace(/^Excluded:\s*/i, 'Excluded: ').replace(/\s*\(.*$/, '').replace(/\s+—.*$/, '');
            const naText = p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(short)}</a>` : esc(short);
            return `<td class="pc-cell pc-cell-na${wholesaleCls}" title="${esc(reason)}"><small style="color:var(--text-muted);line-height:1.3;display:inline-block">${naText}</small></td>`;
          }
          if (typeof p.price !== 'number') return `<td class="pc-cell pc-cell-empty${wholesaleCls}">&mdash;</td>`;
          const isBest = !s.excludeFromBest && p.price === bestPrice && numericPrices.length > 1;
          const cls = `pc-cell pc-cell-price${wholesaleCls}${isBest ? ' pc-cell-best-price' : ''}`;
          const tooltip = s.excludeFromBest && p.ndcDescription
            ? ` title="${p.ndcDescription} — wholesale acquisition cost (NADAC). Patients cannot purchase at this price; shown as a transparency anchor."`
            : '';
          const linkHTML = p.url
            ? `<a href="${p.url}" target="_blank" rel="noopener">${fmtMoney(p.price)}</a>`
            : fmtMoney(p.price);
          // Flag prices more than 30 days old so a stale scrape is visible in the cell
          let staleHTML = '';
          if (p.asOf && !s.excludeFromBest) {
            const ageDays = (Date.now() - new Date(p.asOf + 'T12:00:00').getTime()) / 86400000;
            if (ageDays > 30) staleHTML = `<div class="pc-asof" style="font-size:0.72em;color:var(--text-muted)">as of ${new Date(p.asOf + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>`;
          }
          return `<td class="${cls}"${tooltip}>${linkHTML}${staleHTML}</td>`;
        }).join('');

        let bestCell = '<td class="pc-cell pc-cell-best-empty">&mdash;</td>';
        if (bestPrice !== null) {
          if (retailPriceObjs.length > 1) {
            const savings = Math.max(...numericPrices) - bestPrice;
            const savingsPct = savings > 0 ? Math.round((savings / Math.max(...numericPrices)) * 100) : 0;
            const bestSourceObj = retailPriceObjs.find(p => p.price === bestPrice);
            const sourceName = sources.find(s => s.key === bestSourceObj.key)?.displayName || bestSourceObj.key;
            bestCell = `<td class="pc-cell pc-cell-best">
              <div class="pc-best-price">${fmtMoney(bestPrice)}</div>
              <div class="pc-best-source">${sourceName}</div>
              ${savingsPct >= 10 ? `<div class="pc-best-savings">save ${savingsPct}%</div>` : ''}
            </td>`;
          } else {
            // Only one retail source has a price — show it but no comparison
            const bestSourceObj = retailPriceObjs[0];
            const sourceName = sources.find(s => s.key === bestSourceObj.key)?.displayName || bestSourceObj.key;
            bestCell = `<td class="pc-cell pc-cell-best pc-cell-best-only">
              <div class="pc-best-price">${fmtMoney(bestPrice)}</div>
              <div class="pc-best-source">${sourceName}</div>
            </td>`;
          }
        }

        const formText = drugPrices.form || '';
        // Row-level note: clinic/REMS-only products, or why NADAC has no listing
        const nadacReason = drugPrices.NADAC && drugPrices.NADAC.available === false ? drugPrices.NADAC.reason : '';
        const noteText = drugPrices.note || nadacReason || '';
        html += `<tr class="pc-drug-row" data-drug-name="${m.name.toLowerCase()}" data-cat="${cat}">
          <td class="pc-cell pc-cell-drug">
            <div class="pc-drug-name">${m.name}</div>
            <div class="pc-drug-meta">${m.class || ''}${formText ? ' &middot; ' + formText : ''}</div>
            ${noteText ? `<div class="pc-drug-meta" style="font-style:italic">${noteText}</div>` : ''}
          </td>
          ${priceCells}
          ${bestCell}
        </tr>`;
      });
    });

    html += `</tbody></table>`;

    // If no data has been scraped yet, show a banner above the table
    const noDataYet = !pricesData.lastUpdated || Object.keys(prices).length === 0;
    if (noDataYet) {
      html = `<div class="pc-no-data-banner">
        <strong>Pricing data not yet available for this run.</strong> Prices are refreshed manually each week from NADAC (CMS wholesale data) plus Cost Plus Drugs and HealthWarehouse. The table below shows the drugs that will be tracked once the next refresh completes.
      </div>` + html;
    }

    container.innerHTML = html;
  }

  function filterTable(q) {
    const rows = document.querySelectorAll('.pc-drug-row');
    const visibleByCategory = {};
    rows.forEach(row => {
      const name = row.dataset.drugName || '';
      const visible = q === '' || name.includes(q);
      row.style.display = visible ? '' : 'none';
      if (visible) {
        const cat = row.dataset.cat;
        visibleByCategory[cat] = (visibleByCategory[cat] || 0) + 1;
      }
    });
    // Hide category headers with 0 visible drugs
    document.querySelectorAll('.pc-cat-row').forEach(row => {
      const cat = row.dataset.cat;
      row.style.display = (visibleByCategory[cat] > 0) ? '' : 'none';
    });
  }
})();

/* ── Mobile sidebar toggle ────────────────────────────────────────────── */
(function() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (!menuBtn || !sidebar || !overlay) return;

  function openSidebar() {
    sidebar.classList.add('sidebar-open');
    overlay.classList.add('overlay-visible');
    document.body.classList.add('sidebar-is-open');
  }
  function closeSidebar() {
    sidebar.classList.remove('sidebar-open');
    overlay.classList.remove('overlay-visible');
    document.body.classList.remove('sidebar-is-open');
  }

  menuBtn.addEventListener('click', function() {
    if (sidebar.classList.contains('sidebar-open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  overlay.addEventListener('click', closeSidebar);
})()
