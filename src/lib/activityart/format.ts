import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/*
 * Formatadores de texto da arte de compartilhamento ("Compartilhar atividade").
 * Mantidos separados do renderizador para ficarem fáceis de testar/reusar.
 * Tudo em português do Brasil (idioma do app).
 */

// Converte o data_hora do Supabase em Date (troca o espaço por 'T' para o parser
// aceitar o formato do Postgres — mesmo tratamento do resto do app).
function toDate(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

// Data legível e curta da pelada, ex.: "sáb, 20 dez 2025".
export function formatarData(dataHora: string): string {
  const d = toDate(dataHora);
  if (Number.isNaN(d.getTime())) return '';
  return format(d, "EEE, dd MMM yyyy", { locale: ptBR });
}

// Duração humanizada a partir dos minutos: "45 min", "1h", "1h30".
// Retorna null quando não há duração (a arte simplesmente omite o bloco).
export function formatarDuracao(minutos: number | null): string | null {
  if (minutos == null || minutos <= 0) return null;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

// Rótulo de exibição do nível da pelada (capitalizado, com acento).
export function rotuloNivel(nivel: string): string {
  switch (nivel) {
    case 'iniciante':
      return 'Iniciante';
    case 'intermediario':
      return 'Intermediário';
    case 'rachao':
      return 'Rachão';
    default:
      return nivel;
  }
}
