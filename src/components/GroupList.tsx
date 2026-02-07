import { useEffect } from 'react';
import { Lock, Users, ChevronDown, ChevronRight } from 'lucide-react';
import { useGroupStore } from '@/store/groupStore';
import { supabase } from '@/lib/supabase';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface GroupListProps {
  onSelect: (groupId: string) => void;
  selectedId?: string;
  onShowMembers?: (groupId: string) => void;
}

interface GroupMember {
  id: string;
  user_id: string;
  is_admin: boolean;
  users: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

export const GroupList = ({ onSelect, selectedId, onShowMembers }: GroupListProps) => {
  const { groups, fetchGroups, isLoading } = useGroupStore();
  const navigate = useNavigate();
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<Record<string, GroupMember[]>>({});
  const [loadingMembers, setLoadingMembers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const fetchGroupMembers = async (groupId: string) => {
    if (groupMembers[groupId] || loadingMembers[groupId]) return;

    setLoadingMembers(prev => ({ ...prev, [groupId]: true }));

    try {
      const { data, error } = await supabase
        .from('group_members')
        .select(`
          id,
          user_id,
          is_admin
        `)
        .eq('group_id', groupId)
        .order('is_admin', { ascending: false });

      if (error) throw error;

      // Fetch user details separately from public.users table
      const userIds = data.map(member => member.user_id);
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', userIds);

      if (usersError) throw usersError;

      // Combine the data
      const membersWithUsers = data.map(member => ({
        ...member,
        users: usersData.find(user => user.id === member.user_id) || {
          username: 'Unknown',
          full_name: null,
          avatar_url: null
        }
      }));

      setGroupMembers(prev => ({
        ...prev,
        [groupId]: membersWithUsers as GroupMember[]
      }));
    } catch (error) {
      console.error('Error fetching group members:', error);
    } finally {
      setLoadingMembers(prev => ({ ...prev, [groupId]: false }));
    }
  };

  const handleMembersClick = async (e: React.MouseEvent, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (expandedGroupId === groupId) {
      setExpandedGroupId(null);
    } else {
      setExpandedGroupId(groupId);
      await fetchGroupMembers(groupId);
    }
  };

  if (isLoading && groups.length === 0) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div
          key={group.id}
          className={`w-full rounded-lg border-2 transition-colors ${
            selectedId === group.id
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <button
            onClick={() => onSelect(group.id)}
            className="w-full p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  {group.is_private && <Lock className="w-4 h-4 text-gray-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {group.name}
                  </h3>
                  {group.description && (
                    <p className="text-sm text-gray-600 truncate">
                      {group.description}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onShowMembers?.(group.id);
                  }}
                  className="flex items-center text-sm text-blue-600 hover:text-blue-700 transition-colors px-2 py-1 rounded hover:bg-blue-50"
                  title="View members"
                >
                  <Users className="w-4 h-4 mr-1" />
                  <span>{group.member_count}</span>
                </button>
                <button
                  onClick={(e) => handleMembersClick(e, group.id)}
                  className="flex items-center text-sm text-gray-500 hover:text-gray-700 transition-colors"
                >
                  {expandedGroupId === group.id ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </button>

          {expandedGroupId === group.id && (
            <div className="border-t border-gray-200 p-4 pt-3">
              <h4 className="text-sm font-medium text-gray-700 mb-3">Group Members</h4>
              {loadingMembers[group.id] ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-gray-200 rounded-full animate-pulse" />
                      <div className="flex-1">
                        <div className="h-4 bg-gray-200 rounded animate-pulse mb-1" />
                        <div className="h-3 bg-gray-200 rounded animate-pulse w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : groupMembers[group.id]?.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {groupMembers[group.id].map((member) => (
                    <button
                      key={member.id}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        navigate(`/profile/${member.users.username}`);
                      }}
                      className="flex items-center space-x-3 w-full text-left hover:bg-gray-50 rounded-lg p-2 transition-colors"
                    >
                      <Avatar className="w-8 h-8">
                        {member.users.avatar_url ? (
                          <img
                            src={member.users.avatar_url}
                            alt={member.users.full_name || member.users.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <AvatarFallback className="bg-gray-100 text-gray-600 text-xs">
                            {(member.users.full_name || member.users.username)?.[0]?.toUpperCase()}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {member.users.full_name || member.users.username}
                        </p>
                        <div className="flex items-center space-x-2">
                          <p className="text-xs text-gray-500 truncate">
                            @{member.users.username}
                          </p>
                          {member.is_admin && (
                            <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">
                              Admin
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No members found</p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};