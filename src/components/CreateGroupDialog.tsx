import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Lock, UserPlus, Search, User, X } from 'lucide-react';
import { useGroupStore } from '@/store/groupStore';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface CreateGroupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (groupId: string) => void;
}

interface SearchUser {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
}

export const CreateGroupDialog = ({ isOpen, onClose, onSuccess }: CreateGroupDialogProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isOpenGroup, setIsOpenGroup] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<SearchUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const { createGroup, isLoading, error } = useGroupStore();
  const user = useAuthStore(state => state.user);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const group = await createGroup({
        name,
        description,
        is_private: true,
        is_open: isOpenGroup
      });

      if (selectedUsers.length > 0 && user) {
        const invitations = selectedUsers.map(selectedUser => ({
          group_id: group.id,
          inviter_id: user.id,
          invitee_id: selectedUser.id,
          status: 'pending' as const
        }));

        const { error: inviteError } = await supabase
          .from('group_invitations')
          .insert(invitations);

        if (inviteError) {
          console.error('Failed to send invitations:', inviteError);
        }
      }

      setName('');
      setDescription('');
      setIsOpenGroup(false);
      setShowAddMembers(false);
      setSelectedUsers([]);
      setSearchQuery('');
      setSearchResults([]);
      onClose();
      onSuccess?.(group.id);
    } catch (error) {
      console.error('Failed to create group:', error);
    }
  };

  const loadAllUsers = async (query: string = '') => {
    try {
      setIsSearching(true);

      let userQuery = supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .neq('id', user?.id || '');

      if (query.trim()) {
        userQuery = userQuery.or(`username.ilike.%${query}%,full_name.ilike.%${query}%`);
      }

      const { data: users, error: searchError } = await userQuery.limit(50);

      if (searchError) throw searchError;

      const selectedIds = new Set(selectedUsers.map(u => u.id));
      const availableUsers = (users || []).filter(u => !selectedIds.has(u.id));

      setSearchResults(availableUsers);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleShowAddMembers = () => {
    setShowAddMembers(true);
    setSearchResults([]);
    setSearchQuery('');
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    if (query.trim()) {
      loadAllUsers(query);
    } else {
      setSearchResults([]);
    }
  };

  const handleSelectUser = (selectedUser: SearchUser) => {
    setSelectedUsers(prev => [...prev, selectedUser]);
    setSearchResults(prev => prev.filter(u => u.id !== selectedUser.id));
  };

  const handleRemoveUser = (userId: string) => {
    const removedUser = selectedUsers.find(u => u.id === userId);
    setSelectedUsers(prev => prev.filter(u => u.id !== userId));
    if (removedUser) {
      setSearchResults(prev => [...prev, removedUser]);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>Create New Group</DialogTitle>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              Group Name
            </label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              placeholder="Enter group name"
              required
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              placeholder="Describe your group"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Group Type
            </label>
            <div className="space-y-3">
              <div className="bg-gray-50 p-3 rounded-lg border-2 border-blue-500">
                <div className="flex items-center">
                  <Lock className="w-5 h-5 text-gray-500 mr-3" />
                  <div className="text-left">
                    <p className="font-medium">Private Group</p>
                    <p className="text-sm text-gray-500">Only members can see content</p>
                  </div>
                </div>
              </div>

              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOpenGroup}
                  onChange={(e) => setIsOpenGroup(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="text-left">
                  <p className="font-medium text-sm">Make this an open group</p>
                  <p className="text-xs text-gray-500">
                    Anyone can search for and join this group, but only admins can upload content
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Members {selectedUsers.length > 0 && `(${selectedUsers.length})`}
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleShowAddMembers}
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Add Members
              </Button>
            </div>

            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedUsers.map((selectedUser) => (
                  <div
                    key={selectedUser.id}
                    className="flex items-center space-x-2 bg-blue-50 border border-blue-200 rounded-full px-3 py-1"
                  >
                    <Avatar className="w-5 h-5">
                      {selectedUser.avatar_url ? (
                        <img src={selectedUser.avatar_url} alt={selectedUser.username} />
                      ) : (
                        <AvatarFallback>
                          <User className="w-3 h-3" />
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <span className="text-sm">{selectedUser.full_name || selectedUser.username}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveUser(selectedUser.id)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showAddMembers && (
              <div className="mt-3 border border-gray-200 rounded-lg p-3">
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search users..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {isSearching && (
                  <div className="text-sm text-gray-500 py-2">Loading users...</div>
                )}

                {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
                  <div className="text-sm text-gray-500 py-2">No users found</div>
                )}

                {!searchQuery.trim() && !isSearching && (
                  <div className="text-sm text-gray-500 py-2">Start typing to search users...</div>
                )}

                {searchResults.length > 0 && (
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {searchResults.map((searchUser) => (
                      <button
                        key={searchUser.id}
                        type="button"
                        onClick={() => handleSelectUser(searchUser)}
                        className="w-full flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md"
                      >
                        <Avatar className="w-8 h-8">
                          {searchUser.avatar_url ? (
                            <img src={searchUser.avatar_url} alt={searchUser.username} />
                          ) : (
                            <AvatarFallback>
                              <User className="w-4 h-4" />
                            </AvatarFallback>
                          )}
                        </Avatar>
                        <div className="flex-1 text-left">
                          <p className="font-medium text-sm">{searchUser.full_name || searchUser.username}</p>
                          <p className="text-xs text-gray-500">@{searchUser.username}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || isLoading}
            >
              {isLoading ? 'Creating...' : 'Create Group'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};