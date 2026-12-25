import { artUrl } from './art';
import type { BattleConfig, Biome, FactionId, WeatherType } from '../types/game';

export const HISTORICAL_BATTLES: BattleConfig[] = [
  {
    id: 'kalka_1223',
    title: 'Batalla del Río Kalka',
    year: 1223,
    location: 'Estepa Póntica (actual Ucrania)',
    subtitle: 'La retirada fingida de nueve días de Subotai y Jebe',
    historicalBriefing: 'Tras cruzar el Cáucaso, 20.000 mongoles atrajeron a una coalición masiva de príncipes rusos y caballeros cumanos durante nueve días. Al ver rota su formación en la orilla del río Kalka, Subotai giró su caballería y lanzó el golpe decisivo.',
    tacticalTip: 'Usa «Retirada Mangudai» con tus arqueros para cebar a la Caballería Noble hacia los bosques donde esperan tus Lanceros. Luego aplica «Cerco Nerge» para quebrar su moral.',
    historicalOutcome: 'Victoria devastadora de Subotai y Jebe. Seis príncipes rusos cayeron en el campo y la reputación de la caballería mongola sacudió a toda Europa oriental.',
    image: artUrl('battle_steppe_cavalry.jpg'),
    biome: 'steppe',
    weather: 'dust',
    windAngle: -0.25,
    windStrength: 0.55,
    isSiege: false,
    playerFaction: 'borjigin',
    enemyFaction: 'kipchak_rus',
    playerCommanderId: 'subotai',
    playerForces: [
      { archetype: 'veteran_mangudai', name: 'Vanguardia de Jebe', x: 380, y: 260, veterancy: 65 },
      { archetype: 'horse_archer', name: 'Arqueros del Orkhon', x: 350, y: 380, veterancy: 45 },
      { archetype: 'horse_archer', name: 'Ala Norte Urianjái', x: 320, y: 170, veterancy: 45 },
      { archetype: 'heavy_lancer', name: 'Lanceros de Subotai', x: 185, y: 125, veterancy: 60 },
      { archetype: 'heavy_lancer', name: 'Reserva Lamelar', x: 185, y: 505, veterancy: 55 },
      { archetype: 'horse_archer', name: 'Hostigadores del Ala Sur', x: 360, y: 500, veterancy: 40 },
    ],
    enemyForces: [
      { archetype: 'heavy_knight', name: 'Druzhina de Kiev', x: 820, y: 220 },
      { archetype: 'heavy_knight', name: 'Caballeros de Galich', x: 830, y: 350 },
      { archetype: 'heavy_knight', name: 'Vanguardia Cumano-Kipchak', x: 760, y: 470 },
      { archetype: 'auxiliary_infantry', name: 'Milicia de Chernígov', x: 920, y: 280 },
      { archetype: 'auxiliary_infantry', name: 'Escuderos del Dniéper', x: 930, y: 420 },
      { archetype: 'horse_archer', name: 'Jinetes Cumanos', x: 790, y: 130 },
    ],
    terrain: [
      { id: 'kalka_forest_n', type: 'forest', x: 140, y: 65, w: 170, h: 115, label: 'Bosque de Emboscada' },
      { id: 'kalka_forest_s', type: 'forest', x: 130, y: 460, w: 185, h: 120, label: 'Soto del Río' },
      { id: 'kalka_hill', type: 'hill', x: 450, y: 255, w: 150, h: 120, elevation: 1, label: 'Loma Esteparia' },
      { id: 'kalka_river', type: 'river', x: 645, y: 0, w: 58, h: 660, label: 'Río Kalka' },
      { id: 'kalka_ford1', type: 'ford', x: 640, y: 220, w: 68, h: 85, label: 'Vado Norte' },
      { id: 'kalka_ford2', type: 'ford', x: 640, y: 405, w: 68, h: 90, label: 'Vado Sur' },
    ],
  },
  {
    id: 'zhongdu_1215',
    title: 'Asedio de Zhongdu (Pekín)',
    year: 1215,
    location: 'Capital Media de la Dinastía Jin',
    subtitle: 'Murallas monumentales y la artillería capturada',
    historicalBriefing: 'Tras meses de bloqueo y hambre, el ejército de Gengis Khan y Muqali reúne trabuquetes de tracción e ingenieros capturados frente a las inmensas murallas de tierra apisonada de la capital Jin.',
    tacticalTip: 'Ordena a tus Trabuquetes atacar la Puerta Central o un tramo de muralla. Cuando se abra la BRECHA, lanza tus Auxiliares y Lanceros para capturar la plaza interior.',
    historicalOutcome: 'Zhongdu capituló en mayo de 1215. El inmenso botín de ingenieros, pólvora y artesanos transformó para siempre el ejército nómada en una maquinaria de asedio.',
    image: artUrl('siege_zhongdu_samarkand.jpg'),
    biome: 'walled_metropolis',
    weather: 'clear',
    windAngle: 0.1,
    windStrength: 0.3,
    isSiege: true,
    playerFaction: 'borjigin',
    enemyFaction: 'jin',
    playerCommanderId: 'muqali',
    playerForces: [
      { archetype: 'siege_trebuchet', name: 'Batería Huihui Norte', x: 225, y: 220, veterancy: 60 },
      { archetype: 'siege_trebuchet', name: 'Batería Huihui Sur', x: 225, y: 440, veterancy: 60 },
      { archetype: 'auxiliary_infantry', name: 'Zapadores Khashar I', x: 350, y: 270, veterancy: 45 },
      { archetype: 'auxiliary_infantry', name: 'Zapadores Khashar II', x: 350, y: 390, veterancy: 45 },
      { archetype: 'horse_archer', name: 'Hostigadores de Flanco', x: 295, y: 120, veterancy: 55 },
      { archetype: 'heavy_lancer', name: 'Asalto de Muqali', x: 280, y: 530, veterancy: 65 },
      { archetype: 'veteran_mangudai', name: 'Guardia Keshig', x: 260, y: 330, veterancy: 75 },
    ],
    enemyForces: [
      { archetype: 'crossbow_infantry', name: 'Ballesteros de la Muralla I', x: 840, y: 210 },
      { archetype: 'crossbow_infantry', name: 'Ballesteros de la Muralla II', x: 840, y: 450 },
      { archetype: 'auxiliary_infantry', name: 'Guarnición de la Puerta', x: 810, y: 330 },
      { archetype: 'heavy_knight', name: 'Guardia Jurchen', x: 960, y: 330 },
      { archetype: 'auxiliary_infantry', name: 'Lanceros Imperiales', x: 950, y: 200 },
    ],
    terrain: [
      { id: 'zd_hill', type: 'hill', x: 110, y: 175, w: 130, h: 310, elevation: 1, label: 'Terraplén de Asedio' },
    ],
    walls: [
      { id: 'w_north', kind: 'wall', x: 675, y: 30, w: 34, h: 155, hp: 520, maxHp: 520 },
      { id: 't_north', kind: 'tower', x: 668, y: 185, w: 48, h: 48, hp: 620, maxHp: 620 },
      { id: 'w_mid_n', kind: 'wall', x: 675, y: 233, w: 34, h: 52, hp: 460, maxHp: 460 },
      { id: 'gate_main', kind: 'gate', x: 672, y: 285, w: 40, h: 90, hp: 420, maxHp: 420 },
      { id: 'w_mid_s', kind: 'wall', x: 675, y: 375, w: 34, h: 52, hp: 460, maxHp: 460 },
      { id: 't_south', kind: 'tower', x: 668, y: 427, w: 48, h: 48, hp: 620, maxHp: 620 },
      { id: 'w_south', kind: 'wall', x: 675, y: 475, w: 34, h: 155, hp: 520, maxHp: 520 },
    ],
  },
  {
    id: 'yehuling_1211',
    title: 'Paso de Yehuling',
    year: 1211,
    location: 'Cresta del Zorro Salvaje (Hebei)',
    subtitle: 'El colapso del coloso Jin ante la movilidad esteparia',
    historicalBriefing: 'La dinastía Jin envió un ejército masivo para bloquear el descenso mongol por las montañas. Temüjin utilizó los estrechos desfiladeros para impedir el despliegue de la caballería jurchen y flanqueó por las crestas.',
    tacticalTip: 'Aprovecha el terreno elevado en los flancos y desgasta a los Ballesteros Jin con «Carrusel de Flechas» mientras rodeas el paso.',
    historicalOutcome: 'Las fuerzas Jin sufrieron una derrota catastrófica; el camino hacia el corazón del norte de China quedó abierto.',
    image: artUrl('battle_steppe_cavalry.jpg'),
    biome: 'mountain',
    weather: 'rain',
    windAngle: 0.4,
    windStrength: 0.45,
    isSiege: false,
    playerFaction: 'borjigin',
    enemyFaction: 'jin',
    playerCommanderId: 'temujin',
    playerForces: [
      { archetype: 'veteran_mangudai', name: 'Keshig de Temüjin', x: 240, y: 330, veterancy: 70 },
      { archetype: 'horse_archer', name: 'Ala Izquierda', x: 280, y: 150, veterancy: 55 },
      { archetype: 'horse_archer', name: 'Ala Derecha', x: 280, y: 500, veterancy: 55 },
      { archetype: 'heavy_lancer', name: 'Martillo del Khan', x: 170, y: 260, veterancy: 60 },
      { archetype: 'heavy_lancer', name: 'Escolta de Bo’orchu', x: 170, y: 400, veterancy: 60 },
    ],
    enemyForces: [
      { archetype: 'crossbow_infantry', name: 'Ballesteros Jin I', x: 760, y: 240 },
      { archetype: 'crossbow_infantry', name: 'Ballesteros Jin II', x: 760, y: 420 },
      { archetype: 'auxiliary_infantry', name: 'Muralla de Picas I', x: 690, y: 330 },
      { archetype: 'auxiliary_infantry', name: 'Infantería de Reserva', x: 870, y: 330 },
      { archetype: 'heavy_knight', name: 'Acorazados Jurchen', x: 850, y: 165 },
      { archetype: 'heavy_knight', name: 'Caballería del Príncipe', x: 850, y: 495 },
    ],
    terrain: [
      { id: 'yh_hill_n', type: 'hill', x: 350, y: 60, w: 230, h: 150, elevation: 1, label: 'Cresta Norte' },
      { id: 'yh_hill_s', type: 'hill', x: 350, y: 440, w: 230, h: 150, elevation: 1, label: 'Cresta Sur' },
      { id: 'yh_forest', type: 'forest', x: 520, y: 260, w: 110, h: 130, label: 'Pinar del Paso' },
    ],
  },
  {
    id: 'samarkand_1220',
    title: 'Cerco y Batalla de Samarcanda',
    year: 1220,
    location: 'Transoxiana (actual Uzbekistán)',
    subtitle: 'Elefantes de guerra corasmios ante las murallas de turquesa',
    historicalBriefing: 'La capital del Sha contaba con elefantes de guerra, decenas de miles de defensores y murallas dobles. Temüjin unió sus columnas desde Bukhara y Otrar para envolver la ciudad entera.',
    tacticalTip: '¡Cuidado con los Elefantes de Guerra! Usa tus flechas y bombas de fuego de trabuquete para desatar el pánico y derriba la Puerta de Samarcanda.',
    historicalOutcome: 'Tras cinco días de cerco psicológico y asalto de artillería, Samarcanda abrió sus puertas en marzo de 1220.',
    image: artUrl('siege_zhongdu_samarkand.jpg'),
    biome: 'desert_oasis',
    weather: 'dust',
    windAngle: 0,
    windStrength: 0.4,
    isSiege: true,
    playerFaction: 'borjigin',
    enemyFaction: 'khwarazm',
    playerCommanderId: 'temujin',
    playerForces: [
      { archetype: 'siege_trebuchet', name: 'Artillería Persa Capturada', x: 185, y: 330, veterancy: 65 },
      { archetype: 'veteran_mangudai', name: 'Keshig de Flechas Ígneas', x: 290, y: 200, veterancy: 70 },
      { archetype: 'horse_archer', name: 'Tumen de Jebe', x: 300, y: 455, veterancy: 60 },
      { archetype: 'heavy_lancer', name: 'Escolta Imperial', x: 220, y: 120, veterancy: 65 },
      { archetype: 'auxiliary_infantry', name: 'Khashar de Bukhara', x: 365, y: 330, veterancy: 45 },
    ],
    enemyForces: [
      { archetype: 'war_elephant', name: 'Elefantes del Sha', x: 560, y: 330 },
      { archetype: 'heavy_knight', name: 'Guardia Turca Qangli', x: 840, y: 215 },
      { archetype: 'crossbow_infantry', name: 'Arqueros de la Ciudadela', x: 840, y: 445 },
      { archetype: 'auxiliary_infantry', name: 'Guarnición del Bazar', x: 930, y: 330 },
    ],
    terrain: [
      { id: 'sm_forest', type: 'forest', x: 380, y: 95, w: 150, h: 95, label: 'Huertos de Oasis' },
      { id: 'sm_hill', type: 'hill', x: 110, y: 245, w: 120, h: 170, elevation: 1, label: 'Duna Alta' },
    ],
    walls: [
      { id: 'sw_n', kind: 'wall', x: 690, y: 40, w: 34, h: 180, hp: 500, maxHp: 500 },
      { id: 'st_n', kind: 'tower', x: 682, y: 220, w: 48, h: 48, hp: 600, maxHp: 600 },
      { id: 'sgate', kind: 'gate', x: 686, y: 268, w: 40, h: 120, hp: 410, maxHp: 410 },
      { id: 'st_s', kind: 'tower', x: 682, y: 388, w: 48, h: 48, hp: 600, maxHp: 600 },
      { id: 'sw_s', kind: 'wall', x: 690, y: 436, w: 34, h: 180, hp: 500, maxHp: 500 },
    ],
  },
  {
    id: 'chakirmaut_1204',
    title: 'Batalla de Chakirmaut',
    year: 1204,
    location: 'Montes Khangai / Altái',
    subtitle: 'La caída de los naimanos y la coronación de la estepa',
    historicalBriefing: 'Temüjin encendió cinco hogueras por guerrero en las colinas para fingir un ejército cinco veces mayor. El pánico dividió al Khan naimano Tayang y al rebelde Jamukha.',
    tacticalTip: 'Mantén una formación móvil con el Estandarte Blanco y atrapa en Nerge a la caballería naimana al descender de la loma.',
    historicalOutcome: 'Con los naimanos destruidos y el sello uigur capturado, Mongolia quedó unificada por primera vez.',
    image: artUrl('hero_temujin_banner.jpg'),
    biome: 'mountain',
    weather: 'clear',
    windAngle: 0.2,
    windStrength: 0.35,
    isSiege: false,
    playerFaction: 'borjigin',
    enemyFaction: 'naiman',
    playerCommanderId: 'temujin',
    playerForces: [
      { archetype: 'veteran_mangudai', name: 'Estandarte de Temüjin', x: 250, y: 330, veterancy: 65 },
      { archetype: 'horse_archer', name: 'Ala de Jebe', x: 290, y: 180, veterancy: 55 },
      { archetype: 'horse_archer', name: 'Ala de Jelme', x: 290, y: 470, veterancy: 55 },
      { archetype: 'heavy_lancer', name: 'Guardia de Qasar', x: 185, y: 330, veterancy: 60 },
      { archetype: 'horse_archer', name: 'Exploradores de Subotai', x: 220, y: 110, veterancy: 60 },
    ],
    enemyForces: [
      { archetype: 'horse_archer', name: 'Arqueros Naimanos I', x: 780, y: 180 },
      { archetype: 'horse_archer', name: 'Arqueros de Küchlüg', x: 780, y: 460 },
      { archetype: 'heavy_lancer', name: 'Guardia de Tayang Khan', x: 840, y: 325 },
      { archetype: 'heavy_knight', name: 'Aliados de Jamukha', x: 730, y: 325 },
    ],
    terrain: [
      { id: 'ch_hill_p', type: 'hill', x: 150, y: 210, w: 140, h: 240, elevation: 1, label: 'Campamento de Hogueras' },
      { id: 'ch_hill_e', type: 'hill', x: 700, y: 210, w: 165, h: 240, elevation: 1, label: 'Peñasco de Chakirmaut' },
    ],
  },
  {
    id: 'indus_1221',
    title: 'Batalla del Río Indo',
    year: 1221,
    location: 'Barrancas del Indo (actual Pakistán)',
    subtitle: 'El último desafío de Jalal al-Din',
    historicalBriefing: 'Acorralado contra el caudaloso río Indo, el valeroso hijo del Sha desplegó su ala derecha para intentar abrir una brecha en las líneas mongolas.',
    tacticalTip: 'Evita el choque frontal contra los elefantes; rodéalos por el flanco norte con tus Mangudai y castiga la retaguardia corasmia.',
    historicalOutcome: 'Las fuerzas de Jalal al-Din fueron destruidas, aunque el príncipe escapó saltando al Indo a caballo ante la admiración del Gran Khan.',
    image: artUrl('battle_steppe_cavalry.jpg'),
    biome: 'mountain',
    weather: 'clear',
    windAngle: -0.6,
    windStrength: 0.45,
    isSiege: false,
    playerFaction: 'borjigin',
    enemyFaction: 'khwarazm',
    playerCommanderId: 'temujin',
    playerForces: [
      { archetype: 'veteran_mangudai', name: 'Keshig del Indo', x: 260, y: 220, veterancy: 75 },
      { archetype: 'heavy_lancer', name: 'Carga de Flanco', x: 195, y: 120, veterancy: 65 },
      { archetype: 'horse_archer', name: 'Arqueros del Centro', x: 280, y: 360, veterancy: 60 },
      { archetype: 'horse_archer', name: 'Ala Sur', x: 270, y: 500, veterancy: 60 },
      { archetype: 'heavy_lancer', name: 'Reserva de Tolui', x: 185, y: 420, veterancy: 65 },
    ],
    enemyForces: [
      { archetype: 'war_elephant', name: 'Elefantes de Ghazni', x: 690, y: 340 },
      { archetype: 'heavy_knight', name: 'Escolta de Jalal al-Din', x: 750, y: 210 },
      { archetype: 'heavy_knight', name: 'Caballería Afghana', x: 750, y: 460 },
      { archetype: 'crossbow_infantry', name: 'Ballesteros del Risco', x: 840, y: 340 },
    ],
    terrain: [
      { id: 'in_river', type: 'river', x: 925, y: 0, w: 95, h: 660, label: 'Río Indo' },
      { id: 'in_forest', type: 'forest', x: 380, y: 65, w: 145, h: 110, label: 'Arboleda de Flanco' },
      { id: 'in_hill', type: 'hill', x: 470, y: 290, w: 130, h: 130, elevation: 1, label: 'Risco Central' },
    ],
  },
  {
    id: 'dalan_balzhut_1187',
    title: 'Batalla de Dalan Balzhut',
    year: 1187,
    location: 'Valle del Onon',
    subtitle: 'El primer gran choque contra el anda Jamukha',
    historicalBriefing: 'Jamukha reunió trece clanes y 30.000 jinetes para detener el ascenso meritocrático de Temüjin. En un campo angosto entre montañas, las líneas mongolas fueron puestas a prueba por primera vez.',
    tacticalTip: 'Usa tus bosques cercanos para tender una emboscada con Bo’orchu y mantén tus arqueros en carrusel lejos de la caballería rival.',
    historicalOutcome: 'Aunque Temüjin debió replegarse estratégicamente hacia las gargantas de Jerene, la crueldad posterior de Jamukha le volcó la lealtad de muchos clanes.',
    image: artUrl('battle_steppe_cavalry.jpg'),
    biome: 'steppe',
    weather: 'snow',
    windAngle: 0.8,
    windStrength: 0.5,
    isSiege: false,
    playerFaction: 'borjigin',
    enemyFaction: 'jadaran',
    playerCommanderId: 'boorchu',
    playerForces: [
      { archetype: 'horse_archer', name: 'Tribu de Hoelun', x: 260, y: 240, veterancy: 45 },
      { archetype: 'horse_archer', name: 'Escolta de Jelme', x: 260, y: 410, veterancy: 45 },
      { archetype: 'heavy_lancer', name: 'Nökör de Bo’orchu', x: 185, y: 325, veterancy: 55 },
      { archetype: 'veteran_mangudai', name: 'Fieles Borjigin', x: 210, y: 140, veterancy: 50 },
    ],
    enemyForces: [
      { archetype: 'horse_archer', name: 'Clanes de Jamukha I', x: 760, y: 210 },
      { archetype: 'horse_archer', name: 'Clanes de Jamukha II', x: 760, y: 440 },
      { archetype: 'heavy_knight', name: 'Aristocracia Tayichi’ud', x: 820, y: 325 },
      { archetype: 'heavy_lancer', name: 'Guardia Jadaran', x: 860, y: 150 },
    ],
    terrain: [
      { id: 'db_forest', type: 'forest', x: 355, y: 450, w: 150, h: 115, label: 'Bosque de Abedules' },
      { id: 'db_hill', type: 'hill', x: 430, y: 140, w: 165, h: 120, elevation: 1, label: 'Loma de Jerene' },
    ],
  },
  {
    id: 'yinchuan_1227',
    title: 'Asalto Final de Yinchuan',
    year: 1227,
    location: 'Capital de Xia Occidental (Ningxia)',
    subtitle: 'La caída definitiva de los tanguts',
    historicalBriefing: 'Seis meses de asedio, desvío de diques del río Amarillo y bombardeo implacable pusieron de rodillas a la última capital independiente del antiguo enemigo tangut.',
    tacticalTip: 'Concentra tus dos baterías de Trabuquetes sobre la Puerta Oeste mientras la Guardia Keshig silencia a los ballesteros.',
    historicalOutcome: 'Yinchuan cayó en el verano de 1227, sellando el último triunfo de Gengis Khan.',
    image: artUrl('siege_zhongdu_samarkand.jpg'),
    biome: 'walled_metropolis',
    weather: 'rain',
    windAngle: -0.15,
    windStrength: 0.4,
    isSiege: true,
    playerFaction: 'borjigin',
    enemyFaction: 'xia',
    playerCommanderId: 'tolui',
    playerForces: [
      { archetype: 'siege_trebuchet', name: 'Trabuquetes de Zhentianlei', x: 225, y: 240, veterancy: 75 },
      { archetype: 'siege_trebuchet', name: 'Huihui Pao Imperial', x: 225, y: 420, veterancy: 75 },
      { archetype: 'auxiliary_infantry', name: 'Columna de Asalto I', x: 355, y: 280, veterancy: 60 },
      { archetype: 'auxiliary_infantry', name: 'Columna de Asalto II', x: 355, y: 380, veterancy: 60 },
      { archetype: 'veteran_mangudai', name: 'Keshig de Tolui', x: 270, y: 330, veterancy: 85 },
      { archetype: 'heavy_lancer', name: 'Lanceros del Río Amarillo', x: 265, y: 120, veterancy: 75 },
    ],
    enemyForces: [
      { archetype: 'crossbow_infantry', name: 'Ballesteros Tangut I', x: 840, y: 215 },
      { archetype: 'crossbow_infantry', name: 'Ballesteros Tangut II', x: 840, y: 445 },
      { archetype: 'auxiliary_infantry', name: 'Defensores de Xingqing', x: 810, y: 330 },
      { archetype: 'heavy_lancer', name: 'Guardia de Hierro Tangut', x: 960, y: 330 },
    ],
    terrain: [
      { id: 'yc_hill', type: 'hill', x: 110, y: 195, w: 120, h: 270, elevation: 1, label: 'Dique de Artillería' },
    ],
    walls: [
      { id: 'yw_n', kind: 'wall', x: 675, y: 35, w: 34, h: 170, hp: 560, maxHp: 560 },
      { id: 'yt_n', kind: 'tower', x: 668, y: 205, w: 48, h: 48, hp: 650, maxHp: 650 },
      { id: 'ygate', kind: 'gate', x: 672, y: 253, w: 40, h: 150, hp: 460, maxHp: 460 },
      { id: 'yt_s', kind: 'tower', x: 668, y: 403, w: 48, h: 48, hp: 650, maxHp: 650 },
      { id: 'yw_s', kind: 'wall', x: 675, y: 451, w: 34, h: 170, hp: 560, maxHp: 560 },
    ],
  },
];

