import type { KhanLifeStage, KhanVirtue, TheaterId } from '../types/game';

export const THEATER_META: Record<TheaterId, { name: string; ulusName: string; baseOrder: number }> = {
  mongolia: { name: 'Mongolia y Siberia', ulusName: 'Ulus del Hogar (Otchigin)', baseOrder: 1 },
  china_xia: { name: 'Xia y Norte de China', ulusName: 'Ulus de Oriente (Zhongdu)', baseOrder: 2 },
  tarim: { name: 'Tarim y Qara Khitai', ulusName: 'Ulus de Asia Central', baseOrder: 3 },
  khwarazm: { name: 'Corasmia y Khorasan', ulusName: 'Ulus de Transoxiana', baseOrder: 4 },
  west: { name: 'Cáucaso y Estepa Kipchak', ulusName: 'Ulus de Occidente (Kipchak)', baseOrder: 5 },
};

export const KHAN_LIFE_STAGES: KhanLifeStage[] = [
  {
    id: 'fugitive',
    minAge: 14,
    maxAge: 27,
    title: 'Fugitivo del Onon',
    subtitle: 'Juventud y supervivencia (1162–1189)',
    narrative: 'Perseguido por los Tayichi’ud y los Merkits, cada flecha y cada aliado de corazón sincero valen más que el oro.',
    bonusSummary: '+15% velocidad de recuperación de fatiga · -10% costo de Arqueros',
  },
  {
    id: 'unifier',
    minAge: 28,
    maxAge: 43,
    title: 'Unificador de la Estepa',
    subtitle: 'Guerra de meritocracia (1190–1205)',
    narrative: 'Rompes los antiguos linajes para fundir diez mil clanes en el ejército decimal bajo una sola disciplina.',
    bonusSummary: '+10% moral base · +15% eficacia en maniobras Mangudai',
  },
  {
    id: 'sovereign',
    minAge: 44,
    maxAge: 56,
    title: 'Chinggis Khan en Plenitud',
    subtitle: 'Conquista continental (1206–1218)',
    narrative: 'El Gran Kurultai te alza sobre el fieltro blanco. Los imperios amurallados descubren el terror del cielo azul.',
    bonusSummary: '+15% daño de asedio y captura de ingenieros · +5 Suu/estación',
  },
  {
    id: 'old_lion',
    minAge: 57,
    maxAge: 99,
    title: 'El Viejo León bajo el Cielo Eterno',
    subtitle: 'Legado y sucesión (1219–1227+)',
    narrative: 'Tu mirada pesa más que mil espadas; cada decreto y cada Ulus heredado definirá si el imperio sobrevive unido.',
    bonusSummary: '+20% presión en Ultimátums de rendición · +10% autoridad Suu',
  },
];

export function getKhanAge(year: number): number {
  return Math.max(17, year - 1162);
}

export function getKhanLifeStage(year: number): KhanLifeStage {
  const age = getKhanAge(year);
  return KHAN_LIFE_STAGES.find((s) => age >= s.minAge && age <= s.maxAge) ?? KHAN_LIFE_STAGES[3];
}

export const KHAN_BRANCHES = [
  { id: 'bow_wind', title: 'El Arco y el Viento', subtitle: 'Simulación táctica, fatiga y balística' },
  { id: 'blue_book', title: 'El Libro Azul', subtitle: 'Leyes Yassa, Ulus y administración' },
  { id: 'silk_eyes', title: 'Ojos de la Ruta de la Seda', subtitle: 'Niebla de guerra, espías Ortogh y logística' },
  { id: 'tents', title: 'La Tienda Blanca y Negra', subtitle: 'Terror psicológico, clemencia y mando' },
] as const;

