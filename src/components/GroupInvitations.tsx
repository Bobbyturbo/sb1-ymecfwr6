import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { User, Mail, Check, X, Clock, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface GroupInvitationsProps {
  groupId: string;
  groupName: string;
  isOpen: boolean;
  onClose: () => void;
}

interface User {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
}

interface SearchUser extends User {
  isAlreadyMember?: boolean;
  hasPendingInvite?: boolean;
}

interface Invitation {
  id: string;
  group_id: string;
  inviter_id: string;
  invitee_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  expires_at: string;
  users: User;
  inviter: User;
}

export const GroupInvitations = ({ groupId, groupName, isOpen, onClose }: GroupInvitationsProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<Invitation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isInviting, setIsInviting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    if (isOpen) {
      fetchPendingInvitations();
      setSearchResults([]);
      setSearchQuery('');
    }
  }, [isOpen, groupId]);

  useEffect(() => {
    const debounceSearch = setTimeout(() => {
      if (searchQuery.trim()) {
        loadAllUsers();
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(debounceSearch);
  }, [searchQuery]);

  const fetchPendingInvitations = async () => {
    try {
      // First, fetch group invitations
      const { data: invitationsData, error: invitationsError } = await supabase
        .from('group_invitations')
        .select('*')
        .eq('group_id', groupId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (invitationsError) throw invitationsError;

      if (!invitationsData || invitationsData.length === 0) {
        setPendingInvitations([]);
        return;
      }

      // Extract unique user IDs (both invitees and inviters)
      const inviteeIds = [...new Set(invitationsData.map(inv => inv.invitee_id).filter(Boolean))];
      const inviterIds = [...new Set(invitationsData.map(inv => inv.inviter_id).filter(Boolean))];
      const allUserIds = [...new Set([...inviteeIds, ...inviterIds])] as string[];

      // Fetch user details
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('*')
        .in('id', allUserIds);

      if (usersError) throw usersError;

      // Map user details back to invitations
      const invitationsWithUsers = invitationsData.map(invitation => ({
        ...invitation,
        users: usersData?.find(user => user.id === invitation.invitee_id) || null,
        inviter: usersData?.find(user => user.id === invitation.inviter_id) || null
      }));

      setPendingInvitations(invitationsWithUsers);
    } catch (error) {
      console.error('Error fetching invitations:', error);
      setPendingInvitations([]);
    }
  };

  const loadAllUsers = async () => {
    try {
      setIsSearching(true);
      setError(null);

      // Get ALL users, optionally filter by search query
      let query = supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .neq('id', user?.id);

      // Apply search filter if there's a query
      if (searchQuery.trim()) {
        query = query.or(`username.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%`);
      }

      const { data: users, error: searchError } = await query.limit(50);

      if (searchError) {
        console.error('Search error:', searchError);
        throw searchError;
      }

      console.log('All users from database:', users);

      // Get existing members and pending invitations to mark them
      const { data: existingMembers, error: membersError } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', groupId);

      if (membersError) throw membersError;

      const { data: existingInvitations, error: invitationsError } = await supabase
        .from('group_invitations')
        .select('invitee_id')
        .eq('group_id', groupId)
        .eq('status', 'pending');

      if (invitationsError) throw invitationsError;

      console.log('Existing members:', existingMembers);
      console.log('Pending invitations:', existingInvitations);

      const memberIds = new Set(existingMembers?.map(m => m.user_id) || []);
      const invitedIds = new Set(existingInvitations?.map(i => i.invitee_id) || []);

      // Mark all users with their status
      const allUsers: SearchUser[] = (users || []).map(u => ({
        ...u,
        isAlreadyMember: memberIds.has(u.id),
        hasPendingInvite: invitedIds.has(u.id)
      }));

      console.log('All users with status:', allUsers);
      setSearchResults(allUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      setError('Failed to load users');
    } finally {
      setIsSearching(false);
    }
  };

  const sendInvitation = async (inviteeId: string) => {
    if (!user) return;

    try {
      setIsInviting(inviteeId);
      setError(null);

      // Verify user is group creator/admin
      const { data: membership, error: membershipError } = await supabase
        .from('group_members')
        .select('is_admin')
        .eq('group_id', groupId)
        .eq('user_id', user.id)
        .single();

      if (membershipError || !membership?.is_admin) {
        throw new Error('Only group admins can send invitations');
      }

      // Send invitation
      const { error: inviteError } = await supabase
        .from('group_invitations')
        .insert([{
          group_id: groupId,
          inviter_id: user.id,
          invitee_id: inviteeId,
          status: 'pending'
        }]);

      if (inviteError) throw inviteError;

      // Remove user from search results and refresh invitations
      setSearchResults(prev => prev.filter(u => u.id !== inviteeId));
      await fetchPendingInvitations();
      
    } catch (error) {
      console.error('Error sending invitation:', error);
      setError(error instanceof Error ? error.message : 'Failed to send invitation');
    } finally {
      setIsInviting(null);
    }
  };

  const cancelInvitation = async (invitationId: string) => {
    try {
      const { error } = await supabase
        .from('group_invitations')
        .delete()
        .eq('id', invitationId);

      if (error) throw error;
      await fetchPendingInvitations();
    } catch (error) {
      console.error('Error canceling invitation:', error);
      setError('Failed to cancel invitation');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Invite Users to {groupName}</DialogTitle>
        
        <div className="space-y-6">
          {/* Search Users */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Users
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by username or name..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            {isSearching && (
              <div className="mt-2 text-sm text-gray-500">Loading users...</div>
            )}

            {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
              <div className="mt-2 text-sm text-gray-500">No users found</div>
            )}

            {!searchQuery.trim() && !isSearching && (
              <div className="mt-2 text-sm text-gray-500">Start typing to search users...</div>
            )}

            {searchResults.length > 0 && (
              <div className="mt-2 max-h-60 overflow-y-auto border border-gray-200 rounded-md">
                {searchResults.map((searchUser) => (
                  <div
                    key={searchUser.id}
                    className={`flex items-center justify-between p-3 ${
                      searchUser.isAlreadyMember || searchUser.hasPendingInvite
                        ? 'bg-gray-50'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3 flex-1">
                      <Avatar className="w-8 h-8">
                        {searchUser.avatar_url ? (
                          <img src={searchUser.avatar_url} alt={searchUser.username} />
                        ) : (
                          <AvatarFallback>
                            <User className="w-4 h-4" />
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{searchUser.full_name || searchUser.username}</p>
                        <p className="text-xs text-gray-500">@{searchUser.username}</p>
                      </div>
                      {searchUser.isAlreadyMember && (
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                          Member
                        </span>
                      )}
                      {searchUser.hasPendingInvite && (
                        <span className="text-xs text-yellow-600 bg-yellow-50 px-2 py-1 rounded">
                          Invited
                        </span>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => sendInvitation(searchUser.id)}
                      disabled={
                        isInviting === searchUser.id ||
                        searchUser.isAlreadyMember ||
                        searchUser.hasPendingInvite
                      }
                    >
                      {isInviting === searchUser.id ? (
                        <Clock className="w-4 h-4" />
                      ) : searchUser.isAlreadyMember ? (
                        <Check className="w-4 h-4" />
                      ) : searchUser.hasPendingInvite ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <Mail className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Invitations */}
          {pendingInvitations.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Pending Invitations ({pendingInvitations.length})
              </h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {pendingInvitations.map((invitation) => (
                  <div key={invitation.id} className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <div className="flex items-center space-x-3">
                      <Avatar className="w-8 h-8">
                        {invitation.users.avatar_url ? (
                          <img src={invitation.users.avatar_url} alt={invitation.users.username} />
                        ) : (
                          <AvatarFallback>
                            <User className="w-4 h-4" />
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div>
                        <p className="font-medium text-sm">{invitation.users.full_name || invitation.users.username}</p>
                        <p className="text-xs text-gray-500">@{invitation.users.username}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-yellow-600" />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => cancelInvitation(invitation.id)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};