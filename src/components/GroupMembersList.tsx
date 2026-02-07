import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { User, Crown, Shield, UserMinus, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { useNavigate } from 'react-router-dom';

interface GroupMember {
  id: string;
  user_id: string;
  is_admin: boolean;
  joined_at: string;
  users: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

interface GroupMembersListProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
  isUserAdmin: boolean;
}

export const GroupMembersList = ({ isOpen, onClose, groupId, groupName, isUserAdmin }: GroupMembersListProps) => {
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const user = useAuthStore(state => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen && groupId) {
      fetchMembers();
    }
  }, [isOpen, groupId]);

  const fetchMembers = async () => {
    if (!user) {
      console.warn('GroupMembersList: No authenticated user, skipping member fetch');
      setMembers([]);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      console.log('GroupMembersList: Fetching members for group:', groupId);
      console.log('GroupMembersList: Current user ID:', user.id);

      // First, fetch group members only
      const { data: membersData, error: membersError } = await supabase
        .from('group_members')
        .select('id, user_id, is_admin, joined_at')
        .eq('group_id', groupId)
        .order('is_admin', { ascending: false })
        .order('joined_at', { ascending: true });

      if (membersError) throw membersError;

      console.log('GroupMembersList: Raw members data:', membersData);

      if (!membersData || membersData.length === 0) {
        setMembers([]);
        return;
      }

      // Extract unique user IDs
      const userIds = [...new Set(membersData.map(member => member.user_id))];
      console.log('GroupMembersList: User IDs to fetch:', userIds);

      // Fetch user details separately
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', userIds);

      if (usersError) throw usersError;

      console.log('GroupMembersList: Users data:', usersData);

      // Manually join the data
      const membersWithUsers = membersData.map(member => ({
        ...member,
        users: usersData?.find(user => user.id === member.user_id) || {
          username: 'Unknown',
          full_name: null,
          avatar_url: null
        }
      }));

      console.log('GroupMembersList: Final transformed members:', membersWithUsers);
      setMembers(membersWithUsers);
    } catch (error) {
      console.error('Error fetching members:', error);
      setError('Failed to load group members');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveMember = async (memberId: string, memberUserId: string) => {
    if (!user || !isUserAdmin) return;

    // Prevent removing yourself
    if (memberUserId === user.id) {
      setError("You cannot remove yourself from the group");
      return;
    }

    try {
      setRemovingMemberId(memberId);
      setError(null);

      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('id', memberId)
        .eq('group_id', groupId);

      if (error) throw error;

      // Refresh members list
      await fetchMembers();
    } catch (error) {
      console.error('Error removing member:', error);
      setError('Failed to remove member');
    } finally {
      setRemovingMemberId(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center">
          <User className="w-5 h-5 mr-2" />
          {groupName} Members ({members.length})
        </DialogTitle>
        
        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Loading members...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-red-600 text-sm">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchMembers}
                className="mt-2"
              >
                Try Again
              </Button>
            </div>
          ) : members.length === 0 ? (
            <div className="text-center py-8">
              <User className="w-12 h-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No members found</h3>
              <p className="text-gray-500">This group doesn't have any members yet.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {members.map((member) => (
                <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <button
                    onClick={() => {
                      navigate(`/profile/${member.users.username}`);
                      onClose();
                    }}
                    className="flex items-center space-x-3 flex-1 min-w-0 text-left"
                  >
                    <Avatar className="w-10 h-10">
                      {member.users.avatar_url ? (
                        <img
                          src={member.users.avatar_url}
                          alt={member.users.full_name || member.users.username}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <AvatarFallback className="bg-gray-100 text-gray-600">
                          {(member.users.full_name || member.users.username)?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {member.users.full_name || member.users.username}
                        </p>
                        {member.is_admin && (
                          <div className="flex items-center">
                            <Crown className="w-4 h-4 text-yellow-500" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 truncate">
                        @{member.users.username}
                      </p>
                      <p className="text-xs text-gray-400">
                        Joined {formatDate(member.joined_at)}
                      </p>
                    </div>
                  </button>

                  {/* Remove member button - only show for admins and not for the current user */}
                  {isUserAdmin && member.user_id !== user?.id && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveMember(member.id, member.user_id);
                      }}
                      disabled={removingMemberId === member.id}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      {removingMemberId === member.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserMinus className="w-4 h-4" />
                      )}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          
          <div className="flex justify-end pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};



