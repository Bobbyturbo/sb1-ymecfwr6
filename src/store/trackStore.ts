import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type Track = Database['public']['Tables']['tracks']['Row'];

interface TrackState {
  tracks: Track[];
  isLoading: boolean;
  error: string | null;
  fetchTracks: (groupId?: string) => Promise<void>;
  uploadTrack: (audioFile: File, coverFile: File | null, data: Partial<Track>) => Promise<void>;
  deleteTrack: (id: string) => Promise<void>;
}

export const useTrackStore = create<TrackState>((set, get) => ({
  tracks: [],
  isLoading: false,
  error: null,

  fetchTracks: async (groupId) => {
    try {
      set({ isLoading: true, error: null });
      let query = supabase.from('tracks').select('*');
      
      if (groupId) {
        query = query.eq('group_id', groupId);
      }

      const { data, error } = await query;
      if (error) throw error;

      set({ tracks: data });
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  uploadTrack: async (audioFile, coverFile, data) => {
    try {
      set({ isLoading: true, error: null });

      const audioExt = audioFile.name.split('.').pop();
      const audioPath = `${Date.now()}_audio.${audioExt}`;
      const { error: audioError } = await supabase.storage
        .from('tracks')
        .upload(audioPath, audioFile);

      if (audioError) throw audioError;

      const { data: { publicUrl: audioUrl } } = supabase.storage
        .from('tracks')
        .getPublicUrl(audioPath);

      let coverUrl = null;
      if (coverFile) {
        const coverExt = coverFile.name.split('.').pop();
        const coverPath = `${Date.now()}_cover.${coverExt}`;
        const { error: coverError } = await supabase.storage
          .from('tracks')
          .upload(coverPath, coverFile);

        if (coverError) throw coverError;

        const { data: { publicUrl } } = supabase.storage
          .from('tracks')
          .getPublicUrl(coverPath);
        
        coverUrl = publicUrl;
      }

      const { error: dbError } = await supabase
        .from('tracks')
        .insert([{
          ...data,
          audio_url: audioUrl,
          cover_url: coverUrl,
        }]);

      if (dbError) throw dbError;

      await get().fetchTracks(data.group_id ?? undefined);
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  deleteTrack: async (id) => {
    try {
      set({ isLoading: true, error: null });

      const { data: track, error: fetchError } = await supabase
        .from('tracks')
        .select('audio_url, cover_url')
        .eq('id', id)
        .single();

      if (fetchError) throw fetchError;

      const filesToDelete = [
        track.audio_url.split('/').pop(),
        track.cover_url ? track.cover_url.split('/').pop() : null
      ].filter(Boolean);

      if (filesToDelete.length > 0) {
        const { error: storageError } = await supabase.storage
          .from('tracks')
          .remove(filesToDelete);

        if (storageError) throw storageError;
      }

      const { error: dbError } = await supabase
        .from('tracks')
        .delete()
        .eq('id', id);

      if (dbError) throw dbError;

      const { tracks } = get();
      set({ tracks: tracks.filter(t => t.id !== id) });
    } catch (error) {
      console.error('Error deleting track:', error);
      set({ error: error instanceof Error ? error.message : 'Delete failed' });
    } finally {
      set({ isLoading: false });
    }
  },
}));