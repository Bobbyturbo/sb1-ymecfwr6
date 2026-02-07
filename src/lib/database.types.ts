export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      albums: {
        Row: {
          id: string
          title: string
          description: string | null
          user_id: string
          group_id: string | null
          cover_image_url: string | null
          location: string | null
          is_public: boolean
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          user_id: string
          group_id?: string | null
          cover_image_url?: string | null
          location?: string | null
          is_public?: boolean
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          user_id?: string
          group_id?: string | null
          cover_image_url?: string | null
          location?: string | null
          is_public?: boolean
          created_at?: string | null
          updated_at?: string | null
        }
      }
      group_invitations: {
        Row: {
          id: string
          group_id: string | null
          inviter_id: string | null
          invitee_id: string | null
          status: string
          created_at: string | null
          updated_at: string | null
          expires_at: string | null
        }
        Insert: {
          id?: string
          group_id?: string | null
          inviter_id?: string | null
          invitee_id?: string | null
          status?: string
          created_at?: string | null
          updated_at?: string | null
          expires_at?: string | null
        }
        Update: {
          id?: string
          group_id?: string | null
          inviter_id?: string | null
          invitee_id?: string | null
          status?: string
          created_at?: string | null
          updated_at?: string | null
          expires_at?: string | null
        }
      }
      group_members: {
        Row: {
          id: string
          group_id: string | null
          user_id: string | null
          is_admin: boolean | null
          joined_at: string | null
        }
        Insert: {
          id?: string
          group_id?: string | null
          user_id?: string | null
          is_admin?: boolean | null
          joined_at?: string | null
        }
        Update: {
          id?: string
          group_id?: string | null
          user_id?: string | null
          is_admin?: boolean | null
          joined_at?: string | null
        }
      }
      groups: {
        Row: {
          id: string
          name: string
          description: string | null
          is_private: boolean | null
          member_count: number | null
          created_at: string | null
          updated_at: string | null
          creator_id: string | null
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          is_private?: boolean | null
          member_count?: number | null
          created_at?: string | null
          updated_at?: string | null
          creator_id?: string | null
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          is_private?: boolean | null
          member_count?: number | null
          created_at?: string | null
          updated_at?: string | null
          creator_id?: string | null
        }
      }
      images: {
        Row: {
          id: string
          title: string
          url: string
          thumbnail_url: string | null
          location: string | null
          user_id: string
          group_id: string | null
          created_at: string | null
          updated_at: string | null
          storage_path: string | null
          file_name: string | null
          bucket_id: string | null
        }
        Insert: {
          id?: string
          title: string
          url: string
          thumbnail_url?: string | null
          location?: string | null
          user_id: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          storage_path?: string | null
          file_name?: string | null
          bucket_id?: string | null
        }
        Update: {
          id?: string
          title?: string
          url?: string
          thumbnail_url?: string | null
          location?: string | null
          user_id?: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          storage_path?: string | null
          file_name?: string | null
          bucket_id?: string | null
        }
      }
      journal_entries: {
        Row: {
          id: string
          user_id: string
          content: string
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          content: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          content?: string
          created_at?: string | null
          updated_at?: string | null
        }
      }
      media_items: {
        Row: {
          id: string
          title: string
          type: string
          url: string
          thumbnail_url: string | null
          duration: string | null
          location: string | null
          user_id: string
          group_id: string | null
          created_at: string | null
          updated_at: string | null
          file_path: string | null
          content_type: string | null
          file_name: string | null
          bucket_name: string | null
          storage_path: string | null
          uploaded_by: string | null
          bucket_id: string | null
          is_public: boolean
          album_id: string | null
        }
        Insert: {
          id?: string
          title: string
          type: string
          url: string
          thumbnail_url?: string | null
          duration?: string | null
          location?: string | null
          user_id: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          file_path?: string | null
          content_type?: string | null
          file_name?: string | null
          bucket_name?: string | null
          storage_path?: string | null
          uploaded_by?: string | null
          bucket_id?: string | null
          is_public?: boolean
          album_id?: string | null
        }
        Update: {
          id?: string
          title?: string
          type?: string
          url?: string
          thumbnail_url?: string | null
          duration?: string | null
          location?: string | null
          user_id?: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          file_path?: string | null
          content_type?: string | null
          file_name?: string | null
          bucket_name?: string | null
          storage_path?: string | null
          uploaded_by?: string | null
          bucket_id?: string | null
          is_public?: boolean
          album_id?: string | null
        }
      }
      sync_errors: {
        Row: {
          id: string
          error_message: string
          object_name: string | null
          bucket_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          error_message: string
          object_name?: string | null
          bucket_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          error_message?: string
          object_name?: string | null
          bucket_id?: string | null
          created_at?: string | null
        }
      }
      sync_log: {
        Row: {
          id: number
          last_sync: string
        }
        Insert: {
          id?: number
          last_sync: string
        }
        Update: {
          id?: number
          last_sync?: string
        }
      }
      tracks: {
        Row: {
          id: string
          title: string
          artist: string
          cover_url: string | null
          audio_url: string
          duration: string
          user_id: string
          group_id: string | null
          created_at: string | null
          updated_at: string | null
          is_public: boolean
          location: string | null
        }
        Insert: {
          id?: string
          title: string
          artist: string
          cover_url?: string | null
          audio_url: string
          duration: string
          user_id: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          is_public?: boolean
          location?: string | null
        }
        Update: {
          id?: string
          title?: string
          artist?: string
          cover_url?: string | null
          audio_url?: string
          duration?: string
          user_id?: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          is_public?: boolean
          location?: string | null
        }
      }
      users: {
        Row: {
          id: string
          username: string
          full_name: string | null
          avatar_url: string | null
          created_at: string | null
          updated_at: string | null
          logo_url: string | null
          email: string | null
          email_verified: boolean | null
          last_sign_in: string | null
          location: string | null
          userid: string | null
        }
        Insert: {
          id?: string
          username: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          logo_url?: string | null
          email?: string | null
          email_verified?: boolean | null
          last_sign_in?: string | null
          location?: string | null
          userid?: string | null
        }
        Update: {
          id?: string
          username?: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          logo_url?: string | null
          email?: string | null
          email_verified?: boolean | null
          last_sign_in?: string | null
          location?: string | null
          userid?: string | null
        }
      }
      videos: {
        Row: {
          id: string
          title: string
          url: string
          thumbnail_url: string | null
          duration: string | null
          location: string | null
          user_id: string
          group_id: string | null
          created_at: string | null
          updated_at: string | null
          storage_path: string | null
          file_name: string | null
          bucket_id: string | null
          is_public: boolean
        }
        Insert: {
          id?: string
          title: string
          url: string
          thumbnail_url?: string | null
          duration?: string | null
          location?: string | null
          user_id: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          storage_path?: string | null
          file_name?: string | null
          bucket_id?: string | null
          is_public?: boolean
        }
        Update: {
          id?: string
          title?: string
          url?: string
          thumbnail_url?: string | null
          duration?: string | null
          location?: string | null
          user_id?: string
          group_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          storage_path?: string | null
          file_name?: string | null
          bucket_id?: string | null
          is_public?: boolean
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
