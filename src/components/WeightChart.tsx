import { useEffect, useMemo, useRef, useState } from "react"
import { TrendingDown, TrendingUp, Minus } from "lucide-react"
import { formatBrDate } from "@/lib/paciente-utils"

export interface WeightPoint {
  id: string
  data_consulta: string
  peso: number | null
}

interface WeightChartProps {
  consultas: WeightPoint[]
  sexo?: string
}

type SexoNormalized = "feminino" | "masculino" | "outro"

function normalizeSexo(sexo?: string): SexoNormalized {
  const s = (sexo || "").trim().toLowerCase()
  if (s === "feminino") return "feminino"
  if (s === "masculino") return "masculino"
  return "outro"
}

function getSexoMeta(kind: SexoNormalized) {
  switch (kind) {
    case "feminino":
      return {
        label: "Feminino",
        accent: "#c25976",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        ringClass: "bg-rose-100/70",
      }
    case "masculino":
      return {
        label: "Masculino",
        accent: "#3b6e8c",
        badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
        ringClass: "bg-sky-100/70",
      }
    default:
      return {
        label: "Outro",
        accent: "#6c873f",
        badgeClass: "bg-[#6c873f]/10 text-[#4d622b] border-[#6c873f]/25",
        ringClass: "bg-[#6c873f]/15",
      }
  }
}

/**
 * Ilustração vetorial minimalista do personagem de acordo com o sexo selecionado no cadastro.
 * Projetada para ser usada dentro de <g transform="translate(x, y)"> ou em <svg> standalone.
 */
function SexoCharacterGlyph({ kind }: { kind: SexoNormalized }) {
  if (kind === "feminino") {
    return (
      <g>
        {/* Halo suave */}
        <circle cx="0" cy="-16" r="14" fill="#ffe4e6" opacity="0.85" />
        {/* Cabelo longo atrás */}
        <path
          d="M -7 -21 C -9 -15, -9 -10, -6 -8 L 6 -8 C 9 -10, 9 -15, 7 -21 Z"
          fill="#6d3b47"
        />
        {/* Rosto */}
        <circle cx="0" cy="-21" r="5.5" fill="#f3c6a5" />
        {/* Franja */}
        <path
          d="M -5.5 -22 C -3 -26, 3 -26, 5.5 -22 C 3 -23.5, -3 -23.5, -5.5 -22 Z"
          fill="#6d3b47"
        />
        {/* Vestido / túnica */}
        <path
          d="M -4.5 -14 L 4.5 -14 L 7.5 -3 L -7.5 -3 Z"
          fill="#c25976"
        />
        {/* Braços */}
        <path
          d="M -4.5 -13 L -8 -8 M 4.5 -13 L 8 -8"
          stroke="#f3c6a5"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Pernas */}
        <path
          d="M -2.5 -3 L -2.5 2 M 2.5 -3 L 2.5 2"
          stroke="#6d3b47"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    )
  }

  if (kind === "masculino") {
    return (
      <g>
        {/* Halo suave */}
        <circle cx="0" cy="-16" r="14" fill="#e0f2fe" opacity="0.85" />
        {/* Rosto */}
        <circle cx="0" cy="-21" r="5.5" fill="#f1c29b" />
        {/* Cabelo curto */}
        <path
          d="M -5.5 -22 C -5 -27.5, 5 -27.5, 5.5 -22 C 3 -24, -3 -24, -5.5 -22 Z"
          fill="#2f3e46"
        />
        {/* Camisa */}
        <rect x="-5.5" y="-14.5" width="11" height="9" rx="2.5" fill="#3b6e8c" />
        {/* Braços */}
        <path
          d="M -5.5 -13 L -8.5 -8 M 5.5 -13 L 8.5 -8"
          stroke="#f1c29b"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Pernas */}
        <path
          d="M -2.5 -5.5 L -2.5 2 M 2.5 -5.5 L 2.5 2"
          stroke="#2f3e46"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    )
  }

  return (
    <g>
      {/* Halo suave */}
      <circle cx="0" cy="-16" r="14" fill="#ecf3df" opacity="0.9" />
      {/* Rosto */}
      <circle cx="0" cy="-21" r="5.5" fill="#e8be9e" />
      {/* Cabelo estilizado neutro */}
      <path
        d="M -6 -21.5 C -6 -27.5, 6 -27.5, 6 -21.5 C 4 -24, -4 -24, -6 -21.5 Z"
        fill="#4d622b"
      />
      {/* Túnica neutra NutriVila */}
      <rect x="-5.5" y="-14.5" width="11" height="9.5" rx="3" fill="#6c873f" />
      {/* Braços */}
      <path
        d="M -5.5 -13 L -8.5 -8 M 5.5 -13 L 8.5 -8"
        stroke="#e8be9e"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Pernas */}
      <path
        d="M -2.5 -5 L -2.5 2 M 2.5 -5 L 2.5 2"
        stroke="#44403c"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  )
}