export const KHAN_VIRTUES: KhanVirtue[] = [
  // Branch 1: El Arco y el Viento
  {
    id: 'bw_1',
    branch: 'bow_wind',
    tier: 1,
    title: 'Aljaba de Doble Estuche',
    mongolTerm: 'Qorumsag',
    description: 'Cada jinete porta reservas adicionales de flechas perforantes y de hueso silbante.',
    effectSummary: '+4 flechas/salva en todas tus unidades a distancia',
    costPoints: 1,
  },
  {
    id: 'bw_2',
    branch: 'bow_wind',
    tier: 2,
    title: 'Lectura del Viento Estepario',
    mongolTerm: 'Salkhi Bilig',
    description: 'Ajusta el ángulo de tiro ante ráfagas contrarias para preservar alcance y penetración.',
    effectSummary: 'Reduce un 45% la penalización de viento en contra',
    requiresId: 'bw_1',
    costPoints: 1,
  },
  {
    id: 'bw_3',
    branch: 'bow_wind',
    tier: 3,
    title: 'Dos Caballos de Cambio',
    mongolTerm: 'Qoyar Morid',
    description: 'Alternar monturas durante las pausas preserva el aliento de la hueste.',
    effectSummary: '-25% acumulación de fatiga en marchas y cargas',
    requiresId: 'bw_2',
    costPoints: 1,
  },
  {
    id: 'bw_4',
    branch: 'bow_wind',
    tier: 4,
    title: 'Silencio del Bosque Oscuro',
    mongolTerm: 'Nerge Bilig',
    description: 'La disciplina de espera convierte cualquier emboscada en un derrumbe moral inmediato.',
    effectSummary: '+15 daño moral en emboscadas y +20% eficacia de cerco Nerge',
    requiresId: 'bw_3',
    costPoints: 2,
  },

  // Branch 2: El Libro Azul
  {
    id: 'bb_1',
    branch: 'blue_book',
    tier: 1,
    title: 'Oído para los Sabios',
    mongolTerm: 'Bilig Üges',
    description: 'Escuchas a escribas uigures, tanguts y kitán antes de ordenar un saqueo.',
    effectSummary: '-18% costo en Suu y plata de decretos Yassa',
    costPoints: 1,
  },
  {
    id: 'bb_2',
    branch: 'blue_book',
    tier: 2,
    title: 'Paz entre los Cuatro Hijos',
    mongolTerm: 'Altan Concord',
    description: 'Tu palabra modera los celos dinásticos en el reparto de los Ulus.',
    effectSummary: '-35% fricción dinástica generada por estación',
    requiresId: 'bb_1',
    costPoints: 1,
  },
  {
    id: 'bb_3',
    branch: 'blue_book',
    tier: 3,
    title: 'Censo de Plata y Grano',
    mongolTerm: 'Darughachi Bilig',
    description: 'Ordena las caravanas fiscales en cada metrópoli sometida.',
    effectSummary: '+15% plata y +10% suministros en todas tus regiones',
    requiresId: 'bb_2',
    costPoints: 1,
  },
  {
    id: 'bb_4',
    branch: 'blue_book',
    tier: 4,
    title: 'Leyes Grabadas en Bronce',
    mongolTerm: 'Mönkh Zasag',
    description: 'La autoridad del Yassa aplaca rebeliones urbanas antes de que estallen.',
    effectSummary: '-4 agitación adicional por estación en todo el imperio',
    requiresId: 'bb_3',
    costPoints: 2,
  },

  // Branch 3: Ojos de la Ruta de la Seda
  {
    id: 'se_1',
    branch: 'silk_eyes',
    tier: 1,
    title: 'Exploradores del Horizonte',
    mongolTerm: 'Alginchi',
    description: 'Patrullas ligeras vigilan pasos y ríos más allá de la frontera.',
    effectSummary: 'Las estaciones Yam revelan también sus regiones adyacentes a 2 saltos',
    costPoints: 1,
  },
  {
    id: 'se_2',
    branch: 'silk_eyes',
    tier: 2,
    title: 'Bolsa de Oro del Ortogh',
    mongolTerm: 'Taghchar Spy',
    description: 'Cada mercader caravana lleva mensajes cifrados sobre guarniciones y traidores.',
    effectSummary: '-30% costo de espionaje, soborno y sabotaje',
    requiresId: 'se_1',
    costPoints: 1,
  },
  {
    id: 'se_3',
    branch: 'silk_eyes',
    tier: 3,
    title: 'Pozos del Desierto',
    mongolTerm: 'Kyzylkum Guías',
    description: 'Reduce drásticamente la penalización logística en tierras lejanas.',
    effectSummary: 'Anula la mitad del sobre-consumo fuera de Mongolia',
    requiresId: 'se_2',
    costPoints: 1,
  },
  {
    id: 'se_4',
    branch: 'silk_eyes',
    tier: 4,
    title: 'Red de Sombras Imperial',
    mongolTerm: 'Tamma Intelligence',
    description: 'Tus sabotajes resquebrajan murallas enteras desde dentro antes del asedio.',
    effectSummary: 'El sabotaje reduce las murallas al 50% de HP y -20 moral defensora',
    requiresId: 'se_3',
    costPoints: 2,
  },

  // Branch 4: La Tienda Blanca y Negra
  {
    id: 'tn_1',
    branch: 'tents',
    tier: 1,
    title: 'Sombra del Estandarte',
    mongolTerm: 'Qara Tug',
    description: 'El nombre de Temüjin precede a sus vanguardias.',
    effectSummary: '+15 de bonificación en Ultimátums de rendición por Terror',
    costPoints: 1,
  },
  {
    id: 'tn_2',
    branch: 'tents',
    tier: 2,
    title: 'Respeto a los Artesanos',
    mongolTerm: 'Urchin Grace',
    description: 'Incluso en el saqueo proteges a ingenieros, armeros y eruditos.',
    effectSummary: '+12 ingenieros extra en cada conquista con Tienda Roja o Blanca',
    requiresId: 'tn_1',
    costPoints: 1,
  },
  {
    id: 'tn_3',
    branch: 'tents',
    tier: 3,
    title: 'Juramento de Baljuna',
    mongolTerm: 'Ünen Anda',
    description: 'La memoria de la adversidad blinda la lealtad de todos tus Noyans.',
    effectSummary: '+12 moral base de batalla y +10 lealtad a generales',
    requiresId: 'tn_2',
    costPoints: 1,
  },
  {
    id: 'tn_4',
    branch: 'tents',
    tier: 4,
    title: 'Mandato de los Nueve Estandartes',
    mongolTerm: 'Yesön Tug',
    description: 'Ciudades enteras dudan en cerrar sus puertas ante tu sombra.',
    effectSummary: '+25 en Ultimátums de rendición y +8 Suu por estación',
    requiresId: 'tn_3',
    costPoints: 2,
  },
];
