import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type MediaItem = Database['public']['Tables']['media_items']['Row'] & {
  user: {
    username: string;
    full_name: string | null;
  };
};

interface MediaState {
  items: MediaItem[];
  isLoading: boolean;
  error: string | null;
  fetchMedia: (groupId?: string) => Promise<void>;
  uploadMedia: (file: File, data: Partial<MediaItem>) => Promise<void>;
  deleteMedia: (id: string) => Promise<void>;
}

export const useMediaStore = create<MediaState>((set, get) => ({
  items: [],
  isLoading: false,
  error: null,

  fetchMedia: async (groupId) => {
    try {
      set({ isLoading: true, error: null });
      let query = supabase
        .from('media_items')
        .select(`
          *,
          user:users(username, full_name)
        `);
      
      if (groupId) {
        query = query.eq('group_id', groupId);
      }

      const { data, error } = await query;
      if (error) throw error;

      set({ items: data as MediaItem[] });
    } catch (error) {
      console.error('Error fetching media:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to fetch media' });
    } finally {
      set({ isLoading: false });
    }
  },

  uploadMedia: async (file: File, data: Partial<MediaItem>) => {
    try {
      set({ isLoading: true, error: null });

      // Validate file type
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        throw new Error('Invalid file type. Only images and videos are allowed.');
      }

      // Determine bucket and size limit
      const bucketName = file.type.startsWith('image/') ? 'images' : 'videos';
      const sizeLimit = bucketName === 'images' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;

      if (file.size > sizeLimit) {
        throw new Error(`File size exceeds the ${bucketName === 'images' ? '10MB' : '50MB'} limit.`);
      }

      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop();
      const fileName = `${timestamp}.${fileExt}`;

      // Upload file to appropriate bucket
      const { error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from(bucketName)
        .getPublicUrl(fileName);

      // Create thumbnail for videos
      let thumbnailUrl = null;
      if (file.type.startsWith('video/')) {
        // For now, we'll use the first frame as thumbnail
        // In a production app, you'd want to generate a proper thumbnail
        thumbnailUrl = publicUrl;
      }

      // Insert media item record
      const { error: dbError } = await supabase
        .from('media_items')
        .insert([{
          ...data,
          url: publicUrl,
          thumbnail_url: thumbnailUrl,
          type: file.type.startsWith('image/') ? 'image' : 'video'
        }]);

      if (dbError) throw dbError;

      // Refresh media items
      await get().fetchMedia(data.group_id ?? undefined);
    } catch (error) {
      console.error('Error uploading media:', error);
      set({ error: error instanceof Error ? error.message : 'Upload failed' });
      throw error; // Re-throw to handle in the component
    } finally {
      set({ isLoading: false });
    }
  },

  deleteMedia: async (id: string) => {
    try {
      set({ isLoading: true, error: null });

      // Get media item details
      const { data: mediaItem, error: fetchError } = await supabase
        .from('media_items')
        .select('url, type')
        .eq('id', id)
        .single();

      if (fetchError) throw fetchError;

      // Delete file from storage
      const bucketName = mediaItem.type === 'image' ? 'images' : 'videos';
      const fileName = mediaItem.url.split('/').pop();
      
      if (fileName) {
        const { error: storageError } = await supabase.storage
          .from(bucketName)
          .remove([fileName].filter(Boolean));

        if (storageError) throw storageError;
      }

      // Delete database record
      const { error: dbError } = await supabase
        .from('media_items')
        .delete()
        .eq('id', id);

      if (dbError) throw dbError;

      // Update local state
      const { items } = get();
      set({ items: items.filter(item => item.id !== id) });
    } catch (error) {
      console.error('Error deleting media:', error);
      set({ error: error instanceof Error ? error.message : 'Delete failed' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  }
}));