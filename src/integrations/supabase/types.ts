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
          expires_at: string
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
          expires_at?: string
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
          expires_at?: string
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
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Update: {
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
          created_at: string
          id: string
          is_active: boolean
          max_value: number | null
          notes: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_value?: number | null
          notes?: string | null
          title: string
          user_id?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_value?: number | null
          notes?: string | null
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
      admin_adjust_credits: {
        Args: { _delta: number; _reason: string; _user: string }
        Returns: number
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
      cancel_transaction: {
        Args: { _reason: string; _tx: string }
        Returns: undefined
      }
      complete_transaction: {
        Args: { _actor: string; _tx: string }
        Returns: undefined
      }
      confirm_transaction: { Args: { _tx: string }; Returns: string }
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
          expires_at: string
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
      require_admin: { Args: Record<PropertyKey, never>; Returns: string }
      respond_offer: {
        Args: { _action: string; _offer: string }
        Returns: string
      }
      review_is_public: { Args: { _tx: string }; Returns: boolean }
      start_conversation: {
        Args: { _listing?: string; _other: string }
        Returns: string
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
