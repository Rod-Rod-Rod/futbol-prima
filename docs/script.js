const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const VISTAS = { tabla: 'Tabla', partidos: 'Partidos', equipos: 'Equipos', estadisticas: 'Estadísticas' };
const RACHA = { g: ['G', 'Ganó'], e: ['E', 'Empató'], p: ['P', 'Perdió'] };
const porciento = x => `${(x * 100).toFixed(0)}%`;
const dia = f => {
  const t = new Date(`${f}T12:00:00`).toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return t[0].toUpperCase() + t.slice(1);
};

// Todo lo que se ve depende de la dirección (#liga=es&vista=tabla...), así funciona "atrás" y se puede compartir.
function estado() {
  const p = new URLSearchParams(location.hash.slice(1));
  const liga = LIGAS.find(l => l.id === p.get('liga')) ?? LIGAS[0];
  const numero = (clave, max, inicial) => { const n = Number(p.get(clave) ?? inicial); return Number.isInteger(n) && n >= 0 && n <= max ? n : inicial; };
  const jornadas = (liga.equipos.length - 1) * 2;
  return {
    liga, jornadas,
    vista: VISTAS[p.get('vista')] ? p.get('vista') : 'tabla',
    lado: ['local', 'visitante'].includes(p.get('lado')) ? p.get('lado') : 'todos',
    hasta: numero('hasta', jornadas, 0) || jornadas,
    jornada: numero('jornada', jornadas, 0),
    equipo: p.has('equipo') ? numero('equipo', liga.equipos.length - 1, -1) : -1,
    texto: p.get('texto') ?? '',
  };
}