export function buildCustomSkirmish(opts: {
  enemyFaction: FactionId;
  biome: Biome;
  weather: WeatherType;
  isSiege: boolean;
  scale: 'small' | 'medium' | 'large';
}): BattleConfig {
  const n = opts.scale === 'small' ? 3 : opts.scale === 'medium' ? 5 : 7;
  const playerForces: BattleConfig['playerForces'] = [
    { archetype: 'veteran_mangudai', name: 'Guardia Keshig', x: 260, y: 320, veterancy: 60 },
    { archetype: 'horse_archer', name: 'Arqueros del Onon', x: 290, y: 210, veterancy: 50 },
    opts.isSiege && n === 3
      ? { archetype: 'siege_trebuchet', name: 'Trabuquetes Huihui', x: 215, y: 325, veterancy: 55 }
      : { archetype: 'heavy_lancer', name: 'Lanceros Borjigin', x: 200, y: 430, veterancy: 50 },
  ];
  if (n >= 5) {
    playerForces.push({ archetype: 'horse_archer', name: 'Hostigadores Norte', x: 280, y: 120, veterancy: 45 });
    playerForces.push(
      opts.isSiege
        ? { archetype: 'siege_trebuchet', name: 'Trabuquetes Huihui', x: 155, y: 320, veterancy: 55 }
        : { archetype: 'heavy_lancer', name: 'Ala Sur Lamelar', x: 200, y: 520, veterancy: 50 },
    );
  }
  if (n >= 7) {
    playerForces.push({ archetype: 'auxiliary_infantry', name: 'Zapadores Khashar', x: 345, y: 320, veterancy: 45 });
    playerForces.push(
      opts.isSiege
        ? { archetype: 'siege_trebuchet', name: 'Batería de Pólvora', x: 155, y: 430, veterancy: 60 }
        : { archetype: 'veteran_mangudai', name: 'Señuelo de Jebe', x: 320, y: 470, veterancy: 60 },
    );
  }

  const enemyPool: Record<FactionId, Array<'horse_archer' | 'heavy_lancer' | 'crossbow_infantry' | 'heavy_knight' | 'auxiliary_infantry' | 'war_elephant'>> = {
    borjigin: ['horse_archer', 'heavy_lancer', 'horse_archer'],
    jadaran: ['horse_archer', 'heavy_knight', 'heavy_lancer'],
    kerait: ['horse_archer', 'heavy_lancer', 'horse_archer'],
    tayichiud: ['horse_archer', 'auxiliary_infantry', 'heavy_lancer'],
    tatar: ['horse_archer', 'heavy_knight', 'auxiliary_infantry'],
    naiman: ['horse_archer', 'heavy_lancer', 'heavy_knight'],
    xia: ['crossbow_infantry', 'auxiliary_infantry', 'heavy_lancer'],
    jin: ['crossbow_infantry', 'auxiliary_infantry', 'heavy_knight'],
    qarakhitai: ['horse_archer', 'crossbow_infantry', 'heavy_lancer'],
    khwarazm: ['war_elephant', 'heavy_knight', 'crossbow_infantry'],
    kipchak_rus: ['heavy_knight', 'auxiliary_infantry', 'horse_archer'],
  };

  const enemyForces: BattleConfig['enemyForces'] = Array.from({ length: n }).map((_, idx) => {
    const arch = enemyPool[opts.enemyFaction][idx % enemyPool[opts.enemyFaction].length];
    const spacing = 460 / Math.max(1, n - 1);
    return {
      archetype: arch,
      name: `Hueste Rival ${idx + 1}`,
      x: opts.isSiege ? 840 + (idx % 2) * 80 : 770 + (idx % 2) * 75,
      y: 120 + idx * spacing,
    };
  });

  const terrain: BattleConfig['terrain'] = opts.isSiege
    ? [{ id: 'sk_h', type: 'hill', x: 100, y: 200, w: 120, h: 250, elevation: 1, label: 'Terraplén' }]
    : [
        { id: 'sk_f1', type: 'forest', x: 165, y: 75, w: 145, h: 110, label: 'Arboleda Norte' },
        { id: 'sk_f2', type: 'forest', x: 175, y: 455, w: 150, h: 115, label: 'Soto Sur' },
        { id: 'sk_h1', type: 'hill', x: 465, y: 265, w: 145, h: 125, elevation: 1, label: 'Colina Central' },
      ];

  const walls = opts.isSiege
    ? [
        { id: 'sk_wn', kind: 'wall' as const, x: 675, y: 40, w: 34, h: 175, hp: 460, maxHp: 460 },
        { id: 'sk_tn', kind: 'tower' as const, x: 668, y: 215, w: 48, h: 48, hp: 540, maxHp: 540 },
        { id: 'sk_g', kind: 'gate' as const, x: 672, y: 263, w: 40, h: 125, hp: 380, maxHp: 380 },
        { id: 'sk_ts', kind: 'tower' as const, x: 668, y: 388, w: 48, h: 48, hp: 540, maxHp: 540 },
        { id: 'sk_ws', kind: 'wall' as const, x: 675, y: 436, w: 34, h: 175, hp: 460, maxHp: 460 },
      ]
    : undefined;

  return {
    id: `skirmish_${Date.now()}`,
    title: opts.isSiege ? 'Asedio Personalizado en Eurasia' : 'Escaramuza en la Estepa',
    year: 1220,
    location: opts.isSiege ? 'Fortaleza Fronteriza' : 'Llanura Abierta',
    subtitle: 'Encuentro táctico libre',
    historicalBriefing: 'Despliega tus escuadrones según las enseñanzas del Eterno Cielo Azul y domina el terreno.',
    tacticalTip: 'Combina retiradas mangudai con emboscadas ocultas en los bosques y cercos nerge.',
    historicalOutcome: 'Las crónicas registrarán el ingenio de tus maniobras.',
    image: opts.isSiege ? artUrl('siege_zhongdu_samarkand.jpg') : artUrl('battle_steppe_cavalry.jpg'),
    biome: opts.biome,
    weather: opts.weather,
    windAngle: (Math.random() - 0.5) * 1.6,
    windStrength: 0.45,
    isSiege: opts.isSiege,
    playerFaction: 'borjigin',
    enemyFaction: opts.enemyFaction,
    playerCommanderId: 'temujin',
    playerForces,
    enemyForces,
    terrain,
    walls,
  };
}
