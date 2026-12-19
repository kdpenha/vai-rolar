import { Nivel } from './level';

/*
 * Série recorrente (tabela court_series). É o "molde" de uma pelada que se
 * repete semanalmente em um ou mais dias — não é um jogo em si.
 */
export interface Series {
  id: string;
  criado_por: string;
  nome_local: string;
  nivel: Nivel;
  latitude: number | null;
  longitude: number | null;
  label: string | null;
  photo_url: string | null;
  dias_semana: number[]; // 0=domingo ... 6=sábado
  horario: string;       // 'HH:MM:SS'
  ativo: boolean;
  until: string | null;
  created_at: string;
  // Texto livre com regras / informações da pelada (copiado para cada ocorrência)
  descricao: string | null;
}
