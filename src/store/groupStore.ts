import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type Group = Database['public']['Tables']['groups']['Row'];
type GroupInsert = Database['public']['Tables']['groups']['Insert'];

interface GroupState {
  groups: Group[];
  selectedGroup: Group | null;
  isLoading: boolean;
  error: string | null;
  fetchGroups: () => Promise<void>;
  createGroup: (data: Omit<GroupInsert, 'id' | 'created_at' | 'updated_at' | 'member_count'>) => Promise<Group>;
  updateGroup: (id: string, data: Partial<Group>) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;
  setSelectedGroup: (group: Group | null) => void;
}

export const useGroupStore = create<GroupState>((set, get) => ({
  groups: [],
  selectedGroup: null,
  isLoading: false,
  error: null,

  setSelectedGroup: (group) => set({ selectedGroup: group }),

  fetchGroups: async () => {
    try {
      set({ isLoading: true, error: null });
      
      // Get current user to ensure we have authentication
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ groups: [], isLoading: false });
        return;
      }
      
      // Step 1: Get group IDs where user is a member
      const { data: memberGroups, error: memberError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

      if (memberError) throw memberError;

      // Step 2: Get group IDs where user is the creator
      const { data: creatorGroups, error: creatorError } = await supabase
        .from('groups')
        .select('id')
        .eq('creator_id', user.id);

      if (creatorError) throw creatorError;

      // Step 3: Combine and deduplicate group IDs
      const memberGroupIds = memberGroups?.map(mg => mg.group_id) || [];
      const creatorGroupIds = creatorGroups?.map(cg => cg.id) || [];
      const allGroupIds = [...new Set([...memberGroupIds, ...creatorGroupIds])];

      if (allGroupIds.length === 0) {
        set({ groups: [] });
        return;
      }

      // Step 4: Fetch all groups using the collected IDs
      const { data: groupsData, error: groupsError } = await supabase
        .from('groups')
        .select('*')
        .in('id', allGroupIds)
        .order('created_at', { ascending: false });

      if (groupsError) throw groupsError;
      
      set({ groups: groupsData || [] });
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  createGroup: async (groupData) => {
    try {
      set({ isLoading: true, error: null });

      const { data: group, error } = await supabase
        .from('groups')
        .insert([{
          ...groupData,
          member_count: 1,
          creator_id: (await supabase.auth.getUser()).data.user?.id
        }])
        .select()
        .single();

      if (error) throw error;
      if (!group) throw new Error('Failed to create group');

      // Update local state
      const { groups } = get();
      set({ groups: [group, ...groups] });

      return group;
    } catch (error) {
      console.error('Error creating group:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to create group' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  updateGroup: async (id, data) => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase
        .from('groups')
        .update(data)
        .eq('id', id);

      if (error) throw error;

      const { groups, selectedGroup } = get();
      const updatedGroups = groups.map(g => 
        g.id === id ? { ...g, ...data } : g
      );

      set({ 
        groups: updatedGroups,
        selectedGroup: selectedGroup?.id === id 
          ? { ...selectedGroup, ...data }
          : selectedGroup
      });
    } catch (error) {
      console.error('Error updating group:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to update group' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  deleteGroup: async (id) => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', id);

      if (error) throw error;

      const { groups, selectedGroup } = get();
      set({ 
        groups: groups.filter(g => g.id !== id),
        selectedGroup: selectedGroup?.id === id ? null : selectedGroup
      });
    } catch (error) {
      console.error('Error deleting group:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to delete group' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  }
}));