import type { Achievement } from '../types/game';

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_blood', title: 'Sombra del Onon', description: 'Gana tu primera batalla táctica en tiempo real.', category: 'campana', icon: 'swords' },
  { id: 'chapter_1', title: 'Señor de Burkhan Khaldun', description: 'Completa el Capítulo I: Sangre en el Onon.', category: 'campana', icon: 'mountain' },
  { id: 'kurultai_1206', title: 'Gran Khan de Fieltro', description: 'Proclama el Imperio en el Gran Kurultai de 1206.', category: 'campana', icon: 'crown' },
  { id: 'zhongdu_fallen', title: 'El Colapso del Dragón Jin', description: 'Conquista la metrópoli de Zhongdu (Pekín).', category: 'campana', icon: 'castle' },
  { id: 'samarkand_fallen', title: 'Perla de Transoxiana', description: 'Captura Samarcanda en campaña o batalla histórica.', category: 'campana', icon: 'gem' },
  { id: 'kalka_master', title: 'Perros de Guerra', description: 'Vence en la Batalla del Río Kalka (1223).', category: 'historia', icon: 'shield' },
  { id: 'campaign_victory', title: 'Mandato del Eterno Cielo Azul', description: 'Completa los 6 capítulos históricos (1162–1227).', category: 'campana', icon: 'sun' },
  { id: 'mangudai_master', title: 'Falsa Huida Perfecta', description: 'Atrae al menos 2 escuadrones enemigos con retirada mangudai.', category: 'tactica', icon: 'wind' },
  { id: 'nerge_master', title: 'Cacería Imperial', description: 'Ejecuta un cerco Nerge que atrape fuerzas enemigas.', category: 'tactica', icon: 'target' },
  { id: 'breach_master', title: 'Quebrador de Murallas', description: 'Abre una brecha en una muralla o puerta con trabuquetes.', category: 'tactica', icon: 'flame' },
  { id: 'parthian_rain', title: 'Tormenta de Flechas', description: 'Dispara más de 250 flechas en una misma batalla.', category: 'tactica', icon: 'zap' },
  { id: 'yassa_giver', title: 'Legislador del Libro Azul', description: 'Promulga 4 o más decretos del Gran Yassa o innovaciones.', category: 'imperio', icon: 'scroll' },
  { id: 'yam_network', title: 'Más Rápido que el Viento', description: 'Construye al menos 4 Estaciones Yam en Eurasia.', category: 'imperio', icon: 'route' },
  { id: 'silk_monopoly', title: 'Tesoro del Ortogh', description: 'Acumula más de 1.500 monedas de plata en el tesoro.', category: 'imperio', icon: 'coins' },
  { id: 'horse_lord', title: 'Océano de Remudas', description: 'Supera los 4.000 caballos disponibles.', category: 'imperio', icon: 'compass' },
  { id: 'terror_doctrine', title: 'La Tienda Negra', description: 'Alcanza un índice de Terror Estratégico ≥ 75.', category: 'imperio', icon: 'skull' },
  { id: 'clemency_doctrine', title: 'La Tienda Blanca', description: 'Mantén una doctrina de Clemencia (Terror ≤ 20).', category: 'imperio', icon: 'feather' },
  { id: 'recruited_legends', title: 'Los Cuatro Perros', description: 'Reúne en el Kurultai a Subotai, Jebe, Muqali y Börte.', category: 'historia', icon: 'users' },
  { id: 'heir_named', title: 'Las Flechas Atadas', description: 'Designa un heredero oficial en el Kurultai.', category: 'historia', icon: 'award' },
  { id: 'codex_reader', title: 'Escriba Uigur', description: 'Consulta el Códice Histórico Kökö Debter.', category: 'historia', icon: 'book' },
];
