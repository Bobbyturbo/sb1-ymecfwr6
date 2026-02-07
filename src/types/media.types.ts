export interface MediaUpload {
  title: string;
  location?: string;
  group_id: string;
  user_id: string;
  is_public?: boolean;
}

export interface MediaItem {
  id: string;
  title: string;
  type: 'image' | 'video';
  url: string;
  thumbnail_url?: string;
  duration?: string;
  location?: string;
  user_id: string;
  group_id?: string;
  created_at: string;
  updated_at: string;
  file_path?: string;
  content_type?: string;
  file_name?: string;
  bucket_name?: string;
  user?: {
  is_public?: boolean;
    username: string;
    full_name: string | null;
  };
}