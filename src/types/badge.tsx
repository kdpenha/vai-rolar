/*
 * Tipos do sistema de BADGES (distintivos por mérito).
 * Ver helpful/funcionalidades.md e a migration 20261221_badges.sql.
 */

// Linha crua do catálogo `badges`. As cores são HEX (#rrggbb) escolhidas pelo
// admin do sistema — é o único lugar do app onde a cor é DADO, não token de tema.
export interface Badge {
  id: string;
  slug: string;                 // chave estável (ex.: 'dono')
  label: string;                // rótulo exibido (ex.: 'Dono')
  descricao: string | null;
  icon: string | null;          // emoji opcional (ex.: '👑')
  text_color: string;           // cor do texto
  bg_color: string;             // cor de fundo
  border_color: string;         // cor da borda
  glow: boolean;                // liga o "brilhinho" (box-shadow pulsante)
  glow_color: string | null;    // cor do brilho (null = usa a borda)
  sort_order: number;           // ordem quando o jogador tem várias (menor 1º)
  created_by: string | null;
  created_at: string;
}

// Campos editáveis de uma badge (criar/editar no painel de admin). `slug` e as
// cores têm default no banco, mas o form sempre os envia preenchidos.
export type BadgeInput = {
  slug: string;
  label: string;
  descricao: string | null;
  icon: string | null;
  text_color: string;
  bg_color: string;
  border_color: string;
  glow: boolean;
  glow_color: string | null;
  sort_order: number;
};

// Jogador que recebeu uma badge, já enriquecido com nome/foto (para a tela de
// admin listar/remover quem tem a badge).
export interface BadgeRecipient {
  userId: string;
  nome: string | null;
  photoUrl: string | null;
}
