import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

interface SearchResult {
  type: 'member' | 'track' | 'media';
  id: string;
  title?: string;
  username?: string;
  full_name?: string;
  avatar_url?: string | null;
  artist?: string;
  url?: string;
  group_name?: string;
}

interface SearchState {
  query: string;
  results: SearchResult[];
  isLoading: boolean;
  error: string | null;
  setQuery: (query: string) => void;
  search: () => Promise<void>;
}

export const useSearchStore = create<SearchState>((set, get) => ({
  query: '',
  results: [],
  isLoading: false,
  error: null,

  setQuery: (query) => set({ query }),

  search: async () => {
    const { query } = get();
    if (!query.trim()) {
      set({ results: [] });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      // Get the current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ results: [], isLoading: false });
        return;
      }

      // Search for all users (excluding current user)
      const { data: membersData, error: membersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .neq('id', user.id)
        .or(`username.ilike.%${query}%,full_name.ilike.%${query}%`)
        .limit(5);

      if (membersError) throw membersError;
      const members = membersData || [];

      // Get all groups the current user is a member of
      const { data: myGroups, error: myGroupsError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

      if (myGroupsError) throw myGroupsError;

      const myGroupIds = myGroups?.map(g => g.group_id) || [];

      // Search for tracks only in my groups (if I have any)
      let tracks: any[] = [];
      if (myGroupIds.length > 0) {
        const { data: tracksData, error: tracksError } = await supabase
          .from('tracks')
          .select('id, title, artist, audio_url, group_id')
          .in('group_id', myGroupIds)
          .or(`title.ilike.%${query}%,artist.ilike.%${query}%`)
          .limit(5);

        if (tracksError) throw tracksError;
        tracks = tracksData || [];
      }

      // Search for media only in my groups (if I have any)
      let media: any[] = [];
      if (myGroupIds.length > 0) {
        const { data: mediaData, error: mediaError } = await supabase
          .from('media_items')
          .select('id, title, url, type, group_id')
          .in('group_id', myGroupIds)
          .or(`title.ilike.%${query}%`)
          .limit(5);

        if (mediaError) throw mediaError;
        media = mediaData || [];
      }

      // Format results
      const results: SearchResult[] = [
        ...members.map((member) => ({
          type: 'member' as const,
          id: member.id,
          username: member.username,
          full_name: member.full_name,
          avatar_url: member.avatar_url
        })),
        ...(tracks || []).map((track) => ({
          type: 'track' as const,
          id: track.id,
          title: track.title,
          artist: track.artist,
          url: track.audio_url
        })),
        ...(media || []).map((item) => ({
          type: 'media' as const,
          id: item.id,
          title: item.title,
          url: item.url
        }))
      ];

      set({ results });
    } catch (error) {
      console.error('Error searching:', error);
      set({ error: error instanceof Error ? error.message : 'Search failed' });
    } finally {
      set({ isLoading: false });
    }
  }
}));