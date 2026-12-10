import type { VercelRequest, VercelResponse } from "@vercel/node"
import { GoogleGenAI, Type } from "@google/genai"

const DIAS_SEMANA = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
] as const

interface PacientePayload {
  nome?: string
  idade?: number | null
  sexo?: string
  pesoAtual?: string | number | null
  alturaCm?: string | number | null
  objetivos?: string[]
  objetivoTexto?: string
  nivelAtividade?: string
  patologias?: string[]
  restricoesAlimentares?: string[]
  alergias?: string[]
  medicamentos?: string
  suplementos?: string
  refeicoesPorDia?: string | number | null
  horarioAcorda?: string
  horarioDorme?: string
  litrosAgua?: string | number | null
  atividadeFisica?: boolean | null
  atividadeFisicaDescricao?: string
  observacoes?: string
}

function formatList(items?: string[]): string {
  if (!Array.isArray(items) || items.length === 0) return "Nenhuma informada"
  return items.join(", ")
}

function buildDadosPacienteText(p: PacientePayload): string {
  const linhas = [
    `- Nome: ${p.nome || "Paciente"}`,
    `- Idade: ${p.idade != null ? `${p.idade} anos` : "Não informada"}`,
    `- Sexo: ${p.sexo || "Não informado"}`,
    `- Peso atual: ${p.pesoAtual ? `${p.pesoAtual} kg` : "Não informado"}`,
    `- Altura: ${p.alturaCm ? `${p.alturaCm} cm` : "Não informada"}`,
    `- Objetivos: ${formatList(p.objetivos)}${p.objetivoTexto ? ` (${p.objetivoTexto})` : ""}`,
    `- Nível de atividade: ${p.nivelAtividade || "Não informado"}`,
    `- Patologias: ${formatList(p.patologias)}`,
    `- Restrições alimentares: ${formatList(p.restricoesAlimentares)}`,
    `- Alergias: ${formatList(p.alergias)}`,
    `- Medicamentos em uso: ${p.medicamentos || "Nenhum informado"}`,
    `- Suplementos em uso: ${p.suplementos || "Nenhum informado"}`,
    `- Refeições por dia: ${p.refeicoesPorDia || "Não informado"}`,
    `- Horário que acorda: ${p.horarioAcorda || "Não informado"}`,
    `- Horário que dorme: ${p.horarioDorme || "Não informado"}`,
    `- Ingestão de água: ${p.litrosAgua ? `${p.litrosAgua} L/dia` : "Não informada"}`,
    `- Pratica atividade física: ${
      p.atividadeFisica === true
        ? `Sim (${p.atividadeFisicaDescricao || "descrição não informada"})`
        : p.atividadeFisica === false
        ? "Não"
        : "Não informado"
    }`,
    `- Observações clínicas: ${p.observacoes || "Nenhuma"}`,
  ]

  return linhas.join("\n")
}

function buildPrompt(dadosPaciente: string): string {
  return `Você é um nutricionista clínico profissional especialista na culinária e rotina brasileira.
Gere um plano alimentar semanal completo (todos os 7 dias: Segunda-feira a Domingo), saudável e diversificado com base nos dados do paciente fornecidos abaixo.

Dados do Paciente (Metas, Alergias, Restrições, Patologias e Rotina):
${dadosPaciente}

# Regras Críticas de Execução:
- Você deve responder APENAS e estritamente o objeto JSON solicitado.
- Não inclua blocos de código markdown (como \`\`\`json ... \`\`\`), explicações, introduções ou textos complementares.
- O array "plano_semanal" DEVE conter exatamente os 7 dias da semana: "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado" e "Domingo".
- Adapte o cardápio rigorosamente a quaisquer alergias, patologias ou restrições descritas nos dados.
- Utilize alimentos comuns, acessíveis e culturalmente aceitos no Brasil.
- Evite repetições monótonas de alimentos nos dias seguidos.

O formato do JSON retornado deve seguir exatamente esta estrutura:
{
  "plano_semanal": [
    {
      "dia": "Segunda-feira",
      "refeicoes": {
        "cafe_da_manha": ["Opção 1", "Opção 2", "Opção 3", "Opção 4", "Opção 5"],
        "lanche_manha": ["Opção 1", "Opção 2", "Opção 3", "Opção 4", "Opção 5"],
        "almoco": ["Opção 1", "Opção 2", "Opção 3", "Opção 4", "Opção 5"],
        "lanche_tarde": ["Opção 1", "Opção 2", "Opção 3", "Opção 4", "Opção 5"],
        "jantar": ["Opção 1", "Opção 2", "Opção 3", "Opção 4", "Opção 5"]
      }
    }
  ]
}`
}

const mealOptionsSchema = {
  type: Type.ARRAY,
  items: { type: Type.STRING },
}

const planoSchema = {
  type: Type.OBJECT,
  properties: {
    plano_semanal: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dia: { type: Type.STRING },
          refeicoes: {
            type: Type.OBJECT,
            properties: {
              cafe_da_manha: mealOptionsSchema,
              lanche_manha: mealOptionsSchema,
              almoco: mealOptionsSchema,
              lanche_tarde: mealOptionsSchema,
              jantar: mealOptionsSchema,
            },
            required: [
              "cafe_da_manha",
              "lanche_manha",
              "almoco",
              "lanche_tarde",
              "jantar",
            ],
          },
        },
        required: ["dia", "refeicoes"],
      },
    },
  },
  required: ["plano_semanal"],
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    return res.status(405).json({ error: "Método não permitido. Use POST." })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res.status(500).json({
      error:
        "Chave GEMINI_API_KEY não configurada no servidor. Configure a variável de ambiente.",
    })
  }

  let body: { paciente?: PacientePayload } = {}
  try {
    body =
      typeof req.body === "string"
        ? (JSON.parse(req.body) as { paciente?: PacientePayload })
        : ((req.body ?? {}) as { paciente?: PacientePayload })
  } catch {
    return res.status(400).json({ error: "Corpo da requisição JSON inválido." })
  }

  const paciente = body.paciente
  if (!paciente || !paciente.nome) {
    return res.status(400).json({
      error: "Dados do paciente são obrigatórios para gerar o plano alimentar.",
    })
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    const dadosTexto = buildDadosPacienteText(paciente)
    const prompt = buildPrompt(dadosTexto)

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: planoSchema,
        temperature: 0.7,
      },
    })

    const rawText = response.text?.trim()
    if (!rawText) {
      return res.status(502).json({
        error: "A IA retornou uma resposta vazia. Tente novamente.",
      })
    }

    let parsed: { plano_semanal?: unknown }
    try {
      parsed = JSON.parse(rawText) as { plano_semanal?: unknown }
    } catch {
      return res.status(502).json({
        error: "Não foi possível interpretar o JSON retornado pela IA.",
      })
    }

    if (
      !parsed ||
      !Array.isArray(parsed.plano_semanal) ||
      parsed.plano_semanal.length < DIAS_SEMANA.length
    ) {
      return res.status(502).json({
        error: "A IA retornou um plano semanal incompleto.",
      })
    }

    return res.status(200).json(parsed)
  } catch (err: unknown) {
    console.error("Erro na função /api/gerar-plano:", err)
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Erro interno ao gerar plano alimentar com IA."
    return res.status(500).json({ error: message })
  }
}
