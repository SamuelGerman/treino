// Biblioteca de exercícios: ids e nomes iguais aos de CAT_EXERCICIOS na planilha.
// [id, nome, grupo, secundários, equipamento, reps, RIR, incremento, descanso, padrão de movimento]
const L = [
  ['EX001', 'Agachamento Livre', 'Quadríceps', 'Glúteos, eretores', 'Barra', 4, 6, 2, 2, 5, 180, 'agachar'],
  ['EX002', 'Leg Press 45°', 'Quadríceps', 'Glúteos', 'Máquina', 8, 12, 1, 2, 10, 120, 'press-perna'],
  ['EX003', 'Levantamento Terra Romeno RdL', 'Posteriores', 'Glúteos, eretores', 'Barra', 6, 10, 2, 2, 5, 150, 'dobradica'],
  ['EX004', 'Mesa Flexora', 'Posteriores', 'Panturrilhas', 'Máquina', 10, 15, 1, 2, 5, 90, 'flexao-joelho'],
  ['EX005', 'Panturrilha Em Pé', 'Panturrilhas', '', 'Máquina', 10, 15, 1, 2, 5, 60, 'panturrilha'],
  ['EX006', 'Abdominal Máquina', 'Abdômen', '', 'Máquina', 10, 15, 1, 2, 5, 60, 'abdomen'],
  ['EX007', 'Supino Reto Halter', 'Peito', 'Tríceps, deltoide anterior', 'Halteres', 4, 6, 2, 2, 2, 150, 'supino'],
  ['EX008', 'Remada com Apoio Peitoral', 'Costas', 'Bíceps, deltoide posterior', 'Máquina', 6, 10, 2, 2, 5, 120, 'remada'],
  ['EX009', 'Supino Inclinado Halter', 'Peito', 'Deltoide anterior, tríceps', 'Halteres', 6, 10, 1, 2, 2, 120, 'supino'],
  ['EX010', 'Puxada Alta Neutra', 'Costas', 'Bíceps', 'Polia', 6, 10, 1, 2, 5, 120, 'puxada'],
  ['EX011', 'Elevação Lateral Polia', 'Deltoides', 'Trapézio', 'Polia', 12, 20, 1, 2, 1, 60, 'lateral'],
  ['EX012', 'Voador Invertido', 'Deltoides', 'Trapézio, romboides', 'Máquina', 12, 15, 1, 2, 2.5, 60, 'lateral'],
  ['EX013', 'Tríceps Corda', 'Tríceps', '', 'Polia', 10, 15, 1, 2, 2.5, 60, 'triceps'],
  ['EX014', 'Rosca Direta Polia', 'Bíceps', 'Antebraço', 'Polia', 10, 15, 1, 2, 2.5, 60, 'rosca'],
  ['EX015', 'Elevação Pélvica', 'Glúteos', 'Posteriores', 'Barra', 6, 10, 2, 2, 10, 120, 'quadril'],
  ['EX016', 'Leg Press 45° Unilateral', 'Quadríceps', 'Glúteos', 'Máquina', 8, 12, 1, 2, 5, 120, 'press-perna'],
  ['EX017', 'Cadeira Extensora', 'Quadríceps', '', 'Máquina', 10, 15, 1, 2, 5, 90, 'extensao-joelho'],
  ['EX018', 'Panturrilha Sentada', 'Panturrilhas', '', 'Máquina', 10, 15, 1, 2, 5, 60, 'panturrilha'],
  ['EX019', 'Supino Máquina', 'Peito', 'Tríceps, deltoide anterior', 'Máquina', 8, 12, 1, 2, 5, 120, 'supino'],
  ['EX020', 'Barra Fixa Neutra', 'Costas', 'Bíceps', 'Peso corporal', 6, 10, 1, 2, 1, 120, 'puxada'],
  ['EX021', 'Remada Baixa Na Polia', 'Costas', 'Bíceps', 'Polia', 8, 12, 1, 2, 5, 90, 'remada'],
  ['EX022', 'Crucifixo Polia', 'Peito', 'Deltoide anterior', 'Polia', 10, 15, 1, 2, 2.5, 60, 'crucifixo'],
  ['EX023', 'Tríceps Francês Polia', 'Tríceps', '', 'Polia', 10, 15, 1, 2, 2.5, 60, 'triceps'],
  ['EX024', 'Rosca Scott', 'Bíceps', 'Antebraço', 'Máquina', 8, 12, 1, 2, 2.5, 60, 'rosca'],
  ['EX025', 'Agachamento Búlgaro', 'Quadríceps', 'Glúteos', 'Halteres', 8, 12, 1, 2, 2, 120, 'agachar'],
  ['EX026', 'Stiff com Halteres', 'Posteriores', 'Glúteos, eretores', 'Halteres', 8, 12, 2, 2, 2, 120, 'dobradica'],
  ['EX027', 'Desenvolvimento com Halteres', 'Deltoides', 'Tríceps', 'Halteres', 6, 10, 1, 2, 2, 120, 'desenvolver'],
  ['EX028', 'Rosca Martelo', 'Bíceps', 'Braquial, antebraço', 'Halteres', 8, 12, 1, 2, 2, 60, 'rosca'],
  ['EX029', 'Remada Curvada', 'Costas', 'Bíceps, eretores', 'Barra', 6, 10, 2, 2, 5, 120, 'remada'],
  ['EX030', 'Hip Thrust', 'Glúteos', 'Posteriores', 'Barra', 8, 12, 1, 2, 10, 120, 'quadril'],
];
const COMO = {
  agachar: 'Desça controlando, com o pé inteiro apoiado e os joelhos na direção dos pés. Suba sem perder a posição do tronco.',
  'press-perna': 'Mantenha lombar e quadril no encosto. Desça até onde o quadril não enrola e empurre sem travar os joelhos.',
  dobradica: 'Leve o quadril para trás com a coluna neutra e a carga perto das pernas. Suba estendendo o quadril.',
  'flexao-joelho': 'Quadril firme no apoio. Flexione até o fim e volte devagar.',
  'extensao-joelho': 'Costas no encosto. Estenda até o fim, segure um instante e desça devagar.',
  panturrilha: 'Desça até alongar, pause e suba o máximo possível sem impulso.',
  abdomen: 'Aproxime as costelas do quadril, sem puxar com os braços. Volte controlando.',
  supino: 'Escápulas para trás e pés firmes. Desça controlando até a altura do peito e empurre sem perder o apoio.',
  crucifixo: 'Cotovelos levemente flexionados e fixos. Abra até alongar o peito e feche sem bater as mãos.',
  remada: 'Puxe levando os cotovelos para trás, sem balançar o tronco. Volte até alongar as costas.',
  puxada: 'Inicie baixando os ombros e leve os cotovelos ao lado do corpo. Suba controlando até estender.',
  lateral: 'Movimento amplo, sem impulso e sem encolher os ombros. Volte devagar.',
  desenvolver: 'Abdômen firme e punhos sobre os cotovelos. Empurre para cima sem arquear a lombar.',
  triceps: 'Cotovelos parados. Estenda até o fim e volte sem deixar os ombros avançarem.',
  rosca: 'Cotovelos parados ao lado do corpo. Suba sem impulso e desça até quase estender.',
  quadril: 'Apoie as escápulas, queixo baixo. Estenda o quadril sem hiperestender a lombar e pause no topo.',
};
export const EXERCICIOS = L.map(([id, nome, grupo, sec, equip, repsMin, repsMax, rirMin, rirMax, incr, descanso, padrao]) => ({ id, nome, grupo, sec, equip, repsMin, repsMax, rirMin, rirMax, incr, descanso, padrao, como: COMO[padrao] }));
const chave = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const infoEx = (id, nome) => EXERCICIOS.find(e => e.id === id) || EXERCICIOS.find(e => chave(e.nome) === chave(nome));
export const GRUPOS = [...new Set(EXERCICIOS.map(e => e.grupo))];
// Mesmo padrão de movimento primeiro, depois o mesmo grupo
export const substitutos = e => e ? EXERCICIOS.filter(x => x.id !== e.id && x.grupo === e.grupo).sort((a, b) => (b.padrao === e.padrao) - (a.padrao === e.padrao)) : [];
