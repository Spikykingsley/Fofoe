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
      ad_views: {
        Row: {
          ad_type: string
          block_id: string | null
          created_at: string
          id: string
          profile_id: string
          reward_coins: number | null
        }
        ComputedFields: never
        Insert: {
          ad_type: string
          block_id?: string | null
          created_at?: string
          id?: string
          profile_id: string
          reward_coins?: number | null
        }
        Update: {
          ad_type?: string
          block_id?: string | null
          created_at?: string
          id?: string
          profile_id?: string
          reward_coins?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_views_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admins: {
        Row: {
          created_at: string
          id: string
          note: string | null
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          telegram_id: number
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          telegram_id?: number
        }
        Relationships: []
      }
      ai_admin_actions: {
        Row: {
          action: string
          admin_telegram_id: number
          args: Json | null
          created_at: string
          id: string
          ok: boolean
          result: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_telegram_id: number
          args?: Json | null
          created_at?: string
          id?: string
          ok?: boolean
          result?: Json | null
        }
        Update: {
          action?: string
          admin_telegram_id?: number
          args?: Json | null
          created_at?: string
          id?: string
          ok?: boolean
          result?: Json | null
        }
        Relationships: []
      }
      ai_admin_messages: {
        Row: {
          admin_telegram_id: number
          content: string
          created_at: string
          id: string
          meta: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          admin_telegram_id: number
          content: string
          created_at?: string
          id?: string
          meta?: Json | null
          role: string
        }
        Update: {
          admin_telegram_id?: number
          content?: string
          created_at?: string
          id?: string
          meta?: Json | null
          role?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          ad_coin_reward: number
          ad_cooldown_seconds: number
          ad_network_primary: string
          ad_on_boost_enabled: boolean
          ad_on_checkin_enabled: boolean
          ad_on_tap_enabled: boolean
          ad_on_tap_every_taps: number
          ad_on_task_enabled: boolean
          ads_enabled: boolean
          adsgram_block_id: string
          ai_admin_autonomous: boolean
          ai_admin_enabled: boolean
          announcement: string | null
          auto_interstitial_enabled: boolean
          auto_interstitial_minutes: number
          base_energy_max: number
          base_tap_power: number
          daily_ad_limit: number
          daily_rewards: NonNullable<Json>
          energy_regen_seconds: number
          game_daily_reward_cap: number
          games_enabled: boolean
          id: boolean
          maintenance_mode: boolean
          min_withdrawal_stars: number
          min_withdrawal_ton: number
          monetag_zone_id: string
          referral_bonus: number
          stars_rate: number
          tap_ad_cooldown_seconds: number
          task_ad_cooldown_seconds: number
          ton_rate: number
          ton_withdrawals_enabled: boolean
          updated_at: string
          withdrawals_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          ad_coin_reward?: number
          ad_cooldown_seconds?: number
          ad_network_primary?: string
          ad_on_boost_enabled?: boolean
          ad_on_checkin_enabled?: boolean
          ad_on_tap_enabled?: boolean
          ad_on_tap_every_taps?: number
          ad_on_task_enabled?: boolean
          ads_enabled?: boolean
          adsgram_block_id?: string
          ai_admin_autonomous?: boolean
          ai_admin_enabled?: boolean
          announcement?: string | null
          auto_interstitial_enabled?: boolean
          auto_interstitial_minutes?: number
          base_energy_max?: number
          base_tap_power?: number
          daily_ad_limit?: number
          daily_rewards?: NonNullable<Json>
          energy_regen_seconds?: number
          game_daily_reward_cap?: number
          games_enabled?: boolean
          id?: boolean
          maintenance_mode?: boolean
          min_withdrawal_stars?: number
          min_withdrawal_ton?: number
          monetag_zone_id?: string
          referral_bonus?: number
          stars_rate?: number
          tap_ad_cooldown_seconds?: number
          task_ad_cooldown_seconds?: number
          ton_rate?: number
          ton_withdrawals_enabled?: boolean
          updated_at?: string
          withdrawals_enabled?: boolean
        }
        Update: {
          ad_coin_reward?: number
          ad_cooldown_seconds?: number
          ad_network_primary?: string
          ad_on_boost_enabled?: boolean
          ad_on_checkin_enabled?: boolean
          ad_on_tap_enabled?: boolean
          ad_on_tap_every_taps?: number
          ad_on_task_enabled?: boolean
          ads_enabled?: boolean
          adsgram_block_id?: string
          ai_admin_autonomous?: boolean
          ai_admin_enabled?: boolean
          announcement?: string | null
          auto_interstitial_enabled?: boolean
          auto_interstitial_minutes?: number
          base_energy_max?: number
          base_tap_power?: number
          daily_ad_limit?: number
          daily_rewards?: NonNullable<Json>
          energy_regen_seconds?: number
          game_daily_reward_cap?: number
          games_enabled?: boolean
          id?: boolean
          maintenance_mode?: boolean
          min_withdrawal_stars?: number
          min_withdrawal_ton?: number
          monetag_zone_id?: string
          referral_bonus?: number
          stars_rate?: number
          tap_ad_cooldown_seconds?: number
          task_ad_cooldown_seconds?: number
          ton_rate?: number
          ton_withdrawals_enabled?: boolean
          updated_at?: string
          withdrawals_enabled?: boolean
        }
        Relationships: []
      }
      daily_checkins: {
        Row: {
          checkin_date: string
          created_at: string
          day_number: number
          id: string
          profile_id: string
          reward: number
        }
        ComputedFields: never
        Insert: {
          checkin_date: string
          created_at?: string
          day_number: number
          id?: string
          profile_id: string
          reward: number
        }
        Update: {
          checkin_date?: string
          created_at?: string
          day_number?: number
          id?: string
          profile_id?: string
          reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_checkins_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_scores: {
        Row: {
          created_at: string
          game: string
          id: string
          profile_id: string
          reward_coins: number
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game: string
          id?: string
          profile_id: string
          reward_coins?: number
          score?: number
        }
        Update: {
          created_at?: string
          game?: string
          id?: string
          profile_id?: string
          reward_coins?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_scores_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          coins: number
          created_at: string
          daily_streak: number
          energy: number
          energy_max: number
          energy_regen: number
          energy_updated_at: string
          first_name: string | null
          id: string
          language_code: string | null
          last_checkin_date: string | null
          last_name: string | null
          level: number
          photo_url: string | null
          referrals_count: number
          referrer_id: string | null
          tap_power: number
          telegram_id: number
          ton_wallet: string | null
          total_earned: number
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          coins?: number
          created_at?: string
          daily_streak?: number
          energy?: number
          energy_max?: number
          energy_regen?: number
          energy_updated_at?: string
          first_name?: string | null
          id?: string
          language_code?: string | null
          last_checkin_date?: string | null
          last_name?: string | null
          level?: number
          photo_url?: string | null
          referrals_count?: number
          referrer_id?: string | null
          tap_power?: number
          telegram_id: number
          ton_wallet?: string | null
          total_earned?: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          coins?: number
          created_at?: string
          daily_streak?: number
          energy?: number
          energy_max?: number
          energy_regen?: number
          energy_updated_at?: string
          first_name?: string | null
          id?: string
          language_code?: string | null
          last_checkin_date?: string | null
          last_name?: string | null
          level?: number
          photo_url?: string | null
          referrals_count?: number
          referrer_id?: string | null
          tap_power?: number
          telegram_id?: number
          ton_wallet?: string | null
          total_earned?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          active: boolean
          auto_approve: boolean
          cooldown_minutes: number
          created_at: string
          description: string | null
          ends_at: string | null
          frequency: string
          icon: string | null
          id: string
          max_completions_per_user: number
          max_total_completions: number
          proof_instructions: string | null
          proof_type: string
          requires_ad: boolean
          requires_proof: boolean
          reward: number
          slug: string
          sort_order: number
          starts_at: string | null
          target_url: string | null
          task_type: string
          title: string
          total_completions: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_approve?: boolean
          cooldown_minutes?: number
          created_at?: string
          description?: string | null
          ends_at?: string | null
          frequency?: string
          icon?: string | null
          id?: string
          max_completions_per_user?: number
          max_total_completions?: number
          proof_instructions?: string | null
          proof_type?: string
          requires_ad?: boolean
          requires_proof?: boolean
          reward: number
          slug: string
          sort_order?: number
          starts_at?: string | null
          target_url?: string | null
          task_type: string
          title: string
          total_completions?: number
        }
        Update: {
          active?: boolean
          auto_approve?: boolean
          cooldown_minutes?: number
          created_at?: string
          description?: string | null
          ends_at?: string | null
          frequency?: string
          icon?: string | null
          id?: string
          max_completions_per_user?: number
          max_total_completions?: number
          proof_instructions?: string | null
          proof_type?: string
          requires_ad?: boolean
          requires_proof?: boolean
          reward?: number
          slug?: string
          sort_order?: number
          starts_at?: string | null
          target_url?: string | null
          task_type?: string
          title?: string
          total_completions?: number
        }
        Relationships: []
      }
      user_boosts: {
        Row: {
          boost_type: string
          created_at: string
          expires_at: string
          id: string
          multiplier: number
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          boost_type: string
          created_at?: string
          expires_at: string
          id?: string
          multiplier?: number
          profile_id: string
        }
        Update: {
          boost_type?: string
          created_at?: string
          expires_at?: string
          id?: string
          multiplier?: number
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_boosts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_tasks: {
        Row: {
          completed_at: string
          id: string
          profile_id: string
          proof_text: string | null
          proof_url: string | null
          review_note: string | null
          reviewed_at: string | null
          status: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          profile_id: string
          proof_text?: string | null
          proof_url?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          task_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          profile_id?: string
          proof_text?: string | null
          proof_url?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tasks_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawals: {
        Row: {
          coins_spent: number
          created_at: string
          id: string
          method: string
          note: string | null
          processed_at: string | null
          profile_id: string
          stars_amount: number
          status: string
          telegram_charge_id: string | null
          ton_amount: number
          ton_wallet: string | null
        }
        ComputedFields: never
        Insert: {
          coins_spent: number
          created_at?: string
          id?: string
          method?: string
          note?: string | null
          processed_at?: string | null
          profile_id: string
          stars_amount: number
          status?: string
          telegram_charge_id?: string | null
          ton_amount?: number
          ton_wallet?: string | null
        }
        Update: {
          coins_spent?: number
          created_at?: string
          id?: string
          method?: string
          note?: string | null
          processed_at?: string | null
          profile_id?: string
          stars_amount?: number
          status?: string
          telegram_charge_id?: string | null
          ton_amount?: number
          ton_wallet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "withdrawals_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_balance: {
        Args: { p_delta: number; p_profile: string }
        Returns: Json
      }
      admin_resolve_payout: {
        Args: { p_note: string; p_status: string; p_withdrawal: string }
        Returns: Json
      }
      admin_review_proof: {
        Args: { p_approve: boolean; p_note: string; p_submission: string }
        Returns: Json
      }
      claim_ai_admin_action: {
        Args: { p_action: string; p_admin: number; p_approve: boolean }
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
  public: {
    Enums: {},
  },
} as const