export function WeightChart({ consultas, sexo }: WeightChartProps) {
  const sexoKind = normalizeSexo(sexo)
  const sexoMeta = getSexoMeta(sexoKind)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(680)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width)
      if (next > 0) {
        setContainerWidth(next)
      }
    }

    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const points = useMemo(() => {
    return [...consultas]
      .filter((c) => c.peso !== null && c.peso !== undefined && Number(c.peso) > 0)
      .sort((a, b) => a.data_consulta.localeCompare(b.data_consulta))
      .map((c) => ({
        id: c.id,
        date: c.data_consulta.slice(0, 10),
        peso: Number(c.peso),
      }))
  }, [consultas])

  const isCompact = containerWidth < 480
  const width = Math.max(280, containerWidth)
  const height = isCompact ? 220 : 240
  const padLeft = isCompact ? 38 : 48
  const padRight = isCompact ? 24 : 32
  const padTop = isCompact ? 42 : 44
  const padBottom = 36

  const innerW = width - padLeft - padRight
  const innerH = height - padTop - padBottom

  const { coords, minW, maxW, rangeW } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], minW: 0, maxW: 100, rangeW: 100 }
    }
    const weights = points.map((p) => p.peso)
    const rawMin = Math.min(...weights)
    const rawMax = Math.max(...weights)
    const padding = rawMax === rawMin ? 2 : Math.max(0.5, (rawMax - rawMin) * 0.2)
    const minVal = Math.floor((rawMin - padding) * 10) / 10
    const maxVal = Math.ceil((rawMax + padding) * 10) / 10
    const rangeVal = maxVal - minVal || 1

    const mapped = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + innerW / 2
          : padLeft + (idx / (points.length - 1)) * innerW
      const y = padTop + innerH - ((p.peso - minVal) / rangeVal) * innerH
      return { ...p, x, y }
    })

    return { coords: mapped, minW: minVal, maxW: maxVal, rangeW: rangeVal }
  }, [points, innerW, innerH, padLeft, padTop])

  // Posição animada do personagem ao longo da curva de evolução
  const [avatarPos, setAvatarPos] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (coords.length === 0) {
      setAvatarPos(null)
      return
    }
    if (coords.length === 1) {
      setAvatarPos({ x: coords[0].x, y: coords[0].y })
      return
    }

    let frameId = 0
    const duration = 1100
    const startTime = performance.now()
    const totalSegments = coords.length - 1

    const step = (now: number) => {
      const elapsed = now - startTime
      const rawT = Math.min(1, elapsed / duration)
      // easeOutCubic
      const t = 1 - Math.pow(1 - rawT, 3)

      const scaled = t * totalSegments
      const segIdx = Math.min(totalSegments - 1, Math.floor(scaled))
      const segT = scaled - segIdx

      const p1 = coords[segIdx]
      const p2 = coords[segIdx + 1]

      setAvatarPos({
        x: p1.x + (p2.x - p1.x) * segT,
        y: p1.y + (p2.y - p1.y) * segT,
      })

      if (rawT < 1) {
        frameId = requestAnimationFrame(step)
      }
    }

    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [coords])

  if (consultas.length === 0 || points.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-8 text-center flex flex-col items-center gap-3">
        <div className={`rounded-full p-2 ${sexoMeta.ringClass}`}>
          <svg
            width="44"
            height="44"
            viewBox="-18 -34 36 40"
            className="animate-avatar-bob overflow-visible"
            aria-hidden="true"
          >
            <SexoCharacterGlyph kind={sexoKind} />
          </svg>
        </div>
        <div>
          <p className="text-sm font-medium text-stone-600">
            Nenhuma consulta registrada ainda
          </p>
          <p className="text-xs text-stone-400 mt-1">
            O gráfico de evolução de peso aparecerá aqui assim que houver consultas com peso registrado.
          </p>
        </div>
      </div>
    )
  }

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ")

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : ""

  const firstWeight = points[0].peso
  const lastWeight = points[points.length - 1].peso
  const diff = Number((lastWeight - firstWeight).toFixed(1))

  const yTicks = [minW, Number(((minW + maxW) / 2).toFixed(1)), maxW]
  const animationKey = `${sexoKind}-${points.map((p) => `${p.id}:${p.peso}`).join("|")}`

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
          <span>
            Peso inicial:{" "}
            <strong className="text-stone-800">{firstWeight.toFixed(1)} kg</strong>
          </span>
          <span>
            Peso atual:{" "}
            <strong className="text-stone-800">{lastWeight.toFixed(1)} kg</strong>
          </span>
          {sexo && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sexoMeta.badgeClass}`}
            >
              <svg
                width="14"
                height="14"
                viewBox="-14 -32 28 36"
                className="overflow-visible"
                aria-hidden="true"
              >
                <SexoCharacterGlyph kind={sexoKind} />
              </svg>
              {sexoMeta.label}
            </span>
          )}
        </div>

        {points.length > 1 && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              diff < 0
                ? "bg-[#6c873f]/15 text-[#4d622b]"
                : diff > 0
                ? "bg-amber-50 text-amber-700"
                : "bg-stone-100 text-stone-600"
            }`}
          >
            {diff < 0 ? (
              <TrendingDown className="h-3.5 w-3.5" />
            ) : diff > 0 ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
            {diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)} kg no período
          </span>
        )}
      </div>

      <div ref={containerRef} className="w-full">
        <svg
          key={animationKey}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Gráfico de evolução de peso"
        >
          <defs>
            <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6c873f" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#6c873f" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Linhas de grade horizontais */}
          {yTicks.map((tick, i) => {
            const y = padTop + innerH - ((tick - minW) / rangeW) * innerH
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e7e5e4"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-stone-400 text-[10px] font-medium"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            )
          })}

          {/* Área preenchida animada */}
          {areaPath && (
            <path
              d={areaPath}
              fill="url(#weightAreaGrad)"
              className="animate-fade-area"
            />
          )}

          {/* Linha principal animada */}
          {coords.length > 1 && (
            <path
              d={linePath}
              pathLength={1}
              fill="none"
              stroke="#6c873f"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-draw-line"
            />
          )}

          {/* Pontos e rótulos */}
          {coords.map((c, idx) => (
            <g
              key={c.id}
              className="animate-pop-point"
              style={{ animationDelay: `${Math.min(idx * 120, 700)}ms` }}
            >
              <circle
                cx={c.x}
                cy={c.y}
                r="5"
                fill="#ffffff"
                stroke="#6c873f"
                strokeWidth="2.5"
              />
              <text
                x={c.x}
                y={c.y + 18}
                textAnchor="middle"
                className="fill-stone-700 text-[10.5px] font-bold"
              >
                {c.peso.toFixed(1)} kg
              </text>
              <text
                x={c.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-stone-500 text-[10px] font-medium"
              >
                {formatBrDate(c.date).slice(0, 5)}
              </text>
            </g>
          ))}

          {/* Personagem animado percorrendo a evolução conforme o sexo */}
          {avatarPos && (
            <g
              transform={`translate(${avatarPos.x.toFixed(1)}, ${(avatarPos.y - 10).toFixed(1)})`}
            >
              <g className="animate-avatar-bob">
                <SexoCharacterGlyph kind={sexoKind} />
              </g>
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}
