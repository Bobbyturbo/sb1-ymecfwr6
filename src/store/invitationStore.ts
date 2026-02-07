import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface Invitation {
  id: string;
  group_id: string;
  inviter_id: string;
  invitee_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  expires_at: string;
  groups: {
    name: string;
    description: string | null;
  } | null;
  inviter: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface InvitationState {
  invitations: Invitation[];
  pendingCount: number;
  isLoading: boolean;
  error: string | null;
  fetchInvitations: () => Promise<void>;
  sendInvitation: (groupId: string, inviteeId: string) => Promise<void>;
  respondToInvitation: (invitationId: string, response: 'accepted' | 'rejected') => Promise<void>;
  cancelInvitation: (invitationId: string) => Promise<void>;
}

export const useInvitationStore = create<InvitationState>((set, get) => ({
  invitations: [],
  pendingCount: 0,
  isLoading: false,
  error: null,

  fetchInvitations: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;

    try {
      set({ isLoading: true, error: null });

      // First, fetch group invitations with groups
      const { data: invitationsData, error: invitationsError } = await supabase
        .from('group_invitations')
        .select(`
          id,
          group_id,
          inviter_id,
          invitee_id,
          status,
          created_at,
          expires_at,
          groups:group_id (
            name,
            description
          )
        `)
        .eq('invitee_id', user.id)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (invitationsError) throw invitationsError;

      if (!invitationsData || invitationsData.length === 0) {
        set({ 
          invitations: [],
          pendingCount: 0
        });
        return;
      }

      // Extract unique inviter IDs
      const inviterIds = [...new Set(invitationsData.map(inv => inv.inviter_id))];

      // Fetch user details for inviters
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', inviterIds);

      if (usersError) throw usersError;

      // Map user details back to invitations
      const invitationsWithInviters = invitationsData.map(invitation => ({
        ...invitation,
        inviter: usersData?.find(user => user.id === invitation.inviter_id) || null
      }));

      set({ 
        invitations: invitationsWithInviters,
        pendingCount: invitationsWithInviters.length
      });
    } catch (error) {
      console.error('Error fetching invitations:', error);
      set({ 
        invitations: [],
        pendingCount: 0
      });
      set({ error: error instanceof Error ? error.message : 'Failed to fetch invitations' });
    } finally {
      set({ isLoading: false });
    }
  },

  sendInvitation: async (groupId: string, inviteeId: string) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('User not authenticated');

    try {
      set({ isLoading: true, error: null });

      // Verify user is group admin
      const { data: membership, error: membershipError } = await supabase
        .from('group_members')
        .select('is_admin')
        .eq('group_id', groupId)
        .eq('user_id', user.id)
        .single();

      if (membershipError || !membership?.is_admin) {
        throw new Error('Only group admins can send invitations');
      }

      // Check if user is already a member
      const { data: existingMember, error: memberError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('user_id', inviteeId)
        .single();

      if (existingMember) {
        throw new Error('User is already a member of this group');
      }

      // Check for existing pending invitation
      const { data: existingInvitation, error: invitationError } = await supabase
        .from('group_invitations')
        .select('id')
        .eq('group_id', groupId)
        .eq('invitee_id', inviteeId)
        .eq('status', 'pending')
        .single();

      if (existingInvitation) {
        throw new Error('User already has a pending invitation for this group');
      }

      // Send invitation
      const { error: insertError } = await supabase
        .from('group_invitations')
        .insert([{
          group_id: groupId,
          inviter_id: user.id,
          invitee_id: inviteeId,
          status: 'pending'
        }]);

      if (insertError) throw insertError;

    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to send invitation' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  respondToInvitation: async (invitationId: string, response: 'accepted' | 'rejected') => {
    try {
      set({ isLoading: true, error: null });

      const { error } = await supabase
        .from('group_invitations')
        .update({ status: response })
        .eq('id', invitationId);

      if (error) throw error;

      // Remove from local state
      const { invitations } = get();
      const updatedInvitations = invitations.filter(inv => inv.id !== invitationId);
      
      set({ 
        invitations: updatedInvitations,
        pendingCount: updatedInvitations.length
      });

    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to respond to invitation' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  cancelInvitation: async (invitationId: string) => {
    try {
      set({ isLoading: true, error: null });

      const { error } = await supabase
        .from('group_invitations')
        .delete()
        .eq('id', invitationId);

      if (error) throw error;

    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to cancel invitation' });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  }
}));