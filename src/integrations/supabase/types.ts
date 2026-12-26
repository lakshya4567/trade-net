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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      bid_items: {
        Row: {
          bid_id: string
          listing_id: string
        }
        ComputedFields: never
        Insert: {
          bid_id: string
          listing_id: string
        }
        Update: {
          bid_id?: string
          listing_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bid_items_bid_id_fkey"
            columns: ["bid_id"]
            isOneToOne: false
            referencedRelation: "bids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bid_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      bids: {
        Row: {
          bidder_id: string
          cash_amount: number
          created_at: string
          id: string
          items_value: number
          listing_id: string
          message: string | null
          status: string
          total_value: number | null
        }
        ComputedFields: never
        Insert: {
          bidder_id: string
          cash_amount?: number
          created_at?: string
          id?: string
          items_value?: number
          listing_id: string
          message?: string | null
          status?: string
          total_value?: never
        }
        Update: {
          bidder_id?: string
          cash_amount?: number
          created_at?: string
          id?: string
          items_value?: number
          listing_id?: string
          message?: string | null
          status?: string
          total_value?: never
        }
        Relationships: [
          {
            foreignKeyName: "bids_bidder_id_fkey"
            columns: ["bidder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_type: string | null
          created_at: string
          description: string | null
          id: string
          is_verified: boolean
          name: string
          owner_id: string
          registration_number: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_type?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_verified?: boolean
          name: string
          owner_id: string
          registration_number?: string | null
          website?: string | null
        }
        Update: {
          business_type?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_verified?: boolean
          name?: string
          owner_id?: string
          registration_number?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          is_active: boolean
          listing_fee: number
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          listing_fee?: number
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          listing_fee?: number
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          listing_id: string | null
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_accounts: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_ledger: {
        Row: {
          balance_after: number
          created_at: string
          created_by: string | null
          delta: number
          id: string
          reason: string
          ref_id: string | null
          ref_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          reason: string
          ref_id?: string | null
          ref_type?: string | null
          user_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          reason?: string
          ref_id?: string | null
          ref_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      default_cases: {
        Row: {
          admin_note: string | null
          agreed_value: number
          appeal_decided_at: string | null
          appeal_note: string | null
          appeal_text: string | null
          appealed_at: string | null
          bidder_id: string
          created_at: string
          decided_at: string | null
          details: string | null
          id: string
          min_percent: number
          penalty_amount: number | null
          penalty_percent: number | null
          reported_by: string
          status: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          agreed_value: number
          appeal_decided_at?: string | null
          appeal_note?: string | null
          appeal_text?: string | null
          appealed_at?: string | null
          bidder_id: string
          created_at?: string
          decided_at?: string | null
          details?: string | null
          id?: string
          min_percent: number
          penalty_amount?: number | null
          penalty_percent?: number | null
          reported_by: string
          status?: string
          transaction_id: string
        }
        Update: {
          admin_note?: string | null
          agreed_value?: number
          appeal_decided_at?: string | null
          appeal_note?: string | null
          appeal_text?: string | null
          appealed_at?: string | null
          bidder_id?: string
          created_at?: string
          decided_at?: string | null
          details?: string | null
          id?: string
          min_percent?: number
          penalty_amount?: number | null
          penalty_percent?: number | null
          reported_by?: string
          status?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "default_cases_bidder_id_fkey"
            columns: ["bidder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "default_cases_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "default_cases_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          created_at: string
          details: string | null
          id: string
          opened_by: string
          reason: string
          resolution: string | null
          status: string
          transaction_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          opened_by?: string
          reason: string
          resolution?: string | null
          status?: string
          transaction_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          opened_by?: string
          reason?: string
          resolution?: string | null
          status?: string
          transaction_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      lenders: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          min_asset_value: number
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_asset_value?: number
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_asset_value?: number
          name?: string
        }
        Relationships: []
      }
      listing_images: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          path: string | null
          sort_order: number
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          path?: string | null
          sort_order?: number
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          path?: string | null
          sort_order?: number
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_images_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          accepts_cash: boolean
          accepts_credits: boolean
          accepts_exchange: boolean
          accepts_exchange_cash: boolean
          ai_estimate_high: number | null
          ai_estimate_low: number | null
          auction_ends_at: string | null
          auction_start_value: number | null
          brand: string | null
          cash_adjustment: string
          category_id: string | null
          city: string | null
          condition: Database["public"]["Enums"]["item_condition"]
          created_at: string
          description: string
          ended_notice_at: string | null
          expires_at: string
          expiry_notice_at: string | null
          id: string
          is_demo: boolean
          kind: Database["public"]["Enums"]["listing_kind"]
          model: string | null
          owner_id: string | null
          preferred_items: string | null
          quantity: number
          specifications: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory_id: string | null
          suggested_value: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepts_cash?: boolean
          accepts_credits?: boolean
          accepts_exchange?: boolean
          accepts_exchange_cash?: boolean
          ai_estimate_high?: number | null
          ai_estimate_low?: number | null
          auction_ends_at?: string | null
          auction_start_value?: number | null
          brand?: string | null
          cash_adjustment?: string
          category_id?: string | null
          city?: string | null
          condition?: Database["public"]["Enums"]["item_condition"]
          created_at?: string
          description?: string
          ended_notice_at?: string | null
          expires_at?: string
          expiry_notice_at?: string | null
          id?: string
          is_demo?: boolean
          kind?: Database["public"]["Enums"]["listing_kind"]
          model?: string | null
          owner_id?: string | null
          preferred_items?: string | null
          quantity?: number
          specifications?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory_id?: string | null
          suggested_value?: number
          title: string
          updated_at?: string
        }
        Update: {
          accepts_cash?: boolean
          accepts_credits?: boolean
          accepts_exchange?: boolean
          accepts_exchange_cash?: boolean
          ai_estimate_high?: number | null
          ai_estimate_low?: number | null
          auction_ends_at?: string | null
          auction_start_value?: number | null
          brand?: string | null
          cash_adjustment?: string
          category_id?: string | null
          city?: string | null
          condition?: Database["public"]["Enums"]["item_condition"]
          created_at?: string
          description?: string
          ended_notice_at?: string | null
          expires_at?: string
          expiry_notice_at?: string | null
          id?: string
          is_demo?: boolean
          kind?: Database["public"]["Enums"]["listing_kind"]
          model?: string | null
          owner_id?: string | null
          preferred_items?: string | null
          quantity?: number
          specifications?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory_id?: string | null
          suggested_value?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_applications: {
        Row: {
          created_at: string
          decision_note: string | null
          documents_required: string[]
          id: string
          lender_id: string
          lender_valuation: number | null
          listing_id: string
          requested_amount: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision_note?: string | null
          documents_required?: string[]
          id?: string
          lender_id: string
          lender_valuation?: number | null
          listing_id: string
          requested_amount: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decision_note?: string | null
          documents_required?: string[]
          id?: string
          lender_id?: string
          lender_valuation?: number | null
          listing_id?: string
          requested_amount?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_applications_lender_id_fkey"
            columns: ["lender_id"]
            isOneToOne: false
            referencedRelation: "lenders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_applications_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_path: string | null
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Update: {
          attachment_path?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offer_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: string
          offer_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          offer_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_items: {
        Row: {
          listing_id: string
          offer_id: string
          side: string
        }
        ComputedFields: never
        Insert: {
          listing_id: string
          offer_id: string
          side: string
        }
        Update: {
          listing_id?: string
          offer_id?: string
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          buyer_id: string
          cash_amount: number
          created_at: string
          credits_amount: number
          from_user: string
          id: string
          listing_id: string
          message: string | null
          parent_offer_id: string | null
          responded_at: string | null
          seller_id: string
          status: Database["public"]["Enums"]["offer_status"]
          to_user: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          cash_amount?: number
          created_at?: string
          credits_amount?: number
          from_user: string
          id?: string
          listing_id: string
          message?: string | null
          parent_offer_id?: string | null
          responded_at?: string | null
          seller_id: string
          status?: Database["public"]["Enums"]["offer_status"]
          to_user: string
        }
        Update: {
          buyer_id?: string
          cash_amount?: number
          created_at?: string
          credits_amount?: number
          from_user?: string
          id?: string
          listing_id?: string
          message?: string | null
          parent_offer_id?: string | null
          responded_at?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["offer_status"]
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_parent_offer_id_fkey"
            columns: ["parent_offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          event_id: string
          event_type: string | null
          id: string
          payload: NonNullable<Json>
          payment_id: string | null
          provider: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type?: string | null
          id?: string
          payload?: NonNullable<Json>
          payment_id?: string | null
          provider: string
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string | null
          id?: string
          payload?: NonNullable<Json>
          payment_id?: string | null
          provider?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          confirmed_at: string | null
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          listing_id: string | null
          provider: string | null
          provider_reference: string | null
          purpose: string
          receipt_number: string | null
          refund_status: string
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          listing_id?: string | null
          provider?: string | null
          provider_reference?: string | null
          purpose: string
          receipt_number?: string | null
          refund_status?: string
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          listing_id?: string | null
          provider?: string | null
          provider_reference?: string | null
          purpose?: string
          receipt_number?: string | null
          refund_status?: string
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          description: string
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profile_private: {
        Row: {
          allow_messages: boolean
          notify_prefs: NonNullable<Json>
          phone: string | null
          show_location: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_messages?: boolean
          notify_prefs?: NonNullable<Json>
          phone?: string | null
          show_location?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_messages?: boolean
          notify_prefs?: NonNullable<Json>
          phone?: string | null
          show_location?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          avatar_path: string | null
          bio: string | null
          city: string | null
          completed_trades: number
          created_at: string
          display_name: string
          id: string
          is_verified: boolean
          rating_avg: number
          rating_count: number
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          completed_trades?: number
          created_at?: string
          display_name?: string
          id: string
          is_verified?: boolean
          rating_avg?: number
          rating_count?: number
          state?: string | null
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          completed_trades?: number
          created_at?: string
          display_name?: string
          id?: string
          is_verified?: boolean
          rating_avg?: number
          rating_count?: number
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          admin_note: string | null
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id?: string
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          reviewee_id: string
          reviewer_id?: string
          transaction_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          reviewee_id?: string
          reviewer_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_reviewee_id_fkey"
            columns: ["reviewee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_listings: {
        Row: {
          created_at: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          listing_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_listings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          created_at: string
          from_user: string
          id: string
          provider: string | null
          provider_response: Json | null
          status: string
          to_user: string
          tracking_number: string | null
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_user: string
          id?: string
          provider?: string | null
          provider_response?: Json | null
          status?: string
          to_user: string
          tracking_number?: string | null
          transaction_id: string
        }
        Update: {
          created_at?: string
          from_user?: string
          id?: string
          provider?: string | null
          provider_response?: Json | null
          status?: string
          to_user?: string
          tracking_number?: string | null
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_chain_legs: {
        Row: {
          chain_id: string
          giver_id: string
          id: string
          listing_id: string
          position: number
          receiver_id: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          chain_id: string
          giver_id: string
          id?: string
          listing_id: string
          position: number
          receiver_id: string
          transaction_id?: string | null
        }
        Update: {
          chain_id?: string
          giver_id?: string
          id?: string
          listing_id?: string
          position?: number
          receiver_id?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_chain_legs_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "trade_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_chain_legs_giver_id_fkey"
            columns: ["giver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_chain_legs_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_chain_legs_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_chain_legs_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_chain_members: {
        Row: {
          chain_id: string
          responded_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chain_id: string
          responded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          chain_id?: string
          responded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_chain_members_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "trade_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_chain_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_chains: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          note: string | null
          status: string
          status_reason: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          note?: string | null
          status?: string
          status_reason?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          note?: string | null
          status?: string
          status_reason?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_chains_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_items: {
        Row: {
          giver_id: string
          listing_id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          giver_id: string
          listing_id: string
          transaction_id: string
        }
        Update: {
          giver_id?: string
          listing_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          a_confirmed_at: string | null
          agreed_cash: number
          agreed_credits: number
          b_confirmed_at: string | null
          bid_id: string | null
          cancel_reason: string | null
          cancelled_by: string | null
          chain_id: string | null
          completed_at: string | null
          created_at: string
          fee_percent: number
          id: string
          listing_id: string
          offer_id: string | null
          party_a: string
          party_b: string
          payment_status: string
          status: Database["public"]["Enums"]["transaction_status"]
        }
        ComputedFields: never
        Insert: {
          a_confirmed_at?: string | null
          agreed_cash?: number
          agreed_credits?: number
          b_confirmed_at?: string | null
          bid_id?: string | null
          cancel_reason?: string | null
          cancelled_by?: string | null
          chain_id?: string | null
          completed_at?: string | null
          created_at?: string
          fee_percent?: number
          id?: string
          listing_id: string
          offer_id?: string | null
          party_a: string
          party_b: string
          payment_status?: string
          status?: Database["public"]["Enums"]["transaction_status"]
        }
        Update: {
          a_confirmed_at?: string | null
          agreed_cash?: number
          agreed_credits?: number
          b_confirmed_at?: string | null
          bid_id?: string | null
          cancel_reason?: string | null
          cancelled_by?: string | null
          chain_id?: string | null
          completed_at?: string | null
          created_at?: string
          fee_percent?: number
          id?: string
          listing_id?: string
          offer_id?: string | null
          party_a?: string
          party_b?: string
          payment_status?: string
          status?: Database["public"]["Enums"]["transaction_status"]
        }
        Relationships: [
          {
            foreignKeyName: "transactions_bid_id_fkey"
            columns: ["bid_id"]
            isOneToOne: false
            referencedRelation: "bids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "trade_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_records: {
        Row: {
          admin_note: string | null
          created_at: string
          id: string
          kind: string
          note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      want_list_items: {
        Row: {
          category_id: string | null
          city: string | null
          created_at: string
          id: string
          is_active: boolean
          max_value: number | null
          notes: string | null
          notify: boolean
          preferred_method: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          city?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_value?: number | null
          notes?: string | null
          notify?: boolean
          preferred_method?: string | null
          title: string
          user_id?: string
        }
        Update: {
          category_id?: string | null
          city?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_value?: number | null
          notes?: string | null
          notify?: boolean
          preferred_method?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "want_list_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_demo_credits: {
        Args: { _amount: number }
        Returns: number
      }
      admin_adjust_credits: {
        Args: { _delta: number; _reason: string; _user: string }
        Returns: number
      }
      admin_decide_default: {
        Args: {
          _case: string
          _decision: string
          _note: string
          _percent: number
        }
        Returns: undefined
      }
      admin_resolve_report: {
        Args: { _note: string; _report: string; _status: string }
        Returns: undefined
      }
      admin_review_verification: {
        Args: { _note: string; _record: string; _status: string }
        Returns: undefined
      }
      admin_set_listing_status: {
        Args: {
          _listing: string
          _note: string
          _status: Database["public"]["Enums"]["listing_status"]
        }
        Returns: undefined
      }
      admin_set_verified: {
        Args: { _user: string; _verified: boolean }
        Returns: undefined
      }
      admin_update_dispute: {
        Args: {
          _dispute: string
          _outcome?: string
          _resolution: string
          _status: string
        }
        Returns: undefined
      }
      admin_update_setting: {
        Args: { _key: string; _value: Json }
        Returns: undefined
      }
      appeal_default: {
        Args: { _case: string; _text: string }
        Returns: undefined
      }
      cancel_chain: { Args: { _chain: string }; Returns: undefined }
      cancel_transaction: {
        Args: { _reason: string; _tx: string }
        Returns: undefined
      }
      complete_transaction: {
        Args: { _actor: string; _tx: string }
        Returns: undefined
      }
      confirm_transaction: { Args: { _tx: string }; Returns: string }
      create_chain: {
        Args: { _legs: Json; _note: string; _title: string }
        Returns: string
      }
      create_offer: {
        Args: {
          _cash: number
          _credits: number
          _listing: string
          _message: string
          _offered: string[]
          _parent?: string
          _requested: string[]
        }
        Returns: string
      }
      end_auction: {
        Args: { _listing: string; _winning_bid?: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_conversation_read: {
        Args: { _conversation: string }
        Returns: undefined
      }
      my_business_registration_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_chain_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_match_scores: {
        Args: Record<PropertyKey, never>
        Returns: {
          listing_id: string
          score: number
          want_id: string
          want_title: string
        }[]
      }
      my_matches: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepts_cash: boolean
          accepts_credits: boolean
          accepts_exchange: boolean
          accepts_exchange_cash: boolean
          ai_estimate_high: number | null
          ai_estimate_low: number | null
          auction_ends_at: string | null
          auction_start_value: number | null
          brand: string | null
          cash_adjustment: string
          category_id: string | null
          city: string | null
          condition: Database["public"]["Enums"]["item_condition"]
          created_at: string
          description: string
          ended_notice_at: string | null
          expires_at: string
          expiry_notice_at: string | null
          id: string
          is_demo: boolean
          kind: Database["public"]["Enums"]["listing_kind"]
          model: string | null
          owner_id: string | null
          preferred_items: string | null
          quantity: number
          specifications: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory_id: string | null
          suggested_value: number
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      notify: {
        Args: {
          _body: string
          _link: string
          _title: string
          _type: string
          _user: string
        }
        Returns: undefined
      }
      place_bid: {
        Args: {
          _cash: number
          _items: string[]
          _items_value: number
          _listing: string
          _message: string
        }
        Returns: string
      }
      release_transaction_listings: {
        Args: { _tx: string }
        Returns: undefined
      }
      report_bid_default: {
        Args: { _details: string; _tx: string }
        Returns: string
      }
      require_admin: { Args: Record<PropertyKey, never>; Returns: string }
      respond_chain: {
        Args: { _accept: boolean; _chain: string }
        Returns: string
      }
      respond_offer: {
        Args: { _action: string; _offer: string }
        Returns: string
      }
      review_is_public: { Args: { _tx: string }; Returns: boolean }
      run_listing_maintenance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      start_conversation: {
        Args: { _listing?: string; _other: string }
        Returns: string
      }
      submit_loan_application: {
        Args: { _amount: number; _lender: string; _listing: string }
        Returns: string
      }
      want_fit: {
        Args: {
          l: Omit<
            Database["public"]["Tables"]["listings"]["Row"],
            Database["public"]["Tables"]["listings"]["ComputedFields"]
          >
          w: Omit<
            Database["public"]["Tables"]["want_list_items"]["Row"],
            Database["public"]["Tables"]["want_list_items"]["ComputedFields"]
          >
        }
        Returns: number
      }
    }
    Enums: {
      account_type: "individual" | "business" | "organisation"
      app_role: "admin" | "moderator" | "user"
      item_condition: "new" | "like_new" | "good" | "fair" | "for_parts"
      listing_kind: "standard" | "auction"
      listing_status:
        | "draft"
        | "active"
        | "paused"
        | "reserved"
        | "traded"
        | "expired"
        | "removed"
      offer_status:
        | "pending"
        | "countered"
        | "accepted"
        | "rejected"
        | "withdrawn"
      transaction_status:
        | "awaiting_confirmation"
        | "completed"
        | "cancelled"
        | "disputed"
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
      account_type: ["individual", "business", "organisation"],
      app_role: ["admin", "moderator", "user"],
      item_condition: ["new", "like_new", "good", "fair", "for_parts"],
      listing_kind: ["standard", "auction"],
      listing_status: [
        "draft",
        "active",
        "paused",
        "reserved",
        "traded",
        "expired",
        "removed",
      ],
      offer_status: [
        "pending",
        "countered",
        "accepted",
        "rejected",
        "withdrawn",
      ],
      transaction_status: [
        "awaiting_confirmation",
        "completed",
        "cancelled",
        "disputed",
      ],
    },
  },
} as const
