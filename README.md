# TENGRI: La Epopeya de Gengis Khan (1162–1227)

**[Jugar ahora en vivo (GitHub Pages)](https://lopeslucho.github.io/tengri-gengis-khan/)**

Juego histórico de **Gran Estrategia en Eurasia**, **Simulación Táctica Dura 2.5D en Tiempo Real con Pausa** y **Crónica Interactiva RPG**, inspirado rigurosamente en *La Historia Secreta de los Mongoles* y crónicas de la época (*Yuan Shi*, Juvayni, Rashid al-Din).

---

## Características Principales (Edición v2.0)

### 1. Gran Estrategia en Eurasia (Cartografía Real Natural Earth + Voronoi)
- **Mapa cartográfico real (`d3-geo` + `d3-delaunay` + Natural Earth 50m)**: Proyección cónica equidistante desde el mar Negro y el Cáucaso hasta Manchuria y el mar Amarillo, con costas reales, lagos (Caspio, Aral, Baikal), 182 ríos, desiertos (Gobi, Taklamakan, Kyzylkum), cordilleras, rosa de los vientos y **provincias Voronoi** coloreadas dinámicamente según control imperial.
- **Asentamientos 2.5D ilustrados**: *Gers* de fieltro blanco con humo en las estepas, fortalezas de piedra en pasos de montaña, ciudadelas amuralladas con pagodas imperiales o cúpulas turquesas, Gran Muralla almenada, caravanas animadas por la Ruta de la Seda y estandartes *Tug* ondeando al viento.
- **IA Estratégica Activa**: Los imperios en guerra refuerzan guarniciones y lanzan incursiones fronterizas contra provincias mal defendidas.
- **Ciclo anual de 4 estaciones**: Primavera, Verano, Otoño (*bonificación de marcha militar con la red Yam*) e Invierno (*ríos helados y desgaste Zud sobre pasturas*).
- **Niebla de Guerra de 3 niveles**: `Inexplorado` (pergamino cartográfico), `Avistado` y `Visible` (fronteras, ejércitos, alcance de la red *Yam* y espías *Ortogh*).
- **Inteligencia Ortogh y Guerra Psicológica** sobre regiones enemigas:
  - *Infiltrar Caravana Espía Ortogh* (revela tropas y vecinos durante 4 estaciones).
  - *Sobornar Desertores* (-30% guarnición y +1 Auxiliares).
  - *Sabotear Murallas y Pozos* (inicia el asedio con murallas debilitadas y menor moral defensora).
  - *Ultimátum de la Tienda Blanca* (rendición incruenta basada en el Terror Estratégico, fuerzas en frontera y virtudes *Bilig* de Temüjin).
- **Red Postal *Yam* (*Örtöö*) y Logística**: La conectividad BFS entre estaciones *Yam* multiplica el comercio de la Ruta de la Seda y extiende el alcance estacional. Ejércitos fuera de Mongolia sin enlace *Yam* sufren sobrecoste logístico (+40%).
- **Tensión Imperial Anti-Bola de Nieve**:
  - **Reparto de *Ulus***: Los teatros conquistados sin gobernador sufren -25% impuestos y +4 agitación/estación; desequilibrar el reparto entre Jochi, Chagatai, Ögedei y Tolui dispara la **Fricción Dinástica**.
  - **Rebeliones Urbanas** al alcanzar 85%+ de agitación.
  - **Gran Coalición Defensiva** cuando tu imperio supera 11 regiones con alto Terror.
- **Doctrina de las Tres Tiendas** tras cada conquista: **Tienda Blanca** (clemencia e integración), **Tienda Roja** (saqueo regulado y artesanos/ingenieros) o **Tienda Negra** (terror ejemplar).

### 2. Batallas Tácticas de Simulación Dura 2.5D (Tiempo Real con Pausa)
- **Campo táctico ampliado (`2000×1250`) y cámara interactiva**: Zoom con rueda del ratón o botones `+` / `-` / `⟲`, paneo arrastrando el mapa y salto rápido haciendo clic en el minimapa.
- **Unidades 2.5D articuladas**: Caballos animados con patas y crines, jinetes con armadura laminar, lanzas en ristre, arqueros girando el torso en tiro parto, elefantes de guerra con colmillos, trabuquetes (*Huihui Pao*) con brazo oscilante y estandartes sincronizados con el viento.
- **4 Formaciones tácticas y flanqueo direccional**: `Línea`, `Cuña` (+35% impacto de carga), `Disperso` (-35% bajas por flechas) y `Muro` (+35% defensa cuerpo a cuerpo), con multiplicadores reales de flanqueo (`1.55×`) y retaguardia (`2.2×`).
- **Línea de visión táctica**: Bosques y murallas ocultan emboscadas enemigas hasta que tus tropas se aproximan o las flanquean.
- **Ritmo solemne y realista**: La fatiga, el viento, la elevación y el conteo exacto de flechas deciden el combate.
- **Balística de viento real**: Al seleccionar o señalar arqueros, una **elipse azul desplazada por el viento** muestra exactamente cómo aumenta o cae el alcance efectivo según la dirección de las ráfagas.
- **Control de Aljabas y Remudas**: Botón y atajo `H` (**Alto el Fuego**) para ahorrar flechas contra el viento. El **Campamento de Remudas** en retaguardia permite cambiar caballos cansados y recargar aljabas.
- **Maniobras históricas reales**:
  - **Tiro Parto 360°**: Los arqueros a caballo y Mangudai disparan mientras galopan y se retiran.
  - **Retirada Fingida (*Mangudai*)**: Ceba a la caballería enemiga de baja disciplina fuera de formación hacia emboscadas ocultas en bosques.
  - **Gran Cerco (*Nerge*)**: Ordena a 2 o más escuadrones rodear en pinza; al ocupar ≥ 3 cuadrantes del rival se quiebra su moral y defensa.
  - **Carrusel de Flechas**: Hostigamiento automático manteniendo distancia óptima.
  - **Asedios 2.5D con captura de `Plaza Imperial`**: Murallas almenadas, fosos de agua, puentes, tejados imperiales, trabuquetes (*Huihui Pao*) y bombas de pólvora (*Zhentianlei*) que abren brechas transitables para tomar la ciudadela.
- **Autoresolver Rápido**: Opción determinista disponible tanto en campaña como en el briefing para resolver batallas menores al instante.
- **Claridad táctica**: Tooltip de **Pronóstico de Combate** al pasar el cursor sobre cualquier unidad enemiga (viento, terreno, fatiga, vulnerabilidad al *Mangudai* y sugerencia de orden).

### 3. Progresión RPG de Temüjin, Kurultai y Gran Yassa
- **Envejecimiento y 4 Etapas de Vida** (desde *Fugitivo del Onon* hasta *El Viejo León bajo el Cielo Eterno*).
- **Árbol de 16 Virtudes (*Bilig*)** en 4 ramas (*El Arco y el Viento*, *El Libro Azul*, *Ojos de la Ruta de la Seda* y *La Tienda Blanca y Negra*).
- **14 Personajes Históricos** (Temüjin, Börte, Subotai, Jebe, Muqali, Bo'orchu, Jelme, Jamukha, Shigi Qutuqu, Yelü Chucai, Jochi, Chagatai, Ögedei y Tolui) con habilidades tácticas activas, rasgos y lealtad.
- **12 Decretos del Gran Yassa (*Ikh Zasag*)** y **6 Innovaciones e Ingeniería Capturada**.
- **32+ Dilemas Históricos** de *La Historia Secreta de los Mongoles*, crónica viva **«Tu Propia Historia Secreta»** exportable a Markdown (`.md`) y **Epílogo Dinámico de 1227** con opción **«Un Turno Más»**.

### 4. Modos de Juego, Audio, Códice y Persistencia
- **Campaña Histórica (6 Capítulos, 1162–1227)**.
- **Modo Sandbox: Gran Estepa** (inicios **1185: Tribus Divididas** y **1206: Gran Kurultai**).
- **8 Batallas Históricas** (*Dalan Balzhut 1187*, *Chakirmaut 1204*, *Yehuling 1211*, *Zhongdu 1215*, *Samarcanda 1220*, *Río Indo 1221*, *Río Kalka 1223*, *Yinchuan 1227*) + **Escaramuza Personalizada**.
- **Códice Kökö Debter**: Enciclopedia en español en 6 categorías con buscador.
- **Audio Procedural Web Audio API**: Dron armónico *Khöömei*, melodías pentatónicas estilo *Morin Khuur*, tambores *Naccara*, viento estepario y efectos de batalla sin dependencias externas.
- **20 Logros Históricos**, **5 ranuras de guardado local + autoguardado** y **exportación/importación `.json`**.

---

## Controles y Atajos (PC y Celular)
- **Celular / Táctil (Edición v2.1)**:
  - **Pellizco con 2 dedos**: Zoom fluido en el mapa de Eurasia y en batallas 2.5D.
  - **Campaña móvil**: Pestañas inferiores únicas (`Mapa` / `Región` / `Ejército` / `Metas`), botones de **Marcha / Asalto Rápido** directos a regiones vecinas, toque en recursos para ver desglose y modales a pantalla completa (`100dvh`).
  - **Batalla móvil**: Consola compacta en 2 tiras (`Órdenes` / `Formac.`), píldora flotante de pausa/velocidad, modo **Auto** (tocar suelo = mover, tocar enemigo = atacar y abrir tarjeta táctil de Pronóstico), toque en minimapa para saltar cámara y 2.º toque en tarjeta de escuadra para enfocarla.
- **PC / Teclado**:
  - `Espacio`: Pausa táctica / Reanudar.
  - `1`–`9`: Seleccionar escuadrón individual.
  - `A`: Seleccionar todos los escuadrones activos.
  - `H`: Alternar *Alto el Fuego* (conservar flechas).
  - `Rueda del mouse / Botones + - ⟲`: Acercar, alejar y restablecer zoom de cámara.
  - `Arrastrar / Clic en minimapa`: Desplazar la cámara por el campo de batalla.
  - `Clic izquierdo / derecho`: Seleccionar escuadrón, ordenar o marchar/atacar.

---

## Desarrollo y Verificación Local

```bash
npm install
npm run dev      # Servidor de desarrollo en http://localhost:5173
npm test         # Suite de 39 pruebas (simulación, balance, casos límite y anti-exploits)
npm run build    # Comprobación estricta TypeScript + build de producción
```

## Estructura del Proyecto
- `public/assets/art/`: 20 pinturas históricas al óleo generadas a medida (6 escenas panorámicas + los 14 retratos del Kurultai).
- `src/data/`: Unidades, facciones, 32 regiones euroasiáticas, cartografía Natural Earth (`eurasiaGeo.json`), personajes, capítulos, *Biligs* de Temüjin, *Yassa*, 32+ eventos, 8 batallas históricas, códice y logros.
- `src/engine/`: Motores puros de simulación (`campaignEngine.ts`, `battleEngine.ts`), proyección euroasiática (`eurasiaProjection.ts`), renderizadores Canvas 2.5D (`mapRenderer.ts`, `battleRenderer.ts`), audio procedural (`audioEngine.ts`) y persistencia sanitizada (`saveSystem.ts`).
- `src/components/`: Vistas principales adaptativas y modales del imperio.
- `src/styles/`: Sistema visual mobile-first en Vanilla CSS (nogal estepario, pergamino, bronce martillado y laca bermellón).
- `src/__tests__/`: Tests unitarios, regresiones anti-exploits, simulaciones de 45 estaciones y matriz de balance de batallas (`campaignEngine.test.ts`, `battleEngine.test.ts`, `simulationsAndExploits.test.ts`).
