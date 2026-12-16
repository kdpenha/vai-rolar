/*
 * Tipos dos co-administradores de uma pelada recorrente.
 * Ver helpful/funcionalidades.md e a migration 20261216_series_admins.sql.
 */

// Linha crua da tabela `court_series_admins`.
export interface SeriesAdmin {
  id: string;
  series_id: string;
  user_id: string;   // o co-admin
  added_by: string | null;
  created_at: string;
}

// Co-admin já enriquecido com nome/foto/posição do perfil (para a listagem).
export interface SeriesAdminComPerfil {
  id: string;        // id da linha em court_series_admins (para remover)
  userId: string;
  nome: string | null;
  position: number | null;
  photoUrl: string | null;
}
