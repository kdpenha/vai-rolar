import { cn } from '@/lib/utils';

/*
 * WeekdayPicker — seletor de dias da semana para jogos recorrentes.
 *
 * Permite marcar um ou mais dias (ex.: terça E quinta). Os valores seguem a
 * convenção de Date.getDay() e do dow do Postgres: 0=domingo ... 6=sábado,
 * exatamente o que a coluna court_series.dias_semana (smallint[]) espera.
 *
 * Dia selecionado usa a "pill tingida" do design system (tokens primary),
 * funcionando em tema claro e escuro.
 */

const DIAS = [
  { value: 0, label: 'D', full: 'Domingo' },
  { value: 1, label: 'S', full: 'Segunda' },
  { value: 2, label: 'T', full: 'Terça' },
  { value: 3, label: 'Q', full: 'Quarta' },
  { value: 4, label: 'Q', full: 'Quinta' },
  { value: 5, label: 'S', full: 'Sexta' },
  { value: 6, label: 'S', full: 'Sábado' },
];

interface Props {
  value: number[];
  onChange: (dias: number[]) => void;
}

export default function WeekdayPicker({ value, onChange }: Props) {
  // Alterna um dia na seleção, mantendo a lista ordenada.
  const toggle = (dia: number) => {
    onChange(
      value.includes(dia)
        ? value.filter((d) => d !== dia)
        : [...value, dia].sort((a, b) => a - b),
    );
  };

  return (
    <div className="flex gap-1">
      {DIAS.map(({ value: dia, label, full }) => {
        const active = value.includes(dia);

        return (
          <button
            key={dia}
            type="button"
            onClick={() => toggle(dia)}
            aria-pressed={active}
            aria-label={full}
            title={full}
            className={cn(
              'h-9 w-9 rounded-full border text-sm font-semibold transition-colors',
              active
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-input text-muted-foreground hover:bg-muted',
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
