// Descarga los resultados de openfootball (dominio público) y escribe docs/datos.js
// Uso: node herramientas/actualizar-datos.js
const fs = require('fs');
const path = require('path');

const TEMPORADA = '2025-26';
const LIGAS = [['es', 'España', 'LaLiga'], ['en', 'Inglaterra', 'Premier League'], ['de', 'Alemania', 'Bundesliga'], ['it', 'Italia', 'Serie A'], ['fr', 'Francia', 'Ligue 1']];

// openfootball lo marca como cancelado, pero la liga francesa dejó el marcador que tenía.
const SUSPENDIDOS = {
  'FC Nantes-Toulouse FC-2026-05-17': [0, 0, 'Suspendido al minuto 22. La liga dejó el 0-0.'],
};

async function traer([id, pais, nombre]) {
  const r = await fetch(`https://raw.githubusercontent.com/openfootball/football.json/master/${TEMPORADA}/${id}.1.json`);
  if (!r.ok) throw new Error(`${id}: ${r.status}`);
  const { matches } = await r.json();
  const equipos = [...new Set(matches.flatMap(m => [m.team1, m.team2]))].sort((a, b) => a.localeCompare(b, 'es'));
  // [jornada, fecha, hora, local, visitante, goles local, goles visitante, medio tiempo local, medio tiempo visitante, nota]
  const partidos = matches.map(m => {
    const suspendido = SUSPENDIDOS[`${m.team1}-${m.team2}-${m.date}`];
    const final = suspendido?.slice(0, 2) ?? (Array.isArray(m.score) ? m.score : m.score?.ft);
    const medio = Array.isArray(m.score) ? null : m.score?.ht;
    return [Number(m.round.match(/\d+/)[0]), m.date, m.time ?? '', equipos.indexOf(m.team1), equipos.indexOf(m.team2), ...(final ?? [null, null]), ...(medio ?? [null, null]), ...(suspendido?.slice(2) ?? [])];
  }).sort((a, b) => (a[1] + a[2]).localeCompare(b[1] + b[2]));
  return { id, pais, nombre, equipos, partidos };
}

(async () => {
  const ligas = await Promise.all(LIGAS.map(traer));
  const texto = ligas.map(l => `  { id: '${l.id}', pais: '${l.pais}', nombre: '${l.nombre}',\n    equipos: ${JSON.stringify(l.equipos)},\n    partidos: [\n${l.partidos.map(p => `      ${JSON.stringify(p)}`).join(',\n')}\n    ] }`).join(',\n');
  fs.writeFileSync(path.join(__dirname, '../docs/datos.js'),
    `// Resultados reales de openfootball (CC0). No editar a mano: se crea con herramientas/actualizar-datos.js\nconst TEMPORADA = '${TEMPORADA}';\nconst LIGAS = [\n${texto}\n];\n\nif (typeof module !== 'undefined') module.exports = { TEMPORADA, LIGAS };\n`);
  console.log(ligas.map(l => `${l.nombre}: ${l.partidos.length}`).join('\n'));
})().catch(e => { console.error(e.message); process.exit(1); });
