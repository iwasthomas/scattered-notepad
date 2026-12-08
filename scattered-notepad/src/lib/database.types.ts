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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      classification_events: {
        Row: {
          created_at: string
          from_folder_id: string | null
          id: string
          memo_id: string
          to_folder_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_folder_id?: string | null
          id?: string
          memo_id: string
          to_folder_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          from_folder_id?: string | null
          id?: string
          memo_id?: string
          to_folder_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classification_events_memo_id_fkey"
            columns: ["memo_id"]
            isOneToOne: false
            referencedRelation: "memos"
            referencedColumns: ["id"]
          },
        ]
      }
      folders: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          is_todo: boolean
          name: string
          sort_order: number
          space: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_todo?: boolean
          name: string
          sort_order?: number
          space: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_todo?: boolean
          name?: string
          sort_order?: number
          space?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      memos: {
        Row: {
          archived_at: string | null
          body: string
          body_norm: string | null
          completed_at: string | null
          created_at: string
          folder_id: string | null
          id: string
          space: string
          updated_at: string
          user_id: string
          written_at: string | null
          written_at_source: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body: string
          body_norm?: never
          completed_at?: string | null
          created_at?: string
          folder_id?: string | null
          id: string
          space: string
          updated_at?: string
          user_id: string
          written_at?: string | null
          written_at_source?: string
        }
        Update: {
          archived_at?: string | null
          body?: string
          body_norm?: never
          completed_at?: string | null
          created_at?: string
          folder_id?: string | null
          id?: string
          space?: string
          updated_at?: string
          user_id?: string
          written_at?: string | null
          written_at_source?: string
        }
        Relationships: [
          {
            foreignKeyName: "memos_folder_id_user_id_space_fkey"
            columns: ["folder_id", "user_id", "space"]
            isOneToOne: false
            referencedRelation: "folders"
            referencedColumns: ["id", "user_id", "space"]
          },
        ]
      }
      spike_memos: {
        Row: {
          body: string
          body_norm: string | null
          created_at: string
          id: string
          n: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          body_norm?: never
          created_at?: string
          id?: string
          n: number
          user_id: string
        }
        Update: {
          body?: string
          body_norm?: never
          created_at?: string
          id?: string
          n?: number
          user_id?: string
        }
        Relationships: []
      }
      system_status: {
        Row: {
          key: string
          last_ok_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          last_ok_at?: string | null
          updated_at?: string
        }
        Update: {
          key?: string
          last_ok_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      completed_memos: {
        Args: { p_anchor?: string; p_period: string; p_space?: string }
        Returns: {
          archived_at: string | null
          body: string
          body_norm: string | null
          completed_at: string | null
          created_at: string
          folder_id: string | null
          id: string
          space: string
          updated_at: string
          user_id: string
          written_at: string | null
          written_at_source: string
        }[]
        SetofOptions: {
          from: "*"
          to: "memos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      keepalive: { Args: Record<PropertyKey, never>; Returns: string }
      norm_text: { Args: { t: string }; Returns: string }
      search_memos: {
        Args: {
          p_include_archived?: boolean
          p_query: string
          p_space?: string
        }
        Returns: {
          archived_at: string | null
          body: string
          body_norm: string | null
          completed_at: string | null
          created_at: string
          folder_id: string | null
          id: string
          space: string
          updated_at: string
          user_id: string
          written_at: string | null
          written_at_source: string
        }[]
        SetofOptions: {
          from: "*"
          to: "memos"
          isOneToOne: false
          isSetofReturn: true
        }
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

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
