import { useEffect, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  PenLine,
  RefreshCw,
  Save,
  Sparkles,
  Utensils,
  X,
} from "lucide-react"
import { neonClient } from "@/lib/neon"
import { formatBrDate } from "@/lib/paciente-utils"
import {
  DIAS_SEMANA,
  REFEICOES_CONFIG,
  createEmptyPlanoAlimentar,
  normalizePlanoAlimentar,
  type DiaSemana,
  type PacienteDadosParaPlano,
  type PlanoAlimentarConteudo,
  type PlanoAlimentarRecord,
  type RefeicaoKey,
} from "@/lib/plano-alimentar-utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { cn } from "@/lib/utils"

interface PlanosAlimentaresSectionProps {
  planos: PlanoAlimentarRecord[]
  paciente: PacienteDadosParaPlano
  pesoAtual?: string
  onPlanoSaved: () => void | Promise<void>
}

const LOADING_MESSAGES = [
  "Analisando perfil do paciente...",
  "Verificando restrições, alergias e metas...",
  "IA montando cardápio semanal...",
  "Organizando refeições de segunda a domingo...",
]

function SavedPlanoViewer({ conteudo }: { conteudo: unknown }) {
  const normalized = normalizePlanoAlimentar(conteudo)
  const [activeDia, setActiveDia] = useState<DiaSemana>("Segunda-feira")

  if (!normalized) {
    return (
      <div className="mt-2 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700 overflow-x-auto">
        <pre className="whitespace-pre-wrap font-sans">
          {typeof conteudo === "string"
            ? conteudo
            : JSON.stringify(conteudo, null, 2)}
        </pre>
      </div>
    )
  }

  const currentDay =
    normalized.plano_semanal.find((d) => d.dia === activeDia) ||
    normalized.plano_semanal[0]

  return (
    <div className="mt-3 rounded-xl border border-[#6c873f]/20 bg-stone-50/70 p-3 sm:p-4 space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {DIAS_SEMANA.map((dia) => {
          const isActive = currentDay.dia === dia
          return (
            <button
              key={dia}
              type="button"
              onClick={() => setActiveDia(dia)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                isActive
                  ? "bg-[#6c873f] text-white shadow-xs"
                  : "bg-white text-stone-600 border border-stone-200 hover:border-[#6c873f]/40 hover:text-[#6c873f]"
              )}
            >
              {dia.replace("-feira", "")}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {REFEICOES_CONFIG.map((refeicao) => {
          const opcoes = currentDay.refeicoes[refeicao.key].filter((item) =>
            item.trim()
          )
          return (
            <div
              key={refeicao.key}
              className="rounded-xl border border-stone-200 bg-white p-3 space-y-2"
            >
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#4d622b] flex items-center gap-1.5">
                <Utensils className="h-3.5 w-3.5 text-[#6c873f]" />
                {refeicao.label}
              </h4>
              {opcoes.length === 0 ? (
                <p className="text-xs text-stone-400 italic">
                  Nenhuma opção registrada
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-stone-700">
                  {opcoes.map((opcao, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#6c873f]/15 text-[10px] font-bold text-[#4d622b]">
                        {idx + 1}
                      </span>
                      <span>{opcao}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function PlanosAlimentaresSection({
  planos,
  paciente,
  pesoAtual,
  onPlanoSaved,
}: PlanosAlimentaresSectionProps) {
  const [selectedPlano, setSelectedPlano] =
    useState<PlanoAlimentarRecord | null>(null)

  const [generating, setGenerating] = useState(false)
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0)
  const [aiError, setAiError] = useState<string | null>(null)

  const [editingPlano, setEditingPlano] =
    useState<PlanoAlimentarConteudo | null>(null)
  const [editingDia, setEditingDia] = useState<DiaSemana>("Segunda-feira")
  const [isManualMode, setIsManualMode] = useState(false)

  const [savingPlano, setSavingPlano] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!generating) {
      setLoadingMsgIdx(0)
      return
    }
    const interval = setInterval(() => {
      setLoadingMsgIdx((prev) => (prev + 1) % LOADING_MESSAGES.length)
    }, 2400)
    return () => clearInterval(interval)
  }, [generating])

  const handleGerarPlanoIA = async () => {
    setAiError(null)
    setSaveError(null)
    setSaveSuccess(null)
    setGenerating(true)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 60000)

    try {
      const response = await fetch("/api/gerar-plano", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          paciente: {
            ...paciente,
            pesoAtual: pesoAtual || paciente.pesoAtual,
          },
        }),
      })

      let data: unknown = null
      try {
        data = await response.json()
      } catch {
        throw new Error("Resposta inválida do servidor.")
      }

      if (!response.ok) {
        const errMsg =
          data && typeof data === "object" && "error" in data
            ? String((data as { error?: unknown }).error || "")
            : ""
        throw new Error(errMsg || "Falha ao gerar plano alimentar.")
      }

      const normalized = normalizePlanoAlimentar(data)
      if (!normalized) {
        throw new Error("Estrutura de plano alimentar inválida.")
      }

      setEditingPlano(normalized)
      setEditingDia("Segunda-feira")
      setIsManualMode(false)
    } catch (err: unknown) {
      console.error("Erro ao gerar plano com IA:", err)
      setAiError(
        "Não foi possível gerar o plano com IA no momento. Deseja tentar novamente ou criar um Plano Manual?"
      )
    } finally {
      clearTimeout(timeoutId)
      setGenerating(false)
    }
  }

  const handleOpenManualPlano = () => {
    setAiError(null)
    setSaveError(null)
    setSaveSuccess(null)
    setEditingPlano(createEmptyPlanoAlimentar())
    setEditingDia("Segunda-feira")
    setIsManualMode(true)
  }

  const handleOptionChange = (
    dia: DiaSemana,
    refeicao: RefeicaoKey,
    optionIndex: number,
    value: string
  ) => {
    setEditingPlano((prev) => {
      if (!prev) return prev
      return {
        plano_semanal: prev.plano_semanal.map((item) => {
          if (item.dia !== dia) return item
          const updatedOptions = [...item.refeicoes[refeicao]]
          updatedOptions[optionIndex] = value
          return {
            ...item,
            refeicoes: {
              ...item.refeicoes,
              [refeicao]: updatedOptions,
            },
          }
        }),
      }
    })
  }

  const handleSavePlano = async () => {
    if (!editingPlano || !paciente.id) return
    setSaveError(null)
    setSaveSuccess(null)
    setSavingPlano(true)

    try {
      const { error } = await neonClient.from("planos_alimentares").insert({
        paciente_id: paciente.id,
        conteudo: editingPlano,
      })

      if (error) {
        throw new Error(error.message)
      }

      await onPlanoSaved()
      setEditingPlano(null)
      setIsManualMode(false)
      setSaveSuccess("Plano alimentar salvo com sucesso!")
      setTimeout(() => setSaveSuccess(null), 5000)
    } catch (err: unknown) {
      console.error("Erro ao salvar plano alimentar:", err)
      setSaveError(
        err instanceof Error && err.message
          ? err.message
          : "Não foi possível salvar o plano alimentar. Tente novamente."
      )
    } finally {
      setSavingPlano(false)
    }
  }

  const activeDayData = editingPlano?.plano_semanal.find(
    (d) => d.dia === editingDia
  )

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#6c873f]" />
            Planos Alimentares
          </h2>
          <p className="text-xs sm:text-sm text-stone-500">
            Gere cardápios semanais personalizados com IA, edite e salve no histórico.
          </p>
        </div>

        <Button
          type="button"
          onClick={handleGerarPlanoIA}
          disabled={generating || savingPlano}
          className="self-start sm:self-auto shadow-sm"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Gerando com IA...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Gerar Plano com IA
            </>
          )}
        </Button>
      </div>

      {/* Loading visual dinâmico durante geração da IA */}
      {generating && (
        <Card className="border-[#6c873f]/25 bg-[#6c873f]/5 shadow-sm">
          <CardContent className="py-8 flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6c873f]/15 text-[#6c873f]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-800">
                {LOADING_MESSAGES[loadingMsgIdx]}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Isso pode levar alguns segundos enquanto personalizamos os 7 dias.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alerta de erro com opções de Tentar novamente ou Criar Plano Manual */}
      {aiError && !generating && (
        <Alert variant="destructive" className="space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <AlertDescription className="font-medium">
              {aiError}
            </AlertDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-6">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleGerarPlanoIA}
              className="bg-white border-red-200 text-red-700 hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleOpenManualPlano}
            >
              <PenLine className="h-3.5 w-3.5" />
              Criar Plano Manual
            </Button>
          </div>
        </Alert>
      )}

      {saveSuccess && (
        <Alert variant="success" className="animate-in fade-in-50">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription className="font-medium">
            {saveSuccess}
          </AlertDescription>
        </Alert>
      )}

      {saveError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{saveError}</AlertDescription>
        </Alert>
      )}

      {/* Editor interativo por abas (Segunda a Domingo) */}
      {editingPlano && activeDayData && (
        <Card className="border-[#6c873f]/30 bg-white shadow-md">
          <CardHeader className="pb-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-stone-900 flex items-center gap-2">
                {isManualMode ? (
                  <PenLine className="h-4 w-4 text-[#6c873f]" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#6c873f]" />
                )}
                {isManualMode
                  ? "Novo Plano Alimentar Manual"
                  : "Plano Alimentar Gerado — Edite antes de salvar"}
              </CardTitle>
              <p className="text-xs text-stone-500 mt-0.5">
                Navegue pelos dias da semana e ajuste qualquer opção de refeição.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingPlano(null)
                  setIsManualMode(false)
                }}
                disabled={savingPlano}
              >
                <X className="h-4 w-4" />
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSavePlano}
                disabled={savingPlano}
              >
                {savingPlano ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Salvar Plano Alimentar
                  </>
                )}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-5">
            {/* Abas dos 7 dias da semana */}
            <div
              role="tablist"
              aria-label="Dias da semana do plano alimentar"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 rounded-xl bg-stone-100/80 p-1.5"
            >
              {DIAS_SEMANA.map((dia) => {
                const isActive = editingDia === dia
                return (
                  <button
                    key={dia}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setEditingDia(dia)}
                    className={cn(
                      "rounded-lg py-2 px-2.5 text-xs font-semibold transition-all truncate",
                      isActive
                        ? "bg-[#6c873f] text-white shadow-xs"
                        : "text-stone-600 hover:bg-white hover:text-[#6c873f]"
                    )}
                  >
                    {dia.replace("-feira", "")}
                  </button>
                )
              })}
            </div>

            {/* Refeições do dia ativo (5 inputs por refeição) */}
            <div className="space-y-4">
              {REFEICOES_CONFIG.map((refeicao) => (
                <div
                  key={refeicao.key}
                  className="rounded-xl border border-stone-200 bg-stone-50/50 p-4 space-y-3"
                >
                  <h3 className="text-sm font-bold text-stone-800 flex items-center gap-2">
                    <Utensils className="h-4 w-4 text-[#6c873f]" />
                    {refeicao.label}
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5">
                    {activeDayData.refeicoes[refeicao.key].map(
                      (opcao, optIdx) => (
                        <div
                          key={optIdx}
                          className="flex items-center gap-2.5"
                        >
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6c873f]/15 text-xs font-bold text-[#4d622b]">
                            {optIdx + 1}
                          </span>
                          <Input
                            value={opcao}
                            onChange={(e) =>
                              handleOptionChange(
                                editingDia,
                                refeicao.key,
                                optIdx,
                                e.target.value
                              )
                            }
                            placeholder={`Opção ${optIdx + 1} de ${refeicao.label.toLowerCase()}`}
                            className="bg-white"
                          />
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-stone-100">
              <Button
                type="button"
                onClick={handleSavePlano}
                disabled={savingPlano}
              >
                {savingPlano ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Salvar Plano Alimentar
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Histórico de planos salvos */}
      <Card className="border-[#6c873f]/15 bg-white shadow-sm">
        <CardContent className="pt-6">
          {planos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50/60 p-8 text-center">
              <p className="text-sm font-medium text-stone-600">
                Nenhum plano alimentar gerado ainda
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100">
              {planos.map((plano) => {
                const isSelected = selectedPlano?.id === plano.id
                return (
                  <li key={plano.id} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlano(isSelected ? null : plano)
                      }
                      className={cn(
                        "w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-left transition-colors",
                        isSelected
                          ? "bg-[#6c873f]/10 text-[#4d622b]"
                          : "hover:bg-stone-50 text-stone-800"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 text-[#6c873f]" />
                        <span className="text-sm font-semibold">
                          Plano gerado em {formatBrDate(plano.created_at)}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-[#6c873f]">
                        {isSelected ? "Ocultar" : "Ver plano"}
                      </span>
                    </button>

                    {isSelected && <SavedPlanoViewer conteudo={plano.conteudo} />}
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
