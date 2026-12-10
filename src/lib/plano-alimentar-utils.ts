export const DIAS_SEMANA = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
] as const

export type DiaSemana = (typeof DIAS_SEMANA)[number]

export type RefeicaoKey =
  | "cafe_da_manha"
  | "lanche_manha"
  | "almoco"
  | "lanche_tarde"
  | "jantar"

export const REFEICOES_CONFIG: { key: RefeicaoKey; label: string }[] = [
  { key: "cafe_da_manha", label: "Café da Manhã" },
  { key: "lanche_manha", label: "Lanche da Manhã" },
  { key: "almoco", label: "Almoço" },
  { key: "lanche_tarde", label: "Lanche da Tarde" },
  { key: "jantar", label: "Jantar" },
]

export const OPCOES_POR_REFEICAO = 5

export type RefeicoesDia = Record<RefeicaoKey, string[]>

export interface DiaPlanoAlimentar {
  dia: string
  refeicoes: RefeicoesDia
}

export interface PlanoAlimentarConteudo {
  plano_semanal: DiaPlanoAlimentar[]
}

export interface PlanoAlimentarRecord {
  id: string
  paciente_id: string
  conteudo: unknown
  created_at: string
}

export interface PacienteDadosParaPlano {
  id: string
  nome: string
  idade?: number | null
  sexo?: string
  pesoAtual?: string
  alturaCm?: string
  objetivos?: string[]
  objetivoTexto?: string
  nivelAtividade?: string
  patologias?: string[]
  restricoesAlimentares?: string[]
  alergias?: string[]
  medicamentos?: string
  suplementos?: string
  refeicoesPorDia?: string
  horarioAcorda?: string
  horarioDorme?: string
  litrosAgua?: string
  atividadeFisica?: boolean | null
  atividadeFisicaDescricao?: string
  observacoes?: string
}

function normalizeOpcoes(rawOpcoes: unknown): string[] {
  const arr = Array.isArray(rawOpcoes)
    ? rawOpcoes.map((item) => (typeof item === "string" ? item : String(item ?? "")))
    : []

  const result = arr.slice(0, OPCOES_POR_REFEICAO)
  while (result.length < OPCOES_POR_REFEICAO) {
    result.push("")
  }
  return result
}

export function createEmptyPlanoAlimentar(): PlanoAlimentarConteudo {
  return {
    plano_semanal: DIAS_SEMANA.map((dia) => ({
      dia,
      refeicoes: {
        cafe_da_manha: Array(OPCOES_POR_REFEICAO).fill(""),
        lanche_manha: Array(OPCOES_POR_REFEICAO).fill(""),
        almoco: Array(OPCOES_POR_REFEICAO).fill(""),
        lanche_tarde: Array(OPCOES_POR_REFEICAO).fill(""),
        jantar: Array(OPCOES_POR_REFEICAO).fill(""),
      },
    })),
  }
}

/**
 * Valida e normaliza o conteúdo de um plano alimentar (aceita string JSON ou objeto).
 * Retorna null caso não siga a estrutura esperada de plano semanal.
 */
export function normalizePlanoAlimentar(raw: unknown): PlanoAlimentarConteudo | null {
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== "object") return null

    const candidate = parsed as { plano_semanal?: unknown }
    if (!Array.isArray(candidate.plano_semanal) || candidate.plano_semanal.length === 0) {
      return null
    }

    const rawList: unknown[] = candidate.plano_semanal
    const byDay = new Map<string, Record<string, unknown>>()
    for (const item of rawList) {
      if (item && typeof item === "object") {
        const dayObj = item as { dia?: unknown; refeicoes?: unknown }
        if (typeof dayObj.dia === "string" && dayObj.refeicoes && typeof dayObj.refeicoes === "object") {
          byDay.set(dayObj.dia.trim().toLowerCase(), dayObj.refeicoes as Record<string, unknown>)
        }
      }
    }

    if (byDay.size === 0) return null

    const plano_semanal: DiaPlanoAlimentar[] = DIAS_SEMANA.map((dia, index) => {
      const fallbackItem = rawList[index] as
        | { refeicoes?: Record<string, unknown> }
        | undefined
      const matched = byDay.get(dia.toLowerCase()) ?? fallbackItem?.refeicoes

      return {
        dia,
        refeicoes: {
          cafe_da_manha: normalizeOpcoes(matched?.cafe_da_manha),
          lanche_manha: normalizeOpcoes(matched?.lanche_manha),
          almoco: normalizeOpcoes(matched?.almoco),
          lanche_tarde: normalizeOpcoes(matched?.lanche_tarde),
          jantar: normalizeOpcoes(matched?.jantar),
        },
      }
    })

    return { plano_semanal }
  } catch {
    return null
  }
}
