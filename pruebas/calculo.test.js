const test = require('node:test');
const assert = require('node:assert/strict');
const { LIGAS } = require('../docs/datos.js');
const { calcularTabla, resumirLiga, estadisticasLiga, puestosPorJornada, filtrarPartidos } = require('../docs/calculo.js');

test('cada liga tiene todos sus partidos, sin repetir', () => {
  assert.equal(LIGAS.reduce((s, l) => s + l.partidos.length, 0), 1752);
  for (const l of LIGAS) {
    const n = l.equipos.length;
    assert.equal(l.partidos.length, n * (n - 1));
    assert.equal(new Set(l.partidos.map(p => `${p[3]}-${p[4]}`)).size, l.partidos.length);
  }
});
test('las tablas cuadran: goles a favor igual a goles en contra', () => {
  for (const l of LIGAS) {
    const t = calcularTabla(l), s = c => t.reduce((x, f) => x + f[c], 0);
    assert.equal(s('gf'), s('gc')); assert.equal(s('g'), s('p')); assert.equal(s('gf'), resumirLiga(l).goles);
    assert.ok(t.every(f => f.pj === f.g + f.e + f.p));
  }
});
test('local más visitante da el total', () => {
  for (const l of LIGAS) {
    const [t, a, b] = ['todos', 'local', 'visitante'].map(lado => new Map(calcularTabla(l, { lado }).map(f => [f.equipo, f.pts])));
    for (const [e, pts] of t) assert.equal(pts, a.get(e) + b.get(e));
  }
});
// A y B empatan a 4 puntos: A ganó el duelo directo, B tiene mejor diferencia de goles
const inventada = id => ({ id, equipos: ['A', 'B', 'C'], partidos: [
  [1, '2026-01-01', '', 0, 1, 1, 0, 0, 0], [2, '2026-01-02', '', 1, 0, 0, 0, 0, 0],
  [3, '2026-01-03', '', 1, 2, 9, 0, 0, 0], [4, '2026-01-04', '', 2, 1, 1, 0, 0, 0],
  [5, '2026-01-05', '', 0, 2, 0, 1, 0, 0], [6, '2026-01-06', '', 2, 0, 1, 0, 0, 0]] });
test('el empate en puntos sigue la regla de cada liga', () => {
  const orden = id => calcularTabla(inventada(id)).map(f => `${'ABC'[f.equipo]}${f.pts}`).join(' ');
  assert.equal(orden('es'), 'C9 A4 B4');
  assert.equal(orden('en'), 'C9 B4 A4');
});
test('un partido sin jugar no cuenta', () => {
  const l = inventada('en'); l.partidos[0][5] = l.partidos[0][6] = null;
  assert.equal(calcularTabla(l).find(f => f.equipo === 0).pj, 3);
});
test('los filtros ignoran tildes y mayúsculas', () => {
  const es = LIGAS[0];
  assert.equal(filtrarPartidos(es, { texto: 'ATLETICO' }).length, 38);
  assert.equal(filtrarPartidos(es, { jornada: 1 }).length, 10);
  assert.equal(filtrarPartidos(es, { jornada: 1, equipo: 0 }).length, 1);
});

test('las estadísticas suman los mismos goles y partidos que la liga', () => {
  for (const l of LIGAS) {
    const e = estadisticasLiga(l), r = resumirLiga(l);
    assert.equal(e.jornadas.reduce((s, j) => s + j.goles, 0), r.goles);
    assert.equal(e.tiempos.primero + e.tiempos.segundo, r.goles);
    assert.equal(e.lados.local + e.lados.visita, r.goles);
    assert.equal(e.marcadores.reduce((s, m) => s + m.veces, 0), r.jugados);
  }
});

test('la racha más larga se corta con otro resultado', () => {
  const liga = { id: 'x', equipos: ['A', 'B'], partidos: [[1, '2025-01-01', '', 0, 1, 1, 0, 0, 0], [2, '2025-01-02', '', 1, 0, 0, 2, 0, 1], [3, '2025-01-03', '', 0, 1, 1, 1, 0, 0]] };
  liga.partidos.forEach(p => { p[0] = Math.min(p[0], 2); });
  const { rachas } = estadisticasLiga(liga);
  assert.deepEqual(rachas.ganando, { largo: 2, equipos: [0] });
  assert.deepEqual(rachas.invicto, { largo: 3, equipos: [0] });
  assert.deepEqual(rachas.sinGanar, { largo: 3, equipos: [1] });
});

test('el puesto de la última jornada es el de la tabla final', () => {
  const liga = LIGAS[0], tabla = calcularTabla(liga), puestos = puestosPorJornada(liga, tabla[3].equipo);
  assert.equal(puestos.length, 38);
  assert.equal(puestos.at(-1), 4);
});

test('cada equipo tiene su escudo', () => {
  const { existsSync } = require('node:fs');
  for (const nombre of LIGAS.flatMap(l => l.equipos)) {
    const archivo = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    assert.ok(existsSync(`${__dirname}/../docs/escudos/${archivo}.webp`), nombre);
  }
});
