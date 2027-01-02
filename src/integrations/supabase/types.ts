export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      push_notification_inbox: {
        Row: {
          created_at: string;
          event_id: string;
          event_type: string;
          id: string;
          payload: Json;
          read_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          event_type: string;
          id?: string;
          payload?: Json;
          read_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          event_type?: string;
          id?: string;
          payload?: Json;
          read_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      analytics_events: {
        Row: {
          beat_id: string | null;
          created_at: string;
          event_type: string;
          id: number;
          session_id: string | null;
          user_id: string | null;
        };
        Insert: {
          beat_id?: string | null;
          created_at?: string;
          event_type: string;
          id?: number;
          session_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          beat_id?: string | null;
          created_at?: string;
          event_type?: string;
          id?: number;
          session_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_events_beat_id_fkey";
            columns: ["beat_id"];
            isOneToOne: false;
            referencedRelation: "beats";
            referencedColumns: ["id"];
          },
        ];
      };
      beats: {
        Row: {
          bpm: number | null;
          cover_path: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          featured: boolean;
          genre: string | null;
          id: string;
          licenses: Json;
          master_path: string | null;
          media_source: string;
          mood: string | null;
          preview_path: string | null;
          price: number;
          published_at: string | null;
          slug: string;
          song_key: string | null;
          status: string;
          tags: string[];
          title: string;
          updated_at: string;
          youtube_url: string | null;
          youtube_video_id: string | null;
          youtube_thumbnail_url: string | null;
          youtube_channel_title: string | null;
          youtube_published_at: string | null;
        };
        Insert: {
          bpm?: number | null;
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          featured?: boolean;
          genre?: string | null;
          id?: string;
          licenses?: Json;
          master_path?: string | null;
          media_source?: string;
          mood?: string | null;
          preview_path?: string | null;
          price?: number;
          published_at?: string | null;
          slug: string;
          song_key?: string | null;
          status?: string;
          tags?: string[];
          title: string;
          updated_at?: string;
          youtube_url?: string | null;
          youtube_video_id?: string | null;
          youtube_thumbnail_url?: string | null;
          youtube_channel_title?: string | null;
          youtube_published_at?: string | null;
        };
        Update: {
          bpm?: number | null;
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          featured?: boolean;
          genre?: string | null;
          id?: string;
          licenses?: Json;
          master_path?: string | null;
          media_source?: string;
          mood?: string | null;
          preview_path?: string | null;
          price?: number;
          published_at?: string | null;
          slug?: string;
          song_key?: string | null;
          status?: string;
          tags?: string[];
          title?: string;
          updated_at?: string;
          youtube_url?: string | null;
          youtube_video_id?: string | null;
          youtube_thumbnail_url?: string | null;
          youtube_channel_title?: string | null;
          youtube_published_at?: string | null;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          beat_id: string;
          content: string;
          created_at: string;
          id: string;
          parent_id: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          beat_id: string;
          content: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          beat_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_beat_id_fkey";
            columns: ["beat_id"];
            isOneToOne: false;
            referencedRelation: "beats";
            referencedColumns: ["id"];
          },
        ];
      };
      comment_likes: {
        Row: {
          comment_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        Insert: {
          comment_id: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "comments";
            referencedColumns: ["id"];
          },
        ];
      };
      likes: {
        Row: {
          beat_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        Insert: {
          beat_id: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          beat_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "likes_beat_id_fkey";
            columns: ["beat_id"];
            isOneToOne: false;
            referencedRelation: "beats";
            referencedColumns: ["id"];
          },
        ];
      };
      cart_items: {
        Row: {
          beat_id: string;
          created_at: string;
          id: string;
          license_id: string | null;
          license_name: string | null;
          license_price: number | null;
          user_id: string;
        };
        Insert: {
          beat_id: string;
          created_at?: string;
          id?: string;
          license_id?: string | null;
          license_name?: string | null;
          license_price?: number | null;
          user_id: string;
        };
        Update: {
          beat_id?: string;
          created_at?: string;
          id?: string;
          license_id?: string | null;
          license_name?: string | null;
          license_price?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cart_items_beat_id_fkey";
            columns: ["beat_id"];
            isOneToOne: false;
            referencedRelation: "beats";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      purchase_requests: {
        Row: {
          id: string;
          user_id: string;
          beat_id: string;
          email: string;
          beat_title: string;
          price: number;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          beat_id: string;
          email: string;
          beat_title: string;
          price?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          beat_id?: string;
          email?: string;
          beat_title?: string;
          price?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          border_color: string;
          border_radius: string;
          button_color: string;
          button_style: string;
          card_color: string;
          company_name: string;
          contact_email: string;
          currency: string;
          favicon_path: string | null;
          footer_color: string;
          font_family: string;
          hero_description: string;
          hero_eyebrow: string;
          hero_title: string;
          id: boolean;
          instagram_url: string | null;
          language: string;
          logo_path: string | null;
          menu_color: string;
          og_image_path: string | null;
          phone_number: string;
          physical_address: string;
          player_color: string;
          primary_color: string;
          producer_bio: string;
          producer_name: string;
          producer_photo_path: string | null;
          tiktok_url: string | null;
          secondary_logo_path: string | null;
          secondary_color: string;
          site_description: string;
          site_name: string;
          tagline: string;
          text_color: string;
          text_scale: string;
          timezone: string;
          background_color: string;
          updated_at: string;
          whatsapp_number: string;
          youtube_url: string | null;
        };
        Insert: {
          border_color?: string;
          border_radius?: string;
          button_color?: string;
          button_style?: string;
          card_color?: string;
          company_name?: string;
          contact_email?: string;
          currency?: string;
          favicon_path?: string | null;
          footer_color?: string;
          font_family?: string;
          hero_description?: string;
          hero_eyebrow?: string;
          hero_title?: string;
          id?: boolean;
          instagram_url?: string | null;
          language?: string;
          logo_path?: string | null;
          menu_color?: string;
          og_image_path?: string | null;
          phone_number?: string;
          physical_address?: string;
          player_color?: string;
          primary_color?: string;
          producer_bio?: string;
          producer_name?: string;
          producer_photo_path?: string | null;
          tiktok_url?: string | null;
          secondary_logo_path?: string | null;
          secondary_color?: string;
          site_description?: string;
          site_name?: string;
          tagline?: string;
          text_color?: string;
          text_scale?: string;
          timezone?: string;
          background_color?: string;
          updated_at?: string;
          whatsapp_number?: string;
          youtube_url?: string | null;
        };
        Update: {
          border_color?: string;
          border_radius?: string;
          button_color?: string;
          button_style?: string;
          card_color?: string;
          company_name?: string;
          contact_email?: string;
          currency?: string;
          favicon_path?: string | null;
          footer_color?: string;
          font_family?: string;
          hero_description?: string;
          hero_eyebrow?: string;
          hero_title?: string;
          id?: boolean;
          instagram_url?: string | null;
          language?: string;
          logo_path?: string | null;
          menu_color?: string;
          og_image_path?: string | null;
          phone_number?: string;
          physical_address?: string;
          player_color?: string;
          primary_color?: string;
          producer_bio?: string;
          producer_name?: string;
          producer_photo_path?: string | null;
          tiktok_url?: string | null;
          secondary_logo_path?: string | null;
          secondary_color?: string;
          site_description?: string;
          site_name?: string;
          tagline?: string;
          text_color?: string;
          text_scale?: string;
          timezone?: string;
          background_color?: string;
          updated_at?: string;
          whatsapp_number?: string;
          youtube_url?: string | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_cart_overview: {
        Args: never;
        Returns: {
          beat_id: string;
          beat_slug: string;
          beat_title: string;
          created_at: string;
          display_name: string | null;
          email: string | null;
          id: string;
          price: number;
          user_id: string;
        }[];
      };
      admin_beat_stats: {
        Args: { _beat_id?: string };
        Returns: {
          beat_id: string;
          comments: number;
          likes: number;
          plays: number;
          title: string;
          views: number;
          whatsapp: number;
        }[];
      };
      admin_events_daily: {
        Args: { _beat_id?: string; _days?: number };
        Returns: {
          count: number;
          day: string;
          event_type: string;
        }[];
      };
      admin_exists: { Args: never; Returns: boolean };
      admin_overview: { Args: never; Returns: Json };
      admin_purchase_requests: {
        Args: never;
        Returns: {
          id: string;
          user_id: string;
          display_name: string | null;
          email: string;
          beat_id: string;
          beat_title: string;
          beat_slug: string | null;
          price: number;
          status: string;
          created_at: string;
          updated_at: string;
        }[];
      };
      admin_update_purchase_request_status: {
        Args: { _id: string; _status: string };
        Returns: boolean;
      };
      admin_set_admin: {
        Args: { _make: boolean; _user_id: string };
        Returns: boolean;
      };
      admin_users_overview: {
        Args: never;
        Returns: {
          comments: number;
          created_at: string;
          display_name: string;
          email: string;
          id: string;
          is_admin: boolean;
          last_seen: string;
          likes: number;
        }[];
      };
      beat_public_stats: {
        Args: { _beat_ids?: string[] };
        Returns: {
          beat_id: string;
          comments: number;
          likes: number;
          plays: number;
          views: number;
        }[];
      };
      public_catalogue_revision: { Args: never; Returns: string };
      claim_first_admin: { Args: never; Returns: boolean };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      has_push_subscription: {
        Args: { _endpoint: string };
        Returns: boolean;
      };
      upsert_push_subscription: {
        Args: { _auth: string; _endpoint: string; _p256dh: string };
        Returns: boolean;
      };
      delete_push_subscription: {
        Args: { _endpoint: string };
        Returns: boolean;
      };
      claim_push_notification_delivery: {
        Args: {
          _endpoint_hash: string;
          _event_id: string;
          _subscription_id: string;
          _user_id: string;
        };
        Returns: string;
      };
    };
    Enums: {
      app_role: "admin" | "user";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const;
