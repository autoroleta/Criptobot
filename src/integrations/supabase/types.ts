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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      academy_completions: {
        Row: {
          completed_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_completions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lessons: {
        Row: {
          cover_path: string | null
          created_at: string
          duration_seconds: number
          explanation: string
          id: string
          position: number
          published: boolean
          summary: string
          title: string
          video_path: string
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          created_at?: string
          duration_seconds?: number
          explanation?: string
          id?: string
          position?: number
          published?: boolean
          summary?: string
          title: string
          video_path: string
        }
        Update: {
          cover_path?: string | null
          created_at?: string
          duration_seconds?: number
          explanation?: string
          id?: string
          position?: number
          published?: boolean
          summary?: string
          title?: string
          video_path?: string
        }
        Relationships: []
      }
      autoroleta_profiles: {
        Row: {
          created_at: string
          display_currency: string
          email: string | null
          name: string
          phone: string
          updated_at: string
          user_id: string
          whatsapp_support_opt_in_at: string | null
          whatsapp_support_opt_in_source: string | null
          whatsapp_support_opt_out_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_currency?: string
          email?: string | null
          name: string
          phone: string
          updated_at?: string
          user_id: string
          whatsapp_support_opt_in_at?: string | null
          whatsapp_support_opt_in_source?: string | null
          whatsapp_support_opt_out_at?: string | null
        }
        Update: {
          created_at?: string
          display_currency?: string
          email?: string | null
          name?: string
          phone?: string
          updated_at?: string
          user_id?: string
          whatsapp_support_opt_in_at?: string | null
          whatsapp_support_opt_in_source?: string | null
          whatsapp_support_opt_out_at?: string | null
        }
        Relationships: []
      }
      bacbo_resultados: {
        Row: {
          banker_dice: number[] | null
          banker_total: number | null
          created_at: string
          id: string
          player_dice: number[] | null
          player_total: number | null
          resultado: string
        }
        ComputedFields: never
        Insert: {
          banker_dice?: number[] | null
          banker_total?: number | null
          created_at?: string
          id?: string
          player_dice?: number[] | null
          player_total?: number | null
          resultado: string
        }
        Update: {
          banker_dice?: number[] | null
          banker_total?: number | null
          created_at?: string
          id?: string
          player_dice?: number[] | null
          player_total?: number | null
          resultado?: string
        }
        Relationships: []
      }
      bot_messages_roleta: {
        Row: {
          id: string
          is_broadcast: boolean | null
          message_text: string
          sent_at: string | null
          sent_by: string | null
          telegram_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_broadcast?: boolean | null
          message_text: string
          sent_at?: string | null
          sent_by?: string | null
          telegram_user_id?: string | null
        }
        Update: {
          id?: string
          is_broadcast?: boolean | null
          message_text?: string
          sent_at?: string | null
          sent_by?: string | null
          telegram_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_messages_roleta_telegram_user_id_fkey"
            columns: ["telegram_user_id"]
            isOneToOne: false
            referencedRelation: "telegram_users_roleta"
            referencedColumns: ["id"]
          },
        ]
      }
      cakto_orders: {
        Row: {
          amount: number
          cakto_id: string | null
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          dedupe_key: string | null
          id: string
          license_id: string | null
          notes: string | null
          offer_code: string | null
          paid_at: string | null
          payment_method: string | null
          plan: string | null
          product: string
          raw_payload: Json | null
          refund_requested: boolean
          refunded_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          cakto_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          dedupe_key?: string | null
          id?: string
          license_id?: string | null
          notes?: string | null
          offer_code?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan?: string | null
          product?: string
          raw_payload?: Json | null
          refund_requested?: boolean
          refunded_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cakto_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          dedupe_key?: string | null
          id?: string
          license_id?: string | null
          notes?: string | null
          offer_code?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan?: string | null
          product?: string
          raw_payload?: Json | null
          refund_requested?: boolean
          refunded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cakto_products: {
        Row: {
          checkout_url: string
          created_at: string
          id: string
          is_active: boolean
          offer_code: string | null
          plan: string
          price: number
          product: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkout_url?: string
          created_at?: string
          id?: string
          is_active?: boolean
          offer_code?: string | null
          plan: string
          price?: number
          product?: string
          updated_at?: string
        }
        Update: {
          checkout_url?: string
          created_at?: string
          id?: string
          is_active?: boolean
          offer_code?: string | null
          plan?: string
          price?: number
          product?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalog_consumer_state: {
        Row: {
          cursor_seq: number
          last_error: string | null
          last_error_at: string | null
          last_success_at: string | null
          product_id: string
          source_instance_id: string
          subscription_key: string
        }
        ComputedFields: never
        Insert: {
          cursor_seq?: number
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          product_id: string
          source_instance_id: string
          subscription_key: string
        }
        Update: {
          cursor_seq?: number
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          product_id?: string
          source_instance_id?: string
          subscription_key?: string
        }
        Relationships: []
      }
      catalog_rounds: {
        Row: {
          game_id: string
          number: number
          observed_at: string
          provider: string
          received_at: string
          source_instance_id: string
          source_seq: number
          table_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          number: number
          observed_at: string
          provider: string
          received_at?: string
          source_instance_id: string
          source_seq: number
          table_id: string
          table_name: string
        }
        Update: {
          game_id?: string
          number?: number
          observed_at?: string
          provider?: string
          received_at?: string
          source_instance_id?: string
          source_seq?: number
          table_id?: string
          table_name?: string
        }
        Relationships: []
      }
      community_events: {
        Row: {
          ad_id: string | null
          adset_id: string | null
          campaign_id: string | null
          created_at: string
          cta_position: string | null
          device_type: string | null
          event_name: string
          fbclid: string | null
          id: string
          page_path: string
          referrer: string | null
          session_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          adset_id?: string | null
          campaign_id?: string | null
          created_at?: string
          cta_position?: string | null
          device_type?: string | null
          event_name: string
          fbclid?: string | null
          id?: string
          page_path?: string
          referrer?: string | null
          session_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          ad_id?: string | null
          adset_id?: string | null
          campaign_id?: string | null
          created_at?: string
          cta_position?: string | null
          device_type?: string | null
          event_name?: string
          fbclid?: string | null
          id?: string
          page_path?: string
          referrer?: string | null
          session_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      community_strategies: {
        Row: {
          admin_managed: boolean
          backtest: Json | null
          backtest_at: string | null
          backtest_hash: string | null
          backtest_rounds_limit: number
          category: string
          cover_url: string | null
          created_at: string
          creator_id: string
          creator_name: string
          description: string
          display_order: number
          favorites_count: number
          featured: boolean
          hidden: boolean
          id: string
          imports_count: number
          is_active: boolean
          last_import_at: string | null
          name: string
          provider: string
          public_description: string
          public_title: string
          recommended_management: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          snapshot: NonNullable<Json>
          status: string
          strategy_id: string | null
          strategy_type: string
          table_names: string[]
          updated_at: string
          views_count: number
          community_backtest_valid: boolean | null
        }
        ComputedFields: "community_backtest_valid"
        Insert: {
          admin_managed?: boolean
          backtest?: Json | null
          backtest_at?: string | null
          backtest_hash?: string | null
          backtest_rounds_limit?: number
          category?: string
          cover_url?: string | null
          created_at?: string
          creator_id: string
          creator_name?: string
          description?: string
          display_order?: number
          favorites_count?: number
          featured?: boolean
          hidden?: boolean
          id?: string
          imports_count?: number
          is_active?: boolean
          last_import_at?: string | null
          name: string
          provider?: string
          public_description?: string
          public_title?: string
          recommended_management?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          strategy_id?: string | null
          strategy_type?: string
          table_names?: string[]
          updated_at?: string
          views_count?: number
        }
        Update: {
          admin_managed?: boolean
          backtest?: Json | null
          backtest_at?: string | null
          backtest_hash?: string | null
          backtest_rounds_limit?: number
          category?: string
          cover_url?: string | null
          created_at?: string
          creator_id?: string
          creator_name?: string
          description?: string
          display_order?: number
          favorites_count?: number
          featured?: boolean
          hidden?: boolean
          id?: string
          imports_count?: number
          is_active?: boolean
          last_import_at?: string | null
          name?: string
          provider?: string
          public_description?: string
          public_title?: string
          recommended_management?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          strategy_id?: string | null
          strategy_type?: string
          table_names?: string[]
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_strategies_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_strategy_creators: {
        Row: {
          active: boolean
          created_at: string
          granted_by: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          granted_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          granted_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_strategy_favorites: {
        Row: {
          community_strategy_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_strategy_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          community_strategy_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_strategy_favorites_community_strategy_id_fkey"
            columns: ["community_strategy_id"]
            isOneToOne: false
            referencedRelation: "community_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_strategy_imports: {
        Row: {
          community_strategy_id: string | null
          created_at: string
          id: string
          imported_strategy_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_strategy_id?: string | null
          created_at?: string
          id?: string
          imported_strategy_id?: string | null
          user_id: string
        }
        Update: {
          community_strategy_id?: string | null
          created_at?: string
          id?: string
          imported_strategy_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_strategy_imports_community_strategy_id_fkey"
            columns: ["community_strategy_id"]
            isOneToOne: false
            referencedRelation: "community_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_strategy_views: {
        Row: {
          community_strategy_id: string
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_strategy_id: string
          created_at?: string
          id?: number
          user_id: string
        }
        Update: {
          community_strategy_id?: string
          created_at?: string
          id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_strategy_views_community_strategy_id_fkey"
            columns: ["community_strategy_id"]
            isOneToOne: false
            referencedRelation: "community_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      crash_resultados: {
        Row: {
          crash: number
          created_at: string
          game: string
          id: string
          observed_at: string | null
          round_id: string
        }
        ComputedFields: never
        Insert: {
          crash: number
          created_at?: string
          game: string
          id?: string
          observed_at?: string | null
          round_id: string
        }
        Update: {
          crash?: number
          created_at?: string
          game?: string
          id?: string
          observed_at?: string | null
          round_id?: string
        }
        Relationships: []
      }
      email_deliveries: {
        Row: {
          created_at: string
          error: string | null
          id: string
          idem_key: string
          recipient: string
          sent_at: string | null
          status: string
          template: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          idem_key: string
          recipient: string
          sent_at?: string | null
          status?: string
          template: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          idem_key?: string
          recipient?: string
          sent_at?: string | null
          status?: string
          template?: string
        }
        Relationships: []
      }
      external_link_clicks: {
        Row: {
          clicked_at: string
          device_type: string | null
          id: string
          link_id: string
          referrer: string | null
          session_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          device_type?: string | null
          id?: string
          link_id: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          clicked_at?: string
          device_type?: string | null
          id?: string
          link_id?: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_link_clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "external_links"
            referencedColumns: ["id"]
          },
        ]
      }
      external_links: {
        Row: {
          created_at: string
          destination_url: string
          id: string
          is_active: boolean
          label: string | null
          product: string
          short_code: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_url: string
          id?: string
          is_active?: boolean
          label?: string | null
          product?: string
          short_code: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          created_at?: string
          destination_url?: string
          id?: string
          is_active?: boolean
          label?: string | null
          product?: string
          short_code?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      followup_logs: {
        Row: {
          channel: string
          dry_run: boolean
          error_message: string | null
          id: string
          idempotency_key: string | null
          product: string
          provider_message_id: string | null
          sent_at: string
          sequence_id: string
          status: string
          telegram_id: number | null
          telegram_user_id: string | null
          whatsapp_contact_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          dry_run?: boolean
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          product?: string
          provider_message_id?: string | null
          sent_at?: string
          sequence_id: string
          status?: string
          telegram_id?: number | null
          telegram_user_id?: string | null
          whatsapp_contact_id?: string | null
        }
        Update: {
          channel?: string
          dry_run?: boolean
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          product?: string
          provider_message_id?: string | null
          sent_at?: string
          sequence_id?: string
          status?: string
          telegram_id?: number | null
          telegram_user_id?: string | null
          whatsapp_contact_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followup_logs_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_logs_whatsapp_contact_id_fkey"
            columns: ["whatsapp_contact_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_sequences: {
        Row: {
          channel: string
          created_at: string
          delay_hours: number
          id: string
          is_active: boolean
          is_promotional: boolean
          media_type: string | null
          media_url: string | null
          message_text: string
          name: string
          product: string
          sort_order: number
          target_step: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          delay_hours?: number
          id?: string
          is_active?: boolean
          is_promotional?: boolean
          media_type?: string | null
          media_url?: string | null
          message_text: string
          name: string
          product?: string
          sort_order?: number
          target_step: string
          updated_at?: string
        }
        Update: {
          channel?: string
          created_at?: string
          delay_hours?: number
          id?: string
          is_active?: boolean
          is_promotional?: boolean
          media_type?: string | null
          media_url?: string | null
          message_text?: string
          name?: string
          product?: string
          sort_order?: number
          target_step?: string
          updated_at?: string
        }
        Relationships: []
      }
      gerenci_bonus_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          email: string | null
          gerenci_effective_end: string | null
          gerenci_grant_id: string | null
          id: string
          last_error: string | null
          name: string | null
          next_retry_at: string | null
          phone: string | null
          purchased_at: string | null
          source_order_id: string
          source_payment_id: string | null
          source_provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          gerenci_effective_end?: string | null
          gerenci_grant_id?: string | null
          id?: string
          last_error?: string | null
          name?: string | null
          next_retry_at?: string | null
          phone?: string | null
          purchased_at?: string | null
          source_order_id: string
          source_payment_id?: string | null
          source_provider: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          gerenci_effective_end?: string | null
          gerenci_grant_id?: string | null
          id?: string
          last_error?: string | null
          name?: string | null
          next_retry_at?: string | null
          phone?: string | null
          purchased_at?: string | null
          source_order_id?: string
          source_payment_id?: string | null
          source_provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      iautobet_accounts: {
        Row: {
          balance_confirmed_at: string | null
          connected: boolean
          created_at: string
          currency: string | null
          gateway_connected: boolean
          gateway_last_seen_at: string | null
          gateway_on_table: boolean
          gateway_roulette: string | null
          house: string
          id: string
          last_balance: number | null
          last_check_at: string | null
          last_error: string | null
          onewin_id: string | null
          operating_currency: string
          password_cipher: string | null
          session_cipher: string | null
          session_ref: string | null
          session_requested_at: string | null
          session_status: string
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          balance_confirmed_at?: string | null
          connected?: boolean
          created_at?: string
          currency?: string | null
          gateway_connected?: boolean
          gateway_last_seen_at?: string | null
          gateway_on_table?: boolean
          gateway_roulette?: string | null
          house?: string
          id?: string
          last_balance?: number | null
          last_check_at?: string | null
          last_error?: string | null
          onewin_id?: string | null
          operating_currency?: string
          password_cipher?: string | null
          session_cipher?: string | null
          session_ref?: string | null
          session_requested_at?: string | null
          session_status?: string
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          balance_confirmed_at?: string | null
          connected?: boolean
          created_at?: string
          currency?: string | null
          gateway_connected?: boolean
          gateway_last_seen_at?: string | null
          gateway_on_table?: boolean
          gateway_roulette?: string | null
          house?: string
          id?: string
          last_balance?: number | null
          last_check_at?: string | null
          last_error?: string | null
          onewin_id?: string | null
          operating_currency?: string
          password_cipher?: string | null
          session_cipher?: string | null
          session_ref?: string | null
          session_requested_at?: string | null
          session_status?: string
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      iautobet_activity: {
        Row: {
          balance_after: number | null
          balance_before: number | null
          chip: number | null
          created_at: string
          execution_id: string | null
          id: string
          kind: string
          message: string
          meta: NonNullable<Json>
          profit: number | null
          result: string | null
          signal_id: string | null
          stage: string | null
          stake: number | null
          table_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after?: number | null
          balance_before?: number | null
          chip?: number | null
          created_at?: string
          execution_id?: string | null
          id?: string
          kind: string
          message: string
          meta?: NonNullable<Json>
          profit?: number | null
          result?: string | null
          signal_id?: string | null
          stage?: string | null
          stake?: number | null
          table_name?: string | null
          user_id: string
        }
        Update: {
          balance_after?: number | null
          balance_before?: number | null
          chip?: number | null
          created_at?: string
          execution_id?: string | null
          id?: string
          kind?: string
          message?: string
          meta?: NonNullable<Json>
          profit?: number | null
          result?: string | null
          signal_id?: string | null
          stage?: string | null
          stake?: number | null
          table_name?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_auto_analyses: {
        Row: {
          candidates: NonNullable<Json>
          created_at: string
          generator_id: string
          id: string
          message: string
          reason: string
          sample_size: number
          status: string
          strategies_created: number
          table_name: string
          trigger_result_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidates?: NonNullable<Json>
          created_at?: string
          generator_id: string
          id?: string
          message: string
          reason: string
          sample_size?: number
          status: string
          strategies_created?: number
          table_name: string
          trigger_result_id?: string | null
          user_id: string
        }
        Update: {
          candidates?: NonNullable<Json>
          created_at?: string
          generator_id?: string
          id?: string
          message?: string
          reason?: string
          sample_size?: number
          status?: string
          strategies_created?: number
          table_name?: string
          trigger_result_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_auto_analyses_generator_id_fkey"
            columns: ["generator_id"]
            isOneToOne: false
            referencedRelation: "iautobet_auto_generators"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_auto_generators: {
        Row: {
          analysis_interval: number
          bet_target_type: string
          created_at: string
          demo_selected: boolean
          enabled: boolean
          entry_kinds: string[]
          id: string
          initial_balance: number
          last_analyzed_at: string | null
          last_result_id: string | null
          lease_until: string | null
          max_active: number
          mode: string
          results_since_analysis: number
          status: string
          status_message: string
          strategy_config: NonNullable<Json>
          table_name: string
          updated_at: string
          user_id: string
          window_size: number
        }
        ComputedFields: never
        Insert: {
          analysis_interval?: number
          bet_target_type?: string
          created_at?: string
          demo_selected?: boolean
          enabled?: boolean
          entry_kinds?: string[]
          id?: string
          initial_balance?: number
          last_analyzed_at?: string | null
          last_result_id?: string | null
          lease_until?: string | null
          max_active?: number
          mode?: string
          results_since_analysis?: number
          status?: string
          status_message?: string
          strategy_config?: NonNullable<Json>
          table_name: string
          updated_at?: string
          user_id: string
          window_size?: number
        }
        Update: {
          analysis_interval?: number
          bet_target_type?: string
          created_at?: string
          demo_selected?: boolean
          enabled?: boolean
          entry_kinds?: string[]
          id?: string
          initial_balance?: number
          last_analyzed_at?: string | null
          last_result_id?: string | null
          lease_until?: string | null
          max_active?: number
          mode?: string
          results_since_analysis?: number
          status?: string
          status_message?: string
          strategy_config?: NonNullable<Json>
          table_name?: string
          updated_at?: string
          user_id?: string
          window_size?: number
        }
        Relationships: []
      }
      iautobet_bot_keys: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key_hash: string
          label: string | null
          last_seen_at: string | null
          revoked_at: string | null
          room_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash: string
          label?: string | null
          last_seen_at?: string | null
          revoked_at?: string | null
          room_key?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_hash?: string
          label?: string | null
          last_seen_at?: string | null
          revoked_at?: string | null
          room_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_bot_settings: {
        Row: {
          automatic_strategies_enabled: boolean
          created_at: string
          enabled: boolean
          mode: string
          session_started_at: string | null
          starting_balance: number | null
          stop_reason: string | null
          stopped_at: string | null
          stopped_balance: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automatic_strategies_enabled?: boolean
          created_at?: string
          enabled?: boolean
          mode?: string
          session_started_at?: string | null
          starting_balance?: number | null
          stop_reason?: string | null
          stopped_at?: string | null
          stopped_balance?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          automatic_strategies_enabled?: boolean
          created_at?: string
          enabled?: boolean
          mode?: string
          session_started_at?: string | null
          starting_balance?: number | null
          stop_reason?: string | null
          stopped_at?: string | null
          stopped_balance?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_chart_sessions: {
        Row: {
          ended_at: string | null
          id: string
          mode: string
          started_at: string
          starting_balance: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          mode: string
          started_at: string
          starting_balance?: number | null
          user_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          mode?: string
          started_at?: string
          starting_balance?: number | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_community_ranking_cache: {
        Row: {
          bet_items: Json | null
          bet_target_type: string | null
          computed_at: string
          distinct_users: number
          draws: number
          last_activity: string | null
          losses: number
          mode: string
          name: string | null
          reading_count: number | null
          reading_items: Json | null
          reading_mode: string | null
          roi_pct: number | null
          signature: string
          total_operations: number
          total_profit: number
          total_staked: number
          win_rate_pct: number | null
          wins: number
        }
        ComputedFields: never
        Insert: {
          bet_items?: Json | null
          bet_target_type?: string | null
          computed_at?: string
          distinct_users: number
          draws: number
          last_activity?: string | null
          losses: number
          mode: string
          name?: string | null
          reading_count?: number | null
          reading_items?: Json | null
          reading_mode?: string | null
          roi_pct?: number | null
          signature: string
          total_operations: number
          total_profit: number
          total_staked: number
          win_rate_pct?: number | null
          wins: number
        }
        Update: {
          bet_items?: Json | null
          bet_target_type?: string | null
          computed_at?: string
          distinct_users?: number
          draws?: number
          last_activity?: string | null
          losses?: number
          mode?: string
          name?: string | null
          reading_count?: number | null
          reading_items?: Json | null
          reading_mode?: string | null
          roi_pct?: number | null
          signature?: string
          total_operations?: number
          total_profit?: number
          total_staked?: number
          win_rate_pct?: number | null
          wins?: number
        }
        Relationships: []
      }
      iautobet_condition_observations: {
        Row: {
          bet_items: NonNullable<Json>
          condition_id: string
          condition_updated_at: string
          config: NonNullable<Json>
          cycle: number
          cycle_base: number
          gale: number
          last_result_at: string
          last_result_id: string | null
          manual_steps: NonNullable<Json>
          mode: string
          operation_id: string
          plan_chip: number | null
          simulated_profit: number
          status: string
          strategy_id: string
          table_name: string
          updated_at: string
          user_id: string
          zero_base: number
        }
        ComputedFields: never
        Insert: {
          bet_items: NonNullable<Json>
          condition_id: string
          condition_updated_at: string
          config: NonNullable<Json>
          cycle?: number
          cycle_base: number
          gale?: number
          last_result_at: string
          last_result_id?: string | null
          manual_steps?: NonNullable<Json>
          mode: string
          operation_id?: string
          plan_chip?: number | null
          simulated_profit?: number
          status: string
          strategy_id: string
          table_name: string
          updated_at?: string
          user_id: string
          zero_base: number
        }
        Update: {
          bet_items?: NonNullable<Json>
          condition_id?: string
          condition_updated_at?: string
          config?: NonNullable<Json>
          cycle?: number
          cycle_base?: number
          gale?: number
          last_result_at?: string
          last_result_id?: string | null
          manual_steps?: NonNullable<Json>
          mode?: string
          operation_id?: string
          plan_chip?: number | null
          simulated_profit?: number
          status?: string
          strategy_id?: string
          table_name?: string
          updated_at?: string
          user_id?: string
          zero_base?: number
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_condition_observations_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: true
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_configs: {
        Row: {
          auto_enabled: boolean
          created_at: string
          cycle_base_stake: number | null
          cycle_count: number
          cycle_level: number
          cycle_multiplier: number
          cycle_scope: string
          cycle_updated_at: string | null
          direct_continue_on_strategic_win_negative_pnl: boolean
          direct_enabled: boolean
          direct_rounds: number
          direct_stop_losses: number
          direct_stop_wins: number
          gale_count: number
          gale_multiplier: number
          id: string
          management_mode: string
          max_per_round: number
          recovery_auto_multiplier: boolean
          recovery_cycle_count: number | null
          recovery_cycle_multiplier: number | null
          recovery_equal_split: boolean
          recovery_gale_count: number | null
          recovery_gale_multiplier: number | null
          recovery_installments: number
          recovery_loss_mode: string
          recovery_target_profit: number
          session_profit: number
          stake: number
          status: string
          stop_limit_unit: string
          stop_loss: number
          stop_win: number
          updated_at: string
          user_id: string
          zero_cycle_multiplier: number
          zero_gale_multiplier: number
          zero_protection: boolean
          zero_stake: number | null
        }
        ComputedFields: never
        Insert: {
          auto_enabled?: boolean
          created_at?: string
          cycle_base_stake?: number | null
          cycle_count?: number
          cycle_level?: number
          cycle_multiplier?: number
          cycle_scope?: string
          cycle_updated_at?: string | null
          direct_continue_on_strategic_win_negative_pnl?: boolean
          direct_enabled?: boolean
          direct_rounds?: number
          direct_stop_losses?: number
          direct_stop_wins?: number
          gale_count?: number
          gale_multiplier?: number
          id?: string
          management_mode?: string
          max_per_round?: number
          recovery_auto_multiplier?: boolean
          recovery_cycle_count?: number | null
          recovery_cycle_multiplier?: number | null
          recovery_equal_split?: boolean
          recovery_gale_count?: number | null
          recovery_gale_multiplier?: number | null
          recovery_installments?: number
          recovery_loss_mode?: string
          recovery_target_profit?: number
          session_profit?: number
          stake?: number
          status?: string
          stop_limit_unit?: string
          stop_loss?: number
          stop_win?: number
          updated_at?: string
          user_id: string
          zero_cycle_multiplier?: number
          zero_gale_multiplier?: number
          zero_protection?: boolean
          zero_stake?: number | null
        }
        Update: {
          auto_enabled?: boolean
          created_at?: string
          cycle_base_stake?: number | null
          cycle_count?: number
          cycle_level?: number
          cycle_multiplier?: number
          cycle_scope?: string
          cycle_updated_at?: string | null
          direct_continue_on_strategic_win_negative_pnl?: boolean
          direct_enabled?: boolean
          direct_rounds?: number
          direct_stop_losses?: number
          direct_stop_wins?: number
          gale_count?: number
          gale_multiplier?: number
          id?: string
          management_mode?: string
          max_per_round?: number
          recovery_auto_multiplier?: boolean
          recovery_cycle_count?: number | null
          recovery_cycle_multiplier?: number | null
          recovery_equal_split?: boolean
          recovery_gale_count?: number | null
          recovery_gale_multiplier?: number | null
          recovery_installments?: number
          recovery_loss_mode?: string
          recovery_target_profit?: number
          session_profit?: number
          stake?: number
          status?: string
          stop_limit_unit?: string
          stop_loss?: number
          stop_win?: number
          updated_at?: string
          user_id?: string
          zero_cycle_multiplier?: number
          zero_gale_multiplier?: number
          zero_protection?: boolean
          zero_stake?: number | null
        }
        Relationships: []
      }
      iautobet_crash_autopilot: {
        Row: {
          accuracy_filter_enabled: boolean
          cycle_count: number
          cycle_multiplier: number
          cycle_scope: string
          enabled: boolean
          gale_multiplier: number
          games: string[]
          hours_enabled: boolean
          hours_end: string
          hours_start: string
          loss_pause_count: number
          loss_pause_enabled: boolean
          loss_pause_minutes: number
          loss_streak: number
          max_gales: number
          max_strategies: number
          min_accuracy: number
          min_last_crash: NonNullable<Json>
          min_profit: number | null
          paused_until: string | null
          session_profit: number
          stop_loss: number | null
          stop_win: number | null
          stopped_reason: string | null
          target_cashout: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_filter_enabled?: boolean
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          enabled?: boolean
          gale_multiplier?: number
          games?: string[]
          hours_enabled?: boolean
          hours_end?: string
          hours_start?: string
          loss_pause_count?: number
          loss_pause_enabled?: boolean
          loss_pause_minutes?: number
          loss_streak?: number
          max_gales?: number
          max_strategies?: number
          min_accuracy?: number
          min_last_crash?: NonNullable<Json>
          min_profit?: number | null
          paused_until?: string | null
          session_profit?: number
          stop_loss?: number | null
          stop_win?: number | null
          stopped_reason?: string | null
          target_cashout?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy_filter_enabled?: boolean
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          enabled?: boolean
          gale_multiplier?: number
          games?: string[]
          hours_enabled?: boolean
          hours_end?: string
          hours_start?: string
          loss_pause_count?: number
          loss_pause_enabled?: boolean
          loss_pause_minutes?: number
          loss_streak?: number
          max_gales?: number
          max_strategies?: number
          min_accuracy?: number
          min_last_crash?: NonNullable<Json>
          min_profit?: number | null
          paused_until?: string | null
          session_profit?: number
          stop_loss?: number | null
          stop_win?: number | null
          stopped_reason?: string | null
          target_cashout?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_cycle_states: {
        Row: {
          base: number
          level: number
          mode: string
          scope_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base: number
          level?: number
          mode: string
          scope_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          base?: number
          level?: number
          mode?: string
          scope_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_demo_operations: {
        Row: {
          auto_cash_out: number
          crash: number
          created_at: string
          gale_step: number
          game: string
          id: string
          profit: number
          result: string
          round_id: string
          slot: number
          stake: number
          strategy_id: string | null
          strategy_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_cash_out: number
          crash: number
          created_at?: string
          gale_step: number
          game: string
          id?: string
          profit: number
          result: string
          round_id: string
          slot: number
          stake: number
          strategy_id?: string | null
          strategy_name?: string | null
          user_id: string
        }
        Update: {
          auto_cash_out?: number
          crash?: number
          created_at?: string
          gale_step?: number
          game?: string
          id?: string
          profit?: number
          result?: string
          round_id?: string
          slot?: number
          stake?: number
          strategy_id?: string | null
          strategy_name?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_crash_demo_operations_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_crash_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_crash_masaniello: {
        Row: {
          ai_mode: boolean
          current_bank: number
          custom_cap_pct: number | null
          enabled: boolean
          gale_count: number
          gale_mult: number
          initial_bank: number
          last_key: string | null
          last_won: boolean | null
          losses: number
          max_stake: number | null
          method: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout: number
          prev_stake: number | null
          profile: string
          progressive: boolean
          protect_primary: boolean
          protect_secondary: boolean
          reason: string | null
          rounding: string
          safe_mode: boolean
          status: string
          stop_loss: number | null
          stop_win: number | null
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          win_streak: number
          wins: number
          wins_remaining: number
        }
        ComputedFields: never
        Insert: {
          ai_mode?: boolean
          current_bank: number
          custom_cap_pct?: number | null
          enabled?: boolean
          gale_count?: number
          gale_mult?: number
          initial_bank: number
          last_key?: string | null
          last_won?: boolean | null
          losses?: number
          max_stake?: number | null
          method?: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout: number
          prev_stake?: number | null
          profile?: string
          progressive?: boolean
          protect_primary?: boolean
          protect_secondary?: boolean
          reason?: string | null
          rounding?: string
          safe_mode?: boolean
          status?: string
          stop_loss?: number | null
          stop_win?: number | null
          target_wins: number
          total_operations: number
          updated_at?: string
          user_id: string
          win_streak?: number
          wins?: number
          wins_remaining: number
        }
        Update: {
          ai_mode?: boolean
          current_bank?: number
          custom_cap_pct?: number | null
          enabled?: boolean
          gale_count?: number
          gale_mult?: number
          initial_bank?: number
          last_key?: string | null
          last_won?: boolean | null
          losses?: number
          max_stake?: number | null
          method?: string
          min_stake?: number
          mode?: string
          operations_remaining?: number
          payout?: number
          prev_stake?: number | null
          profile?: string
          progressive?: boolean
          protect_primary?: boolean
          protect_secondary?: boolean
          reason?: string | null
          rounding?: string
          safe_mode?: boolean
          status?: string
          stop_loss?: number | null
          stop_win?: number | null
          target_wins?: number
          total_operations?: number
          updated_at?: string
          user_id?: string
          win_streak?: number
          wins?: number
          wins_remaining?: number
        }
        Relationships: []
      }
      iautobet_crash_ranges: {
        Row: {
          created_at: string
          id: string
          label: string
          max_value: number | null
          min_value: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          max_value?: number | null
          min_value?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          max_value?: number | null
          min_value?: number | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_real_consents: {
        Row: {
          config_hash: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config_hash: string
          created_at?: string
          id?: string
          snapshot: NonNullable<Json>
          user_id: string
        }
        Update: {
          config_hash?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_real_operations: {
        Row: {
          auto_cash_out: number
          balance_after: number | null
          balance_before: number | null
          base_stake: number | null
          chain_id: string | null
          crash: number | null
          created_at: string
          cycle_level: number
          error: string | null
          gale_max: number
          gale_mult: number
          gale_step: number
          game: string
          id: string
          masaniello: boolean
          order_id: string
          profit: number | null
          result: string | null
          round_id: string | null
          sent_at: string | null
          settled_at: string | null
          slot: number
          stake: number
          status: string
          strategy_id: string | null
          strategy_name: string | null
          trigger_round_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_cash_out: number
          balance_after?: number | null
          balance_before?: number | null
          base_stake?: number | null
          chain_id?: string | null
          crash?: number | null
          created_at?: string
          cycle_level?: number
          error?: string | null
          gale_max?: number
          gale_mult?: number
          gale_step?: number
          game: string
          id?: string
          masaniello?: boolean
          order_id: string
          profit?: number | null
          result?: string | null
          round_id?: string | null
          sent_at?: string | null
          settled_at?: string | null
          slot?: number
          stake: number
          status?: string
          strategy_id?: string | null
          strategy_name?: string | null
          trigger_round_id?: string | null
          user_id: string
        }
        Update: {
          auto_cash_out?: number
          balance_after?: number | null
          balance_before?: number | null
          base_stake?: number | null
          chain_id?: string | null
          crash?: number | null
          created_at?: string
          cycle_level?: number
          error?: string | null
          gale_max?: number
          gale_mult?: number
          gale_step?: number
          game?: string
          id?: string
          masaniello?: boolean
          order_id?: string
          profit?: number | null
          result?: string | null
          round_id?: string | null
          sent_at?: string | null
          settled_at?: string | null
          slot?: number
          stake?: number
          status?: string
          strategy_id?: string | null
          strategy_name?: string | null
          trigger_round_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_real_settings: {
        Row: {
          consent_at: string | null
          consent_hash: string | null
          cycle_count: number
          cycle_multiplier: number
          cycle_scope: string
          enabled: boolean
          gale_multiplier: number
          main_stake: number
          max_gales: number
          session_profit: number
          stop_loss: number | null
          stop_win: number | null
          stopped_reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_hash?: string | null
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          enabled?: boolean
          gale_multiplier?: number
          main_stake?: number
          max_gales?: number
          session_profit?: number
          stop_loss?: number | null
          stop_win?: number | null
          stopped_reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          consent_at?: string | null
          consent_hash?: string | null
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          enabled?: boolean
          gale_multiplier?: number
          main_stake?: number
          max_gales?: number
          session_profit?: number
          stop_loss?: number | null
          stop_win?: number | null
          stopped_reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_signal_skips: {
        Row: {
          chosen_strategy_id: string | null
          created_at: string
          game: string
          id: string
          mode: string
          reason: string
          round_id: string | null
          strategy_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chosen_strategy_id?: string | null
          created_at?: string
          game: string
          id?: string
          mode?: string
          reason: string
          round_id?: string | null
          strategy_id?: string | null
          user_id: string
        }
        Update: {
          chosen_strategy_id?: string | null
          created_at?: string
          game?: string
          id?: string
          mode?: string
          reason?: string
          round_id?: string | null
          strategy_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_strategies: {
        Row: {
          active: boolean
          autopilot_on: boolean
          config_sig: string | null
          created_at: string
          gale_multiplier: number
          gales: number
          game: string
          id: string
          mode: string
          name: string
          origin: string
          pattern: NonNullable<Json>
          pending: NonNullable<Json>
          slots: NonNullable<Json>
          stake: number
          stats_entries: number
          stats_profit: number
          stats_wins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          autopilot_on?: boolean
          config_sig?: never
          created_at?: string
          gale_multiplier?: number
          gales?: number
          game: string
          id?: string
          mode?: string
          name: string
          origin?: string
          pattern: NonNullable<Json>
          pending?: NonNullable<Json>
          slots: NonNullable<Json>
          stake: number
          stats_entries?: number
          stats_profit?: number
          stats_wins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          autopilot_on?: boolean
          config_sig?: never
          created_at?: string
          gale_multiplier?: number
          gales?: number
          game?: string
          id?: string
          mode?: string
          name?: string
          origin?: string
          pattern?: NonNullable<Json>
          pending?: NonNullable<Json>
          slots?: NonNullable<Json>
          stake?: number
          stats_entries?: number
          stats_profit?: number
          stats_wins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_crash_wallets: {
        Row: {
          demo_enabled: boolean
          ever_enabled: boolean
          limits_in_percent: boolean
          main_stake: number
          start_balance: number
          started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          demo_enabled?: boolean
          ever_enabled?: boolean
          limits_in_percent?: boolean
          main_stake?: number
          start_balance?: number
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          demo_enabled?: boolean
          ever_enabled?: boolean
          limits_in_percent?: boolean
          main_stake?: number
          start_balance?: number
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_demo_analysis_cursors: {
        Row: {
          generator_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          generator_id: string
          total: number
        }
        Update: {
          generator_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_demo_analysis_cursors_generator_id_fkey"
            columns: ["generator_id"]
            isOneToOne: true
            referencedRelation: "iautobet_auto_generators"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_demo_analysis_requests: {
        Row: {
          generator_id: string
          id: number
        }
        ComputedFields: never
        Insert: {
          generator_id: string
          id?: never
        }
        Update: {
          generator_id?: string
          id?: never
        }
        Relationships: []
      }
      iautobet_demo_analysis_rounds: {
        Row: {
          table_name: string
          total: number
        }
        ComputedFields: never
        Insert: {
          table_name: string
          total?: number
        }
        Update: {
          table_name?: string
          total?: number
        }
        Relationships: []
      }
      iautobet_demo_configs: {
        Row: {
          created_at: string
          cycle_count: number
          cycle_multiplier: number
          cycle_scope: string
          direct_continue_on_strategic_win_negative_pnl: boolean
          direct_enabled: boolean
          direct_rounds: number
          direct_stop_losses: number
          direct_stop_wins: number
          gale_count: number
          gale_multiplier: number
          management_mode: string
          max_per_round: number
          recovery_auto_multiplier: boolean
          recovery_cycle_count: number | null
          recovery_cycle_multiplier: number | null
          recovery_equal_split: boolean
          recovery_gale_count: number | null
          recovery_gale_multiplier: number | null
          recovery_installments: number
          recovery_loss_mode: string
          recovery_target_profit: number
          stake: number
          stop_limit_unit: string
          stop_loss: number
          stop_win: number
          updated_at: string
          user_id: string
          zero_cycle_multiplier: number
          zero_gale_multiplier: number
          zero_protection: boolean
          zero_stake: number | null
          iautobet_demo_config_json: Json | null
        }
        ComputedFields: "iautobet_demo_config_json"
        Insert: {
          created_at?: string
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          direct_continue_on_strategic_win_negative_pnl?: boolean
          direct_enabled?: boolean
          direct_rounds?: number
          direct_stop_losses?: number
          direct_stop_wins?: number
          gale_count?: number
          gale_multiplier?: number
          management_mode?: string
          max_per_round?: number
          recovery_auto_multiplier?: boolean
          recovery_cycle_count?: number | null
          recovery_cycle_multiplier?: number | null
          recovery_equal_split?: boolean
          recovery_gale_count?: number | null
          recovery_gale_multiplier?: number | null
          recovery_installments?: number
          recovery_loss_mode?: string
          recovery_target_profit?: number
          stake?: number
          stop_limit_unit?: string
          stop_loss?: number
          stop_win?: number
          updated_at?: string
          user_id: string
          zero_cycle_multiplier?: number
          zero_gale_multiplier?: number
          zero_protection?: boolean
          zero_stake?: number | null
        }
        Update: {
          created_at?: string
          cycle_count?: number
          cycle_multiplier?: number
          cycle_scope?: string
          direct_continue_on_strategic_win_negative_pnl?: boolean
          direct_enabled?: boolean
          direct_rounds?: number
          direct_stop_losses?: number
          direct_stop_wins?: number
          gale_count?: number
          gale_multiplier?: number
          management_mode?: string
          max_per_round?: number
          recovery_auto_multiplier?: boolean
          recovery_cycle_count?: number | null
          recovery_cycle_multiplier?: number | null
          recovery_equal_split?: boolean
          recovery_gale_count?: number | null
          recovery_gale_multiplier?: number | null
          recovery_installments?: number
          recovery_loss_mode?: string
          recovery_target_profit?: number
          stake?: number
          stop_limit_unit?: string
          stop_loss?: number
          stop_win?: number
          updated_at?: string
          user_id?: string
          zero_cycle_multiplier?: number
          zero_gale_multiplier?: number
          zero_protection?: boolean
          zero_stake?: number | null
        }
        Relationships: []
      }
      iautobet_demo_script: {
        Row: {
          active: boolean
          created_at: string
          cursor: number
          loop: boolean
          max_gales: number
          operations: NonNullable<Json>
          queue: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          cursor?: number
          loop?: boolean
          max_gales?: number
          operations?: NonNullable<Json>
          queue?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          cursor?: number
          loop?: boolean
          max_gales?: number
          operations?: NonNullable<Json>
          queue?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_demo_wallets: {
        Row: {
          created_at: string
          current_balance: number
          initial_balance: number
          reset_at: string
          session_profit: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_balance?: number
          initial_balance?: number
          reset_at?: string
          session_profit?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_balance?: number
          initial_balance?: number
          reset_at?: string
          session_profit?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_direct_sequences: {
        Row: {
          completed_rounds: number
          continue_on_strategic_win_negative_pnl: boolean
          end_reason: string | null
          ended_at: string | null
          id: string
          losses: number
          mode: string
          operation_ids: string[]
          rounds_limit: number
          started_at: string
          state_id: string | null
          status: string
          stop_losses: number
          stop_wins: number
          strategic_win_negative: number
          strategy_id: string | null
          table_name: string
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          completed_rounds?: number
          continue_on_strategic_win_negative_pnl?: boolean
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          losses?: number
          mode: string
          operation_ids?: string[]
          rounds_limit?: number
          started_at?: string
          state_id?: string | null
          status?: string
          stop_losses?: number
          stop_wins?: number
          strategic_win_negative?: number
          strategy_id?: string | null
          table_name: string
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          completed_rounds?: number
          continue_on_strategic_win_negative_pnl?: boolean
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          losses?: number
          mode?: string
          operation_ids?: string[]
          rounds_limit?: number
          started_at?: string
          state_id?: string | null
          status?: string
          stop_losses?: number
          stop_wins?: number
          strategic_win_negative?: number
          strategy_id?: string | null
          table_name?: string
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      iautobet_entry_condition_consumption: {
        Row: {
          consumed_through: string
          rule: string
          strategy_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_through: string
          rule: string
          strategy_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          consumed_through?: string
          rule?: string
          strategy_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_entry_condition_consumption_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: true
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_entry_conditions: {
        Row: {
          accuracy_action: string
          accuracy_filter_enabled: boolean
          accuracy_operator: string
          accuracy_threshold: number
          after_green: boolean
          after_red: boolean
          after_x_greens: number
          after_x_greens_enabled: boolean
          after_x_losses: number
          after_x_losses_enabled: boolean
          created_at: string
          enabled: boolean
          id: string
          mode: string
          scope: string
          stake_management_mode: string
          stake_settings: NonNullable<Json>
          strategy_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_action?: string
          accuracy_filter_enabled?: boolean
          accuracy_operator?: string
          accuracy_threshold?: number
          after_green?: boolean
          after_red?: boolean
          after_x_greens?: number
          after_x_greens_enabled?: boolean
          after_x_losses?: number
          after_x_losses_enabled?: boolean
          created_at?: string
          enabled?: boolean
          id?: string
          mode?: string
          scope: string
          stake_management_mode?: string
          stake_settings?: NonNullable<Json>
          strategy_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy_action?: string
          accuracy_filter_enabled?: boolean
          accuracy_operator?: string
          accuracy_threshold?: number
          after_green?: boolean
          after_red?: boolean
          after_x_greens?: number
          after_x_greens_enabled?: boolean
          after_x_losses?: number
          after_x_losses_enabled?: boolean
          created_at?: string
          enabled?: boolean
          id?: string
          mode?: string
          scope?: string
          stake_management_mode?: string
          stake_settings?: NonNullable<Json>
          strategy_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_entry_conditions_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_executions: {
        Row: {
          accepted: boolean
          bet_payload: NonNullable<Json>
          created_at: string
          error: string | null
          id: string
          profit: number | null
          result: string | null
          signal_id: string | null
          stage: string
          stake: number | null
          status: string
          table_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          bet_payload?: NonNullable<Json>
          created_at?: string
          error?: string | null
          id?: string
          profit?: number | null
          result?: string | null
          signal_id?: string | null
          stage?: string
          stake?: number | null
          status?: string
          table_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted?: boolean
          bet_payload?: NonNullable<Json>
          created_at?: string
          error?: string | null
          id?: string
          profit?: number | null
          result?: string | null
          signal_id?: string | null
          stage?: string
          stake?: number | null
          status?: string
          table_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_executions_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "roleta_signal_history"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_global_cycle_states: {
        Row: {
          cycle_base_stake: number | null
          cycle_level: number
          cycle_zero_base_stake: number | null
          mode: string
          recovery_carry: number
          recovery_remaining_installments: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          mode: string
          recovery_carry?: number
          recovery_remaining_installments?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          mode?: string
          recovery_carry?: number
          recovery_remaining_installments?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_manual_progression_steps: {
        Row: {
          condition_id: string
          created_at: string
          cycle_index: number
          id: string
          step_index: number
          step_type: string
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          condition_id: string
          created_at?: string
          cycle_index: number
          id?: string
          step_index: number
          step_type: string
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          condition_id?: string
          created_at?: string
          cycle_index?: number
          id?: string
          step_index?: number
          step_type?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_manual_progression_steps_condition_id_fkey"
            columns: ["condition_id"]
            isOneToOne: false
            referencedRelation: "iautobet_entry_conditions"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_masaniello_global_plans: {
        Row: {
          ai_mode: boolean
          created_at: string
          current_bank: number
          current_step: number
          custom_cap_pct: number | null
          cycle_count: number
          cycle_multiplier: number
          enabled: boolean
          gale_count: number
          gale_multiplier: number
          initial_bank: number
          last_operation_id: string | null
          last_payout: number | null
          last_won: boolean | null
          losses: number
          max_stake: number | null
          method: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout_override: number | null
          prev_stake: number | null
          profile: string
          progressive: boolean
          protect_primary: boolean
          protect_secondary: boolean
          reason: string | null
          rounding: string
          safe_mode: boolean
          series_id: string
          status: string
          stop_loss: number | null
          stop_win: number | null
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          win_streak: number
          wins: number
          wins_remaining: number
        }
        ComputedFields: never
        Insert: {
          ai_mode?: boolean
          created_at?: string
          current_bank: number
          current_step?: number
          custom_cap_pct?: number | null
          cycle_count?: number
          cycle_multiplier?: number
          enabled?: boolean
          gale_count?: number
          gale_multiplier?: number
          initial_bank: number
          last_operation_id?: string | null
          last_payout?: number | null
          last_won?: boolean | null
          losses?: number
          max_stake?: number | null
          method?: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout_override?: number | null
          prev_stake?: number | null
          profile?: string
          progressive?: boolean
          protect_primary?: boolean
          protect_secondary?: boolean
          reason?: string | null
          rounding?: string
          safe_mode?: boolean
          series_id?: string
          status?: string
          stop_loss?: number | null
          stop_win?: number | null
          target_mode?: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at?: string
          user_id: string
          win_streak?: number
          wins?: number
          wins_remaining: number
        }
        Update: {
          ai_mode?: boolean
          created_at?: string
          current_bank?: number
          current_step?: number
          custom_cap_pct?: number | null
          cycle_count?: number
          cycle_multiplier?: number
          enabled?: boolean
          gale_count?: number
          gale_multiplier?: number
          initial_bank?: number
          last_operation_id?: string | null
          last_payout?: number | null
          last_won?: boolean | null
          losses?: number
          max_stake?: number | null
          method?: string
          min_stake?: number
          mode?: string
          operations_remaining?: number
          payout_override?: number | null
          prev_stake?: number | null
          profile?: string
          progressive?: boolean
          protect_primary?: boolean
          protect_secondary?: boolean
          reason?: string | null
          rounding?: string
          safe_mode?: boolean
          series_id?: string
          status?: string
          stop_loss?: number | null
          stop_win?: number | null
          target_mode?: string
          target_value?: number
          target_wins?: number
          total_operations?: number
          updated_at?: string
          user_id?: string
          win_streak?: number
          wins?: number
          wins_remaining?: number
        }
        Relationships: []
      }
      iautobet_masaniello_plans: {
        Row: {
          created_at: string
          current_bank: number
          current_step: number
          initial_bank: number
          last_operation_id: string | null
          losses: number
          max_stake: number | null
          min_applied: boolean
          min_stake: number
          next_stake: number | null
          operations_remaining: number
          payout: number
          payout_override: number | null
          reason: string | null
          series_id: string
          status: string
          strategy_id: string
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          wins: number
          wins_remaining: number
          iautobet_masaniello_compute: {
            created_at: string
            current_bank: number
            current_step: number
            initial_bank: number
            last_operation_id: string | null
            losses: number
            max_stake: number | null
            min_applied: boolean
            min_stake: number
            next_stake: number | null
            operations_remaining: number
            payout: number
            payout_override: number | null
            reason: string | null
            series_id: string
            status: string
            strategy_id: string
            target_mode: string
            target_value: number
            target_wins: number
            total_operations: number
            updated_at: string
            user_id: string
            wins: number
            wins_remaining: number
          } | null
        }
        ComputedFields: "iautobet_masaniello_compute"
        Insert: {
          created_at?: string
          current_bank: number
          current_step?: number
          initial_bank: number
          last_operation_id?: string | null
          losses?: number
          max_stake?: number | null
          min_applied?: boolean
          min_stake: number
          next_stake?: number | null
          operations_remaining: number
          payout: number
          payout_override?: number | null
          reason?: string | null
          series_id?: string
          status?: string
          strategy_id: string
          target_mode?: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at?: string
          user_id: string
          wins?: number
          wins_remaining: number
        }
        Update: {
          created_at?: string
          current_bank?: number
          current_step?: number
          initial_bank?: number
          last_operation_id?: string | null
          losses?: number
          max_stake?: number | null
          min_applied?: boolean
          min_stake?: number
          next_stake?: number | null
          operations_remaining?: number
          payout?: number
          payout_override?: number | null
          reason?: string | null
          series_id?: string
          status?: string
          strategy_id?: string
          target_mode?: string
          target_value?: number
          target_wins?: number
          total_operations?: number
          updated_at?: string
          user_id?: string
          wins?: number
          wins_remaining?: number
        }
        Relationships: []
      }
      iautobet_masaniello_series: {
        Row: {
          ended_at: string
          final_bank: number
          id: string
          initial_bank: number
          losses: number
          mode: string | null
          operations_done: number
          reason: string | null
          scope: string
          started_at: string
          status: string
          strategy_id: string | null
          target_wins: number
          total_operations: number
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          ended_at?: string
          final_bank: number
          id: string
          initial_bank: number
          losses: number
          mode?: string | null
          operations_done: number
          reason?: string | null
          scope: string
          started_at: string
          status: string
          strategy_id?: string | null
          target_wins: number
          total_operations: number
          user_id: string
          wins: number
        }
        Update: {
          ended_at?: string
          final_bank?: number
          id?: string
          initial_bank?: number
          losses?: number
          mode?: string | null
          operations_done?: number
          reason?: string | null
          scope?: string
          started_at?: string
          status?: string
          strategy_id?: string | null
          target_wins?: number
          total_operations?: number
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      iautobet_native_bet_steps: {
        Row: {
          bet_id: string
          created_at: string
          detail: NonNullable<Json>
          id: number
          operation_id: string | null
          signal_id: string
          step: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bet_id: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          operation_id?: string | null
          signal_id: string
          step: string
          user_id: string
        }
        Update: {
          bet_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          operation_id?: string | null
          signal_id?: string
          step?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_native_execution_locks: {
        Row: {
          account_email: string
          active: boolean
          bet_id: string
          created_at: string
          id: string
          phase: string
          roulette: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_email: string
          active?: boolean
          bet_id: string
          created_at?: string
          id?: string
          phase?: string
          roulette: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_email?: string
          active?: boolean
          bet_id?: string
          created_at?: string
          id?: string
          phase?: string
          roulette?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_native_prearms: {
        Row: {
          created_at: string
          expires_at: string
          roleta: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          roleta: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          roleta?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_operation_schedules: {
        Row: {
          action: string
          conflict_chosen_at: string | null
          conflict_note: string | null
          conflict_preference: string | null
          created_at: string
          executed_at: string | null
          id: string
          mode: string
          previous_active: boolean | null
          result_message: string | null
          run_at: string
          scope: string
          status: string
          strategy_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          conflict_chosen_at?: string | null
          conflict_note?: string | null
          conflict_preference?: string | null
          created_at?: string
          executed_at?: string | null
          id?: string
          mode: string
          previous_active?: boolean | null
          result_message?: string | null
          run_at: string
          scope: string
          status?: string
          strategy_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          conflict_chosen_at?: string | null
          conflict_note?: string | null
          conflict_preference?: string | null
          created_at?: string
          executed_at?: string | null
          id?: string
          mode?: string
          previous_active?: boolean | null
          result_message?: string | null
          run_at?: string
          scope?: string
          status?: string
          strategy_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_operation_schedules_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_opportunity_configs: {
        Row: {
          created_at: string
          enabled: boolean
          mode: string
          take_profit: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          mode: string
          take_profit?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          mode?: string
          take_profit?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_opportunity_executions: {
        Row: {
          balance_after: number
          balance_before: number
          created_at: string
          detail: NonNullable<Json>
          hit_number: number
          id: string
          mode: string
          operation_id: string
          profit: number
          result: string
          result_id: string
          stage: string
          stake: number
          strategy_id: string | null
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          balance_before: number
          created_at?: string
          detail?: NonNullable<Json>
          hit_number: number
          id?: string
          mode: string
          operation_id: string
          profit: number
          result: string
          result_id: string
          stage: string
          stake: number
          strategy_id?: string | null
          table_name: string
          user_id: string
        }
        Update: {
          balance_after?: number
          balance_before?: number
          created_at?: string
          detail?: NonNullable<Json>
          hit_number?: number
          id?: string
          mode?: string
          operation_id?: string
          profit?: number
          result?: string
          result_id?: string
          stage?: string
          stake?: number
          strategy_id?: string | null
          table_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_opportunity_executions_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: false
            referencedRelation: "roleta_resultados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iautobet_opportunity_executions_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_opportunity_states: {
        Row: {
          analysis_balance: number
          analysis_cycle_base_stake: number | null
          analysis_cycle_level: number
          analysis_cycle_zero_base_stake: number | null
          analysis_start_balance: number
          candidate_low: number
          created_at: string
          descending: boolean
          last_analysis_balance: number
          last_closed_balance: number | null
          last_closed_start_balance: number | null
          last_result_id: string | null
          mode: string
          operation_current_balance: number | null
          operation_start_balance: number | null
          phase: string
          previous_low: number | null
          updated_at: string
          user_id: string
          window_closed_at: string | null
          window_opened_at: string | null
        }
        ComputedFields: never
        Insert: {
          analysis_balance: number
          analysis_cycle_base_stake?: number | null
          analysis_cycle_level?: number
          analysis_cycle_zero_base_stake?: number | null
          analysis_start_balance: number
          candidate_low: number
          created_at?: string
          descending?: boolean
          last_analysis_balance: number
          last_closed_balance?: number | null
          last_closed_start_balance?: number | null
          last_result_id?: string | null
          mode: string
          operation_current_balance?: number | null
          operation_start_balance?: number | null
          phase?: string
          previous_low?: number | null
          updated_at?: string
          user_id: string
          window_closed_at?: string | null
          window_opened_at?: string | null
        }
        Update: {
          analysis_balance?: number
          analysis_cycle_base_stake?: number | null
          analysis_cycle_level?: number
          analysis_cycle_zero_base_stake?: number | null
          analysis_start_balance?: number
          candidate_low?: number
          created_at?: string
          descending?: boolean
          last_analysis_balance?: number
          last_closed_balance?: number | null
          last_closed_start_balance?: number | null
          last_result_id?: string | null
          mode?: string
          operation_current_balance?: number | null
          operation_start_balance?: number | null
          phase?: string
          previous_low?: number | null
          updated_at?: string
          user_id?: string
          window_closed_at?: string | null
          window_opened_at?: string | null
        }
        Relationships: []
      }
      iautobet_opportunity_strategy_states: {
        Row: {
          cycle_base_stake: number | null
          cycle_level: number
          cycle_zero_base_stake: number | null
          id: string
          last_result_id: string | null
          mode: string
          operation_config: Json | null
          operation_id: string | null
          pending_stage: string | null
          reading_progress: number
          sequence_progress: number
          strategy_id: string
          table_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          id?: string
          last_result_id?: string | null
          mode: string
          operation_config?: Json | null
          operation_id?: string | null
          pending_stage?: string | null
          reading_progress?: number
          sequence_progress?: number
          strategy_id: string
          table_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          id?: string
          last_result_id?: string | null
          mode?: string
          operation_config?: Json | null
          operation_id?: string | null
          pending_stage?: string | null
          reading_progress?: number
          sequence_progress?: number
          strategy_id?: string
          table_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_opportunity_strategy_states_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_opportunity_windows: {
        Row: {
          close_reason: string | null
          closed_at: string | null
          created_at: string
          ending_balance: number | null
          id: string
          mode: string
          opened_at: string
          starting_balance: number
          target_profit: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          close_reason?: string | null
          closed_at?: string | null
          created_at?: string
          ending_balance?: number | null
          id?: string
          mode: string
          opened_at: string
          starting_balance: number
          target_profit: number
          user_id: string
        }
        Update: {
          close_reason?: string | null
          closed_at?: string | null
          created_at?: string
          ending_balance?: number | null
          id?: string
          mode?: string
          opened_at?: string
          starting_balance?: number
          target_profit?: number
          user_id?: string
        }
        Relationships: []
      }
      iautobet_ranking_autofollow: {
        Row: {
          enabled: boolean
          mode: string
          real_consent_accepted_at: string | null
          top_n: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          mode: string
          real_consent_accepted_at?: string | null
          top_n?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          mode?: string
          real_consent_accepted_at?: string | null
          top_n?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_ranking_signature_tables: {
        Row: {
          signature: string
          tables: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          signature: string
          tables?: string[]
          updated_at?: string
        }
        Update: {
          signature?: string
          tables?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      iautobet_real_access: {
        Row: {
          created_at: string
          disabled_at: string | null
          enabled: boolean
          enabled_at: string | null
          enabled_by: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disabled_at?: string | null
          enabled?: boolean
          enabled_at?: string | null
          enabled_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          disabled_at?: string | null
          enabled?: boolean
          enabled_at?: string | null
          enabled_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_real_consents: {
        Row: {
          accepted: boolean
          accepted_at: string
          account_snapshot: NonNullable<Json>
          balance_snapshot: Json | null
          config_snapshot: NonNullable<Json>
          consent_version: string
          created_at: string
          event_type: string
          id: string
          mode: string
          session_context: Json | null
          snapshot_hash: string
          strategies_snapshot: NonNullable<Json>
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          accepted_at?: string
          account_snapshot: NonNullable<Json>
          balance_snapshot?: Json | null
          config_snapshot: NonNullable<Json>
          consent_version: string
          created_at?: string
          event_type?: string
          id?: string
          mode?: string
          session_context?: Json | null
          snapshot_hash: string
          strategies_snapshot: NonNullable<Json>
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted?: boolean
          accepted_at?: string
          account_snapshot?: NonNullable<Json>
          balance_snapshot?: Json | null
          config_snapshot?: NonNullable<Json>
          consent_version?: string
          created_at?: string
          event_type?: string
          id?: string
          mode?: string
          session_context?: Json | null
          snapshot_hash?: string
          strategies_snapshot?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_runtime_secrets: {
        Row: {
          created_at: string
          name: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          value: string
        }
        Update: {
          created_at?: string
          name?: string
          value?: string
        }
        Relationships: []
      }
      iautobet_schedule_runs: {
        Row: {
          executed_at: string
          id: string
          kind: string
          meta: NonNullable<Json>
          operation_id: string | null
          reason: string | null
          ref_id: string
          run_key: string
          scheduled_for: string
          status: string
          strategy_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          executed_at?: string
          id?: string
          kind: string
          meta?: NonNullable<Json>
          operation_id?: string | null
          reason?: string | null
          ref_id: string
          run_key: string
          scheduled_for: string
          status: string
          strategy_id?: string | null
          user_id: string
        }
        Update: {
          executed_at?: string
          id?: string
          kind?: string
          meta?: NonNullable<Json>
          operation_id?: string | null
          reason?: string | null
          ref_id?: string
          run_key?: string
          scheduled_for?: string
          status?: string
          strategy_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iautobet_sessions_log: {
        Row: {
          created_at: string
          detail: string | null
          event: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          event: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          event?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_signal_queue: {
        Row: {
          ack_error: string | null
          ack_note: string | null
          ack_status: string | null
          acked_at: string | null
          action: string
          balance_source: string | null
          chip_value: number | null
          code: string
          created_at: string
          delivered_at: string | null
          delivery_count: number
          expires_at: string
          gateway_ack_at: string | null
          gateway_balance_checked_at: string | null
          gateway_provider_result_at: string | null
          gateway_queued: boolean
          gateway_request_id: string | null
          gateway_result: Json | null
          gateway_result_at: string | null
          gateway_roulette: string | null
          gateway_round_id: string | null
          gateway_submitted_at: string | null
          id: string
          legs: NonNullable<Json>
          meta: NonNullable<Json>
          operation_id: string | null
          result_id: string | null
          robot_balance_before: number | null
          roulette: string
          signal_id: string
          stage: string | null
          strategy_id: string | null
          total_stake: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ack_error?: string | null
          ack_note?: string | null
          ack_status?: string | null
          acked_at?: string | null
          action?: string
          balance_source?: string | null
          chip_value?: number | null
          code: string
          created_at?: string
          delivered_at?: string | null
          delivery_count?: number
          expires_at: string
          gateway_ack_at?: string | null
          gateway_balance_checked_at?: string | null
          gateway_provider_result_at?: string | null
          gateway_queued?: boolean
          gateway_request_id?: string | null
          gateway_result?: Json | null
          gateway_result_at?: string | null
          gateway_roulette?: string | null
          gateway_round_id?: string | null
          gateway_submitted_at?: string | null
          id?: string
          legs?: NonNullable<Json>
          meta?: NonNullable<Json>
          operation_id?: string | null
          result_id?: string | null
          robot_balance_before?: number | null
          roulette: string
          signal_id: string
          stage?: string | null
          strategy_id?: string | null
          total_stake?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ack_error?: string | null
          ack_note?: string | null
          ack_status?: string | null
          acked_at?: string | null
          action?: string
          balance_source?: string | null
          chip_value?: number | null
          code?: string
          created_at?: string
          delivered_at?: string | null
          delivery_count?: number
          expires_at?: string
          gateway_ack_at?: string | null
          gateway_balance_checked_at?: string | null
          gateway_provider_result_at?: string | null
          gateway_queued?: boolean
          gateway_request_id?: string | null
          gateway_result?: Json | null
          gateway_result_at?: string | null
          gateway_roulette?: string | null
          gateway_round_id?: string | null
          gateway_submitted_at?: string | null
          id?: string
          legs?: NonNullable<Json>
          meta?: NonNullable<Json>
          operation_id?: string | null
          result_id?: string | null
          robot_balance_before?: number | null
          roulette?: string
          signal_id?: string
          stage?: string | null
          strategy_id?: string | null
          total_stake?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_signal_queue_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: false
            referencedRelation: "roleta_resultados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iautobet_signal_queue_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: true
            referencedRelation: "roleta_signal_history"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iautobet_signal_queue_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_sim_script: {
        Row: {
          active: boolean
          bet_legs: NonNullable<Json>
          cursor: number
          loop: boolean
          max_gales: number
          operations: NonNullable<Json>
          queue: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bet_legs?: NonNullable<Json>
          cursor?: number
          loop?: boolean
          max_gales?: number
          operations?: NonNullable<Json>
          queue?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bet_legs?: NonNullable<Json>
          cursor?: number
          loop?: boolean
          max_gales?: number
          operations?: NonNullable<Json>
          queue?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_simulated_real_bets: {
        Row: {
          balance_after: number | null
          bet_id: string
          created_at: string
          legs: NonNullable<Json>
          numero: number | null
          payout: number | null
          roleta: string
          round_id: string | null
          settled_at: string | null
          stake: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after?: number | null
          bet_id: string
          created_at?: string
          legs: NonNullable<Json>
          numero?: number | null
          payout?: number | null
          roleta: string
          round_id?: string | null
          settled_at?: string | null
          stake: number
          status?: string
          user_id: string
        }
        Update: {
          balance_after?: number | null
          bet_id?: string
          created_at?: string
          legs?: NonNullable<Json>
          numero?: number | null
          payout?: number | null
          roleta?: string
          round_id?: string | null
          settled_at?: string | null
          stake?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_simulated_real_mode: {
        Row: {
          balance: number
          enabled: boolean
          enabled_at: string | null
          start_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          enabled?: boolean
          enabled_at?: string | null
          start_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          enabled?: boolean
          enabled_at?: string | null
          start_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iautobet_simulated_real_resets: {
        Row: {
          id: string
          previous_balance: number | null
          reset_at: string
          start_balance: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          previous_balance?: number | null
          reset_at?: string
          start_balance: number
          user_id: string
        }
        Update: {
          id?: string
          previous_balance?: number | null
          reset_at?: string
          start_balance?: number
          user_id?: string
        }
        Relationships: []
      }
      iautobet_strategies: {
        Row: {
          active: boolean
          bet_items: NonNullable<Json>
          bet_target_type: string
          config: NonNullable<Json>
          created_at: string
          current_balance: number
          generated_metadata: NonNullable<Json>
          generator_id: string | null
          house: string
          id: string
          initial_balance: number
          lifecycle: string
          limit_base_balance: number | null
          limit_base_profit: number | null
          management_scope: string
          mode: string
          name: string
          origin: string
          public_description: string
          ranking_import_signature: string | null
          reading_count: number
          reading_items: NonNullable<Json>
          reading_mode: string
          ready: boolean
          session_profit: number
          source_demo_strategy_id: string | null
          strategy_signature: string | null
          table_names: string[]
          updated_at: string
          user_id: string
          iautobet_demo_strategy_in_use: boolean | null
        }
        ComputedFields: "iautobet_demo_strategy_in_use"
        Insert: {
          active?: boolean
          bet_items?: NonNullable<Json>
          bet_target_type?: string
          config?: NonNullable<Json>
          created_at?: string
          current_balance?: number
          generated_metadata?: NonNullable<Json>
          generator_id?: string | null
          house?: string
          id?: string
          initial_balance?: number
          lifecycle?: string
          limit_base_balance?: number | null
          limit_base_profit?: number | null
          management_scope?: string
          mode?: string
          name: string
          origin?: string
          public_description?: string
          ranking_import_signature?: string | null
          reading_count?: number
          reading_items?: NonNullable<Json>
          reading_mode: string
          ready?: boolean
          session_profit?: number
          source_demo_strategy_id?: string | null
          strategy_signature?: string | null
          table_names?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bet_items?: NonNullable<Json>
          bet_target_type?: string
          config?: NonNullable<Json>
          created_at?: string
          current_balance?: number
          generated_metadata?: NonNullable<Json>
          generator_id?: string | null
          house?: string
          id?: string
          initial_balance?: number
          lifecycle?: string
          limit_base_balance?: number | null
          limit_base_profit?: number | null
          management_scope?: string
          mode?: string
          name?: string
          origin?: string
          public_description?: string
          ranking_import_signature?: string | null
          reading_count?: number
          reading_items?: NonNullable<Json>
          reading_mode?: string
          ready?: boolean
          session_profit?: number
          source_demo_strategy_id?: string | null
          strategy_signature?: string | null
          table_names?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_strategies_generator_fk"
            columns: ["generator_id"]
            isOneToOne: false
            referencedRelation: "iautobet_auto_generators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iautobet_strategies_source_demo_strategy_id_fkey"
            columns: ["source_demo_strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_strategy_activity: {
        Row: {
          balance: number | null
          created_at: string
          event_seq: number
          hit_number: number | null
          id: string
          kind: string
          message: string
          meta: NonNullable<Json>
          mode: string
          operation_id: string | null
          profit: number | null
          stage: string | null
          stake: number | null
          strategy_id: string | null
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number | null
          created_at?: string
          event_seq?: number
          hit_number?: number | null
          id?: string
          kind: string
          message: string
          meta?: NonNullable<Json>
          mode: string
          operation_id?: string | null
          profit?: number | null
          stage?: string | null
          stake?: number | null
          strategy_id?: string | null
          table_name: string
          user_id: string
        }
        Update: {
          balance?: number | null
          created_at?: string
          event_seq?: number
          hit_number?: number | null
          id?: string
          kind?: string
          message?: string
          meta?: NonNullable<Json>
          mode?: string
          operation_id?: string | null
          profit?: number | null
          stage?: string | null
          stake?: number | null
          strategy_id?: string | null
          table_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_strategy_activity_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_strategy_executions: {
        Row: {
          balance_after: number | null
          balance_before: number | null
          chip: number
          created_at: string
          detail: NonNullable<Json>
          hit_number: number | null
          id: string
          mode: string
          operation_id: string | null
          profit: number
          result: string
          result_id: string | null
          stage: string
          stake: number
          strategy_id: string | null
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after?: number | null
          balance_before?: number | null
          chip: number
          created_at?: string
          detail?: NonNullable<Json>
          hit_number?: number | null
          id?: string
          mode: string
          operation_id?: string | null
          profit?: number
          result: string
          result_id?: string | null
          stage: string
          stake: number
          strategy_id?: string | null
          table_name: string
          user_id: string
        }
        Update: {
          balance_after?: number | null
          balance_before?: number | null
          chip?: number
          created_at?: string
          detail?: NonNullable<Json>
          hit_number?: number | null
          id?: string
          mode?: string
          operation_id?: string | null
          profit?: number
          result?: string
          result_id?: string | null
          stage?: string
          stake?: number
          strategy_id?: string | null
          table_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_strategy_executions_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_strategy_states: {
        Row: {
          cycle_base_stake: number | null
          cycle_level: number
          cycle_zero_base_stake: number | null
          direct_sequence_id: string | null
          id: string
          last_result_id: string | null
          operation_config: Json | null
          operation_id: string | null
          operation_mode: string
          pending_stage: string | null
          reading_progress: number
          recovery_carry: number
          recovery_remaining_installments: number
          sequence_progress: number
          strategy_id: string
          table_name: string
          time_entry_bet_items: Json | null
          time_entry_operation_id: string | null
          total_profit: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          direct_sequence_id?: string | null
          id?: string
          last_result_id?: string | null
          operation_config?: Json | null
          operation_id?: string | null
          operation_mode?: string
          pending_stage?: string | null
          reading_progress?: number
          recovery_carry?: number
          recovery_remaining_installments?: number
          sequence_progress?: number
          strategy_id: string
          table_name: string
          time_entry_bet_items?: Json | null
          time_entry_operation_id?: string | null
          total_profit?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cycle_base_stake?: number | null
          cycle_level?: number
          cycle_zero_base_stake?: number | null
          direct_sequence_id?: string | null
          id?: string
          last_result_id?: string | null
          operation_config?: Json | null
          operation_id?: string | null
          operation_mode?: string
          pending_stage?: string | null
          reading_progress?: number
          recovery_carry?: number
          recovery_remaining_installments?: number
          sequence_progress?: number
          strategy_id?: string
          table_name?: string
          time_entry_bet_items?: Json | null
          time_entry_operation_id?: string | null
          total_profit?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_strategy_states_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_strategy_time_entries: {
        Row: {
          bet_items: Json | null
          created_at: string
          enabled: boolean
          entry_time: string
          id: string
          last_run_date: string | null
          repeat_daily: boolean
          run_date: string | null
          strategy_id: string
          table_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bet_items?: Json | null
          created_at?: string
          enabled?: boolean
          entry_time: string
          id?: string
          last_run_date?: string | null
          repeat_daily?: boolean
          run_date?: string | null
          strategy_id: string
          table_name?: string | null
          user_id: string
        }
        Update: {
          bet_items?: Json | null
          created_at?: string
          enabled?: boolean
          entry_time?: string
          id?: string
          last_run_date?: string | null
          repeat_daily?: boolean
          run_date?: string | null
          strategy_id?: string
          table_name?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iautobet_strategy_time_entries_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      iautobet_tutorial_history: {
        Row: {
          created_at: string
          ending_balance: number
          mode: string
          operations: NonNullable<Json>
          sessions: NonNullable<Json>
          source: string
          starting_balance: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ending_balance: number
          mode: string
          operations?: NonNullable<Json>
          sessions?: NonNullable<Json>
          source?: string
          starting_balance: number
          user_id: string
        }
        Update: {
          created_at?: string
          ending_balance?: number
          mode?: string
          operations?: NonNullable<Json>
          sessions?: NonNullable<Json>
          source?: string
          starting_balance?: number
          user_id?: string
        }
        Relationships: []
      }
      license_activation_notifications: {
        Row: {
          attempts: number
          created_at: string
          effective_expires_at: string | null
          last_request_id: number | null
          license_id: string
          phone: string | null
          plan: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          effective_expires_at?: string | null
          last_request_id?: number | null
          license_id: string
          phone?: string | null
          plan?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          effective_expires_at?: string | null
          last_request_id?: number | null
          license_id?: string
          phone?: string | null
          plan?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "license_activation_notifications_license_id_fkey"
            columns: ["license_id"]
            isOneToOne: true
            referencedRelation: "roleta_licenses"
            referencedColumns: ["id"]
          },
        ]
      }
      operai_1win_id_integrations: {
        Row: {
          onewin_profile_id: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          onewin_profile_id: string
          user_id: string
          verified_at?: string
        }
        Update: {
          onewin_profile_id?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      operai_1win_login_attempts: {
        Row: {
          attempt_key: string
          created_at: string
          id: string
          reason: string | null
          succeeded: boolean
        }
        ComputedFields: never
        Insert: {
          attempt_key: string
          created_at?: string
          id?: string
          reason?: string | null
          succeeded?: boolean
        }
        Update: {
          attempt_key?: string
          created_at?: string
          id?: string
          reason?: string | null
          succeeded?: boolean
        }
        Relationships: []
      }
      operai_admin_impersonations: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          reason: string
          target_email: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          reason: string
          target_email: string
          target_user_id: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          reason?: string
          target_email?: string
          target_user_id?: string
        }
        Relationships: []
      }
      operai_maintenance: {
        Row: {
          enabled: boolean
          eta: string | null
          id: number
          message: string
          started_at: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          eta?: string | null
          id?: number
          message?: string
          started_at?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          eta?: string | null
          id?: number
          message?: string
          started_at?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      operai_maintenance_log: {
        Row: {
          action: string
          admin_email: string | null
          admin_id: string | null
          created_at: string
          eta: string | null
          id: string
          message: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_email?: string | null
          admin_id?: string | null
          created_at?: string
          eta?: string | null
          id?: string
          message?: string | null
          title?: string | null
        }
        Update: {
          action?: string
          admin_email?: string | null
          admin_id?: string | null
          created_at?: string
          eta?: string | null
          id?: string
          message?: string | null
          title?: string | null
        }
        Relationships: []
      }
      operai_plans: {
        Row: {
          billing_days: number | null
          created_at: string
          description: string | null
          features: NonNullable<Json>
          is_active: boolean
          name: string
          price_cents: number
          slug: string
          sort_order: number
          trial_hours: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_days?: number | null
          created_at?: string
          description?: string | null
          features?: NonNullable<Json>
          is_active?: boolean
          name: string
          price_cents?: number
          slug: string
          sort_order?: number
          trial_hours?: number | null
          updated_at?: string
        }
        Update: {
          billing_days?: number | null
          created_at?: string
          description?: string | null
          features?: NonNullable<Json>
          is_active?: boolean
          name?: string
          price_cents?: number
          slug?: string
          sort_order?: number
          trial_hours?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      operai_showcase_settings: {
        Row: {
          id: number
          ticker_text: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          ticker_text?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          ticker_text?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      operai_signup_failures: {
        Row: {
          action: string
          created_at: string
          detail: string | null
          email_masked: string | null
          error_code: string
          http_status: number | null
          id: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          detail?: string | null
          email_masked?: string | null
          error_code: string
          http_status?: number | null
          id?: string
          stage: string
        }
        Update: {
          action?: string
          created_at?: string
          detail?: string | null
          email_masked?: string | null
          error_code?: string
          http_status?: number | null
          id?: string
          stage?: string
        }
        Relationships: []
      }
      operai_super_ia_catalog: {
        Row: {
          active: boolean
          category: string
          created_at: string
          modes: string[]
          orientacao: string | null
          recommended_config: NonNullable<Json>
          sort_order: number
          strategy_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          modes?: string[]
          orientacao?: string | null
          recommended_config?: NonNullable<Json>
          sort_order?: number
          strategy_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          modes?: string[]
          orientacao?: string | null
          recommended_config?: NonNullable<Json>
          sort_order?: number
          strategy_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operai_super_ia_catalog_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: true
            referencedRelation: "iautobet_strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      operai_super_ia_user: {
        Row: {
          categories: string[]
          enabled: boolean
          last_synced_at: string | null
          mode: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          enabled?: boolean
          last_synced_at?: string | null
          mode: string
          updated_at?: string
          user_id: string
        }
        Update: {
          categories?: string[]
          enabled?: boolean
          last_synced_at?: string | null
          mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      operai_telegram_links: {
        Row: {
          chat_id: number | null
          code_expires_at: string | null
          created_at: string
          link_code: string | null
          linked_at: string | null
          menu_message_id: number | null
          prefs: NonNullable<Json>
          telegram_username: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          code_expires_at?: string | null
          created_at?: string
          link_code?: string | null
          linked_at?: string | null
          menu_message_id?: number | null
          prefs?: NonNullable<Json>
          telegram_username?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          chat_id?: number | null
          code_expires_at?: string | null
          created_at?: string
          link_code?: string | null
          linked_at?: string | null
          menu_message_id?: number | null
          prefs?: NonNullable<Json>
          telegram_username?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      operai_telegram_outbox: {
        Row: {
          action: string
          attempts: number
          chat_id: number
          created_at: string
          dedupe_key: string | null
          delete_message_id: number | null
          error: string | null
          id: number
          operation_id: string | null
          sent_at: string | null
          status: string
          text: string
          tg_message_id: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          attempts?: number
          chat_id: number
          created_at?: string
          dedupe_key?: string | null
          delete_message_id?: number | null
          error?: string | null
          id?: number
          operation_id?: string | null
          sent_at?: string | null
          status?: string
          text: string
          tg_message_id?: number | null
          user_id: string
        }
        Update: {
          action?: string
          attempts?: number
          chat_id?: number
          created_at?: string
          dedupe_key?: string | null
          delete_message_id?: number | null
          error?: string | null
          id?: number
          operation_id?: string | null
          sent_at?: string | null
          status?: string
          text?: string
          tg_message_id?: number | null
          user_id?: string
        }
        Relationships: []
      }
      operai_test_routing: {
        Row: {
          email: string
          environment: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          environment?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          email?: string
          environment?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      operai_trials: {
        Row: {
          connect_bonus_at: string | null
          created_at: string
          ends_at: string | null
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connect_bonus_at?: string | null
          created_at?: string
          ends_at?: string | null
          started_at?: string
          user_id: string
        }
        Update: {
          connect_bonus_at?: string | null
          created_at?: string
          ends_at?: string | null
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      operai_user_blocks: {
        Row: {
          created_at: string
          message: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message?: string
          title?: string
          user_id: string
        }
        Update: {
          created_at?: string
          message?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      operai_user_cap_overrides: {
        Row: {
          auth_user_id: string
          overrides: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auth_user_id?: string
          overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      operai_whatsapp_otps: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          phone_e164: string
          purpose: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          phone_e164: string
          purpose: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone_e164?: string
          purpose?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      page_visits_roleta: {
        Row: {
          created_at: string
          device_type: string | null
          id: string
          page_path: string
          referrer: string | null
          session_id: string | null
          user_agent: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type?: string | null
          id?: string
          page_path: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          created_at?: string
          device_type?: string | null
          id?: string
          page_path?: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      password_reset_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          phone: string
          used?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          used?: boolean
        }
        Relationships: []
      }
      postback_1win_access: {
        Row: {
          created_at: string | null
          expirado_em: string | null
          id: string
          liberado: boolean | null
          liberado_em: string | null
          motivo: string | null
          produto: string
          user_id_1win: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expirado_em?: string | null
          id?: string
          liberado?: boolean | null
          liberado_em?: string | null
          motivo?: string | null
          produto: string
          user_id_1win: string
        }
        Update: {
          created_at?: string | null
          expirado_em?: string | null
          id?: string
          liberado?: boolean | null
          liberado_em?: string | null
          motivo?: string | null
          produto?: string
          user_id_1win?: string
        }
        Relationships: []
      }
      postback_1win_log: {
        Row: {
          amount: number | null
          evento: string | null
          id: number
          ip_origem: string | null
          produto: string | null
          raw_query: Json | null
          received_at: string | null
          user_id_1win: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          evento?: string | null
          id?: number
          ip_origem?: string | null
          produto?: string | null
          raw_query?: Json | null
          received_at?: string | null
          user_id_1win?: string | null
        }
        Update: {
          amount?: number | null
          evento?: string | null
          id?: number
          ip_origem?: string | null
          produto?: string | null
          raw_query?: Json | null
          received_at?: string | null
          user_id_1win?: string | null
        }
        Relationships: []
      }
      postback_1win_users: {
        Row: {
          amount: number | null
          created_at: string | null
          evento: string
          extra: Json | null
          id: string
          produto: string | null
          telegram_id: number | null
          updated_at: string | null
          user_id_1win: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string | null
          evento: string
          extra?: Json | null
          id?: string
          produto?: string | null
          telegram_id?: number | null
          updated_at?: string | null
          user_id_1win: string
          whatsapp?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          evento?: string
          extra?: Json | null
          id?: string
          produto?: string | null
          telegram_id?: number | null
          updated_at?: string | null
          user_id_1win?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      roleta_calibrations: {
        Row: {
          created_at: string
          id: string
          phone: string | null
          plan: string | null
          scheduled_for: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone?: string | null
          plan?: string | null
          scheduled_for: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string | null
          plan?: string | null
          scheduled_for?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      roleta_ingest_events: {
        Row: {
          accepted: boolean
          created_at: string
          error_code: string | null
          id: string
          payload: NonNullable<Json>
          round_id: string | null
          source: string
          table_external_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted: boolean
          created_at?: string
          error_code?: string | null
          id?: string
          payload?: NonNullable<Json>
          round_id?: string | null
          source?: string
          table_external_id?: string | null
        }
        Update: {
          accepted?: boolean
          created_at?: string
          error_code?: string | null
          id?: string
          payload?: NonNullable<Json>
          round_id?: string | null
          source?: string
          table_external_id?: string | null
        }
        Relationships: []
      }
      roleta_licenses: {
        Row: {
          activated_at: string | null
          amount_paid: number | null
          auth_user_id: string | null
          created_at: string
          email: string | null
          expires_at: string | null
          id: string
          phone: string
          plan: string
          proof_image_url: string | null
          registered_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          amount_paid?: number | null
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string | null
          id?: string
          phone: string
          plan: string
          proof_image_url?: string | null
          registered_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          amount_paid?: number | null
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string | null
          id?: string
          phone?: string
          plan?: string
          proof_image_url?: string | null
          registered_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      roleta_mesas: {
        Row: {
          auto_mode: string
          catalog_supported: boolean
          created_at: string
          dealer: string | null
          dealer_foto_url: string | null
          external_id: string
          feed_confirmed_at: string | null
          gateway_roulette: string | null
          id: string
          last_result_at: string | null
          last_round_id: string | null
          last_seen_at: string | null
          metadata: NonNullable<Json>
          name: string
          provider: string
          real_handshake_confirmed_at: string | null
          status: string
          updated_at: string
          verification_error: string | null
        }
        ComputedFields: never
        Insert: {
          auto_mode?: string
          catalog_supported?: boolean
          created_at?: string
          dealer?: string | null
          dealer_foto_url?: string | null
          external_id: string
          feed_confirmed_at?: string | null
          gateway_roulette?: string | null
          id?: string
          last_result_at?: string | null
          last_round_id?: string | null
          last_seen_at?: string | null
          metadata?: NonNullable<Json>
          name: string
          provider?: string
          real_handshake_confirmed_at?: string | null
          status?: string
          updated_at?: string
          verification_error?: string | null
        }
        Update: {
          auto_mode?: string
          catalog_supported?: boolean
          created_at?: string
          dealer?: string | null
          dealer_foto_url?: string | null
          external_id?: string
          feed_confirmed_at?: string | null
          gateway_roulette?: string | null
          id?: string
          last_result_at?: string | null
          last_round_id?: string | null
          last_seen_at?: string | null
          metadata?: NonNullable<Json>
          name?: string
          provider?: string
          real_handshake_confirmed_at?: string | null
          status?: string
          updated_at?: string
          verification_error?: string | null
        }
        Relationships: []
      }
      roleta_neural_models: {
        Row: {
          candidates: NonNullable<Json>
          roleta: string
          rounds: number
          sample_end: string
          trained_at: string
          trained_kinds: string[]
        }
        ComputedFields: never
        Insert: {
          candidates: NonNullable<Json>
          roleta: string
          rounds: number
          sample_end: string
          trained_at?: string
          trained_kinds?: string[]
        }
        Update: {
          candidates?: NonNullable<Json>
          roleta?: string
          rounds?: number
          sample_end?: string
          trained_at?: string
          trained_kinds?: string[]
        }
        Relationships: []
      }
      roleta_neural_rounds: {
        Row: {
          numero: number
          occurred_at: string
          roleta: string
          round_id: string
        }
        ComputedFields: never
        Insert: {
          numero: number
          occurred_at: string
          roleta: string
          round_id: string
        }
        Update: {
          numero?: number
          occurred_at?: string
          roleta?: string
          round_id?: string
        }
        Relationships: []
      }
      roleta_resultados: {
        Row: {
          cor: string
          created_at: string
          dealer: string | null
          dealer_foto_url: string | null
          id: string
          numero: number
          occurred_at: string | null
          provider: string
          raw_payload: NonNullable<Json>
          roleta: string
          round_id: string | null
          table_external_id: string | null
        }
        ComputedFields: never
        Insert: {
          cor: string
          created_at?: string
          dealer?: string | null
          dealer_foto_url?: string | null
          id?: string
          numero: number
          occurred_at?: string | null
          provider?: string
          raw_payload?: NonNullable<Json>
          roleta: string
          round_id?: string | null
          table_external_id?: string | null
        }
        Update: {
          cor?: string
          created_at?: string
          dealer?: string | null
          dealer_foto_url?: string | null
          id?: string
          numero?: number
          occurred_at?: string | null
          provider?: string
          raw_payload?: NonNullable<Json>
          roleta?: string
          round_id?: string | null
          table_external_id?: string | null
        }
        Relationships: []
      }
      roleta_signal_history: {
        Row: {
          attempt: number | null
          audit_attempt: number | null
          audit_number: number | null
          audit_result: string | null
          audited_at: string | null
          baseline_at: string | null
          baseline_result_id: string | null
          bet_area: string | null
          bet_label: string | null
          chip_count: number | null
          closed_early: boolean
          confidence: number | null
          created_at: string
          hit_number: number | null
          id: string
          is_trial: boolean
          name: string | null
          numbers: number[] | null
          observed_numbers: number[]
          phone: string | null
          result: string
          status: string
          table_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number | null
          audit_attempt?: number | null
          audit_number?: number | null
          audit_result?: string | null
          audited_at?: string | null
          baseline_at?: string | null
          baseline_result_id?: string | null
          bet_area?: string | null
          bet_label?: string | null
          chip_count?: number | null
          closed_early?: boolean
          confidence?: number | null
          created_at?: string
          hit_number?: number | null
          id?: string
          is_trial?: boolean
          name?: string | null
          numbers?: number[] | null
          observed_numbers?: number[]
          phone?: string | null
          result: string
          status?: string
          table_name?: string | null
          user_id: string
        }
        Update: {
          attempt?: number | null
          audit_attempt?: number | null
          audit_number?: number | null
          audit_result?: string | null
          audited_at?: string | null
          baseline_at?: string | null
          baseline_result_id?: string | null
          bet_area?: string | null
          bet_label?: string | null
          chip_count?: number | null
          closed_early?: boolean
          confidence?: number | null
          created_at?: string
          hit_number?: number | null
          id?: string
          is_trial?: boolean
          name?: string | null
          numbers?: number[] | null
          observed_numbers?: number[]
          phone?: string | null
          result?: string
          status?: string
          table_name?: string | null
          user_id?: string
        }
        Relationships: []
      }
      roleta_signal_usage: {
        Row: {
          created_at: string
          device_id: string
          email: string | null
          id: string
          name: string | null
          phone: string | null
          signals_used: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          signals_used?: number
        }
        Update: {
          created_at?: string
          device_id?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          signals_used?: number
        }
        Relationships: []
      }
      roleta_trial_allowlist: {
        Row: {
          created_at: string
          device_id: string | null
          email: string | null
          id: string
          note: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          email?: string | null
          id?: string
          note?: string | null
          phone?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string | null
          email?: string | null
          id?: string
          note?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      roleta_trial_guard: {
        Row: {
          blocked: boolean
          blocked_at: string | null
          blocked_reason: string | null
          created_at: string
          device_id: string | null
          email: string | null
          email_norm: string | null
          fingerprint: string | null
          id: string
          ip_hash: string | null
          name: string | null
          phone: string | null
          phone_norm: string | null
          signals_used: number
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          device_id?: string | null
          email?: string | null
          email_norm?: string | null
          fingerprint?: string | null
          id?: string
          ip_hash?: string | null
          name?: string | null
          phone?: string | null
          phone_norm?: string | null
          signals_used?: number
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          blocked?: boolean
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          device_id?: string | null
          email?: string | null
          email_norm?: string | null
          fingerprint?: string | null
          id?: string
          ip_hash?: string | null
          name?: string | null
          phone?: string | null
          phone_norm?: string | null
          signals_used?: number
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      roleta_usage_capabilities: {
        Row: {
          created_at: string
          device_id: string
          id: string
          kind: string
          last_seen: string | null
          record_id: string | null
          rotated_at: string | null
          seeded_from_record_id: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          id?: string
          kind?: string
          last_seen?: string | null
          record_id?: string | null
          rotated_at?: string | null
          seeded_from_record_id?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          device_id?: string
          id?: string
          kind?: string
          last_seen?: string | null
          record_id?: string | null
          rotated_at?: string | null
          seeded_from_record_id?: string | null
          token_hash?: string
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          attempts: number
          id: string
          last_error: string | null
          payload: Json | null
          processed_at: string
          status: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          id: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          id?: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      stripe_orders: {
        Row: {
          amount: number | null
          auth_user_id: string | null
          created_at: string
          currency: string | null
          current_period_end: string | null
          customer_email: string | null
          customer_id: string | null
          customer_phone: string | null
          id: string
          invoice_id: string | null
          license_id: string | null
          locale: string | null
          market: string | null
          metadata: Json | null
          paid_at: string | null
          payment_intent_id: string | null
          plan: string
          raw_payload: Json | null
          refunded_at: string | null
          session_id: string | null
          source: string | null
          status: string
          subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          auth_user_id?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_phone?: string | null
          id?: string
          invoice_id?: string | null
          license_id?: string | null
          locale?: string | null
          market?: string | null
          metadata?: Json | null
          paid_at?: string | null
          payment_intent_id?: string | null
          plan: string
          raw_payload?: Json | null
          refunded_at?: string | null
          session_id?: string | null
          source?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          auth_user_id?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_phone?: string | null
          id?: string
          invoice_id?: string | null
          license_id?: string | null
          locale?: string | null
          market?: string | null
          metadata?: Json | null
          paid_at?: string | null
          payment_intent_id?: string | null
          plan?: string
          raw_payload?: Json | null
          refunded_at?: string | null
          session_id?: string | null
          source?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      support_agents: {
        Row: {
          display_name: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          display_name?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_knowledge: {
        Row: {
          active: boolean
          category: string
          content: string
          created_at: string
          cta: string | null
          id: string
          keywords: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          content: string
          created_at?: string
          cta?: string | null
          id?: string
          keywords?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          content?: string
          created_at?: string
          cta?: string | null
          id?: string
          keywords?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          attachments: NonNullable<Json>
          channel: string
          content: string
          created_at: string
          delivery_error: string | null
          delivery_status: string | null
          direction: string
          id: string
          metadata: NonNullable<Json>
          provider_message_id: string | null
          sender: string
          status_updated_at: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          channel?: string
          content: string
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string | null
          direction?: string
          id?: string
          metadata?: NonNullable<Json>
          provider_message_id?: string | null
          sender: string
          status_updated_at?: string | null
          ticket_id: string
        }
        Update: {
          attachments?: NonNullable<Json>
          channel?: string
          content?: string
          created_at?: string
          delivery_error?: string | null
          delivery_status?: string | null
          direction?: string
          id?: string
          metadata?: NonNullable<Json>
          provider_message_id?: string | null
          sender?: string
          status_updated_at?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_quick_replies: {
        Row: {
          content: string
          created_at: string
          id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          assigned_agent_id: string | null
          assigned_agent_name: string | null
          channel: string
          context: NonNullable<Json>
          created_at: string
          email: string | null
          escalated_at: string | null
          first_response_at: string | null
          handled_by: string
          id: string
          last_message_at: string
          name: string | null
          phone: string | null
          plan: string | null
          priority: string
          resolved_at: string | null
          status: string
          topic: string | null
          unread_admin: number
          unread_user: number
          updated_at: string
          user_id: string | null
          whatsapp_contact_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_agent_id?: string | null
          assigned_agent_name?: string | null
          channel?: string
          context?: NonNullable<Json>
          created_at?: string
          email?: string | null
          escalated_at?: string | null
          first_response_at?: string | null
          handled_by?: string
          id?: string
          last_message_at?: string
          name?: string | null
          phone?: string | null
          plan?: string | null
          priority?: string
          resolved_at?: string | null
          status?: string
          topic?: string | null
          unread_admin?: number
          unread_user?: number
          updated_at?: string
          user_id?: string | null
          whatsapp_contact_id?: string | null
        }
        Update: {
          assigned_agent_id?: string | null
          assigned_agent_name?: string | null
          channel?: string
          context?: NonNullable<Json>
          created_at?: string
          email?: string | null
          escalated_at?: string | null
          first_response_at?: string | null
          handled_by?: string
          id?: string
          last_message_at?: string
          name?: string | null
          phone?: string | null
          plan?: string | null
          priority?: string
          resolved_at?: string | null
          status?: string
          topic?: string | null
          unread_admin?: number
          unread_user?: number
          updated_at?: string
          user_id?: string | null
          whatsapp_contact_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_whatsapp_contact_id_fkey"
            columns: ["whatsapp_contact_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_users_roleta: {
        Row: {
          chat_id: number | null
          created_at: string
          deposit_value: number | null
          first_name: string | null
          id: string
          proof_image_url: string | null
          step: string
          telegram_id: number
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          created_at?: string
          deposit_value?: number | null
          first_name?: string | null
          id?: string
          proof_image_url?: string | null
          step?: string
          telegram_id: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          chat_id?: number | null
          created_at?: string
          deposit_value?: number | null
          first_name?: string | null
          id?: string
          proof_image_url?: string | null
          step?: string
          telegram_id?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_connection_events: {
        Row: {
          created_at: string
          id: string
          raw: NonNullable<Json>
          state: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          raw?: NonNullable<Json>
          state?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          raw?: NonNullable<Json>
          state?: string | null
        }
        Relationships: []
      }
      whatsapp_contacts: {
        Row: {
          created_at: string
          followup_paused_until: string | null
          id: string
          last_inbound_at: string | null
          opt_in_at: string | null
          opt_in_source: string | null
          opt_out_at: string | null
          opt_out_reason: string | null
          phone_e164: string
          push_name: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followup_paused_until?: string | null
          id?: string
          last_inbound_at?: string | null
          opt_in_at?: string | null
          opt_in_source?: string | null
          opt_out_at?: string | null
          opt_out_reason?: string | null
          phone_e164: string
          push_name?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          followup_paused_until?: string | null
          id?: string
          last_inbound_at?: string | null
          opt_in_at?: string | null
          opt_in_source?: string | null
          opt_out_at?: string | null
          opt_out_reason?: string | null
          phone_e164?: string
          push_name?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      vw_1win_acesso_ativo: {
        Row: {
          amount: number | null
          cadastrou_em: string | null
          expirado_em: string | null
          liberado: boolean | null
          liberado_em: string | null
          motivo: string | null
          produto: string | null
          telegram_id: number | null
          user_id_1win: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _iautobet_operation_activity_for: {
        Args: { p_limit: number; p_mode: string; p_user_id: string }
        Returns: Json
      }
      _iautobet_stop_markers_for: {
        Args: { p_mode: string; p_user_id: string }
        Returns: Json
      }
      _sim_script_flatten: { Args: { p_ops: Json }; Returns: Json }
      ack_iautobet_robot_signal:
        | {
            Args: {
              p_bot_key: string
              p_error?: string
              p_note?: string
              p_signal_id: string
              p_status: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_error: string
              p_note: string
              p_signal_id: string
              p_status: string
              p_user_id: string
            }
            Returns: boolean
          }
      admin_client_plays: {
        Args: { p_limit?: number; p_source: string; p_user_id: string }
        Returns: Json
      }
      admin_community_backtest_input: { Args: { p_id: string }; Returns: Json }
      admin_community_creators: {
        Args: { p_search?: string }
        Returns: {
          active: boolean
          email: string
          name: string
          published: number
          user_id: string
        }[]
      }
      admin_community_delete: { Args: { p_id: string }; Returns: undefined }
      admin_community_duplicate: { Args: { p_id: string }; Returns: string }
      admin_community_save: {
        Args: { p_data: Json; p_id: string; p_strategy_id: string }
        Returns: string
      }
      admin_community_save_backtest: {
        Args: { p_hash: string; p_id: string; p_result: Json }
        Returns: undefined
      }
      admin_community_set_creator: {
        Args: { p_active: boolean; p_user: string }
        Returns: undefined
      }
      admin_community_set_status: {
        Args: { p_action: string; p_id: string }
        Returns: undefined
      }
      admin_get_client_balance_chart: {
        Args: { p_limit?: number; p_mode: string; p_user_id: string }
        Returns: Json
      }
      admin_get_client_crash: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: Json
      }
      admin_get_influencer_config: { Args: { p_user: string }; Returns: Json }
      admin_get_sim_real: { Args: { p_user: string }; Returns: Json }
      admin_list_sim_real: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_maintenance_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_set_maintenance: {
        Args: {
          p_enabled: boolean
          p_eta: string
          p_message: string
          p_title: string
        }
        Returns: Json
      }
      admin_set_showcase_ticker: { Args: { p_text: string }; Returns: Json }
      admin_set_sim_real: {
        Args: {
          p_balance: number
          p_enabled: boolean
          p_start_balance: number
          p_user: string
        }
        Returns: Json
      }
      admin_set_sim_script: {
        Args: {
          p_active: boolean
          p_bet_legs: Json
          p_loop: boolean
          p_max_gales: number
          p_operations: Json
          p_user: string
        }
        Returns: Json
      }
      admin_set_test_routing: { Args: { p_environment: string }; Returns: Json }
      admin_super_ia_markable: { Args: { p_search?: string }; Returns: Json }
      admin_super_ia_remove: {
        Args: { p_strategy_id: string }
        Returns: undefined
      }
      admin_super_ia_set: {
        Args: {
          p_active?: boolean
          p_category: string
          p_modes?: string[]
          p_orientacao?: string
          p_recommended_config?: Json
          p_strategy_id: string
        }
        Returns: undefined
      }
      am_i_influencer: { Args: Record<PropertyKey, never>; Returns: boolean }
      auto_reconcile_iautobet_stuck_native_real_bet: {
        Args: { p_user_id: string }
        Returns: Json
      }
      block_unresolved_iautobet_native_real_bet: {
        Args: { p_bet_id: string; p_signal_id: string }
        Returns: boolean
      }
      call_iautobet_gale_watch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cancel_iautobet_operation_schedule: {
        Args: { p_id: string }
        Returns: boolean
      }
      check_iautobet_demo_expiration_regression: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_iautobet_demo_financial_regression: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_iautobet_demo_settlement_regression: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_iautobet_effective_management_regression: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_iautobet_robot_signal:
        | { Args: { p_bot_key: string }; Returns: Json }
        | {
            Args: { p_roulette?: string; p_since?: string; p_user_id: string }
            Returns: {
              action: string
              code: string
              created_at: string
              expires_at: string
              legs: Json
              meta: Json
              roulette: string
              signal_id: string
            }[]
          }
      claim_iautobet_stage: {
        Args: { p_signal_id: string; p_stage: string; p_user_id: string }
        Returns: string
      }
      cleanup_iautobet_bloat: { Args: { p_batch?: number }; Returns: Json }
      close_iautobet_signal_for_maintenance: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      close_superseded_iautobet_real_timelines: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      close_unfunded_iautobet_native_real_stage: {
        Args: { p_confirmed_balance: number; p_signal_id: string }
        Returns: Json
      }
      close_unsent_iautobet_native_real_stage: {
        Args: { p_bet_id: string; p_signal_id: string }
        Returns: Json
      }
      commit_pragmatic_catalog_page: {
        Args: {
          p_expected_cursor: number
          p_items: Json
          p_next_cursor: number
          p_product_id: string
          p_snapshot?: boolean
          p_source_instance_id: string
          p_subscription_key: string
        }
        Returns: number
      }
      community_backtest_valid: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["community_strategies"]["Row"],
            Database["public"]["Tables"]["community_strategies"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      community_config_hash: {
        Args: { p_limit: number; p_mgmt: Json; p_snapshot: Json }
        Returns: string
      }
      community_import_strategy: {
        Args: { p_id: string; p_mode?: string }
        Returns: string
      }
      community_is_public: { Args: { p_id: string }; Returns: boolean }
      community_publish_strategy: {
        Args: { p_ack: boolean; p_description: string; p_strategy_id: string }
        Returns: string
      }
      community_record_view: { Args: { p_id: string }; Returns: undefined }
      community_strategy_stats: { Args: { p_id: string }; Returns: Json }
      community_toggle_favorite: { Args: { p_id: string }; Returns: boolean }
      community_unpublish_own: { Args: { p_id: string }; Returns: undefined }
      configure_demo_auto_strategies: {
        Args: {
          p_balance: number
          p_config: Json
          p_enabled: boolean
          p_kinds: string[]
          p_tables: string[]
        }
        Returns: undefined
      }
      confirm_roleta_feed_sample: {
        Args: { p_external_id: string; p_provider: string }
        Returns: boolean
      }
      control_iautobet_crash_masaniello: {
        Args: { p_action: string; p_mode: string }
        Returns: undefined
      }
      crash_cycle_settle: {
        Args: {
          p_count: number
          p_key: string
          p_last_stake: number
          p_mode: string
          p_mult: number
          p_user: string
          p_win: boolean
        }
        Returns: undefined
      }
      crash_demo_on: { Args: { p_user: string }; Returns: boolean }
      crash_gerenci_calc: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["iautobet_crash_masaniello"]["Row"],
            Database["public"]["Tables"]["iautobet_crash_masaniello"]["ComputedFields"]
          >
          p_q: number
        }
        Returns: Record<string, unknown>
      }
      crash_in_range: { Args: { c: number; r: Json }; Returns: boolean }
      crash_masaniello_bot_on: {
        Args: { p_mode: string; p_user: string }
        Returns: boolean
      }
      crash_masaniello_settle: {
        Args: {
          p_key: string
          p_mode: string
          p_pnl: number
          p_user: string
          p_won: boolean
        }
        Returns: undefined
      }
      crash_masaniello_stake: {
        Args: { p_mode: string; p_q_now: number; p_user: string }
        Returns: number
      }
      crash_pattern_gale_stats: {
        Args: {
          p_maxg: number
          p_pattern: Json
          p_target: number
          p_velas: number[]
        }
        Returns: {
          first_wins: number
          full_losses: number
          ops: number
          seq_wins: number
        }[]
      }
      crash_pattern_stats: {
        Args: { p_pattern: Json; p_target: number; p_velas: number[] }
        Returns: {
          entries: number
          profit: number
          wins: number
        }[]
      }
      crash_real_block_reason: { Args: { p_user: string }; Returns: string }
      crash_real_dispatch: { Args: { p_op: string }; Returns: undefined }
      crash_real_net_profit: {
        Args: { p_payout: number; p_stake: number; p_target: number }
        Returns: number
      }
      crash_real_snapshot: { Args: { p_user: string }; Returns: Json }
      crash_strategy_sig: {
        Args: {
          p_gales: number
          p_game: string
          p_mode: string
          p_mult: number
          p_pattern: Json
          p_slots: Json
          p_stake: number
        }
        Returns: string
      }
      delete_iautobet_strategies: {
        Args: { p_strategy_ids: string[] }
        Returns: number
      }
      demo_script_advance: { Args: { p_user: string }; Returns: Json }
      demo_script_consume: {
        Args: { p_loss: number[]; p_user: string; p_win: number[] }
        Returns: Json
      }
      demo_script_peek: { Args: { p_user: string }; Returns: Json }
      dispatch_license_activation_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      enqueue_iautobet_robot_signal: {
        Args: {
          p_operation_id: string
          p_stage: string
          p_strategy_id: string
          p_table_name: string
        }
        Returns: string
      }
      evaluate_iautobet_bot_limits: {
        Args: {
          p_mode: string
          p_observed_balance?: number
          p_operation_id: string
          p_strategy_id: string
          p_table_name: string
          p_user_id: string
        }
        Returns: boolean
      }
      evaluate_iautobet_bot_limits_base: {
        Args: {
          p_mode: string
          p_observed_balance?: number
          p_operation_id: string
          p_strategy_id: string
          p_table_name: string
          p_user_id: string
        }
        Returns: boolean
      }
      expire_operai_trials: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fill_iautobet_native_hit_number: {
        Args: { p_exec_id: string }
        Returns: undefined
      }
      finalize_rejected_iautobet_native_real_stage: {
        Args: { p_bet_id: string; p_signal_id: string }
        Returns: Json
      }
      fn_liberar_acesso_1win: {
        Args: { p_evento: string; p_produto?: string; p_user_id: string }
        Returns: undefined
      }
      get_iautobet_account: {
        Args: Record<PropertyKey, never>
        Returns: {
          connected: boolean
          currency: string
          house: string
          last_balance: number
          last_check_at: string
          last_error: string
          username: string
        }[]
      }
      get_iautobet_admin_real_terminal: {
        Args: { p_limit?: number; p_since?: string; p_user_id: string }
        Returns: Json
      }
      get_iautobet_admin_strategy_audit: {
        Args: { p_limit?: number }
        Returns: Json
      }
      get_iautobet_admin_user_wager_audit: {
        Args: {
          p_limit?: number
          p_mode?: string
          p_offset?: number
          p_user_id: string
        }
        Returns: Json
      }
      get_iautobet_auto_candidates: {
        Args: { p_table_name: string; p_window_size?: number }
        Returns: Json
      }
      get_iautobet_community_ranking_view: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_iautobet_community_strategy_ranking: {
        Args: {
          p_min_operations?: number
          p_min_users?: number
          p_mode?: string
        }
        Returns: Json
      }
      get_iautobet_condition_history: {
        Args: {
          p_from: string
          p_mode: string
          p_offset?: number
          p_to: string
        }
        Returns: Json
      }
      get_iautobet_crash_real_preview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_iautobet_demo_management: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_iautobet_demo_report: { Args: { p_limit?: number }; Returns: Json }
      get_iautobet_entry_family_ranking: {
        Args: { p_end_at?: string; p_mode: string; p_start_at?: string }
        Returns: Json
      }
      get_iautobet_entry_family_strategies: {
        Args: {
          p_end_at?: string
          p_family: string
          p_mode: string
          p_start_at?: string
        }
        Returns: Json
      }
      get_iautobet_opportunity: { Args: { p_mode: string }; Returns: Json }
      get_iautobet_real_consent_preview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_iautobet_real_management: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_iautobet_stop_markers: { Args: { p_mode: string }; Returns: Json }
      get_iautobet_stop_win_markers: { Args: { p_mode: string }; Returns: Json }
      get_iautobet_strategy_kinds: {
        Args: { p_mode: string }
        Returns: {
          id: string
          kind: string
        }[]
      }
      get_iautobet_time_entry_results: {
        Args: { p_limit?: number; p_strategy_id: string }
        Returns: {
          entry_time: string
          outcome: string
          profit: number
          reason: string
          scheduled_for: string
          status: string
          table_name: string
        }[]
      }
      get_iautobet_user_activity: {
        Args: { p_limit?: number; p_mode: string; p_offset?: number }
        Returns: Json
      }
      get_iautobet_user_operation_activity: {
        Args: { p_limit?: number; p_mode: string }
        Returns: Json
      }
      get_iautobet_user_strategies: { Args: { p_mode: string }; Returns: Json }
      get_operai_access: { Args: Record<PropertyKey, never>; Returns: Json }
      get_pragmatic_catalog_state: {
        Args: { p_product_id: string; p_subscription_key: string }
        Returns: Json
      }
      get_resultados_storage_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          primeiro: string
          tabela: string
          tamanho: string
          tamanho_bytes: number
          total: number
          ultimas_24h: number
          ultimo: string
        }[]
      }
      get_roleta_antifraude: {
        Args: { _days?: number }
        Returns: {
          bloqueados: number
          cadastros: number
          chave: string
          kind: string
          primeiro: string
          rotulo: string
          sinais: number
          telefones: number
          ultimo: string
        }[]
      }
      get_roleta_tables: {
        Args: Record<PropertyKey, never>
        Returns: {
          roleta: string
          total: number
          ultimo: string
        }[]
      }
      get_super_ia_state: { Args: { p_mode: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      iautobet_advanced_choice: { Args: { p_choice: string }; Returns: string }
      iautobet_advanced_valid: {
        Args: { p_kind: string; p_nums: number[] }
        Returns: boolean
      }
      iautobet_auto_kind_allowed: {
        Args: { p_generator_id: string; p_meta: Json }
        Returns: boolean
      }
      iautobet_bet_items_kind: { Args: { p_bet_items: Json }; Returns: string }
      iautobet_can_use_advanced_bets: {
        Args: { _user_id: string }
        Returns: boolean
      }
      iautobet_chip_within_native_limit: {
        Args: { p_chip: number; p_weight?: number }
        Returns: number
      }
      iautobet_choice_numbers: { Args: { p_choice: string }; Returns: number[] }
      iautobet_choice_spot_label: { Args: { p_key: string }; Returns: string }
      iautobet_choice_spot_limit: { Args: { p_key: string }; Returns: number }
      iautobet_classify_entry_family: { Args: { items: Json }; Returns: string }
      iautobet_condition_outcomes: {
        Args: { p_since: string; p_strategy_id: string }
        Returns: {
          created_at: string
          event_seq: number
          kind: string
        }[]
      }
      iautobet_condition_rule: {
        Args: { p_strategy_id: string }
        Returns: {
          accuracy_action: string
          accuracy_filter_enabled: boolean
          accuracy_operator: string
          accuracy_threshold: number
          after_green: boolean
          after_red: boolean
          after_x_greens: number
          after_x_greens_enabled: boolean
          after_x_losses: number
          after_x_losses_enabled: boolean
          created_at: string
          enabled: boolean
          id: string
          mode: string
          scope: string
          stake_management_mode: string
          stake_settings: NonNullable<Json>
          strategy_id: string | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_entry_conditions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_crash_autogen: {
        Args: { p_game: string; p_last50: number[] }
        Returns: undefined
      }
      iautobet_crash_autogen_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      iautobet_cycle_scope: {
        Args: { p_mode: string; p_user_id: string }
        Returns: string
      }
      iautobet_data_retention_sweep: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      iautobet_demo_adjust_bet_items: {
        Args: { p_items: Json; p_n: number; p_outcome: string }
        Returns: Json
      }
      iautobet_demo_config_json: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["iautobet_demo_configs"]["Row"],
            Database["public"]["Tables"]["iautobet_demo_configs"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      iautobet_demo_effective_number: {
        Args: { p_bet_items: Json; p_real: number; p_user: string }
        Returns: number
      }
      iautobet_demo_forced_entry: {
        Args: { p_bet_items: Json; p_real: number; p_user: string }
        Returns: Json
      }
      iautobet_demo_group_item: {
        Args: { p_g: number; p_src: Json; p_type: string }
        Returns: Json
      }
      iautobet_demo_key_group: { Args: { p_key: string }; Returns: number }
      iautobet_demo_key_type: { Args: { p_key: string }; Returns: string }
      iautobet_demo_payout_multiplier: {
        Args: { p_key: string }
        Returns: number
      }
      iautobet_demo_strategy_in_use: {
        Args: {
          s: Omit<
            Database["public"]["Tables"]["iautobet_strategies"]["Row"],
            Database["public"]["Tables"]["iautobet_strategies"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      iautobet_demo_to_real_setup: {
        Args: { p_apply?: boolean }
        Returns: Json
      }
      iautobet_demo_to_real_setup_for: {
        Args: { p_apply: boolean; v_uid: string }
        Returns: Json
      }
      iautobet_direct_advance: {
        Args: { p_outcome: string; p_state_id: string }
        Returns: string
      }
      iautobet_direct_close: {
        Args: { p_reason: string; p_state_id: string; p_status: string }
        Returns: undefined
      }
      iautobet_direct_cycle_outcome: {
        Args: { p_operation_id: string; p_state_id: string }
        Returns: string
      }
      iautobet_direct_real_continue: {
        Args: {
          p_outcome: string
          p_prev_operation: string
          p_roulette: string
          p_state_id: string
          p_strategy_id: string
          p_trigger_result: string
        }
        Returns: string
      }
      iautobet_direct_real_continue_safe: {
        Args: {
          p_outcome: string
          p_prev_operation: string
          p_roulette: string
          p_state_id: string
          p_strategy_id: string
          p_trigger_result: string
        }
        Returns: string
      }
      iautobet_direct_settings: { Args: { p_cfg: Json }; Returns: Json }
      iautobet_direct_should_count_loss: {
        Args: { p_continue: boolean; p_pnl: number; p_strategic: string }
        Returns: boolean
      }
      iautobet_effective_management_config:
        | {
            Args: {
              p_management_scope: string
              p_strategy_config: Json
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_management_scope: string
              p_mode: string
              p_strategy_config: Json
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_management_scope: string
              p_mode: string
              p_origin: string
              p_strategy_config: Json
              p_user_id: string
            }
            Returns: Json
          }
      iautobet_entry_condition_owns_strategy: {
        Args: { p_strategy_id: string }
        Returns: boolean
      }
      iautobet_evaluate_entry_condition: {
        Args: { p_strategy_id: string }
        Returns: Json
      }
      iautobet_fire_operation_schedule: {
        Args: { p_id: string }
        Returns: string
      }
      iautobet_fire_time_entry: {
        Args: { p_due: string; p_entry_id: string }
        Returns: string
      }
      iautobet_global_management_config: {
        Args: { p_mode: string; p_user_id: string }
        Returns: Json
      }
      iautobet_is_documented_roulette: {
        Args: { p_gateway: string }
        Returns: boolean
      }
      iautobet_is_mega_roulette: { Args: { p_table: string }; Returns: boolean }
      iautobet_item_chips: { Args: { p_item: Json }; Returns: number }
      iautobet_item_numbers: { Args: { it: Json }; Returns: number[] }
      iautobet_keep_best_auto_strategies: {
        Args: { p_generator_id: string; p_keep?: number }
        Returns: number
      }
      iautobet_kind_candidates: {
        Args: {
          p_gales: number
          p_kinds: string[]
          p_mult: number
          p_table: string
          p_window: number
        }
        Returns: Json
      }
      iautobet_legs_bet_label: { Args: { p_legs: Json }; Returns: string }
      iautobet_legs_numbers: { Args: { p_legs: Json }; Returns: number[] }
      iautobet_manual_condition_for: {
        Args: { p_strategy_id: string }
        Returns: string
      }
      iautobet_manual_missing_steps: {
        Args: { p_strategy_id: string }
        Returns: number
      }
      iautobet_manual_stage_active: {
        Args: { p_strategy_id: string }
        Returns: boolean
      }
      iautobet_manual_stage_chip: {
        Args: { p_cycle_level: number; p_gale: number; p_strategy_id: string }
        Returns: number
      }
      iautobet_masaniello_compute: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["iautobet_masaniello_plans"]["Row"],
            Database["public"]["Tables"]["iautobet_masaniello_plans"]["ComputedFields"]
          >
        }
        Returns: {
          created_at: string
          current_bank: number
          current_step: number
          initial_bank: number
          last_operation_id: string | null
          losses: number
          max_stake: number | null
          min_applied: boolean
          min_stake: number
          next_stake: number | null
          operations_remaining: number
          payout: number
          payout_override: number | null
          reason: string | null
          series_id: string
          status: string
          strategy_id: string
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "iautobet_masaniello_plans"
          to: "iautobet_masaniello_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_masaniello_configure: {
        Args: {
          p_cycle_count: number
          p_cycle_multiplier: number
          p_gale_count: number
          p_gale_multiplier: number
          p_initial_bank: number
          p_max_stake: number
          p_min_stake: number
          p_mode: string
          p_payout_override: number
          p_stop_loss: number
          p_stop_win: number
          p_target_mode: string
          p_target_value: number
          p_total_operations: number
        }
        Returns: {
          ai_mode: boolean
          created_at: string
          current_bank: number
          current_step: number
          custom_cap_pct: number | null
          cycle_count: number
          cycle_multiplier: number
          enabled: boolean
          gale_count: number
          gale_multiplier: number
          initial_bank: number
          last_operation_id: string | null
          last_payout: number | null
          last_won: boolean | null
          losses: number
          max_stake: number | null
          method: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout_override: number | null
          prev_stake: number | null
          profile: string
          progressive: boolean
          protect_primary: boolean
          protect_secondary: boolean
          reason: string | null
          rounding: string
          safe_mode: boolean
          series_id: string
          status: string
          stop_loss: number | null
          stop_win: number | null
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          win_streak: number
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_masaniello_global_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_masaniello_control: {
        Args: { p_action: string; p_strategy_id: string }
        Returns: {
          created_at: string
          current_bank: number
          current_step: number
          initial_bank: number
          last_operation_id: string | null
          losses: number
          max_stake: number | null
          min_applied: boolean
          min_stake: number
          next_stake: number | null
          operations_remaining: number
          payout: number
          payout_override: number | null
          reason: string | null
          series_id: string
          status: string
          strategy_id: string
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_masaniello_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_masaniello_disable: {
        Args: { p_mode: string }
        Returns: undefined
      }
      iautobet_masaniello_enabled: {
        Args: { p_mode: string; p_user_id: string }
        Returns: boolean
      }
      iautobet_masaniello_entry_chip: {
        Args: { p_bet_items: Json; p_strategy_id: string }
        Returns: number
      }
      iautobet_masaniello_global_control: {
        Args: { p_action: string; p_mode: string }
        Returns: undefined
      }
      iautobet_masaniello_global_ref_payout: {
        Args: { p_mode: string; p_user_id: string }
        Returns: number
      }
      iautobet_masaniello_global_settle: {
        Args: {
          p_mode: string
          p_operation_id: string
          p_payout: number
          p_pnl: number
          p_user_id: string
          p_won: boolean
        }
        Returns: undefined
      }
      iautobet_masaniello_global_stake_for: {
        Args: { p_mode: string; p_strategy_id: string; p_user_id: string }
        Returns: Record<string, unknown>
      }
      iautobet_masaniello_global_start: {
        Args: {
          p_initial_bank: number
          p_max_stake?: number
          p_min_stake: number
          p_mode: string
          p_payout_override?: number
          p_target_mode: string
          p_target_value: number
          p_total_operations: number
        }
        Returns: {
          ai_mode: boolean
          created_at: string
          current_bank: number
          current_step: number
          custom_cap_pct: number | null
          cycle_count: number
          cycle_multiplier: number
          enabled: boolean
          gale_count: number
          gale_multiplier: number
          initial_bank: number
          last_operation_id: string | null
          last_payout: number | null
          last_won: boolean | null
          losses: number
          max_stake: number | null
          method: string
          min_stake: number
          mode: string
          operations_remaining: number
          payout_override: number | null
          prev_stake: number | null
          profile: string
          progressive: boolean
          protect_primary: boolean
          protect_secondary: boolean
          reason: string | null
          rounding: string
          safe_mode: boolean
          series_id: string
          status: string
          stop_loss: number | null
          stop_win: number | null
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          win_streak: number
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_masaniello_global_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_masaniello_override_config: {
        Args: { p_base: Json; p_mode: string; p_user_id: string }
        Returns: Json
      }
      iautobet_masaniello_scope_for: {
        Args: { p_strategy_id: string }
        Returns: string
      }
      iautobet_masaniello_settle: {
        Args: {
          p_operation_id: string
          p_pnl: number
          p_strategy_id: string
          p_won: boolean
        }
        Returns: {
          created_at: string
          current_bank: number
          current_step: number
          initial_bank: number
          last_operation_id: string | null
          losses: number
          max_stake: number | null
          min_applied: boolean
          min_stake: number
          next_stake: number | null
          operations_remaining: number
          payout: number
          payout_override: number | null
          reason: string | null
          series_id: string
          status: string
          strategy_id: string
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_masaniello_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_masaniello_settle_operation: {
        Args: { p_operation_id: string; p_strategy_id: string; p_won: boolean }
        Returns: undefined
      }
      iautobet_masaniello_stake: {
        Args: {
          p_bank: number
          p_k: number
          p_max: number
          p_min: number
          p_n: number
          p_q_now: number
          p_q_ref: number
        }
        Returns: Record<string, unknown>
      }
      iautobet_masaniello_start: {
        Args: {
          p_initial_bank: number
          p_max_stake?: number
          p_min_stake: number
          p_payout_override?: number
          p_strategy_id: string
          p_target_mode: string
          p_target_value: number
          p_total_operations: number
        }
        Returns: {
          created_at: string
          current_bank: number
          current_step: number
          initial_bank: number
          last_operation_id: string | null
          losses: number
          max_stake: number | null
          min_applied: boolean
          min_stake: number
          next_stake: number | null
          operations_remaining: number
          payout: number
          payout_override: number | null
          reason: string | null
          series_id: string
          status: string
          strategy_id: string
          target_mode: string
          target_value: number
          target_wins: number
          total_operations: number
          updated_at: string
          user_id: string
          wins: number
          wins_remaining: number
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_masaniello_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      iautobet_mode_balance: {
        Args: { p_mode: string; p_user_id: string }
        Returns: number
      }
      iautobet_native_round_guard: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      iautobet_native_round_reference: {
        Args: { p_bet_id: string; p_signal_id: string }
        Returns: Json
      }
      iautobet_opportunity_claim_execution: {
        Args: { p_mode: string; p_user_id: string }
        Returns: boolean
      }
      iautobet_opportunity_update_low: {
        Args: {
          p_balance: number
          p_mode: string
          p_result_id: string
          p_user_id: string
        }
        Returns: undefined
      }
      iautobet_pause_disallowed_auto: {
        Args: { p_generator_id: string }
        Returns: number
      }
      iautobet_pause_disallowed_real_unlinked: {
        Args: { p_user_id: string }
        Returns: number
      }
      iautobet_real_connection_ready: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      iautobet_real_consent_snapshot: {
        Args: { p_user_id: string }
        Returns: Json
      }
      iautobet_real_consent_snapshot_base: {
        Args: { p_user_id: string }
        Returns: Json
      }
      iautobet_real_gateway_roulette: {
        Args: { p_table_name: string }
        Returns: string
      }
      iautobet_real_kind_allowed: {
        Args: {
          p_generator_id: string
          p_meta: Json
          p_origin: string
          p_tables: string[]
          p_user_id: string
        }
        Returns: boolean
      }
      iautobet_real_stage_payload: {
        Args: {
          p_operation_id: string
          p_stage: string
          p_strategy_id: string
          p_table_name: string
        }
        Returns: string
      }
      iautobet_recovery_aware_config: {
        Args: {
          p_cfg: Json
          p_recovery_carry: number
          p_recovery_remaining: number
        }
        Returns: Json
      }
      iautobet_recovery_profit_factor: {
        Args: { p_bet_items: Json; p_zero_protection: boolean }
        Returns: number
      }
      iautobet_resolve_strategy_payout:
        | { Args: { p_items: Json }; Returns: number }
        | { Args: { p_items: Json; p_tables: string[] }; Returns: number }
      iautobet_robot_leg: {
        Args: { p_chips: number; p_choice: string }
        Returns: Json
      }
      iautobet_robot_leg_advanced: {
        Args: { p_chips: number; p_choice: string }
        Returns: Json
      }
      iautobet_round_chip: { Args: { p_value: number }; Returns: number }
      iautobet_schedule_conflicts: {
        Args: {
          p_action: string
          p_mode: string
          p_run_at: string
          p_scope: string
          p_strategy: string
          p_user: string
        }
        Returns: Json
      }
      iautobet_settlement_key: { Args: { p_choice: string }; Returns: string }
      iautobet_signal_legs: {
        Args: {
          p_bet_area: string
          p_bet_label: string
          p_chip_count: number
          p_numbers: number[]
        }
        Returns: Json
      }
      iautobet_stage_main_chip: {
        Args: {
          p_bet_items: Json
          p_carry: number
          p_cfg: Json
          p_fixed_chip: number
          p_operation_id: string
          p_zero_cost: number
        }
        Returns: number
      }
      iautobet_stop_amount: {
        Args: { p_base: number; p_unit: string; p_value: number }
        Returns: number
      }
      iautobet_strategy_performance_score: {
        Args: { p_strategy_id: string }
        Returns: number
      }
      iautobet_strategy_shape_signature: {
        Args: {
          p_bet_items: Json
          p_bet_target_type: string
          p_reading_count: number
          p_reading_items: Json
          p_reading_mode: string
        }
        Returns: string
      }
      iautobet_sync_ranking_autofollow: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      iautobet_table_payout_multiplier: {
        Args: { p_key: string; p_table: string }
        Returns: number
      }
      iautobet_valid_time_entry_bets: { Args: { p: Json }; Returns: boolean }
      mirror_iautobet_manual_strategy: {
        Args: { p_strategy_id: string }
        Returns: string
      }
      next_roleta_neural_job_v2: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      next_roleta_neural_table: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      normalize_iautobet_choice: { Args: { p_choice: string }; Returns: string }
      operai_admin_list_licenses: {
        Args: { p_search?: string; p_status?: string }
        Returns: Json
      }
      operai_admin_set_cap_overrides: {
        Args: { p_overrides: Json; p_user: string }
        Returns: Json
      }
      operai_admin_user_caps: { Args: { p_user: string }; Returns: Json }
      operai_brl: { Args: { v: number }; Returns: string }
      operai_extension_key: { Args: { p_action: string }; Returns: Json }
      operai_extension_native_snapshot: {
        Args: { p_key: string }
        Returns: Json
      }
      operai_extension_roulette_snapshot: {
        Args: { p_key: string }
        Returns: Json
      }
      operai_extension_snapshot: { Args: { p_key: string }; Returns: Json }
      operai_find_auth_user: {
        Args: { p_email: string; p_phone_variants: string[] }
        Returns: {
          email: string
          email_confirmed_at: string
          id: string
          phone: string
        }[]
      }
      operai_has_license: { Args: { _uid: string }; Returns: boolean }
      operai_leg_label: { Args: { k: string; s: string }; Returns: string }
      operai_maintenance_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      operai_maintenance_applies_to_me: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      operai_maintenance_blocks: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      operai_my_block: {
        Args: Record<PropertyKey, never>
        Returns: {
          message: string
          title: string
        }[]
      }
      operai_requires_1win_id: { Args: { p_user: string }; Returns: boolean }
      operai_telegram_bot_command: {
        Args: { p_chat_id: number; p_cmd: string }
        Returns: string
      }
      operai_telegram_collapse_operation: {
        Args: { p_keep_key: string; p_op: string; p_user: string }
        Returns: undefined
      }
      operai_telegram_enqueue: {
        Args: {
          p_key: string
          p_mode: string
          p_pref: string
          p_text: string
          p_user: string
        }
        Returns: undefined
      }
      operai_telegram_link_start: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      operai_telegram_set_prefs: { Args: { p_prefs: Json }; Returns: undefined }
      operai_telegram_unlink: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      operai_user_entitlements: { Args: { p_user?: string }; Returns: Json }
      oppi_resultados_catalogador: {
        Args: {
          p_janela_min?: number
          p_por_mesa?: number
          p_principal?: string
        }
        Returns: Json
      }
      pause_iautobet_generated_strategies: {
        Args: { p_generator_ids?: string[]; p_mode: string }
        Returns: number
      }
      provision_funnel_demo_lead: {
        Args: { p_operations: Json; p_queue: Json; p_user: string }
        Returns: string
      }
      provision_tier_a_demo: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      read_roleta_neural_sample: { Args: { p_table: string }; Returns: Json }
      rebuild_iautobet_ranking_signature_tables: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_iautobet_crash_real: {
        Args: {
          p_balance?: number
          p_crash?: number
          p_error?: string
          p_op: string
          p_payout?: number
          p_result?: string
          p_round?: string
          p_status: string
        }
        Returns: Json
      }
      record_iautobet_real_consent: {
        Args: { p_expected_hash: string; p_user_agent?: string }
        Returns: Json
      }
      recover_iautobet_native_loss_without_number: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_iautobet_native_null_payout_loss: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_iautobet_native_null_payout_win: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_iautobet_native_real_bet: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_iautobet_native_real_pending: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recover_iautobet_native_result_nonbrl: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_iautobet_native_win_without_number: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      recover_stopped_iautobet_native_real_bet: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      refresh_iautobet_community_strategy_ranking: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_roleta_neural_archive: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      release_stale_iautobet_native_locks: {
        Args: { p_user_id: string }
        Returns: number
      }
      release_stuck_iautobet_crash_real: {
        Args: { p_user: string }
        Returns: undefined
      }
      reset_iautobet_crash_demo_bank: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_iautobet_demo_wallet: {
        Args: { p_balance: number }
        Returns: {
          created_at: string
          current_balance: number
          initial_balance: number
          reset_at: string
          session_profit: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "iautobet_demo_wallets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reset_iautobet_mode_operation_state: {
        Args: { p_mode: string; p_user_id: string }
        Returns: undefined
      }
      roleta_gerenci_calc: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["iautobet_masaniello_global_plans"]["Row"],
            Database["public"]["Tables"]["iautobet_masaniello_global_plans"]["ComputedFields"]
          >
          p_q: number
        }
        Returns: Record<string, unknown>
      }
      roleta_neural_effective_kinds: {
        Args: { k: string[]; target: string }
        Returns: string[]
      }
      roleta_norm_email: { Args: { _email: string }; Returns: string }
      roleta_norm_phone: { Args: { _phone: string }; Returns: string }
      run_iautobet_auto_generator: {
        Args: { p_generator_id: string; p_reason?: string }
        Returns: number
      }
      run_iautobet_demo_analysis_queue: {
        Args: { p_generator_id?: string }
        Returns: undefined
      }
      run_iautobet_due_schedules: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_iautobet_settlement: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_operai_table_handshake: {
        Args: { p_force?: boolean }
        Returns: number
      }
      run_roleta_audit: { Args: Record<PropertyKey, never>; Returns: number }
      save_iautobet_crash_gerenci: {
        Args: {
          p_ai: boolean
          p_bank: number
          p_chip: number
          p_custom_cap: number
          p_gales: number
          p_max: number
          p_mode: string
          p_mult: number
          p_payout: number
          p_primary: boolean
          p_profile: string
          p_progressive: boolean
          p_rounding: string
          p_safe: boolean
          p_secondary: boolean
          p_stop_loss: number
          p_stop_win: number
          p_target_wins: number
          p_total: number
        }
        Returns: undefined
      }
      save_iautobet_crash_masaniello: {
        Args: {
          p_bank: number
          p_gales: number
          p_max: number
          p_min: number
          p_mode: string
          p_mult: number
          p_payout: number
          p_target_wins: number
          p_total: number
        }
        Returns: undefined
      }
      save_iautobet_crash_masaniello_v2: {
        Args: {
          p_bank: number
          p_gales: number
          p_max: number
          p_min: number
          p_mode: string
          p_mult: number
          p_payout: number
          p_target_wins: number
          p_total: number
        }
        Returns: undefined
      }
      save_iautobet_crash_real_settings: {
        Args: { p: Json }
        Returns: undefined
      }
      save_iautobet_demo_management: { Args: { p_config: Json }; Returns: Json }
      save_iautobet_manual_strategy: {
        Args: { p_strategy: Json }
        Returns: string
      }
      save_iautobet_operation_schedule: {
        Args: { p_preference?: string; p_schedule: Json }
        Returns: Json
      }
      save_iautobet_opportunity: {
        Args: { p_enabled: boolean; p_mode: string; p_take_profit: number }
        Returns: Json
      }
      save_iautobet_real_recovery_overrides: {
        Args: {
          p_cycle_count: number
          p_cycle_multiplier: number
          p_gale_count: number
          p_gale_multiplier: number
          p_loss_mode?: string
        }
        Returns: {
          recovery_cycle_count: number
          recovery_cycle_multiplier: number
          recovery_gale_count: number
          recovery_gale_multiplier: number
          recovery_loss_mode: string
        }[]
      }
      save_iautobet_roleta_gerenci: {
        Args: {
          p_ai: boolean
          p_bank: number
          p_chip: number
          p_custom_cap: number
          p_gales: number
          p_max: number
          p_mode: string
          p_mult: number
          p_payout: number
          p_primary: boolean
          p_profile: string
          p_progressive: boolean
          p_rounding: string
          p_safe: boolean
          p_secondary: boolean
          p_stop_loss: number
          p_stop_win: number
          p_target_wins: number
          p_total: number
        }
        Returns: undefined
      }
      save_iautobet_time_entries: {
        Args: { p_entries: Json; p_strategy_id: string }
        Returns: number
      }
      save_roleta_neural_patterns: {
        Args: {
          p_candidates: Json
          p_end: string
          p_rounds: number
          p_table: string
        }
        Returns: undefined
      }
      save_roleta_neural_patterns_v2: {
        Args: {
          p_candidates: Json
          p_end: string
          p_kinds: string[]
          p_rounds: number
          p_table: string
        }
        Returns: undefined
      }
      set_iautobet_automatic_strategies_enabled: {
        Args: { p_enabled: boolean; p_mode: string }
        Returns: boolean
      }
      set_iautobet_bot_enabled: {
        Args: { p_enabled: boolean; p_mode: string }
        Returns: boolean
      }
      set_iautobet_crash_real_enabled: {
        Args: { p_accept?: boolean; p_hash?: string; p_on: boolean }
        Returns: undefined
      }
      set_iautobet_ranking_autofollow: {
        Args: {
          p_enabled: boolean
          p_mode: string
          p_real_consent?: boolean
          p_top_n: number
        }
        Returns: Json
      }
      set_iautobet_real_access: {
        Args: { p_enabled: boolean; p_user_id: string }
        Returns: boolean
      }
      set_iautobet_strategy_active: {
        Args: { p_active: boolean; p_strategy_id: string }
        Returns: boolean
      }
      set_iautobet_strategy_ready: {
        Args: { p_ready: boolean; p_strategy_id: string }
        Returns: boolean
      }
      set_my_sim_script: {
        Args: {
          p_active: boolean
          p_bet_legs: Json
          p_loop: boolean
          p_max_gales: number
          p_operations: Json
        }
        Returns: Json
      }
      set_roleta_antifraude_block: {
        Args: { _blocked: boolean; _chave: string; _kind: string }
        Returns: number
      }
      settle_iautobet_native_real_bet: {
        Args: {
          p_balance?: number
          p_bet_id: string
          p_crash: number
          p_payout: number
          p_result: string
          p_round_id: string
          p_signal_id: string
        }
        Returns: Json
      }
      settle_iautobet_native_strategic_win: {
        Args: { p_signal_id: string }
        Returns: Json
      }
      sim_real_place_bet: {
        Args: {
          p_bet_id: string
          p_legs: Json
          p_roleta: string
          p_stake: number
          p_user: string
        }
        Returns: Json
      }
      sim_real_settle_bet: {
        Args: {
          p_bet_id: string
          p_gross: number
          p_legs?: Json
          p_numero: number
          p_round_id: string
        }
        Returns: Json
      }
      sim_real_void_bet: { Args: { p_bet_id: string }; Returns: Json }
      sim_script_advance: { Args: { p_user: string }; Returns: Json }
      sim_script_consume: {
        Args: { p_loss: number[]; p_user: string; p_win: number[] }
        Returns: Json
      }
      sim_script_peek: { Args: { p_user: string }; Returns: Json }
      stop_iautobet_real_for_safety: {
        Args: { p_message: string; p_reason: string; p_signal_id: string }
        Returns: boolean
      }
      super_ia_apply_recommended: {
        Args: { p_mode: string }
        Returns: undefined
      }
      super_ia_owner_id: { Args: Record<PropertyKey, never>; Returns: string }
      super_ia_resync_tick: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      super_ia_set_for_user: {
        Args: { p_categories: string[]; p_enabled: boolean; p_mode: string }
        Returns: undefined
      }
      super_ia_suggest_category: {
        Args: { p_bet_items: Json }
        Returns: string
      }
      super_ia_sync_for: { Args: { p_user_id: string }; Returns: undefined }
      sweep_iautobet_native_real_recovery: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      sweep_stuck_iautobet_native_connecting: {
        Args: { p_email?: string }
        Returns: number
      }
      sync_iautobet_demo_strategy: {
        Args: { p_include_manual?: boolean; p_source_id: string }
        Returns: string
      }
      use_iautobet_community_ranked_strategy: {
        Args: { p_signature: string; p_target_mode?: string }
        Returns: string
      }
      use_iautobet_demo_strategy_in_real: {
        Args: { p_strategy_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "influencer"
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
    Enums: {
      app_role: ["admin", "influencer"],
    },
  },
} as const
