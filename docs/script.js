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

function listaPartidos(liga, partidos, equipo = -1) {
  if (!partidos.length) return '<p class="vacio">No hay partidos con esos filtros.</p>';
  const dias = new Map();
  for (const p of partidos) dias.set(p.fecha, [...(dias.get(p.fecha) ?? []), p]);
  return [...dias].map(([fecha, lista]) => `<section class="dia"><h3>${dia(fecha)}</h3><ul>${lista.map(p => `
    <li><span class="cuando">J${p.jornada}${p.hora ? ` · ${p.hora}` : ''}</span>
      <span class="local${p.gl > p.gv ? ' gano' : ''}">${p.local === equipo ? esc(liga.equipos[p.local]) : enlaceEquipo(liga, p.local)}</span>
      <span class="marcador">${marcador(p)}</span>
      <span class="visita${p.gv > p.gl ? ' gano' : ''}">${p.visitante === equipo ? esc(liga.equipos[p.visitante]) : enlaceEquipo(liga, p.visitante)}</span></li>`).join('')}</ul></section>`).join('');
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

  estadisticas() {
    const datos = LIGAS.map(l => [l, resumirLiga(l)]);
    return `<h2>Comparación de las cinco ligas</h2>
      <div class="desliza" tabindex="0" role="region" aria-label="Comparación de ligas"><table>
        <thead><tr><th scope="col" class="nombre">Liga</th><th scope="col">Partidos</th><th scope="col">Goles</th><th scope="col">Goles por partido</th><th scope="col">Gana local</th><th scope="col">Empate</th><th scope="col">Gana visita</th></tr></thead>
        <tbody>${datos.map(([l, r]) => `<tr><th scope="row" class="nombre">${esc(l.nombre)}</th><td>${r.jugados}</td><td>${r.goles.toLocaleString('es-GT')}</td><td>${r.promedio.toFixed(2)}</td><td>${porciento(r.local)}</td><td>${porciento(r.empate)}</td><td>${porciento(r.visitante)}</td></tr>`).join('')}</tbody>
      </table></div>
      <h2>El partido con más goles de cada liga</h2>
      ${datos.map(([l, r]) => `<h3 class="liga">${esc(l.nombre)}</h3>${listaPartidos(l, [r.masGoles])}`).join('')}`;
  },
};

function resultados({ liga, jornada, equipo, texto }) {
  const lista = filtrarPartidos(liga, { jornada, equipo, texto });
  return `<p class="cuenta" role="status">${lista.length} ${lista.length === 1 ? 'partido' : 'partidos'}</p>${listaPartidos(liga, lista)}`;
}

function pintar() {
  const e = estado();
  $('temporada').textContent = `Temporada ${TEMPORADA} · ${LIGAS.reduce((s, l) => s + l.partidos.length, 0).toLocaleString('es-GT')} partidos reales de cinco ligas`;
  $('ligas').innerHTML = LIGAS.map(l => `<a href="${enlace({ liga: l.id, vista: e.vista })}"${l === e.liga && e.vista !== 'estadisticas' ? ' aria-current="true"' : ''}>${esc(l.nombre)}<span>${esc(l.pais)}</span></a>`).join('');
  $('ligas').hidden = e.vista === 'estadisticas';
  $('vistas').innerHTML = Object.entries(VISTAS).map(([v, t]) => `<a href="${enlace({ liga: e.liga.id, vista: v })}"${v === e.vista ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  $('contenido').innerHTML = PINTAR[e.vista](e);
  document.title = `${e.vista === 'estadisticas' ? VISTAS[e.vista] : e.equipo >= 0 ? e.liga.equipos[e.equipo] : `${VISTAS[e.vista]} de ${e.liga.nombre}`} · Fútbol Prima`;
}

// Los filtros cambian la dirección sin llenar el historial del navegador.
$('contenido').addEventListener('input', ev => {
  const e = estado(), campos = Object.fromEntries(new FormData(ev.target.form));
  history.replaceState(null, '', enlace({ liga: e.liga.id, vista: e.vista, ...campos }));
  if (e.vista === 'partidos') $('resultados').innerHTML = resultados(estado()); // sin perder el cursor del buscador
  else { pintar(); document.querySelector(`[name=${ev.target.name}]`).focus(); }
});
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
