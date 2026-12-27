const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// nombre en el menú, título (la segunda parte va en verde) y descripción
const VISTAS = {
  tabla: ['Tabla', ['Tabla de', 'posiciones'], 'Clasificación de cada liga, por jornada, en casa o de visita.'],
  partidos: ['Partidos', ['Todos los', 'partidos'], 'Los resultados de la temporada, por jornada o por equipo.'],
  equipos: ['Equipos', ['Equipos de la', 'liga'], 'La temporada completa de cada club, partido por partido.'],
  goleadores: ['Goleadores', ['Equipos', 'goleadores'], 'Quién metió más goles, cuántos por partido y cuántos recibió.'],
  estadisticas: ['Estadísticas', ['Estadísticas de la', 'liga'], 'Goles por jornada, marcadores más repetidos y rachas.'],
  comparar: ['Comparar', ['Comparar las cinco', 'ligas'], 'Goles y resultados de las cinco ligas frente a frente.'],
};
const RACHA = { g: ['G', 'Ganó'], e: ['E', 'Empató'], p: ['P', 'Perdió'] };
const porciento = x => `${(x * 100).toFixed(0)}%`;

// Todo lo que se ve depende de la dirección (#liga=es&vista=tabla...), así funciona "atrás" y se puede compartir.
function estado() {
  const p = new URLSearchParams(location.hash.slice(1));
  const liga = LIGAS.find(l => l.id === p.get('liga')) ?? LIGAS[0];
  const numero = (clave, max, inicial) => { const n = Number(p.get(clave) ?? inicial); return Number.isInteger(n) && n >= 0 && n <= max ? n : inicial; };
  const jornadas = (liga.equipos.length - 1) * 2;
  return {
    liga, jornadas,
    vista: VISTAS[p.get('vista')] ? p.get('vista') : '',
    lado: ['local', 'visitante'].includes(p.get('lado')) ? p.get('lado') : 'todos',
    hasta: numero('hasta', jornadas, 0) || jornadas,
    jornada: numero('jornada', jornadas, 0),
    equipo: p.has('equipo') ? numero('equipo', liga.equipos.length - 1, -1) : -1,
    texto: p.get('texto') ?? '',
  };
}