const enlace = cambios => '#' + new URLSearchParams(Object.entries(cambios).filter(([, v]) => v !== '' && v !== null)).toString();
const enlaceEquipo = (liga, i) => `<a href="${enlace({ liga: liga.id, vista: 'equipos', equipo: i })}">${esc(liga.equipos[i])}</a>`;
const opciones = (lista, elegida) => lista.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${esc(t)}</option>`).join('');
const jornadas = n => Array.from({ length: n }, (_, i) => [i + 1, `Jornada ${i + 1}`]);

function marcador(p) {
  if (!p.jugado) return 'Cancelado';
  const medio = p.nota ? `<small>${esc(p.nota)}</small>` : p.ml === null ? '' : `<small>Medio tiempo ${p.ml}-${p.mv}</small>`;
  return `<strong>${p.gl} - ${p.gv}</strong>${medio}`;
}

function filaPartido(liga, p, cuando, equipo = -1) {
  const nombre = i => (i === equipo ? esc(liga.equipos[i]) : enlaceEquipo(liga, i));
  return `<li><span class="cuando">${cuando}</span>
      <span class="local${p.gl > p.gv ? ' gano' : ''}">${nombre(p.local)}</span>
      <span class="marcador">${marcador(p)}</span>
      <span class="visita${p.gv > p.gl ? ' gano' : ''}">${nombre(p.visitante)}</span></li>`;
}

function listaPartidos(liga, partidos, equipo = -1) {
  if (!partidos.length) return '<p class="vacio">No hay partidos con esos filtros.</p>';
  const dias = new Map();
  for (const p of partidos) dias.set(p.fecha, [...(dias.get(p.fecha) ?? []), p]);
  return [...dias].map(([fecha, lista]) => `<section class="dia"><h3>${dia(fecha)}</h3><ul>${lista.map(p => filaPartido(liga, p, `J${p.jornada}${p.hora ? ` · ${p.hora}` : ''}`, equipo)).join('')}</ul></section>`).join('');
}

const fechaCorta = f => new Date(`${f}T12:00:00`).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' });
const leerJornada = j => `Jornada ${j.jornada}: ${j.goles} goles en ${j.partidos} ${j.partidos === 1 ? 'partido' : 'partidos'}`;
function barras(filas, unidad = '', texto = n => n + unidad) {
  const tope = Math.max(...filas.map(f => f[1]));
  return `<ul class="barras">${filas.map(([nombre, n]) => `<li><span>${nombre}</span><b>${texto(n)}</b><i style="width:${n / tope * 100}%"></i></li>`).join('')}</ul>`;
}
const racha = lista => `<span class="racha">${lista.slice(-5).map(r => `<abbr class="${r}" title="${RACHA[r][1]}">${RACHA[r][0]}</abbr>`).join('')}</span>`;
const signo = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));

const PINTAR = {
  tabla({ liga, lado, hasta, jornadas: total }) {
    const filas = calcularTabla(liga, { lado, hasta });
    return `<form class="filtros">
        <label>Partidos <select name="lado">${opciones([['todos', 'Todos'], ['local', 'Solo en casa'], ['visitante', 'Solo de visita']], lado)}</select></label>
        <label>Hasta la <select name="hasta">${opciones(jornadas(total), hasta)}</select></label>
      </form>
      <div class="desliza" tabindex="0" role="region" aria-label="Tabla de posiciones"><table>
        <thead><tr><th scope="col">#</th><th scope="col" class="nombre">Equipo</th>${[['Pts', 'Puntos'], ['PJ', 'Partidos jugados'], ['G', 'Ganados'], ['E', 'Empatados'], ['P', 'Perdidos'], ['GF', 'Goles a favor'], ['GC', 'Goles en contra'], ['DG', 'Diferencia de goles']].map(([c, t]) => `<th scope="col"><abbr title="${t}">${c}</abbr></th>`).join('')}<th scope="col" class="nombre">Últimos 5</th></tr></thead>
        <tbody>${filas.map((f, i) => `<tr><td>${i + 1}</td><th scope="row" class="nombre">${enlaceEquipo(liga, f.equipo)}</th><td><strong>${f.pts}</strong></td><td>${f.pj}</td><td>${f.g}</td><td>${f.e}</td><td>${f.p}</td><td>${f.gf}</td><td>${f.gc}</td><td>${signo(f.dg)}</td><td class="nombre">${racha(f.racha)}</td></tr>`).join('')}</tbody>
      </table></div>`;
  },

  partidos({ liga, jornada, equipo, texto, jornadas: total }) {
    return `<form class="filtros">
        <label>Buscar equipo <input type="search" name="texto" value="${esc(texto)}" placeholder="Nombre del equipo" autocomplete="off"></label>
        <label>Jornada <select name="jornada">${opciones([[0, 'Todas'], ...jornadas(total)], jornada)}</select></label>
      </form><div id="resultados">${resultados({ liga, jornada, equipo, texto })}</div>`;
  },

  equipos({ liga, equipo }) {
    if (equipo < 0) {
      const tabla = calcularTabla(liga), puesto = new Map(tabla.map((f, i) => [f.equipo, [i + 1, f.pts]]));
      return `<ul class="equipos">${liga.equipos.map((n, i) => `<li><a href="${enlace({ liga: liga.id, vista: 'equipos', equipo: i })}"><strong>${esc(n)}</strong><span>${puesto.get(i)[0]}.º lugar, ${puesto.get(i)[1]} puntos</span></a></li>`).join('')}</ul>`;
    }
    const tabla = calcularTabla(liga), i = tabla.findIndex(f => f.equipo === equipo), f = tabla[i];
    return `<p><a href="${enlace({ liga: liga.id, vista: 'equipos' })}">Todos los equipos</a></p>
      <h2>${esc(liga.equipos[equipo])}</h2>
      <dl class="cifras">${[['Posición', `${i + 1}.º`], ['Puntos', f.pts], ['Ganados', f.g], ['Empatados', f.e], ['Perdidos', f.p], ['Goles', `${f.gf} a favor, ${f.gc} en contra`]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${listaPartidos(liga, filtrarPartidos(liga, { equipo }), equipo)}`;
  },

  estadisticas({ liga }) {
    const r = resumirLiga(liga), e = estadisticasLiga(liga), tope = Math.max(...e.jornadas.map(j => j.goles));
    const mejor = e.jornadas.find(j => j.goles === tope), tiempos = e.tiempos.primero + e.tiempos.segundo;
    const equipos = (lista, clave) => barras(lista.slice(0, 6).map(f => [enlaceEquipo(liga, f.equipo), f[clave]]));
    return `<dl class="cifras resumen">${[['Partidos jugados', r.jugados], ['Goles', r.goles.toLocaleString('es-GT')], ['Goles por partido', r.promedio.toFixed(2)], ['Gana el local', porciento(r.local)], ['Empate', porciento(r.empate)], ['Gana la visita', porciento(r.visitante)]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <section><h2>Goles en cada jornada</h2>
        <p class="cuenta" id="lectura">${leerJornada(mejor)}</p>
        <div class="columnas" id="porJornada">${e.jornadas.map(j => `<a href="${enlace({ liga: liga.id, vista: 'partidos', jornada: j.jornada })}" aria-label="${leerJornada(j)}" data-lectura="${leerJornada(j)}"${j === mejor ? ' class="mejor"' : ''}><i style="height:${j.goles / tope * 100}%"></i></a>`).join('')}</div>
        <div class="eje" aria-hidden="true"><span>Jornada 1</span><span>Jornada ${e.jornadas.length}</span></div>
      </section>
      <div class="pares">
        <section><h2>Más goles a favor</h2>${equipos(e.ataque, 'gf')}</section>
        <section><h2>Menos goles recibidos</h2>${equipos(e.defensa, 'gc')}</section>
        <section><h2>Marcadores más repetidos</h2>${barras(e.marcadores.slice(0, 6).map(m => [m.marcador, m.veces]), ' veces')}</section>
        <section><h2>Rachas más largas</h2>
          <ul class="rachas">${[['victorias seguidas', e.rachas.ganando], ['partidos sin perder', e.rachas.invicto], ['partidos sin ganar', e.rachas.sinGanar]].map(([t, x]) => `<li><strong>${x.largo}</strong><span>${t}<br>${x.equipos.map(i => enlaceEquipo(liga, i)).join(', ')}</span></li>`).join('')}</ul>
          <h3>Cuándo caen los goles</h3>
          ${barras([['Primer tiempo', e.tiempos.primero], ['Segundo tiempo', e.tiempos.segundo]], '', n => `${n} (${porciento(n / tiempos)})`)}
        </section>
      </div>
      <section><h2>Partidos con más goles</h2>
        <div class="dia"><ul>${e.goleadas.map(p => filaPartido(liga, p, fechaCorta(p.fecha))).join('')}</ul></div></section>
      <section><h2>Comparación de las cinco ligas</h2>
        <p class="leyenda"><span class="gl">Gana el local</span><span class="em">Empate</span><span class="gv">Gana la visita</span></p>
        <div class="desliza" tabindex="0" role="region" aria-label="Comparación de ligas"><table class="comparar">
          <thead><tr><th scope="col" class="nombre">Liga</th><th scope="col">Goles</th><th scope="col">Por partido</th><th scope="col" class="nombre">Cómo terminan los partidos</th></tr></thead>
          <tbody>${LIGAS.map(l => [l, resumirLiga(l)]).map(([l, x]) => `<tr${l === liga ? ' class="elegida"' : ''}><th scope="row" class="nombre">${esc(l.nombre)}</th><td>${x.goles.toLocaleString('es-GT')}</td><td>${x.promedio.toFixed(2)}</td><td><span class="reparto">${[['gl', x.local], ['em', x.empate], ['gv', x.visitante]].map(([c, v]) => `<span class="${c}" style="flex-grow:${v}">${porciento(v)}</span>`).join('')}</span></td></tr>`).join('')}</tbody>
        </table></div></section>`;
  },
};

function resultados({ liga, jornada, equipo, texto }) {
  const lista = filtrarPartidos(liga, { jornada, equipo, texto });
  return `<p class="cuenta" role="status">${lista.length} ${lista.length === 1 ? 'partido' : 'partidos'}</p>${listaPartidos(liga, lista)}`;
}

function pintar() {
  const e = estado();
  $('temporada').textContent = `Temporada ${TEMPORADA} · ${LIGAS.reduce((s, l) => s + l.partidos.length, 0).toLocaleString('es-GT')} partidos reales de cinco ligas`;
  $('ligas').innerHTML = LIGAS.map(l => `<a href="${enlace({ liga: l.id, vista: e.vista })}"${l === e.liga ? ' aria-current="true"' : ''}>${esc(l.nombre)}<span>${esc(l.pais)}</span></a>`).join('');
  $('vistas').innerHTML = Object.entries(VISTAS).map(([v, t]) => `<a href="${enlace({ liga: e.liga.id, vista: v })}"${v === e.vista ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  $('contenido').innerHTML = PINTAR[e.vista](e);
  document.title = `${e.equipo >= 0 ? e.liga.equipos[e.equipo] : `${VISTAS[e.vista]} de ${e.liga.nombre}`} · Fútbol`;
}

// Los filtros cambian la dirección sin llenar el historial del navegador.
$('contenido').addEventListener('input', ev => {
  const e = estado(), campos = Object.fromEntries(new FormData(ev.target.form));
  history.replaceState(null, '', enlace({ liga: e.liga.id, vista: e.vista, ...campos }));
  if (e.vista === 'partidos') $('resultados').innerHTML = resultados(estado()); // sin perder el cursor del buscador
  else { pintar(); document.querySelector(`[name=${ev.target.name}]`).focus(); }
});
// Al pasar por una jornada (o llegar con el teclado) se lee su dato arriba de la gráfica
['pointerover', 'focusin'].forEach(tipo => $('contenido').addEventListener(tipo, ev => {
  const j = ev.target.closest('[data-lectura]');
  if (j) $('lectura').textContent = j.dataset.lectura;
}));
$('contenido').addEventListener('submit', ev => ev.preventDefault());

let seccion = '';
addEventListener('hashchange', () => {
  const antes = seccion;
  pintar();
  const e = estado();
  seccion = `${e.vista}${e.equipo}`;
  if (antes !== seccion) scrollTo(0, 0);
});
pintar();
