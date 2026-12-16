import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  type TooltipProps,
} from 'recharts';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { LineChart as LineChartIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ProfileTendenciaPonto } from '@/types/profileStats';

/*
 * Gráfico de TENDÊNCIA do desempenho do jogador ao longo das edições.
 *
 * É uma série temporal de UMA métrica por vez (o usuário troca a métrica nos
 * botões), então usa uma cor única — a cor de marca (--primary), que já responde
 * a tema claro/escuro — sem necessidade de paleta categórica. Segue as regras da
 * skill dataviz: linha fina (2px), grade/eixos recessivos, rótulos em tokens de
 * texto e camada de hover (tooltip) ligada por padrão.
 *
 * Só renderiza com 2+ pontos (uma linha precisa de pelo menos dois).
 */

interface Props {
  tendencia: ProfileTendenciaPonto[];
}

// Métricas disponíveis no seletor. `key` casa com os campos de ProfileTendenciaPonto.
type MetricaKey = 'pontos' | 'score' | 'assistencias' | 'rebotes' | 'bolasTres';

const METRICAS: { key: MetricaKey; label: string; sufixo: string }[] = [
  { key: 'pontos', label: 'Pontos', sufixo: 'pts' },
  { key: 'score', label: 'Destaque', sufixo: 'pts' },
  { key: 'assistencias', label: 'Assistências', sufixo: 'assist.' },
  { key: 'rebotes', label: 'Rebotes', sufixo: 'reb.' },
  { key: 'bolasTres', label: 'Bolas de 3', sufixo: 'de 3' },
];

// Converte o data_hora do Supabase em Date (mesmo tratamento do resto do app).
function toDate(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

export default function ProfileTrendChart({ tendencia }: Props) {
  const [metrica, setMetrica] = useState<MetricaKey>('pontos');

  // Uma linha precisa de pelo menos dois pontos para fazer sentido.
  if (tendencia.length < 2) return null;

  const config = METRICAS.find((m) => m.key === metrica)!;

  // Pontos do gráfico: rótulo de data curto + valor da métrica escolhida.
  const data = tendencia.map((t) => ({
    dataLabel: format(toDate(t.data), 'd MMM', { locale: ptBR }),
    valor: t[metrica],
  }));

  // Tooltip no hover: data + valor na cor de texto (nunca na cor da série).
  const renderTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
    if (!active || !payload || payload.length === 0) return null;
    return (
      <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-muted-foreground">
          <span className="font-bold text-foreground">{payload[0].value}</span> {config.sufixo}
        </p>
      </div>
    );
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
        <LineChartIcon className="h-4 w-4" /> Evolução
      </h2>

      {/* Seletor de métrica (uma série por vez) */}
      <div className="flex flex-wrap gap-1.5">
        {METRICAS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMetrica(m.key)}
            aria-pressed={m.key === metrica}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              m.key === metrica
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Gráfico — cor única de marca; grade/eixos recessivos; hover ligado */}
      <div className="rounded-xl border border-border/50 bg-card p-3">
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.5} />
            <XAxis
              dataKey="dataLabel"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              minTickGap={16}
            />
            <YAxis
              allowDecimals={false}
              width={44}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              content={renderTooltip}
              cursor={{ stroke: 'hsl(var(--primary))', strokeOpacity: 0.3 }}
            />
            <Line
              type="monotone"
              dataKey="valor"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              dot={{ r: 3, fill: 'hsl(var(--primary))', strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