const enlace = cambios => '#' + new URLSearchParams(Object.entries(cambios).filter(([, v]) => v !== '' && v !== null)).toString();
const archivo = nombre => simple(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const escudo = (liga, i) => `<img class="escudo" src="escudos/${archivo(liga.equipos[i])}.webp" alt="" width="28" height="28" loading="lazy">`;
const club = (liga, i) => `${escudo(liga, i)}<span>${esc(liga.equipos[i])}</span>`;
const enlaceEquipo = (liga, i) => `<a class="club" href="${enlace({ liga: liga.id, vista: 'equipos', equipo: i })}">${club(liga, i)}</a>`;
const opciones = (lista, elegida) => lista.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${esc(t)}</option>`).join('');
const jornadas = n => Array.from({ length: n }, (_, i) => [i + 1, `Jornada ${i + 1}`]);

function marcador(p) {
  if (!p.jugado) return '<span class="suave">Cancelado</span>';
  const medio = p.nota ? `<small>${esc(p.nota)}</small>` : p.ml === null ? '' : `<small>Medio tiempo ${p.ml}-${p.mv}</small>`;
  return `<strong>${p.gl} - ${p.gv}</strong>${medio}`;
}

function listaPartidos(liga, partidos, equipo = -1) {
  if (!partidos.length) return '<p class="vacio">No hay partidos con esos filtros.</p>';
  const nombre = i => (i === equipo ? `<span class="club">${club(liga, i)}</span>` : enlaceEquipo(liga, i));
  return panel(`<table class="partidos">
    <thead><tr><th scope="col">Jornada</th><th scope="col" class="der">Local</th><th scope="col">Resultado</th><th scope="col" class="izq">Visitante</th><th scope="col">Fecha</th></tr></thead>
    <tbody>${partidos.map(p => `<tr><td class="suave">${p.jornada}</td><td class="der${p.gl > p.gv ? ' gano' : ''}">${nombre(p.local)}</td><td>${marcador(p)}</td><td class="izq${p.gv > p.gl ? ' gano' : ''}">${nombre(p.visitante)}</td><td class="suave">${fechaCorta(p.fecha)}${p.hora ? `<small>${p.hora}</small>` : ''}</td></tr>`).join('')}</tbody></table>`, 'Partidos');
}
const panel = (contenido, nombre) => `<div class="panel desliza" tabindex="0" role="region" aria-label="${nombre}">${contenido}</div>`;
const tarjeta = (titulo, contenido) => `<section class="panel"><h3>${titulo}</h3><div class="dentro">${contenido}</div></section>`;
const celdas = lista => lista.map(([c, t]) => `<th scope="col"><abbr title="${t}">${c}</abbr></th>`).join('');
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
    const filas = calcularTabla(liga, { lado, hasta }), n = filas.length;
    const zona = i => (i < 4 ? 'alta' : i < 6 ? 'media' : i >= n - 3 ? 'baja' : '');
    return `<form class="filtros">
        <label>Partidos <select name="lado">${opciones([['todos', 'Todos'], ['local', 'Solo en casa'], ['visitante', 'Solo de visita']], lado)}</select></label>
        <label>Hasta la <select name="hasta">${opciones(jornadas(total), hasta)}</select></label>
      </form>
      ${panel(`<table class="posiciones"><thead><tr><th scope="col">#</th><th scope="col" class="izq">Equipo</th>${celdas([['PJ', 'Partidos jugados'], ['G', 'Ganados'], ['E', 'Empatados'], ['P', 'Perdidos'], ['GF', 'Goles a favor'], ['GC', 'Goles en contra'], ['DG', 'Diferencia de goles'], ['Pts', 'Puntos']])}<th scope="col" class="izq">Últimos 5</th></tr></thead>
        <tbody>${filas.map((f, i) => `<tr class="${zona(i)}"><td class="suave"><b>${i + 1}</b></td><th scope="row" class="izq">${enlaceEquipo(liga, f.equipo)}</th><td>${f.pj}</td><td class="verde">${f.g}</td><td>${f.e}</td><td class="roja">${f.p}</td><td>${f.gf}</td><td>${f.gc}</td><td>${signo(f.dg)}</td><td class="fuerte">${f.pts}</td><td>${racha(f.racha)}</td></tr>`).join('')}</tbody></table>`, 'Tabla de posiciones')}
      <p class="zonas"><span class="alta">Puestos 1 al 4</span><span class="media">Puestos 5 y 6</span><span class="baja">Últimos 3</span></p>`;
  },

  partidos({ liga, jornada, equipo, texto, jornadas: total }) {
    return `<form class="filtros">
        <label>Buscar equipo <input type="search" name="texto" value="${esc(texto)}" placeholder="Nombre del equipo" autocomplete="off"></label>
        <label>Jornada <select name="jornada">${opciones([[0, 'Todas'], ...jornadas(total)], jornada)}</select></label>
      </form><div id="resultados">${resultados({ liga, jornada, equipo, texto })}</div>`;
  },

  goleadores({ liga }) {
    const filas = estadisticasLiga(liga).ataque, tope = filas[0].gf;
    return panel(`<table class="goleadores"><thead><tr><th scope="col">#</th><th scope="col" class="izq">Equipo</th><th scope="col">PJ</th><th scope="col">Goles</th><th scope="col">Por partido</th><th scope="col">Recibidos</th><th scope="col" class="izq ancha">Comparación</th></tr></thead>
      <tbody>${filas.map((f, i) => `<tr><td class="suave"><b>${i + 1}</b></td><th scope="row" class="izq">${enlaceEquipo(liga, f.equipo)}</th><td>${f.pj}</td><td class="fuerte">${f.gf}</td><td class="verde">${(f.gf / f.pj).toFixed(2)}</td><td>${f.gc}</td><td class="ancha"><i class="barra" style="width:${f.gf / tope * 100}%"></i></td></tr>`).join('')}</tbody></table>`, 'Equipos goleadores');
  },

  equipos({ liga, equipo }) {
    const tabla = calcularTabla(liga);
    if (equipo < 0) {
      const puesto = new Map(tabla.map((f, i) => [f.equipo, i]));
      return `<ul class="equipos">${liga.equipos.map((n, e) => `<li><a href="${enlace({ liga: liga.id, vista: 'equipos', equipo: e })}">${escudo(liga, e)}<strong>${esc(n)}</strong><span>${puesto.get(e) + 1}.º lugar</span><b>${tabla[puesto.get(e)].pts} pts</b></a></li>`).join('')}</ul>`;
    }
    const i = tabla.findIndex(f => f.equipo === equipo), f = tabla[i];
    return `${cifras([['Posición', `${i + 1}.º`], ['Puntos', f.pts], ['Ganados', f.g], ['Empatados', f.e], ['Perdidos', f.p], ['Goles', `${f.gf} - ${f.gc}`]])}
      ${tarjeta('Puesto en cada jornada', graficaPuestos(liga, equipo))}
      <h2>Todos sus <em>partidos</em></h2>
      ${listaPartidos(liga, filtrarPartidos(liga, { equipo }), equipo)}`;
  },

  estadisticas({ liga }) {
    const r = resumirLiga(liga), e = estadisticasLiga(liga), tope = Math.max(...e.jornadas.map(j => j.goles));
    const mejor = e.jornadas.find(j => j.goles === tope), total = e.tiempos.primero + e.tiempos.segundo;
    return `${cifras([['Partidos', r.jugados], ['Goles', r.goles.toLocaleString('es-GT')], ['Por partido', r.promedio.toFixed(2)], ['Gana el local', porciento(r.local)], ['Empate', porciento(r.empate)], ['Gana la visita', porciento(r.visitante)]])}
      <div class="tarjetas">
        ${tarjeta('Goles en cada jornada', `<p class="suave" id="lectura">${leerJornada(mejor)}</p>
          <div class="columnas">${e.jornadas.map(j => `<a href="${enlace({ liga: liga.id, vista: 'partidos', jornada: j.jornada })}" aria-label="${leerJornada(j)}" data-lectura="${leerJornada(j)}"${j === mejor ? ' class="mejor"' : ''}><i style="height:${j.goles / tope * 100}%"></i></a>`).join('')}</div>
          <p class="eje" aria-hidden="true"><span>Jornada 1</span><span>Jornada ${e.jornadas.length}</span></p>`)}
        ${tarjeta('Marcadores más repetidos', barras(e.marcadores.slice(0, 6).map(m => [m.marcador, m.veces]), ' veces'))}
        ${tarjeta('Menos goles recibidos', barras(e.defensa.slice(0, 6).map(f => [enlaceEquipo(liga, f.equipo), f.gc])))}
        ${tarjeta('Rachas más largas', `<ul class="rachas">${[['victorias seguidas', e.rachas.ganando, 'verde'], ['partidos sin perder', e.rachas.invicto, 'fuerte'], ['partidos sin ganar', e.rachas.sinGanar, 'roja']].map(([t, x, c]) => `<li><strong class="${c}">${x.largo}</strong><span>${x.equipos.map(i => enlaceEquipo(liga, i)).join(' ')}<small>${t}</small></span></li>`).join('')}</ul>`)}
        ${tarjeta('Cómo se reparten los goles', barras([['Primer tiempo', e.tiempos.primero], ['Segundo tiempo', e.tiempos.segundo], ['De los locales', e.lados.local], ['De las visitas', e.lados.visita]], '', n => `${n} (${porciento(n / total)})`))}
      </div>
      <h2>Partidos con <em>más goles</em></h2>
      ${listaPartidos(liga, e.goleadas)}`;
  },

  comparar() {
    return `<p class="leyenda"><span class="gl">Gana el local</span><span class="em">Empate</span><span class="gv">Gana la visita</span></p>
      ${panel(`<table class="comparar"><thead><tr><th scope="col" class="izq">Liga</th><th scope="col">Partidos</th><th scope="col">Goles</th><th scope="col">Por partido</th><th scope="col" class="izq">Cómo terminan los partidos</th></tr></thead>
        <tbody>${LIGAS.map(l => [l, resumirLiga(l)]).map(([l, x]) => `<tr><th scope="row" class="izq"><a href="${enlace({ liga: l.id, vista: 'estadisticas' })}">${esc(l.nombre)}</a><small>${esc(l.pais)}</small></th><td>${x.jugados}</td><td class="fuerte">${x.goles.toLocaleString('es-GT')}</td><td class="verde">${x.promedio.toFixed(2)}</td><td><span class="reparto">${[['gl', x.local], ['em', x.empate], ['gv', x.visitante]].map(([c, v]) => `<span class="${c}" style="flex-grow:${v}">${porciento(v)}</span>`).join('')}</span></td></tr>`).join('')}</tbody></table>`, 'Comparación de ligas')}
      <h2>El partido con más goles de <em>cada liga</em></h2>
      <div class="tarjetas">${LIGAS.map(l => [l, resumirLiga(l).masGoles]).map(([l, p]) => tarjeta(esc(l.nombre), `<p class="grande"><span>${enlaceEquipo(l, p.local)}</span>${marcador(p)}<span>${enlaceEquipo(l, p.visitante)}</span></p><p class="suave centro">${fechaCorta(p.fecha)}</p>`)).join('')}</div>`;
  },
};
const cifras = lista => `<dl class="cifras">${lista.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const titulo = ([a, b]) => `${a} <em>${b}</em>`;

function graficaPuestos(liga, equipo) {
  const puestos = puestosPorJornada(liga, equipo), n = liga.equipos.length, mejor = Math.min(...puestos);
  const x = i => 46 + i * (940 / (puestos.length - 1)), y = p => 14 + (p - 1) * (190 / (n - 1));
  const leer = i => `Jornada ${i + 1}: ${puestos[i]}.º lugar`;
  return `<p class="suave" id="lectura">${leer(puestos.length - 1)}. Su mejor puesto fue el ${mejor}.º</p>
    <svg class="puestos" viewBox="0 0 1000 236" role="img" aria-label="Empezó en el puesto ${puestos[0]}, terminó en el ${puestos.at(-1)} y su mejor puesto fue el ${mejor}">
      ${[1, Math.round(n / 2), n].map(p => `<path class="guia" d="M46 ${y(p)}H986"/><text x="36" y="${y(p) + 5}" text-anchor="end">${p}.º</text>`).join('')}
      <polyline points="${puestos.map((p, i) => `${x(i)},${y(p)}`).join(' ')}"/>
      ${puestos.map((p, i) => `<g data-lectura="${leer(i)}"><rect x="${x(i) - 12}" y="0" width="24" height="212"/><circle cx="${x(i)}" cy="${y(p)}" r="5"/></g>`).join('')}
      <text x="46" y="232">Jornada 1</text><text x="986" y="232" text-anchor="end">Jornada ${puestos.length}</text>
    </svg>`;
}

function inicio(liga) {
  const resumen = LIGAS.map(l => [l, resumirLiga(l), calcularTabla(l)]);
  const suma = f => resumen.reduce((s, x) => s + f(x), 0).toLocaleString('es-GT');
  const tabla = resumen.find(x => x[0] === liga)[2], ultima = (liga.equipos.length - 1) * 2;
  const lado = (p, i, goles, otros) => `<span class="club${goles > otros ? ' gano' : ''}">${club(liga, i)}<b>${goles ?? '-'}</b></span>`;
  return `<section class="portada">
      <div><h1>Sistema de<br><em>Estadísticas</em><br>Interdepartamental</h1>
        <p>Resultados reales de las cinco grandes ligas de Europa, temporada ${TEMPORADA}.</p>
        <a class="boton lleno" href="${enlace({ liga: liga.id, vista: 'estadisticas' })}">Ver estadísticas</a><a class="boton" href="${enlace({ liga: liga.id, vista: 'partidos' })}">Ver partidos</a></div>
      <div class="panel"><h3>Así terminó ${esc(liga.nombre)}</h3>
        <ol>${tabla.slice(0, 6).map((f, i) => `<li><b>${i + 1}</b>${enlaceEquipo(liga, f.equipo)}<strong>${f.pts}</strong></li>`).join('')}</ol>
        <a class="mas" href="${enlace({ liga: liga.id, vista: 'tabla' })}">Ver la tabla completa</a></div>
    </section>
    <nav class="ligas" aria-label="Ligas">${LIGAS.map(l => `<a href="${enlace({ liga: l.id })}"${l === liga ? ' aria-current="true"' : ''}>${esc(l.nombre)}</a>`).join('')}</nav>
    <h2>Última jornada de <em>${esc(liga.nombre)}</em></h2>
    <ul class="marcadores">${filtrarPartidos(liga, { jornada: ultima }).map(p => `<li>${lado(p, p.local, p.gl, p.gv)}${lado(p, p.visitante, p.gv, p.gl)}<small>${fechaCorta(p.fecha)}</small></li>`).join('')}</ul>
    <h2>Los campeones de <em>cada liga</em></h2>
    <div class="campeones">${resumen.map(([l, , t]) => `<a href="${enlace({ liga: l.id, vista: 'equipos', equipo: t[0].equipo })}">${escudo(l, t[0].equipo)}<span>${esc(l.nombre)}</span><strong>${esc(l.equipos[t[0].equipo])}</strong><b>${t[0].pts} puntos</b></a>`).join('')}</div>
    <h2>La temporada en <em>números</em></h2>
    ${cifras([['Partidos', suma(x => x[1].jugados)], ['Goles', suma(x => x[1].goles)], ['Equipos', suma(x => x[0].equipos.length)], ['Ligas', LIGAS.length]])}
    <h2>Secciones del <em>sistema</em></h2>
    <div class="modulos">${Object.entries(VISTAS).map(([v, [nombre, , texto]]) => `<a href="${enlace({ liga: liga.id, vista: v })}"><strong>${nombre}</strong><span>${texto}</span></a>`).join('')}</div>`;
}

function resultados({ liga, jornada, equipo, texto }) {
  const lista = filtrarPartidos(liga, { jornada, equipo, texto });
  return `<p class="suave" role="status">${lista.length} ${lista.length === 1 ? 'partido' : 'partidos'}</p>${listaPartidos(liga, lista)}`;
}

function pintar() {
  const e = estado(), { liga, vista } = e;
  $('secciones').innerHTML = [['', 'Inicio'], ...Object.entries(VISTAS).map(([v, [nombre]]) => [v, nombre])]
    .map(([v, nombre]) => `<a href="${enlace({ liga: liga.id, vista: v })}"${v === vista ? ' aria-current="page"' : ''}>${nombre}</a>`).join('');
  if (!vista) {
    $('contenido').innerHTML = inicio(liga);
    document.title = 'INTERDEPARTAMENT';
    return;
  }
  const equipo = vista === 'equipos' && e.equipo >= 0 ? liga.equipos[e.equipo] : '';
  const ligas = LIGAS.map(l => `<a href="${enlace({ liga: l.id, vista })}"${l === liga ? ' aria-current="true"' : ''}>${esc(l.nombre)}</a>`).join('');
  $('contenido').innerHTML = `${equipo ? `<a class="volver" href="${enlace({ liga: liga.id, vista })}">Volver a los equipos</a>` : ''}
    <h1${equipo ? ' class="conEscudo"' : ''}>${equipo ? escudo(liga, e.equipo) + esc(equipo) : titulo(VISTAS[vista][1])}</h1>
    <p class="cual">${vista === 'comparar' ? '' : `${esc(liga.nombre)}, ${esc(liga.pais)} · `}Temporada ${TEMPORADA}</p>
    ${vista === 'comparar' ? '' : `<nav class="ligas" aria-label="Ligas">${ligas}</nav>`}
    ${PINTAR[vista](e)}`;
  document.title = `${equipo || (vista === 'comparar' ? 'Comparar ligas' : `${VISTAS[vista][0]} de ${liga.nombre}`)} · INTERDEPARTAMENT`;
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
