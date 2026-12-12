// Gerado pelo Supabase (generate_typescript_types) em 10/12, depois da migração 12_posto_fonte.
// Não edite à mão: gere de novo depois de cada migração.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      alerta: {
        Row: {
          criado_em: string
          id: string
          lido_em: string | null
          posto_id: string
          status_anterior: Database["public"]["Enums"]["status_posto"] | null
          status_novo: Database["public"]["Enums"]["status_posto"]
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          lido_em?: string | null
          posto_id: string
          status_anterior?: Database["public"]["Enums"]["status_posto"] | null
          status_novo: Database["public"]["Enums"]["status_posto"]
          usuario_id: string
        }
        Update: {
          criado_em?: string
          id?: string
          lido_em?: string | null
          posto_id?: string
          status_anterior?: Database["public"]["Enums"]["status_posto"] | null
          status_novo?: Database["public"]["Enums"]["status_posto"]
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerta_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto_com_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerta_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      checkin: {
        Row: {
          criado_em: string
          id: string
          motivo: Database["public"]["Enums"]["motivo_report"] | null
          posto_id: string
          status: Database["public"]["Enums"]["status_posto"]
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          motivo?: Database["public"]["Enums"]["motivo_report"] | null
          posto_id: string
          status: Database["public"]["Enums"]["status_posto"]
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string
          id?: string
          motivo?: Database["public"]["Enums"]["motivo_report"] | null
          posto_id?: string
          status?: Database["public"]["Enums"]["status_posto"]
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkin_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkin_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto_com_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkin_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      conector: {
        Row: {
          criado_em: string
          id: string
          posto_id: string
          potencia_kw: number
          status: Database["public"]["Enums"]["status_posto"] | null
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          posto_id: string
          potencia_kw: number
          status?: Database["public"]["Enums"]["status_posto"] | null
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
        }
        Update: {
          criado_em?: string
          id?: string
          posto_id?: string
          potencia_kw?: number
          status?: Database["public"]["Enums"]["status_posto"] | null
          tipo_plugue?: Database["public"]["Enums"]["tipo_plugue"]
        }
        Relationships: [
          {
            foreignKeyName: "conector_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conector_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto_com_status"
            referencedColumns: ["id"]
          },
        ]
      }
      estabelecimento: {
        Row: {
          criado_em: string
          id: string
          marca: string | null
          nome: string
          tipo: Database["public"]["Enums"]["tipo_estabelecimento"]
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          marca?: string | null
          nome: string
          tipo: Database["public"]["Enums"]["tipo_estabelecimento"]
        }
        Update: {
          criado_em?: string
          id?: string
          marca?: string | null
          nome?: string
          tipo?: Database["public"]["Enums"]["tipo_estabelecimento"]
        }
        Relationships: []
      }
      favorito: {
        Row: {
          alerta_ligado: boolean
          criado_em: string
          posto_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          alerta_ligado?: boolean
          criado_em?: string
          posto_id: string
          usuario_id: string
        }
        Update: {
          alerta_ligado?: boolean
          criado_em?: string
          posto_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorito_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorito_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto_com_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorito_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      modelo_veiculo: {
        Row: {
          ano: number | null
          categoria: Database["public"]["Enums"]["categoria_veiculo"]
          id: string
          marca: string
          modelo: string
          potencia_max_kw: number
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          categoria?: Database["public"]["Enums"]["categoria_veiculo"]
          id?: string
          marca: string
          modelo: string
          potencia_max_kw: number
        }
        Update: {
          ano?: number | null
          categoria?: Database["public"]["Enums"]["categoria_veiculo"]
          id?: string
          marca?: string
          modelo?: string
          potencia_max_kw?: number
        }
        Relationships: []
      }
      modelo_veiculo_plugue: {
        Row: {
          modelo_id: string
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
        }
        ComputedFields: never
        Insert: {
          modelo_id: string
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
        }
        Update: {
          modelo_id?: string
          tipo_plugue?: Database["public"]["Enums"]["tipo_plugue"]
        }
        Relationships: [
          {
            foreignKeyName: "modelo_veiculo_plugue_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelo_veiculo"
            referencedColumns: ["id"]
          },
        ]
      }
      operadora: {
        Row: {
          criado_em: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      posto: {
        Row: {
          bairro: string | null
          cidade: string
          confirmacoes: number
          criado_em: string
          endereco: string
          estabelecimento_id: string | null
          fonte: string
          id: string
          id_externo: string | null
          latitude: number
          localizacao: unknown
          longitude: number
          nome: string
          operadora_id: string
          preco_kwh: number | null
          status_atual: Database["public"]["Enums"]["status_posto"] | null
          status_confirmado_em: string | null
          uf: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cidade: string
          confirmacoes?: number
          criado_em?: string
          endereco: string
          estabelecimento_id?: string | null
          fonte?: string
          id?: string
          id_externo?: string | null
          latitude: number
          localizacao?: never
          longitude: number
          nome: string
          operadora_id: string
          preco_kwh?: number | null
          status_atual?: Database["public"]["Enums"]["status_posto"] | null
          status_confirmado_em?: string | null
          uf: string
        }
        Update: {
          bairro?: string | null
          cidade?: string
          confirmacoes?: number
          criado_em?: string
          endereco?: string
          estabelecimento_id?: string | null
          fonte?: string
          id?: string
          id_externo?: string | null
          latitude?: number
          localizacao?: never
          longitude?: number
          nome?: string
          operadora_id?: string
          preco_kwh?: number | null
          status_atual?: Database["public"]["Enums"]["status_posto"] | null
          status_confirmado_em?: string | null
          uf?: string
        }
        Relationships: [
          {
            foreignKeyName: "posto_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posto_operadora_id_fkey"
            columns: ["operadora_id"]
            isOneToOne: false
            referencedRelation: "operadora"
            referencedColumns: ["id"]
          },
        ]
      }
      push_envio: {
        Row: {
          alerta_id: string
          criado_em: string
          id: string
        }
        ComputedFields: never
        Insert: {
          alerta_id: string
          criado_em?: string
          id?: string
        }
        Update: {
          alerta_id?: string
          criado_em?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_envio_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: false
            referencedRelation: "alerta"
            referencedColumns: ["id"]
          },
        ]
      }
      push_inscricao: {
        Row: {
          auth: string
          criado_em: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          criado_em?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          usuario_id?: string
        }
        Update: {
          auth?: string
          criado_em?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_inscricao_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      report: {
        Row: {
          criado_em: string
          descricao: string | null
          foto_path: string | null
          id: string
          motivo: Database["public"]["Enums"]["motivo_report"]
          posto_id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          descricao?: string | null
          foto_path?: string | null
          id?: string
          motivo: Database["public"]["Enums"]["motivo_report"]
          posto_id: string
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string
          descricao?: string | null
          foto_path?: string | null
          id?: string
          motivo?: Database["public"]["Enums"]["motivo_report"]
          posto_id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "posto_com_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario: {
        Row: {
          avisar_defeito: boolean
          avisar_livre: boolean
          avisar_ocupado: boolean
          criado_em: string
          desativada_em: string | null
          email: string
          id: string
          mostrar_nome_checkin: boolean
          nome: string
        }
        ComputedFields: never
        Insert: {
          avisar_defeito?: boolean
          avisar_livre?: boolean
          avisar_ocupado?: boolean
          criado_em?: string
          desativada_em?: string | null
          email: string
          id: string
          mostrar_nome_checkin?: boolean
          nome: string
        }
        Update: {
          avisar_defeito?: boolean
          avisar_livre?: boolean
          avisar_ocupado?: boolean
          criado_em?: string
          desativada_em?: string | null
          email?: string
          id?: string
          mostrar_nome_checkin?: boolean
          nome?: string
        }
        Relationships: []
      }
      veiculo: {
        Row: {
          criado_em: string
          id: string
          modelo_id: string | null
          potencia_max_kw: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          modelo_id?: string | null
          potencia_max_kw: number
          usuario_id: string
        }
        Update: {
          criado_em?: string
          id?: string
          modelo_id?: string | null
          potencia_max_kw?: number
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "veiculo_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelo_veiculo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculo_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculo_plugue: {
        Row: {
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
          veiculo_id: string
        }
        ComputedFields: never
        Insert: {
          tipo_plugue: Database["public"]["Enums"]["tipo_plugue"]
          veiculo_id: string
        }
        Update: {
          tipo_plugue?: Database["public"]["Enums"]["tipo_plugue"]
          veiculo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "veiculo_plugue_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculo"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      posto_com_status: {
        Row: {
          bairro: string | null
          cidade: string | null
          confirmacoes: number | null
          endereco: string | null
          estabelecimento_id: string | null
          id: string | null
          latitude: number | null
          longitude: number | null
          nome: string | null
          operadora: string | null
          operadora_id: string | null
          plugues: Database["public"]["Enums"]["tipo_plugue"][] | null
          potencia_max_kw: number | null
          preco_kwh: number | null
          status: string | null
          status_confirmado_em: string | null
          uf: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "posto_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posto_operadora_id_fkey"
            columns: ["operadora_id"]
            isOneToOne: false
            referencedRelation: "operadora"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      excluir_minha_conta: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      historico_checkins: {
        Args: { p_limite?: number; p_posto_id: string }
        Returns: {
          autor: string
          criado_em: string
          motivo: Database["public"]["Enums"]["motivo_report"]
          status: Database["public"]["Enums"]["status_posto"]
        }[]
      }
      pegar_envio_push: { Args: { p_id: string }; Returns: Json }
      postos_proximos: {
        Args: {
          p_lat: number
          p_lng: number
          p_raio_km?: number
          p_so_compativeis?: boolean
        }
        Returns: {
          bairro: string
          cidade: string
          confirmacoes: number
          distancia_m: number
          endereco: string
          id: string
          latitude: number
          longitude: number
          nome: string
          operadora: string
          plugues: Database["public"]["Enums"]["tipo_plugue"][]
          potencia_max_kw: number
          preco_kwh: number
          status: string
          status_confirmado_em: string
        }[]
      }
      registrar_push: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      relatos_recentes: {
        Args: { p_horas?: number; p_posto_id: string }
        Returns: {
          autor: string
          criado_em: string
          descricao: string
          foto_path: string
          id: string
          motivo: Database["public"]["Enums"]["motivo_report"]
        }[]
      }
    }
    Enums: {
      categoria_veiculo: "carro" | "duas_rodas"
      motivo_report:
        | "carregador_nao_liga"
        | "conector_danificado"
        | "nao_iniciou_recarga"
        | "posto_fechado"
        | "outro"
      status_posto: "livre" | "ocupado" | "defeito"
      tipo_estabelecimento:
        | "shopping"
        | "supermercado"
        | "posto_combustivel"
        | "hotel"
        | "restaurante"
        | "estacionamento"
        | "concessionaria"
        | "outro"
      tipo_plugue: "tipo_1" | "tipo_2" | "ccs1" | "ccs2" | "chademo" | "gbt"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      categoria_veiculo: ["carro", "duas_rodas"],
      motivo_report: [
        "carregador_nao_liga",
        "conector_danificado",
        "nao_iniciou_recarga",
        "posto_fechado",
        "outro",
      ],
      status_posto: ["livre", "ocupado", "defeito"],
      tipo_estabelecimento: [
        "shopping",
        "supermercado",
        "posto_combustivel",
        "hotel",
        "restaurante",
        "estacionamento",
        "concessionaria",
        "outro",
      ],
      tipo_plugue: ["tipo_1", "tipo_2", "ccs1", "ccs2", "chademo", "gbt"],
    },
  },
} as const
