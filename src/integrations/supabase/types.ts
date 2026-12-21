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
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string
          id: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          code?: string
          id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      anonymous_echo_media: {
        Row: {
          media_index: number
          media_type: string
          object_path: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          media_index: number
          media_type: string
          object_path: string
          post_id: string
        }
        Update: {
          media_index?: number
          media_type?: string
          object_path?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anonymous_echo_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "anonymous_echoes"
            referencedColumns: ["id"]
          },
        ]
      }
      anonymous_echoes: {
        Row: {
          caption: string | null
          category: string | null
          comments_count: number
          created_at: string
          id: string
          likes_count: number
          location: string | null
          media: NonNullable<Json>
          media_type: string
          saves_count: number
          state: string | null
          story: string | null
          submitted_to_library: boolean
          submitted_to_library_at: string | null
          tags: string[]
          title: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          category?: string | null
          comments_count?: number
          created_at?: string
          id: string
          likes_count?: number
          location?: string | null
          media?: NonNullable<Json>
          media_type?: string
          saves_count?: number
          state?: string | null
          story?: string | null
          submitted_to_library?: boolean
          submitted_to_library_at?: string | null
          tags?: string[]
          title?: string | null
        }
        Update: {
          caption?: string | null
          category?: string | null
          comments_count?: number
          created_at?: string
          id?: string
          likes_count?: number
          location?: string | null
          media?: NonNullable<Json>
          media_type?: string
          saves_count?: number
          state?: string | null
          story?: string | null
          submitted_to_library?: boolean
          submitted_to_library_at?: string | null
          tags?: string[]
          title?: string | null
        }
        Relationships: []
      }
      camera_devices: {
        Row: {
          device_key_hash: string
          id: string
          name: string
          owner_user_id: string | null
          paired_at: string | null
        }
        ComputedFields: never
        Insert: {
          device_key_hash: string
          id?: string
          name?: string
          owner_user_id?: string | null
          paired_at?: string | null
        }
        Update: {
          device_key_hash?: string
          id?: string
          name?: string
          owner_user_id?: string | null
          paired_at?: string | null
        }
        Relationships: []
      }
      camera_requests: {
        Row: {
          capture_id: string | null
          created_at: string
          id: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          capture_id?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          capture_id?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      camera_status: {
        Row: {
          id: number
          last_seen: string | null
          preview_jpeg: string | null
          preview_until: string | null
          preview_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_seen?: string | null
          preview_jpeg?: string | null
          preview_until?: string | null
          preview_updated_at?: string | null
        }
        Update: {
          id?: number
          last_seen?: string | null
          preview_jpeg?: string | null
          preview_until?: string | null
          preview_updated_at?: string | null
        }
        Relationships: []
      }
      capture_messages: {
        Row: {
          capture_id: string
          content: string
          created_at: string
          id: string
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          content: string
          created_at?: string
          id?: string
          role: string
          user_id?: string | null
        }
        Update: {
          capture_id?: string
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "capture_messages_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
        ]
      }
      captures: {
        Row: {
          confidence: number | null
          created_at: string
          description: string | null
          id: string
          image_path: string | null
          image_url: string
          language: string
          location: string | null
          monument_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          description?: string | null
          id?: string
          image_path?: string | null
          image_url: string
          language?: string
          location?: string | null
          monument_name?: string | null
          user_id?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          description?: string | null
          id?: string
          image_path?: string | null
          image_url?: string
          language?: string
          location?: string | null
          monument_name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      coin_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          reason: string
          site_id: string | null
          trail_slug: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          reason: string
          site_id?: string | null
          trail_slug?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          site_id?: string | null
          trail_slug?: string | null
          user_id?: string
        }
        Relationships: []
      }
      echo_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          parent_comment_id: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "echo_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "echo_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "echo_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "echo_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      echo_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: []
      }
      echo_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "echo_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "echo_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      echo_posts: {
        Row: {
          author_id: string
          caption: string | null
          category: string | null
          comments_count: number
          created_at: string
          featured: boolean
          id: string
          likes_count: number
          location: string | null
          media: NonNullable<Json>
          media_type: string
          moderation_status: string
          post_type: string
          saves_count: number
          state: string | null
          status: string
          story: string | null
          submitted_to_library: boolean
          submitted_to_library_at: string | null
          tags: string[] | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          caption?: string | null
          category?: string | null
          comments_count?: number
          created_at?: string
          featured?: boolean
          id?: string
          likes_count?: number
          location?: string | null
          media?: NonNullable<Json>
          media_type?: string
          moderation_status?: string
          post_type?: string
          saves_count?: number
          state?: string | null
          status?: string
          story?: string | null
          submitted_to_library?: boolean
          submitted_to_library_at?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          caption?: string | null
          category?: string | null
          comments_count?: number
          created_at?: string
          featured?: boolean
          id?: string
          likes_count?: number
          location?: string | null
          media?: NonNullable<Json>
          media_type?: string
          moderation_status?: string
          post_type?: string
          saves_count?: number
          state?: string | null
          status?: string
          story?: string | null
          submitted_to_library?: boolean
          submitted_to_library_at?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      echo_saves: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "echo_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "echo_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      flight_clicks: {
        Row: {
          created_at: string
          direction: string
          id: string
          trail_slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction: string
          id?: string
          trail_slug: string
        }
        Update: {
          created_at?: string
          direction?: string
          id?: string
          trail_slug?: string
        }
        Relationships: []
      }
      generated_trail_checkins: {
        Row: {
          checked_at: string
          distance_m: number
          id: string
          lat: number
          lng: number
          stop_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          distance_m: number
          id?: string
          lat: number
          lng: number
          stop_id: string
          user_id: string
        }
        Update: {
          checked_at?: string
          distance_m?: number
          id?: string
          lat?: number
          lng?: number
          stop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_trail_checkins_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: false
            referencedRelation: "generated_trail_stops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_trail_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_trail_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          started_at: string | null
          status: string
          trail_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          started_at?: string | null
          status?: string
          trail_id: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          started_at?: string | null
          status?: string
          trail_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_trail_progress_trail_id_fkey"
            columns: ["trail_id"]
            isOneToOne: false
            referencedRelation: "generated_trails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_trail_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_trail_stops: {
        Row: {
          checkin_radius_m: number
          created_at: string
          day_number: number
          heritage_note: string | null
          id: string
          local_phrase: string | null
          local_phrase_language: string | null
          place_id: string
          planned_time: string
          required: boolean
          safety_note: string | null
          stop_order: number
          trail_id: string
          travel_minutes_from_previous: number
          why_it_fits: string
        }
        ComputedFields: never
        Insert: {
          checkin_radius_m?: number
          created_at?: string
          day_number: number
          heritage_note?: string | null
          id?: string
          local_phrase?: string | null
          local_phrase_language?: string | null
          place_id: string
          planned_time: string
          required?: boolean
          safety_note?: string | null
          stop_order: number
          trail_id: string
          travel_minutes_from_previous?: number
          why_it_fits: string
        }
        Update: {
          checkin_radius_m?: number
          created_at?: string
          day_number?: number
          heritage_note?: string | null
          id?: string
          local_phrase?: string | null
          local_phrase_language?: string | null
          place_id?: string
          planned_time?: string
          required?: boolean
          safety_note?: string | null
          stop_order?: number
          trail_id?: string
          travel_minutes_from_previous?: number
          why_it_fits?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_trail_stops_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "heritage_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_trail_stops_trail_id_fkey"
            columns: ["trail_id"]
            isOneToOne: false
            referencedRelation: "generated_trails"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_trails: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          daily_summaries: NonNullable<Json>
          end_date: string
          fallback_used: boolean
          id: string
          start_date: string
          start_place_id: string | null
          status: string
          tagline: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          created_at?: string
          daily_summaries?: NonNullable<Json>
          end_date: string
          fallback_used?: boolean
          id?: string
          start_date: string
          start_place_id?: string | null
          status?: string
          tagline: string
          title: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          daily_summaries?: NonNullable<Json>
          end_date?: string
          fallback_used?: boolean
          id?: string
          start_date?: string
          start_place_id?: string | null
          status?: string
          tagline?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_trails_start_place_id_fkey"
            columns: ["start_place_id"]
            isOneToOne: false
            referencedRelation: "heritage_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_trails_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      heritage_sites: {
        Row: {
          accessible: boolean | null
          allergen_tags: string[] | null
          avg_visit_minutes: number | null
          best_time_of_day: string | null
          category: string
          coin_reward: number
          cuisine_tags: string[]
          dietary_tags: string[]
          district: string | null
          id: string
          lat: number
          lng: number
          local_phrase_id: string | null
          name: string
          offbeat_score: number | null
          opening_hours_note: string | null
          place: string
          price_band: number | null
          radius_m: number
          shopping_categories: string[]
          short_heritage_note: string | null
          source_kind: string
          spice_level: string | null
          state: string | null
          stop_index: number
          tags: string[]
          trail_slug: string
          verified: boolean
          weekly_off_days: string[]
        }
        ComputedFields: never
        Insert: {
          accessible?: boolean | null
          allergen_tags?: string[] | null
          avg_visit_minutes?: number | null
          best_time_of_day?: string | null
          category?: string
          coin_reward?: number
          cuisine_tags?: string[]
          dietary_tags?: string[]
          district?: string | null
          id?: string
          lat: number
          lng: number
          local_phrase_id?: string | null
          name: string
          offbeat_score?: number | null
          opening_hours_note?: string | null
          place: string
          price_band?: number | null
          radius_m?: number
          shopping_categories?: string[]
          short_heritage_note?: string | null
          source_kind?: string
          spice_level?: string | null
          state?: string | null
          stop_index: number
          tags?: string[]
          trail_slug: string
          verified?: boolean
          weekly_off_days?: string[]
        }
        Update: {
          accessible?: boolean | null
          allergen_tags?: string[] | null
          avg_visit_minutes?: number | null
          best_time_of_day?: string | null
          category?: string
          coin_reward?: number
          cuisine_tags?: string[]
          dietary_tags?: string[]
          district?: string | null
          id?: string
          lat?: number
          lng?: number
          local_phrase_id?: string | null
          name?: string
          offbeat_score?: number | null
          opening_hours_note?: string | null
          place?: string
          price_band?: number | null
          radius_m?: number
          shopping_categories?: string[]
          short_heritage_note?: string | null
          source_kind?: string
          spice_level?: string | null
          state?: string | null
          stop_index?: number
          tags?: string[]
          trail_slug?: string
          verified?: boolean
          weekly_off_days?: string[]
        }
        Relationships: []
      }
      library_story_bodies: {
        Row: {
          body: string
          created_at: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          story_id: string
        }
        Update: {
          body?: string
          created_at?: string
          story_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          created_at: string
          full_name: string | null
          heritage_origins: string[] | null
          id: string
          interests: string[] | null
          languages: string[] | null
          location: string | null
          social_links: Json | null
          updated_at: string
          username: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          heritage_origins?: string[] | null
          id: string
          interests?: string[] | null
          languages?: string[] | null
          location?: string | null
          social_links?: Json | null
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          heritage_origins?: string[] | null
          id?: string
          interests?: string[] | null
          languages?: string[] | null
          location?: string | null
          social_links?: Json | null
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Relationships: []
      }
      redemptions: {
        Row: {
          coins_spent: number
          created_at: string
          id: string
          reward_code: string
          reward_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins_spent: number
          created_at?: string
          id?: string
          reward_code: string
          reward_id: string
          user_id: string
        }
        Update: {
          coins_spent?: number
          created_at?: string
          id?: string
          reward_code?: string
          reward_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          active: boolean
          category: string
          code: string
          coins_required: number
          created_at: string
          description: string
          id: string
          image_emoji: string | null
          stock: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          code: string
          coins_required: number
          created_at?: string
          description: string
          id?: string
          image_emoji?: string | null
          stock?: number | null
          title: string
        }
        Update: {
          active?: boolean
          category?: string
          code?: string
          coins_required?: number
          created_at?: string
          description?: string
          id?: string
          image_emoji?: string | null
          stock?: number | null
          title?: string
        }
        Relationships: []
      }
      trail_fun_facts: {
        Row: {
          created_at: string
          id: string
          source: string
          state: string | null
          text: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          source: string
          state?: string | null
          text: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          source?: string
          state?: string | null
          text?: string
          verified?: boolean
        }
        Relationships: []
      }
      trail_legs: {
        Row: {
          cost_note: string | null
          created_at: string
          duration_note: string | null
          from_stop_id: string
          id: string
          mode: string | null
          route_note: string | null
          safety_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_note?: string | null
          created_at?: string
          duration_note?: string | null
          from_stop_id: string
          id?: string
          mode?: string | null
          route_note?: string | null
          safety_note?: string | null
          updated_at?: string
        }
        Update: {
          cost_note?: string | null
          created_at?: string
          duration_note?: string | null
          from_stop_id?: string
          id?: string
          mode?: string | null
          route_note?: string | null
          safety_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trail_legs_from_stop_id_fkey"
            columns: ["from_stop_id"]
            isOneToOne: true
            referencedRelation: "trail_stops"
            referencedColumns: ["id"]
          },
        ]
      }
      trail_progress: {
        Row: {
          checked_in_at: string
          distance_m: number | null
          id: string
          lat: number | null
          lng: number | null
          method: string
          site_id: string
          trail_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string
          distance_m?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          method?: string
          site_id: string
          trail_slug: string
          user_id: string
        }
        Update: {
          checked_in_at?: string
          distance_m?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          method?: string
          site_id?: string
          trail_slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trail_progress_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "heritage_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      trail_stop_reviews: {
        Row: {
          created_at: string
          id: string
          rating: number
          review: string | null
          status: string
          stop_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rating: number
          review?: string | null
          status?: string
          stop_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          rating?: number
          review?: string | null
          status?: string
          stop_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trail_stop_reviews_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: false
            referencedRelation: "trail_stops"
            referencedColumns: ["id"]
          },
        ]
      }
      trail_stops: {
        Row: {
          allergen_notes: string | null
          best_time: string | null
          budget_tier: string | null
          cost_note: string | null
          craft_type: string | null
          created_at: string
          day_number: number
          diet_options: string[]
          fair_price_note: string | null
          fssai_seen: boolean
          handmade_note: string | null
          hygiene_notes: string | null
          id: string
          lat: number | null
          lng: number | null
          name: string
          nearest_metro: string | null
          open_days: string | null
          photo_url: string | null
          safety_notes: string | null
          short_story: string | null
          stop_order: number
          stop_type: string
          trail_slug: string
          updated_at: string
          verified_by_research: boolean
          wheelchair_access: string
        }
        ComputedFields: never
        Insert: {
          allergen_notes?: string | null
          best_time?: string | null
          budget_tier?: string | null
          cost_note?: string | null
          craft_type?: string | null
          created_at?: string
          day_number?: number
          diet_options?: string[]
          fair_price_note?: string | null
          fssai_seen?: boolean
          handmade_note?: string | null
          hygiene_notes?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          nearest_metro?: string | null
          open_days?: string | null
          photo_url?: string | null
          safety_notes?: string | null
          short_story?: string | null
          stop_order: number
          stop_type: string
          trail_slug: string
          updated_at?: string
          verified_by_research?: boolean
          wheelchair_access?: string
        }
        Update: {
          allergen_notes?: string | null
          best_time?: string | null
          budget_tier?: string | null
          cost_note?: string | null
          craft_type?: string | null
          created_at?: string
          day_number?: number
          diet_options?: string[]
          fair_price_note?: string | null
          fssai_seen?: boolean
          handmade_note?: string | null
          hygiene_notes?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          nearest_metro?: string | null
          open_days?: string | null
          photo_url?: string | null
          safety_notes?: string | null
          short_story?: string | null
          stop_order?: number
          stop_type?: string
          trail_slug?: string
          updated_at?: string
          verified_by_research?: boolean
          wheelchair_access?: string
        }
        Relationships: []
      }
      translation_cache: {
        Row: {
          created_at: string
          lang: string
          source_hash: string
          translated: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lang: string
          source_hash: string
          translated: string
        }
        Update: {
          created_at?: string
          lang?: string
          source_hash?: string
          translated?: string
        }
        Relationships: []
      }
      user_coins: {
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
        Relationships: []
      }
      user_interests: {
        Row: {
          categories: string[]
          onboarded: boolean
          regions: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          onboarded?: boolean
          regions?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          categories?: string[]
          onboarded?: boolean
          regions?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      user_saves: {
        Row: {
          created_at: string
          id: string
          item_id: string
          item_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          item_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          item_type?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      echo_published_feed: {
        Row: {
          author_id: string | null
          caption: string | null
          category: string | null
          comments_count: number | null
          created_at: string | null
          featured: boolean | null
          id: string | null
          likes_count: number | null
          location: string | null
          media: Json | null
          media_type: string | null
          moderation_status: string | null
          post_type: string | null
          saves_count: number | null
          state: string | null
          status: string | null
          story: string | null
          submitted_to_library: boolean | null
          submitted_to_library_at: string | null
          tags: string[] | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      checkin_at_site: {
        Args: { _force?: boolean; _lat: number; _lng: number; _site_id: string }
        Returns: Json
      }
      checkin_generated_stop: {
        Args: { _lat: number; _lng: number; _stop_id: string }
        Returns: Json
      }
      echo_follow_counts: {
        Args: { _uid: string }
        Returns: {
          followers: number
          following: number
        }[]
      }
      echo_member_cards: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          username: string
        }[]
      }
      echo_public_authors: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          username: string
        }[]
      }
      owns_virsa_cam: { Args: { _uid: string }; Returns: boolean }
      redeem_reward: { Args: { _reward_id: string }; Returns: Json }
      trail_stop_rating_summary: {
        Args: { _trail_slug: string }
        Returns: {
          average: number
          rating_count: number
          stop_id: string
        }[]
      }
      virsa_cam_request_preview: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      virsa_cam_stop_preview: {
        Args: Record<PropertyKey, never>
        Returns: undefined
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
