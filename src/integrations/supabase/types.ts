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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      issue_reports: {
        Row: {
          attachment_name: string | null
          content: string
          created_at: string
          id: string
          reporter_id: string
          reservation_id: string | null
          resolve_note: string | null
          resolved_at: string | null
          room_id: string
          status: Database["public"]["Enums"]["issue_status"]
        }
        Insert: {
          attachment_name?: string | null
          content: string
          created_at?: string
          id?: string
          reporter_id: string
          reservation_id?: string | null
          resolve_note?: string | null
          resolved_at?: string | null
          room_id: string
          status?: Database["public"]["Enums"]["issue_status"]
        }
        Update: {
          attachment_name?: string | null
          content?: string
          created_at?: string
          id?: string
          reporter_id?: string
          reservation_id?: string | null
          resolve_note?: string | null
          resolved_at?: string | null
          room_id?: string
          status?: Database["public"]["Enums"]["issue_status"]
        }
        Relationships: [
          {
            foreignKeyName: "issue_reports_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issue_reports_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issue_reports_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          link?: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      periods: {
        Row: {
          end_time: string
          id: string
          label: string
          order_no: number
          start_time: string
        }
        Insert: {
          end_time: string
          id: string
          label: string
          order_no: number
          start_time: string
        }
        Update: {
          end_time?: string
          id?: string
          label?: string
          order_no?: number
          start_time?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          last_seen_at: string | null
          name: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          id: string
          last_seen_at?: string | null
          name: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          last_seen_at?: string | null
          name?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      reservations: {
        Row: {
          checklist_done_at: string | null
          created_at: string
          date: string
          decided_at: string | null
          decided_by: string | null
          headcount: number | null
          id: string
          period_ids: string[]
          purpose: string
          reject_reason: string | null
          room_id: string
          status: Database["public"]["Enums"]["reservation_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          checklist_done_at?: string | null
          created_at?: string
          date: string
          decided_at?: string | null
          decided_by?: string | null
          headcount?: number | null
          id?: string
          period_ids: string[]
          purpose?: string
          reject_reason?: string | null
          room_id: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          checklist_done_at?: string | null
          created_at?: string
          date?: string
          decided_at?: string | null
          decided_by?: string | null
          headcount?: number | null
          id?: string
          period_ids?: string[]
          purpose?: string
          reject_reason?: string | null
          room_id?: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_fixed_slots: {
        Row: {
          created_at: string
          day_idx: number
          entry_id: string
          label: string
          period_id: string
          room_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          day_idx: number
          entry_id: string
          label?: string
          period_id: string
          room_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_idx?: number
          entry_id?: string
          label?: string
          period_id?: string
          room_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_fixed_slots_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: true
            referencedRelation: "schedule_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_fixed_slots_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_fixed_slots_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_managers: {
        Row: {
          created_at: string
          room_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_managers_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          booking_mode: Database["public"]["Enums"]["booking_mode"]
          capacity: number
          checklist: string[]
          created_at: string
          id: string
          is_active: boolean
          location: string
          name: string
          updated_at: string
        }
        Insert: {
          booking_mode?: Database["public"]["Enums"]["booking_mode"]
          capacity?: number
          checklist?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          location?: string
          name: string
          updated_at?: string
        }
        Update: {
          booking_mode?: Database["public"]["Enums"]["booking_mode"]
          capacity?: number
          checklist?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          location?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      schedule_entries: {
        Row: {
          created_at: string
          day_idx: number
          id: string
          kind: Database["public"]["Enums"]["schedule_kind"]
          label: string
          period_id: string
          room_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_idx: number
          id?: string
          kind?: Database["public"]["Enums"]["schedule_kind"]
          label?: string
          period_id: string
          room_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_idx?: number
          id?: string
          kind?: Database["public"]["Enums"]["schedule_kind"]
          label?: string
          period_id?: string
          room_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_entries_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_entries_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      slot_overrides: {
        Row: {
          created_at: string
          date: string
          id: string
          owner_id: string
          period_id: string
          room_id: string
          status: Database["public"]["Enums"]["slot_override_status"]
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          owner_id: string
          period_id: string
          room_id: string
          status: Database["public"]["Enums"]["slot_override_status"]
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          owner_id?: string
          period_id?: string
          room_id?: string
          status?: Database["public"]["Enums"]["slot_override_status"]
        }
        Relationships: [
          {
            foreignKeyName: "slot_overrides_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slot_overrides_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      reservations_public: {
        Row: {
          date: string | null
          id: string | null
          period_ids: string[] | null
          room_id: string | null
          status: Database["public"]["Enums"]["reservation_status"] | null
          user_id: string | null
          user_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_usage_stats: {
        Args: { _from: string; _to: string }
        Returns: {
          bucket: string
          occupancy_rate: number
          reservation_count: number
          room_id: string
          room_name: string
        }[]
      }
      notify: {
        Args: {
          _body: string
          _link: string
          _title: string
          _type: string
          _user_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "teacher" | "room_manager" | "admin"
      booking_mode: "fcfs" | "approval"
      issue_status: "open" | "resolved"
      reservation_status: "confirmed" | "pending" | "rejected" | "cancelled"
      schedule_kind: "class" | "duty"
      slot_override_status: "released" | "blocked"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["teacher", "room_manager", "admin"],
      booking_mode: ["fcfs", "approval"],
      issue_status: ["open", "resolved"],
      reservation_status: ["confirmed", "pending", "rejected", "cancelled"],
      schedule_kind: ["class", "duty"],
      slot_override_status: ["released", "blocked"],
    },
  },
} as const
