import { Nivel } from "./level";

export interface Court {
  id: string;
  nome_local: string;
  photo_url: string | null;
  data_hora: string;
  nivel: Nivel;
  criado_por: string;
  latitude: number | null;
  longitude: number | null;
  started_at: string;
  ended_at: string;
  status: string;
  label: string;
  // Preenchido quando o jogo é uma ocorrência de uma série recorrente (null = avulso)
  series_id?: string | null;
  // Texto livre com regras / informações da pelada (null = sem descrição)
  descricao?: string | null;
}