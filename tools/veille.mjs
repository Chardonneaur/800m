// Veille : cherche sur Europe PMC les études récentes sur le renforcement des coureurs
// et écrit assets/veille.json. Le classement de la page, lui, reste relu à la main.
// Usage : node tools/veille.mjs
import { writeFileSync } from 'node:fs';
const jour = (d) => d.toISOString().slice(0, 10), fin = new Date(), debut = new Date(fin); debut.setMonth(debut.getMonth() - 18);
const COUREURS = '(TITLE:runners OR TITLE:"running economy" OR TITLE:"running performance" OR TITLE:"middle-distance" OR TITLE:"distance running")';
const FORCE = '(TITLE:"strength training" OR TITLE:"resistance training" OR TITLE:plyometric OR TITLE:"jump training" OR TITLE:hopping OR TITLE:squat OR TITLE:"plantar flexor" OR TITLE:"calf raise" OR TITLE:"core training" OR TITLE:hamstring OR TITLE:"isometric training")';
const q = `${COUREURS} AND ${FORCE} AND SRC:MED AND FIRST_PDATE:[${jour(debut)} TO ${jour(fin)}]`;
const url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' + new URLSearchParams({ query: q, format: 'json', resultType: 'core', pageSize: '100' });
let r; for (let i = 0; ; i++) { try { r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (r.ok) break; throw new Error(`HTTP ${r.status}`); } catch (e) { if (i === 3) throw e; await new Promise((f) => setTimeout(f, 5000 * (i + 1))); } }
const { resultList } = await r.json(); if (!Array.isArray(resultList?.result)) throw new Error('Réponse inattendue');
const type = (x) => { const t = `${x.title} ${(x.pubTypeList?.pubType || []).join(' ')}`.toLowerCase(); return /meta-analy|systematic review/.test(t) ? 'Synthèse' : /randomi[sz]ed/.test(t) ? 'Essai randomisé' : 'Étude'; };
const etudes = resultList.result.filter((x) => x.doi && !/protocol|corrigendum|erratum|retract|soccer|football|rugby|basketball|manual therapy/i.test(x.title) && x.doi !== '10.1249/mss.0000000000004145') // déjà intégrée au classement
  .map((x) => ({ titre: x.title.replace(/<[^>]+>/g, '').replace(/\.$/, ''), date: x.firstPublicationDate, doi: x.doi, type: type(x) })).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
writeFileSync(new URL('../assets/veille.json', import.meta.url), JSON.stringify({ verifie: jour(fin), etudes }, null, 1) + '\n');
console.log(`${etudes.length} études`); for (const e of etudes) console.log(e.date, e.type, e.titre);
