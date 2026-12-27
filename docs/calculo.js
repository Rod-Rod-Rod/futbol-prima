const leer = ([jornada, fecha, hora, local, visitante, gl, gv, ml, mv, nota]) => ({ jornada, fecha, hora, local, visitante, gl, gv, ml, mv, nota, jugado: gl !== null });

// En España e Italia un empate en puntos se decide primero por los partidos entre los empatados.
const DIRECTO = ['es', 'it'];

function acumular(equipos, partidos, lado) {
  const filas = new Map(equipos.map(e => [e, { equipo: e, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0, racha: [] }]));
  const sumar = (equipo, favor, contra) => {
    const f = filas.get(equipo), r = favor > contra ? 'g' : favor < contra ? 'p' : 'e';
    f.pj++; f[r]++; f.gf += favor; f.gc += contra; f.dg = f.gf - f.gc; f.pts = f.g * 3 + f.e;
    f.racha.push(r);
  };
  for (const p of partidos) {
    if (!p.jugado) continue;
    if (lado !== 'visitante') sumar(p.local, p.gl, p.gv);
    if (lado !== 'local') sumar(p.visitante, p.gv, p.gl);
  }
  return filas;
}

const general = (a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf;

// lado: 'todos', 'local' o 'visitante'. hasta: última jornada que cuenta.
function calcularTabla(liga, { lado = 'todos', hasta = Infinity } = {}) {
  const partidos = liga.partidos.map(leer).filter(p => p.jornada <= hasta);
  const tabla = [...acumular(liga.equipos.map((_, i) => i), partidos, lado).values()];
  tabla.sort((a, b) => general(a, b) || liga.equipos[a.equipo].localeCompare(liga.equipos[b.equipo], 'es'));
  if (!DIRECTO.includes(liga.id) || lado !== 'todos') return tabla;

  const salida = [];
  for (let i = 0; i < tabla.length;) {
    const grupo = tabla.filter(f => f.pts === tabla[i].pts), ids = grupo.map(f => f.equipo);
    const entreEllos = partidos.filter(p => p.jugado && ids.includes(p.local) && ids.includes(p.visitante));
    // Solo cuenta cuando ya jugaron todos contra todos, ida y vuelta
    if (grupo.length > 1 && entreEllos.length === grupo.length * (grupo.length - 1)) {
      const mini = acumular(ids, entreEllos, 'todos');
      grupo.sort((a, b) => {
        const x = mini.get(a.equipo), y = mini.get(b.equipo);
        return y.pts - x.pts || y.dg - x.dg || general(a, b);
      });
    }
    salida.push(...grupo);
    i += grupo.length;
  }
  return salida;
}

function resumirLiga(liga) {
  const jugados = liga.partidos.map(leer).filter(p => p.jugado), n = jugados.length;
  const goles = jugados.reduce((s, p) => s + p.gl + p.gv, 0);
  const contar = f => jugados.filter(f).length;
  return {
    jugados: n, goles, promedio: goles / n,
    local: contar(p => p.gl > p.gv) / n, empate: contar(p => p.gl === p.gv) / n, visitante: contar(p => p.gl < p.gv) / n,
    masGoles: jugados.reduce((m, p) => (p.gl + p.gv > m.gl + m.gv ? p : m)),
  };
}

// La racha más larga de resultados permitidos ('g', 'ge', 'ep'...) y los equipos que la lograron
function rachaMasLarga(tabla, permitidos) {
  const largos = tabla.map(f => {
    let actual = 0, mejor = 0;
    for (const r of f.racha) { actual = permitidos.includes(r) ? actual + 1 : 0; mejor = Math.max(mejor, actual); }
    return mejor;
  });
  const largo = Math.max(...largos);
  return { largo, equipos: tabla.filter((_, i) => largos[i] === largo).map(f => f.equipo) };
}

function estadisticasLiga(liga) {
  const jugados = liga.partidos.map(leer).filter(p => p.jugado), tabla = calcularTabla(liga);
  const jornadas = Array.from({ length: (liga.equipos.length - 1) * 2 }, (_, i) => ({ jornada: i + 1, partidos: 0, goles: 0 }));
  const marcadores = new Map(), tiempos = { primero: 0, segundo: 0 }, lados = { local: 0, visita: 0 };
  for (const p of jugados) {
    const goles = p.gl + p.gv, j = jornadas[p.jornada - 1], m = `${p.gl} - ${p.gv}`;
    j.partidos++; j.goles += goles;
    lados.local += p.gl; lados.visita += p.gv;
    marcadores.set(m, (marcadores.get(m) ?? 0) + 1);
    if (p.ml !== null && !p.nota) { tiempos.primero += p.ml + p.mv; tiempos.segundo += goles - p.ml - p.mv; }
  }
  return {
    jornadas, tiempos, lados,
    marcadores: [...marcadores].map(([marcador, veces]) => ({ marcador, veces })).sort((a, b) => b.veces - a.veces),
    ataque: [...tabla].sort((a, b) => b.gf - a.gf), defensa: [...tabla].sort((a, b) => a.gc - b.gc),
    rachas: { ganando: rachaMasLarga(tabla, 'g'), invicto: rachaMasLarga(tabla, 'ge'), sinGanar: rachaMasLarga(tabla, 'ep') },
    goleadas: [...jugados].sort((a, b) => b.gl + b.gv - a.gl - a.gv).slice(0, 5),
  };
}

// Puesto del equipo al terminar cada jornada
function puestosPorJornada(liga, equipo) {
  return Array.from({ length: (liga.equipos.length - 1) * 2 }, (_, i) => calcularTabla(liga, { hasta: i + 1 }).findIndex(f => f.equipo === equipo) + 1);
}

// "Atlético" y "atletico" se buscan igual
const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function filtrarPartidos(liga, { jornada = 0, equipo = -1, texto = '' } = {}) {
  const busca = simple(texto), nombres = liga.equipos.map(simple);
  return liga.partidos.map(leer).filter(p =>
    (!jornada || p.jornada === jornada) &&
    (equipo < 0 || p.local === equipo || p.visitante === equipo) &&
    (!busca || nombres[p.local].includes(busca) || nombres[p.visitante].includes(busca)));
}

if (typeof module !== 'undefined') module.exports = { calcularTabla, resumirLiga, estadisticasLiga, puestosPorJornada, filtrarPartidos };
