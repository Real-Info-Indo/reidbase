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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string
          id: string
          note: string | null
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          wix_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          wix_user_id?: string
        }
        Relationships: []
      }
      affiliate_attributions: {
        Row: {
          affiliate_id: string
          attributed_at: string
          created_at: string
          first_paid_at: string | null
          first_paid_tier: string | null
          locked_until: string
          notes: string | null
          source: string
          updated_at: string
          wix_plan_names: string[]
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          attributed_at?: string
          created_at?: string
          first_paid_at?: string | null
          first_paid_tier?: string | null
          locked_until?: string
          notes?: string | null
          source: string
          updated_at?: string
          wix_plan_names?: string[]
          wix_user_id: string
        }
        Update: {
          affiliate_id?: string
          attributed_at?: string
          created_at?: string
          first_paid_at?: string | null
          first_paid_tier?: string | null
          locked_until?: string
          notes?: string | null
          source?: string
          updated_at?: string
          wix_plan_names?: string[]
          wix_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_attributions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_clicks: {
        Row: {
          affiliate_id: string
          created_at: string
          id: string
          landing_path: string | null
          referrer: string | null
          user_agent: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          visitor_id: string | null
          wix_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          id?: string
          landing_path?: string | null
          referrer?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id?: string | null
          wix_user_id?: string | null
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          id?: string
          landing_path?: string | null
          referrer?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id?: string | null
          wix_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_clicks_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          active: boolean
          commission_rate: number
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          slug: string
          updated_at: string
          wix_coupon_code: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          commission_rate?: number
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          slug: string
          updated_at?: string
          wix_coupon_code?: string | null
        }
        Update: {
          active?: boolean
          commission_rate?: number
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          slug?: string
          updated_at?: string
          wix_coupon_code?: string | null
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_name: string
          event_type: string
          id: string
          metadata: Json | null
          page_path: string | null
          session_id: string | null
          wix_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          event_type: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          session_id?: string | null
          wix_user_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          session_id?: string | null
          wix_user_id?: string | null
        }
        Relationships: []
      }
      appraisal_requests: {
        Row: {
          admin_notes: string | null
          average_daily_rate: string | null
          average_occupancy: string | null
          bathrooms: string | null
          bedrooms: string | null
          construction_budget: string | null
          consultant_budget: string | null
          created_at: string
          currently_operational: string | null
          description: string | null
          ffe_budget: string | null
          files: NonNullable<Json>
          id: string
          internal_size: string | null
          land_size: string | null
          land_zone: string | null
          landscaping_budget: string | null
          lease_term: string | null
          location: string | null
          overheads: string | null
          ownership_type: string | null
          property_status: string | null
          property_type: string | null
          property_website: string | null
          reviewed_at: string | null
          status: string
          wix_user_email: string | null
          wix_user_id: string | null
          wix_user_name: string | null
          year_built: string | null
          years_operating: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          average_daily_rate?: string | null
          average_occupancy?: string | null
          bathrooms?: string | null
          bedrooms?: string | null
          construction_budget?: string | null
          consultant_budget?: string | null
          created_at?: string
          currently_operational?: string | null
          description?: string | null
          ffe_budget?: string | null
          files?: NonNullable<Json>
          id?: string
          internal_size?: string | null
          land_size?: string | null
          land_zone?: string | null
          landscaping_budget?: string | null
          lease_term?: string | null
          location?: string | null
          overheads?: string | null
          ownership_type?: string | null
          property_status?: string | null
          property_type?: string | null
          property_website?: string | null
          reviewed_at?: string | null
          status?: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
          year_built?: string | null
          years_operating?: string | null
        }
        Update: {
          admin_notes?: string | null
          average_daily_rate?: string | null
          average_occupancy?: string | null
          bathrooms?: string | null
          bedrooms?: string | null
          construction_budget?: string | null
          consultant_budget?: string | null
          created_at?: string
          currently_operational?: string | null
          description?: string | null
          ffe_budget?: string | null
          files?: NonNullable<Json>
          id?: string
          internal_size?: string | null
          land_size?: string | null
          land_zone?: string | null
          landscaping_budget?: string | null
          lease_term?: string | null
          location?: string | null
          overheads?: string | null
          ownership_type?: string | null
          property_status?: string | null
          property_type?: string | null
          property_website?: string | null
          reviewed_at?: string | null
          status?: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
          year_built?: string | null
          years_operating?: string | null
        }
        Relationships: []
      }
      appraisal_upload_attempts: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string
        }
        Relationships: []
      }
      chat_feedback: {
        Row: {
          comment: string | null
          conversation_id: string
          created_at: string
          id: string
          message_index: number | null
          rating: string
          wix_user_email: string | null
          wix_user_id: string | null
          wix_user_name: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          message_index?: number | null
          rating: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Update: {
          comment?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          message_index?: number | null
          rating?: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Relationships: []
      }
      chat_flags: {
        Row: {
          admin_notes: string | null
          category: string
          conversation_id: string
          created_at: string
          details: string | null
          flagged_message: string
          id: string
          reviewed: boolean
          severity: string
          wix_user_email: string | null
          wix_user_id: string | null
          wix_user_name: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          category?: string
          conversation_id: string
          created_at?: string
          details?: string | null
          flagged_message: string
          id?: string
          reviewed?: boolean
          severity?: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Update: {
          admin_notes?: string | null
          category?: string
          conversation_id?: string
          created_at?: string
          details?: string | null
          flagged_message?: string
          id?: string
          reviewed?: boolean
          severity?: string
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Relationships: []
      }
      chat_logs: {
        Row: {
          conversation_id: string
          copy_count: number
          created_at: string
          deleted_at: string | null
          dislikes: number
          folder_id: string | null
          id: string
          likes: number
          message_count: number
          messages: NonNullable<Json>
          pinned: boolean
          search_mode: string | null
          summary: string | null
          summary_message_count: number | null
          summary_updated_at: string | null
          title: string
          updated_at: string
          user_tier: string | null
          wix_user_email: string | null
          wix_user_id: string | null
          wix_user_name: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          copy_count?: number
          created_at?: string
          deleted_at?: string | null
          dislikes?: number
          folder_id?: string | null
          id?: string
          likes?: number
          message_count?: number
          messages?: NonNullable<Json>
          pinned?: boolean
          search_mode?: string | null
          summary?: string | null
          summary_message_count?: number | null
          summary_updated_at?: string | null
          title?: string
          updated_at?: string
          user_tier?: string | null
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Update: {
          conversation_id?: string
          copy_count?: number
          created_at?: string
          deleted_at?: string | null
          dislikes?: number
          folder_id?: string | null
          id?: string
          likes?: number
          message_count?: number
          messages?: NonNullable<Json>
          pinned?: boolean
          search_mode?: string | null
          summary?: string | null
          summary_message_count?: number | null
          summary_updated_at?: string | null
          title?: string
          updated_at?: string
          user_tier?: string | null
          wix_user_email?: string | null
          wix_user_id?: string | null
          wix_user_name?: string | null
        }
        Relationships: []
      }
      folders: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          name: string
          updated_at?: string
          wix_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          wix_user_id?: string
        }
        Relationships: []
      }
      reid_dashboard_cache: {
        Row: {
          computed_at: string
          filters_key: string
          module: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          filters_key: string
          module: string
          payload: NonNullable<Json>
        }
        Update: {
          computed_at?: string
          filters_key?: string
          module?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      reid_properties: {
        Row: {
          availability: string | null
          bathrooms: number | null
          bedrooms: number | null
          build_size_sqm: number | null
          contract_type: string | null
          days_listed: number | null
          fsr: string | null
          id: string | null
          land_size_sqm: number | null
          location: string | null
          off_plan: string | null
          price_idr: number | null
          price_per_sqm_usd: number | null
          price_per_year_usd: number | null
          price_usd: number | null
          property_type: string | null
          region: string | null
          scrape_date: string | null
          sold_date: string | null
          uqid: number
          years: number | null
        }
        ComputedFields: never
        Insert: {
          availability?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          build_size_sqm?: number | null
          contract_type?: string | null
          days_listed?: number | null
          fsr?: string | null
          id?: string | null
          land_size_sqm?: number | null
          location?: string | null
          off_plan?: string | null
          price_idr?: number | null
          price_per_sqm_usd?: number | null
          price_per_year_usd?: number | null
          price_usd?: number | null
          property_type?: string | null
          region?: string | null
          scrape_date?: string | null
          sold_date?: string | null
          uqid: number
          years?: number | null
        }
        Update: {
          availability?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          build_size_sqm?: number | null
          contract_type?: string | null
          days_listed?: number | null
          fsr?: string | null
          id?: string | null
          land_size_sqm?: number | null
          location?: string | null
          off_plan?: string | null
          price_idr?: number | null
          price_per_sqm_usd?: number | null
          price_per_year_usd?: number | null
          price_usd?: number | null
          property_type?: string | null
          region?: string | null
          scrape_date?: string | null
          sold_date?: string | null
          uqid?: number
          years?: number | null
        }
        Relationships: []
      }
      reid_rentals: {
        Row: {
          beds: number | null
          count: number | null
          date: string | null
          id: number
          location: string | null
          mgmt: string | null
          monthly_usd: number | null
          occupancy: number | null
          rate_usd: number | null
          region: string | null
          total_usd: number | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          beds?: number | null
          count?: number | null
          date?: string | null
          id?: number
          location?: string | null
          mgmt?: string | null
          monthly_usd?: number | null
          occupancy?: number | null
          rate_usd?: number | null
          region?: string | null
          total_usd?: number | null
          type?: string | null
        }
        Update: {
          beds?: number | null
          count?: number | null
          date?: string | null
          id?: number
          location?: string | null
          mgmt?: string | null
          monthly_usd?: number | null
          occupancy?: number | null
          rate_usd?: number | null
          region?: string | null
          total_usd?: number | null
          type?: string | null
        }
        Relationships: []
      }
      reid_response_checks: {
        Row: {
          block_type: string | null
          check_id: string
          conversation_id: string | null
          created_at: string
          data_path: string
          findings: NonNullable<Json>
          function_version: string
          id: number
          mode: string
          outcome: string
          prompt_version: string
          reply_id: string
          severity: string
          tier: string
        }
        ComputedFields: never
        Insert: {
          block_type?: string | null
          check_id: string
          conversation_id?: string | null
          created_at?: string
          data_path: string
          findings?: NonNullable<Json>
          function_version: string
          id?: never
          mode: string
          outcome: string
          prompt_version: string
          reply_id: string
          severity: string
          tier: string
        }
        Update: {
          block_type?: string | null
          check_id?: string
          conversation_id?: string | null
          created_at?: string
          data_path?: string
          findings?: NonNullable<Json>
          function_version?: string
          id?: never
          mode?: string
          outcome?: string
          prompt_version?: string
          reply_id?: string
          severity?: string
          tier?: string
        }
        Relationships: []
      }
      report_downloads: {
        Row: {
          created_at: string
          id: string
          report_key: string
          report_type: string
          storage_path: string
          user_tier: string | null
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          report_key: string
          report_type: string
          storage_path: string
          user_tier?: string | null
          wix_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          report_key?: string
          report_type?: string
          storage_path?: string
          user_tier?: string | null
          wix_user_id?: string
        }
        Relationships: []
      }
      shared_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          search_mode: string | null
          sharer_name: string | null
          sharer_tier: string | null
          sharer_wix_user_id: string | null
          source_conversation_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          messages?: NonNullable<Json>
          search_mode?: string | null
          sharer_name?: string | null
          sharer_tier?: string | null
          sharer_wix_user_id?: string | null
          source_conversation_id?: string | null
          title?: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          search_mode?: string | null
          sharer_name?: string | null
          sharer_tier?: string | null
          sharer_wix_user_id?: string | null
          source_conversation_id?: string | null
          title?: string
        }
        Relationships: []
      }
      user_entitlements: {
        Row: {
          created_at: string
          expires_at: string | null
          refreshed_at: string
          source: string
          tier: string
          updated_at: string
          wix_plan_names: string[] | null
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          refreshed_at?: string
          source?: string
          tier?: string
          updated_at?: string
          wix_plan_names?: string[] | null
          wix_user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          refreshed_at?: string
          source?: string
          tier?: string
          updated_at?: string
          wix_plan_names?: string[] | null
          wix_user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          about: string | null
          business: string | null
          created_at: string
          display_name: string | null
          email: string | null
          free_prompts_date: string | null
          free_prompts_today: number
          id: string
          last_login: string | null
          nickname: string | null
          occupation: string | null
          tier: string | null
          updated_at: string
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          business?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          free_prompts_date?: string | null
          free_prompts_today?: number
          id?: string
          last_login?: string | null
          nickname?: string | null
          occupation?: string | null
          tier?: string | null
          updated_at?: string
          wix_user_id: string
        }
        Update: {
          about?: string | null
          business?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          free_prompts_date?: string | null
          free_prompts_today?: number
          id?: string
          last_login?: string | null
          nickname?: string | null
          occupation?: string | null
          tier?: string | null
          updated_at?: string
          wix_user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          id: string
          last_seen: string
          session_id: string
          wix_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen?: string
          session_id: string
          wix_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen?: string
          session_id?: string
          wix_user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      reid_response_checks_daily: {
        Row: {
          applicable: number | null
          check_id: string | null
          corrected: number | null
          day: string | null
          failed: number | null
          function_version: string | null
          high_severity: number | null
          mode: string | null
          passed: number | null
          prompt_version: string | null
          tier: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_analytics_summary: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_campaign_analytics: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_user_aggregates: { Args: Record<PropertyKey, never>; Returns: Json }
      check_and_increment_free_prompt: {
        Args: { p_daily_limit?: number; p_wix_user_id: string }
        Returns: boolean
      }
      execute_readonly_query: { Args: { query_text: string }; Returns: Json }
      has_admin: { Args: { _wix_user_id: string }; Returns: boolean }
      increment_chat_feedback_counter: {
        Args: { _conversation_id: string; _kind: string; _wix_user_id: string }
        Returns: number
      }
      record_appraisal_upload_attempt: {
        Args: { p_ip_hash: string; p_limit?: number; p_window_seconds?: number }
        Returns: boolean
      }
      reid_dashboard_filter_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      reid_dashboard_metrics: {
        Args: { p_filters?: Json; p_module: string }
        Returns: Json
      }
      reid_dashboard_metrics_cached: {
        Args: { p_filters: Json; p_max_age_seconds?: number; p_module: string }
        Returns: Json
      }
      reid_filtered_properties: {
        Args: { f: Json }
        Returns: {
          availability: string | null
          bathrooms: number | null
          bedrooms: number | null
          build_size_sqm: number | null
          contract_type: string | null
          days_listed: number | null
          fsr: string | null
          id: string | null
          land_size_sqm: number | null
          location: string | null
          off_plan: string | null
          price_idr: number | null
          price_per_sqm_usd: number | null
          price_per_year_usd: number | null
          price_usd: number | null
          property_type: string | null
          region: string | null
          scrape_date: string | null
          sold_date: string | null
          uqid: number
          years: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "reid_properties"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reid_filtered_rentals: {
        Args: { f: Json }
        Returns: {
          beds: number | null
          count: number | null
          date: string | null
          id: number
          location: string | null
          mgmt: string | null
          monthly_usd: number | null
          occupancy: number | null
          rate_usd: number | null
          region: string | null
          total_usd: number | null
          type: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "reid_rentals"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reid_month: { Args: { t: string }; Returns: string }
      reid_yoy: { Args: { cur: number; prior: number }; Returns: number }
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
