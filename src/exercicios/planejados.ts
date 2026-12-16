// Exercícios da próxima leva (etapa 4), cadastrados só com o que as regras precisam.
// Ficam marcados como "sem animação": entram nos testes das regras, mas não aparecem
// para o usuário até terem animação e instruções.
import type { ExercicioBase } from '../boneco/tipos'

export const PLANEJADOS: ExercicioBase[] = [
  {
    id: 'agachamento-livre', nome: 'Agachamento sem peso', modalidade: 'calistenia', grupo: 'inferior', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['quadriceps', 'gluteos'], musculosSecundarios: ['posterior-coxa', 'core'],
    medida: 'repeticoes', alternativas: ['afundo'], semAnimacao: true,
  },
  {
    id: 'elevacao-quadril', nome: 'Elevação de quadril', modalidade: 'calistenia', grupo: 'inferior', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['gluteos', 'posterior-coxa'], musculosSecundarios: ['core', 'lombar'],
    medida: 'repeticoes', alternativas: ['terra-romeno-halteres'], semAnimacao: true,
  },
  {
    id: 'terra-romeno-halteres', nome: 'Levantamento terra romeno com halteres', modalidade: 'musculacao', grupo: 'inferior',
    nivel: 'intermediario', equipamento: ['halteres'], musculosPrincipais: ['posterior-coxa', 'gluteos'],
    musculosSecundarios: ['lombar', 'antebraco'], medida: 'repeticoes', alternativas: ['elevacao-quadril'], semAnimacao: true,
  },
  {
    id: 'remada-unilateral-halter', nome: 'Remada unilateral com halter', modalidade: 'musculacao', grupo: 'puxar',
    nivel: 'iniciante', equipamento: ['halteres'], musculosPrincipais: ['dorsais'], musculosSecundarios: ['biceps', 'trapezio'],
    medida: 'repeticoes', alternativas: ['remada-curvada', 'puxada-polia'], unilateral: true, semAnimacao: true,
  },
  {
    id: 'puxada-polia', nome: 'Puxada na polia', modalidade: 'musculacao', grupo: 'puxar', nivel: 'iniciante',
    equipamento: ['polia'], musculosPrincipais: ['dorsais'], musculosSecundarios: ['biceps', 'ombros'],
    medida: 'repeticoes', alternativas: ['remada-unilateral-halter'], semAnimacao: true,
  },
  {
    id: 'flexao-parede', nome: 'Flexão na parede', modalidade: 'calistenia', grupo: 'empurrar', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['peitoral', 'triceps'], musculosSecundarios: ['ombros', 'core'],
    medida: 'repeticoes', alternativas: ['flexao-joelhos'], progressao: { familia: 'flexao', ordem: 1 }, semAnimacao: true,
  },
  {
    id: 'flexao-joelhos', nome: 'Flexão com joelhos apoiados', modalidade: 'calistenia', grupo: 'empurrar', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['peitoral', 'triceps'], musculosSecundarios: ['ombros', 'core'],
    medida: 'repeticoes', alternativas: ['flexao-parede', 'flexao'], progressao: { familia: 'flexao', ordem: 2 }, semAnimacao: true,
  },
  {
    id: 'abdominal-curto', nome: 'Abdominal curto', modalidade: 'calistenia', grupo: 'core', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['core'], musculosSecundarios: [],
    medida: 'repeticoes', alternativas: ['prancha'], semAnimacao: true,
  },
  {
    id: 'marcha-joelhos-altos', nome: 'Marcha no lugar com joelhos altos', modalidade: 'cardio', grupo: 'cardio', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['quadriceps', 'core'], musculosSecundarios: ['panturrilha'],
    medida: 'repeticoes', alternativas: ['polichinelo-sem-salto'], impacto: 'baixo', semAnimacao: true,
  },
  {
    id: 'polichinelo-sem-salto', nome: 'Polichinelo sem salto', modalidade: 'cardio', grupo: 'cardio', nivel: 'iniciante',
    equipamento: [], musculosPrincipais: ['ombros', 'panturrilha'], musculosSecundarios: ['gluteos', 'core'],
    medida: 'repeticoes', alternativas: ['polichinelo', 'marcha-joelhos-altos'], impacto: 'baixo', semAnimacao: true,
  },
]
