# INTERDEPARTAMENT

Tablas y resultados reales de cinco ligas de Europa, junto con el sistema original de estructuras de datos en Java y su sitio en Next.js.

**Ver en línea:** https://rod-rod-rod.github.io/futbol-prima/

- **Materia:** Programación II, 2026
- **Original:** https://github.com/Donalson-Ical/INTERDEPARTAMENT
- **Autoría:** proyecto en grupo

Esta es la versión mejorada del proyecto original.

## Página en línea

Está en `docs/` y no necesita servidor: abre `docs/index.html`.

- Tablas de posiciones por jornada, en casa y de visita.
- 1,752 partidos de la temporada 2025-26, con filtros por jornada y equipo.
- Equipos goleadores, estadísticas de cada liga, resultados de cada equipo y comparación entre ligas.

Todos los datos son reales y vienen de [openfootball](https://github.com/openfootball/football.json), de dominio público. Los escudos vienen de [football-logos](https://github.com/luukhopman/football-logos); son marcas de cada club y solo se usan para identificarlos. No incluye jugadores ni goleadores porque esa fuente no los tiene. Para bajarlos otra vez:

```
node herramientas/actualizar-datos.js
```

Pruebas:

```
node --test pruebas/
```

## Proyecto original

El código en Java (`src/`) y el sitio en Next.js (`app/`) siguen como en el original. Necesitan un servidor y una clave de football-data.org, y la página en línea no los usa.
