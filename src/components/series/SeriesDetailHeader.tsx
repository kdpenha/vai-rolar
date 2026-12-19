import { Clock, MapPin, Repeat, ScrollText } from 'lucide-react';
import { Series } from '@/types/series';
import NivelBadge from '@/components/NivelBadge';

/*
 * Cabeçalho da página de detalhes de uma pelada recorrente.
 * Mostra a foto (quando houver), o nome do local, os marcadores (nível, selo
 * "Recorrente", status ativa/pausada) e os dados do molde (dias da semana,
 * horário) + link para o mapa. Usa só tokens semânticos do design system,
 * funcionando nos temas claro e escuro.
 */

// Abreviações dos dias da semana (índice = valor em dias_semana: 0=dom ... 6=sáb).
// Mesma convenção usada em SeriesList.
const DIAS_ABREV = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Formata o array de dias para texto curto, ex.: [2,4] -> "Ter, Qui".
function formatDias(dias: number[]): string {
  return [...dias].sort((a, b) => a - b).map((d) => DIAS_ABREV[d]).join(', ');
}

interface Props {
  series: Series;
}

export default function SeriesDetailHeader({ series }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/50 bg-card">
      {/* Foto da quadra (quando existir) */}
      {series.photo_url && (
        <div className="h-40 w-full overflow-hidden sm:h-52">
          <img
            src={series.photo_url}
            alt={series.nome_local}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="space-y-3 p-4">
        {/* Nome + marcadores */}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold leading-tight">{series.nome_local}</h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <NivelBadge nivel={series.nivel} />
            {/* Selo de recorrente — mesmo visual usado no CourtCard */}
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
              <Repeat className="h-3 w-3" />
              Recorrente
            </span>
            {/* Status da série (ativa = gerando novas ocorrências; pausada = não) */}
            <span
              className={
                series.ativo
                  ? 'inline-flex items-center rounded-full border border-live/40 bg-live/15 px-2.5 py-0.5 text-xs font-semibold text-live'
                  : 'inline-flex items-center rounded-full border border-finished/40 bg-finished/15 px-2.5 py-0.5 text-xs font-semibold text-finished'
              }
            >
              {series.ativo ? 'Ativa' : 'Pausada'}
            </span>
          </div>
        </div>

        {/* Dados do molde: dias e horário */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Repeat className="h-4 w-4" />
            <span>Toda semana: {formatDias(series.dias_semana)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            {/* horario vem como 'HH:MM:SS'; exibimos só HH:MM */}
            <span>{series.horario.slice(0, 5)}</span>
          </div>
          {series.latitude && series.longitude && (
            <a
              href={`https://maps.google.com/?q=${series.latitude},${series.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <MapPin className="h-4 w-4" />
              <span>Ver no mapa</span>
            </a>
          )}
        </div>

        {/* Descrição / regras da pelada (quando o organizador preencheu).
            whitespace-pre-line preserva as quebras de linha digitadas. */}
        {series.descricao && (
          <div className="rounded-lg border border-border/50 bg-muted/40 p-3">
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <ScrollText className="h-3.5 w-3.5" />
              <span>Descrição / Regras</span>
            </div>
            <p className="whitespace-pre-line break-words text-sm text-foreground">
              {series.descricao}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
