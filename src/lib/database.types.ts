export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      courts: {
        Row: {
          id: string
          nome_local: string
          photo_url: string | null
          latitude: number | null
          longitude: number | null
          data_hora: string
          nivel: string
          criado_por: string
          created_at: string,
          label: string,
          started_at: string,
          ended_at: string,
          status: string,
          series_id: string | null
          descricao: string | null
        }
        Insert: {
          id?: string
          nome_local: string
          photo_url?: string | null
          latitude?: number | null
          longitude?: number | null
          data_hora: string
          nivel: string
          criado_por: string
          created_at?: string
          label?: string
          started_at?: string
          ended_at?: string
          status?: string
          series_id?: string | null
          descricao?: string | null
        }
        Update: {
          id?: string
          nome_local?: string
          photo_url?: string | null
          latitude?: number | null
          longitude?: number | null
          data_hora?: string
          nivel?: string
          criado_por?: string
          created_at?: string
          label?: string
          started_at?: string
          ended_at?: string
          status?: string
          series_id?: string | null
          descricao?: string | null
        }
        Relationships: []
      }
      court_series: {
        Row: {
          id: string
          criado_por: string
          nome_local: string
          nivel: string
          latitude: number | null
          longitude: number | null
          label: string | null
          photo_url: string | null
          dias_semana: number[]
          horario: string
          ativo: boolean
          until: string | null
          created_at: string
          descricao: string | null
        }
        Insert: {
          id?: string
          criado_por: string
          nome_local: string
          nivel: string
          latitude?: number | null
          longitude?: number | null
          label?: string | null
          photo_url?: string | null
          dias_semana: number[]
          horario: string
          ativo?: boolean
          until?: string | null
          created_at?: string
          descricao?: string | null
        }
        Update: {
          id?: string
          criado_por?: string
          nome_local?: string
          nivel?: string
          latitude?: number | null
          longitude?: number | null
          label?: string | null
          photo_url?: string | null
          dias_semana?: number[]
          horario?: string
          ativo?: boolean
          until?: string | null
          created_at?: string
          descricao?: string | null
        }
        Relationships: []
      }
      attendances: {
        Row: {
          id: string
          court_id: string
          user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          user_id?: string
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          nome: string
          position: number
          photo_url: string
          created_at: string
        }
        Insert: {
          id: string
          nome: string
          position: number
          photo_url: string
          created_at?: string
        }
        Update: {
          id?: string
          nome?: string
          position: number
          photo_url: string
          created_at?: string
        }
        Relationships: []
      }
      // Admins GLOBAIS do app (gerenciam badges). Ver migration 20261221_badges.sql.
      system_admins: {
        Row: {
          user_id: string
          created_at: string
        }
        Insert: {
          user_id: string
          created_at?: string
        }
        Update: {
          user_id?: string
          created_at?: string
        }
        Relationships: []
      }
      // Catálogo de badges (distintivos) do app, com estilo personalizável.
      badges: {
        Row: {
          id: string
          slug: string
          label: string
          descricao: string | null
          icon: string | null
          text_color: string
          bg_color: string
          border_color: string
          glow: boolean
          glow_color: string | null
          sort_order: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          slug: string
          label: string
          descricao?: string | null
          icon?: string | null
          text_color?: string
          bg_color?: string
          border_color?: string
          glow?: boolean
          glow_color?: string | null
          sort_order?: number
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          slug?: string
          label?: string
          descricao?: string | null
          icon?: string | null
          text_color?: string
          bg_color?: string
          border_color?: string
          glow?: boolean
          glow_color?: string | null
          sort_order?: number
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      // Junção jogador <-> badge (quem ganhou o quê).
      user_badges: {
        Row: {
          id: string
          badge_id: string
          user_id: string
          awarded_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          badge_id: string
          user_id: string
          awarded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          badge_id?: string
          user_id?: string
          awarded_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          id: string
          full_name: string
          email: string
          message: string
          created_at: string
        }
        Insert: {
          id?: string
          full_name: string
          email: string
          message: string
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email?: string
          message?: string
          created_at?: string
        }
        Relationships: []
      }
      // Feedbacks (comentário + nota opcional) de peladas recorrentes (Etapa 2).
      feedbacks: {
        Row: {
          id: string
          series_id: string
          court_id: string | null
          user_id: string
          nota: number | null
          comentario: string
          created_at: string
        }
        Insert: {
          id?: string
          series_id: string
          court_id?: string | null
          user_id: string
          nota?: number | null
          comentario: string
          created_at?: string
        }
        Update: {
          id?: string
          series_id?: string
          court_id?: string | null
          user_id?: string
          nota?: number | null
          comentario?: string
          created_at?: string
        }
        Relationships: []
      }
      // Amizades entre usuários (padrão solicitação). Ver migration 20261216_amizades.sql.
      friendships: {
        Row: {
          id: string
          requester_id: string
          addressee_id: string
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          requester_id: string
          addressee_id: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          requester_id?: string
          addressee_id?: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Co-administradores de peladas recorrentes. Ver migration 20261216_series_admins.sql.
      court_series_admins: {
        Row: {
          id: string
          series_id: string
          user_id: string
          added_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          series_id: string
          user_id: string
          added_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          series_id?: string
          user_id?: string
          added_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      // Mural de recados no perfil (estilo Steam). Ver migration 20261216_comentarios_perfil.sql.
      profile_comments: {
        Row: {
          id: string
          profile_id: string
          author_id: string
          comentario: string
          created_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          author_id: string
          comentario: string
          created_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          author_id?: string
          comentario?: string
          created_at?: string
        }
        Relationships: []
      }
      // Chat / comentários por jogo (combinar detalhes). Ver migration 20261217_comentarios_jogo.sql.
      court_comments: {
        Row: {
          id: string
          court_id: string
          author_id: string
          comentario: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          author_id: string
          comentario: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          author_id?: string
          comentario?: string
          created_at?: string
        }
        Relationships: []
      }
      // Estatística auto-reportada por jogador em cada edição de pelada recorrente.
      // Uma partida (jogo até ponto_alvo) dentro de uma pelada.
      partidas: {
        Row: {
          id: string
          court_id: string
          series_id: string | null
          numero: number
          ponto_alvo: number
          status: string
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          series_id?: string | null
          numero: number
          ponto_alvo?: number
          status?: string
          created_by: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          series_id?: string | null
          numero?: number
          ponto_alvo?: number
          status?: string
          created_by?: string
          created_at?: string
        }
        Relationships: []
      }
      // Estatística auto-reportada por jogador em cada PARTIDA (+ lado A/B).
      partida_stats: {
        Row: {
          id: string
          partida_id: string
          court_id: string
          series_id: string | null
          user_id: string
          lado: string | null
          pontos: number | null
          assistencias: number | null
          rebotes: number | null
          bolas_tres: number | null
          roubos: number | null
          tocos: number | null
          anulada: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          partida_id: string
          court_id: string
          series_id?: string | null
          user_id: string
          lado?: string | null
          pontos?: number | null
          assistencias?: number | null
          rebotes?: number | null
          bolas_tres?: number | null
          roubos?: number | null
          tocos?: number | null
          anulada?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          partida_id?: string
          court_id?: string
          series_id?: string | null
          user_id?: string
          lado?: string | null
          pontos?: number | null
          assistencias?: number | null
          rebotes?: number | null
          bolas_tres?: number | null
          roubos?: number | null
          tocos?: number | null
          anulada?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // COMPAT: player_stats agora é uma VIEW que soma partida_stats por
      // (court_id, user_id) = total da pelada por jogador (só-leitura).
      player_stats: {
        Row: {
          id: string
          series_id: string | null
          court_id: string
          user_id: string
          pontos: number | null
          assistencias: number | null
          bolas_tres: number | null
          rebotes: number | null
          roubos: number | null
          tocos: number | null
          anulada: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          series_id?: string | null
          court_id: string
          user_id: string
          pontos?: number | null
          assistencias?: number | null
          bolas_tres?: number | null
          rebotes?: number | null
          roubos?: number | null
          tocos?: number | null
          anulada?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          series_id?: string | null
          court_id?: string
          user_id?: string
          pontos?: number | null
          assistencias?: number | null
          bolas_tres?: number | null
          rebotes?: number | null
          roubos?: number | null
          tocos?: number | null
          anulada?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Denúncias de estatística falsa (uma por denunciante/jogador/edição).
      stat_reports: {
        Row: {
          id: string
          court_id: string
          partida_id: string | null
          target_user_id: string
          reporter_user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          partida_id?: string | null
          target_user_id: string
          reporter_user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          partida_id?: string | null
          target_user_id?: string
          reporter_user_id?: string
          created_at?: string
        }
        Relationships: []
      }
      // Votos de "fominha" e "joga sujo" por pelada (prêmios negativos). Cada
      // participante vota em outro jogador; o nº de votos vira perda de MVP.
      pelada_votes: {
        Row: {
          id: string
          court_id: string
          series_id: string | null
          categoria: string
          target_user_id: string
          voter_user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          series_id?: string | null
          categoria: string
          target_user_id: string
          voter_user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          series_id?: string | null
          categoria?: string
          target_user_id?: string
          voter_user_id?: string
          created_at?: string
        }
        Relationships: []
      }
      // Denúncia da estatística de um jogador na PELADA INTEIRA (liberada quando a
      // pelada encerra). Ao atingir o limite de votos, anula TODAS as partidas do
      // jogador na pelada. Diferente de stat_reports, que é por partida.
      pelada_stat_reports: {
        Row: {
          id: string
          court_id: string
          target_user_id: string
          reporter_user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          court_id: string
          target_user_id: string
          reporter_user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          court_id?: string
          target_user_id?: string
          reporter_user_id?: string
          created_at?: string
        }
        Relationships: []
      }
      // Notificações in-app (sino no Header). Gravadas por gatilhos no banco nos
      // 4 eventos de produto; o app só lê/marca como lida as próprias (RLS).
      notifications: {
        Row: {
          id: string
          user_id: string
          tipo: string
          titulo: string
          corpo: string | null
          url: string | null
          actor_id: string | null
          court_id: string | null
          lida: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tipo: string
          titulo: string
          corpo?: string | null
          url?: string | null
          actor_id?: string | null
          court_id?: string | null
          lida?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tipo?: string
          titulo?: string
          corpo?: string | null
          url?: string | null
          actor_id?: string | null
          court_id?: string | null
          lida?: boolean
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      // Feed "Próximos Jogos": agendados futuros, colapsando cada série à sua
      // ocorrência mais próxima (avulsos aparecem todos). Mesmas colunas de courts.
      courts_proximos: {
        Row: {
          id: string
          nome_local: string
          photo_url: string | null
          latitude: number | null
          longitude: number | null
          data_hora: string
          nivel: string
          criado_por: string
          created_at: string
          label: string
          started_at: string
          ended_at: string
          status: string
          series_id: string | null
        }
      }
      // Feed "Rolando Agora": live/agendados-passados, colapsando cada série à
      // sua ocorrência mais recente (avulsos aparecem todos).
      courts_rolando: {
        Row: {
          id: string
          nome_local: string
          photo_url: string | null
          latitude: number | null
          longitude: number | null
          data_hora: string
          nivel: string
          criado_por: string
          created_at: string
          label: string
          started_at: string
          ended_at: string
          status: string
          series_id: string | null
        }
      }
    }
    Functions: {
      // Gera as ocorrências (linhas em courts) de uma série do próprio usuário.
      gerar_minhas_ocorrencias: {
        Args: { p_series_id: string }
        Returns: number
      }
      // Geração em lote (usada pelo cron); exposta aqui por completude de tipos.
      gerar_ocorrencias_series: {
        Args: { p_series_id?: string; p_horizonte_dias?: number }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never
