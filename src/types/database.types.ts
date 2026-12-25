export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      channel_members: {
        Row: {
          channel_id: string;
          club_id: string;
          created_at: string;
          last_read_at: string;
          notify: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_id: string;
          club_id: string;
          created_at?: string;
          last_read_at?: string;
          notify?: string;
          profile_id: string;
        };
        Update: {
          channel_id?: string;
          club_id?: string;
          created_at?: string;
          last_read_at?: string;
          notify?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'channel_members_channel_id_club_id_fkey';
            columns: ['channel_id', 'club_id'];
            isOneToOne: false;
            referencedRelation: 'channels';
            referencedColumns: ['id', 'club_id'];
          },
          {
            foreignKeyName: 'channel_members_club_id_profile_id_fkey';
            columns: ['club_id', 'profile_id'];
            isOneToOne: false;
            referencedRelation: 'club_members';
            referencedColumns: ['club_id', 'profile_id'];
          },
        ];
      };
      channels: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          direct_key: string | null;
          id: string;
          is_private: boolean;
          kind: string;
          name: string | null;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          direct_key?: string | null;
          id?: string;
          is_private?: boolean;
          kind?: string;
          name?: string | null;
          topic?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          direct_key?: string | null;
          id?: string;
          is_private?: boolean;
          kind?: string;
          name?: string | null;
          topic?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'channels_club_id_fkey';
            columns: ['club_id'];
            isOneToOne: false;
            referencedRelation: 'clubs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'channels_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      club_invites: {
        Row: {
          club_id: string;
          code: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          code?: string;
        };
        Update: {
          club_id?: string;
          code?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'club_invites_club_id_fkey';
            columns: ['club_id'];
            isOneToOne: true;
            referencedRelation: 'clubs';
            referencedColumns: ['id'];
          },
        ];
      };
      club_members: {
        Row: {
          club_id: string;
          created_at: string;
          profile_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          profile_id: string;
          role?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          profile_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'club_members_club_id_fkey';
            columns: ['club_id'];
            isOneToOne: false;
            referencedRelation: 'clubs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'club_members_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      clubs: {
        Row: {
          color_pair: string;
          created_at: string;
          crest: string;
          description: string;
          id: string;
          name: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          color_pair: string;
          created_at?: string;
          crest: string;
          description?: string;
          id?: string;
          name: string;
          owner_id: string;
        };
        Update: {
          color_pair?: string;
          created_at?: string;
          crest?: string;
          description?: string;
          id?: string;
          name?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'clubs_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      link_preview_uses: {
        Row: {
          created_at: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'link_preview_uses_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      link_previews: {
        Row: {
          fetched_at: string;
          preview: Json | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          fetched_at?: string;
          preview?: Json | null;
          url: string;
        };
        Update: {
          fetched_at?: string;
          preview?: Json | null;
          url?: string;
        };
        Relationships: [];
      };
      meetup_rsvps: {
        Row: {
          created_at: string;
          meetup_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          meetup_id: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          meetup_id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'meetup_rsvps_meetup_id_fkey';
            columns: ['meetup_id'];
            isOneToOne: false;
            referencedRelation: 'meetups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'meetup_rsvps_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      meetups: {
        Row: {
          canceled_reason: string | null;
          channel_id: string;
          created_at: string;
          id: string;
          measure: string;
          organizer_id: string | null;
          place: string;
          starts_at: string;
          time_zone: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          canceled_reason?: string | null;
          channel_id: string;
          created_at?: string;
          id?: string;
          measure?: string;
          organizer_id?: string | null;
          place: string;
          starts_at: string;
          time_zone: string;
          title: string;
        };
        Update: {
          canceled_reason?: string | null;
          channel_id?: string;
          created_at?: string;
          id?: string;
          measure?: string;
          organizer_id?: string | null;
          place?: string;
          starts_at?: string;
          time_zone?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'meetups_channel_id_fkey';
            columns: ['channel_id'];
            isOneToOne: false;
            referencedRelation: 'channels';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'meetups_organizer_id_fkey';
            columns: ['organizer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          author_id: string | null;
          body: string;
          channel_id: string;
          created_at: string;
          id: string;
          link_preview: Json | null;
          parent_id: string | null;
          photos: NonNullable<Json>;
          search: unknown;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          channel_id: string;
          created_at?: string;
          id: string;
          link_preview?: Json | null;
          parent_id?: string | null;
          photos?: NonNullable<Json>;
          search?: never;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          channel_id?: string;
          created_at?: string;
          id?: string;
          link_preview?: Json | null;
          parent_id?: string | null;
          photos?: NonNullable<Json>;
          search?: never;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_channel_id_fkey';
            columns: ['channel_id'];
            isOneToOne: false;
            referencedRelation: 'channels';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_seed: string;
          created_at: string;
          display_name: string;
          id: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_seed: string;
          created_at?: string;
          display_name: string;
          id?: string;
          user_id?: string | null;
        };
        Update: {
          avatar_seed?: string;
          created_at?: string;
          display_name?: string;
          id?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reactions_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_to_channel: {
        Args: { new_member: string; target_channel: string };
        Returns: undefined;
      };
      create_channel: {
        Args: {
          channel_name: string;
          channel_topic: string;
          make_private: boolean;
          target_club: string;
        };
        Returns: string;
      };
      create_club: {
        Args: {
          club_color_pair: string;
          club_crest: string;
          club_description: string;
          club_name: string;
        };
        Returns: string;
      };
      invited_club: {
        Args: { invite_code: string };
        Returns: {
          color_pair: string;
          crest: string;
          description: string;
          id: string;
          is_member: boolean;
          member_count: number;
          name: string;
        }[];
      };
      join_channel: { Args: { target_channel: string }; Returns: undefined };
      join_club: { Args: { invite_code: string }; Returns: string };
      leave_channel: { Args: { target_channel: string }; Returns: undefined };
      leave_club: { Args: { target_club: string }; Returns: undefined };
      mark_read: {
        Args: { read_at: string; target_channel: string };
        Returns: undefined;
      };
      my_channels: {
        Args: Record<PropertyKey, never>;
        Returns: {
          channel_id: string;
          last_read_at: string;
          mentions: number;
          notify: string;
          unread: number;
        }[];
      };
      search_messages: {
        Args: { target_club: string; terms: string };
        Returns: {
          author_id: string;
          body: string;
          channel_id: string;
          created_at: string;
          id: string;
          parent_id: string;
        }[];
      };
      start_direct_message: {
        Args: { other_person: string; target_club: string };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
