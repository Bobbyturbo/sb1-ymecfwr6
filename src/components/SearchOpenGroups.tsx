import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Search, Globe, Users, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface OpenGroup {
  id: string;
  name: string;
  description: string | null;
  member_count: number;
  is_member?: boolean;
}

interface SearchOpenGroupsProps {
  isOpen: boolean;
  onClose: () => void;
  onJoinSuccess?: () => void;
}

export const SearchOpenGroups = ({ isOpen, onClose, onJoinSuccess }: SearchOpenGroupsProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OpenGroup[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);
  const user = useAuthStore(state => state.user);

  const handleSearch = async () => {
    if (!searchQuery.trim() || !user) return;

    try {
      setIsSearching(true);

      const { data: openGroups, error: groupsError } = await supabase
        .from('groups')
        .select('id, name, description, member_count')
        .eq('is_open', true)
        .ilike('name', `%${searchQuery.trim()}%`)
        .order('member_count', { ascending: false })
        .limit(20);

      if (groupsError) throw groupsError;

      if (!openGroups || openGroups.length === 0) {
        setSearchResults([]);
        return;
      }

      const groupIds = openGroups.map(g => g.id);
      const { data: memberships, error: membershipError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id)
        .in('group_id', groupIds);

      if (membershipError) throw membershipError;

      const memberGroupIds = new Set(memberships?.map(m => m.group_id) || []);

      const groupsWithMembership = openGroups.map(group => ({
        ...group,
        is_member: memberGroupIds.has(group.id)
      }));

      setSearchResults(groupsWithMembership);
    } catch (error) {
      console.error('Error searching open groups:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleJoinGroup = async (groupId: string) => {
    if (!user || joiningGroupId) return;

    try {
      setJoiningGroupId(groupId);

      const { data: existingMember, error: checkError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existingMember) {
        alert('You are already a member of this group');
        return;
      }

      const { error: joinError } = await supabase
        .from('group_members')
        .insert([{
          group_id: groupId,
          user_id: user.id,
          is_admin: false
        }]);

      if (joinError) throw joinError;

      setSearchResults(prev =>
        prev.map(g => g.id === groupId ? { ...g, is_member: true } : g)
      );

      onJoinSuccess?.();
    } catch (error) {
      console.error('Error joining group:', error);
      alert('Failed to join group: ' + (error as Error).message);
    } finally {
      setJoiningGroupId(null);
    }
  };

  const handleClose = () => {
    setSearchQuery('');
    setSearchResults([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogTitle className="flex items-center space-x-2">
          <Globe className="w-5 h-5" />
          <span>Search Open Groups</span>
        </DialogTitle>

        <div className="mt-4 space-y-4">
          <div className="flex space-x-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search for open groups by name..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <Button
              onClick={handleSearch}
              disabled={!searchQuery.trim() || isSearching}
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Searching
                </>
              ) : (
                'Search'
              )}
            </Button>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {searchResults.map((group) => (
                <div
                  key={group.id}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <h3 className="font-semibold text-lg">{group.name}</h3>
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          <Globe className="w-3 h-3 mr-1" />
                          Open
                        </span>
                      </div>
                      {group.description && (
                        <p className="text-sm text-gray-600 mb-2">{group.description}</p>
                      )}
                      <div className="flex items-center text-sm text-gray-500">
                        <Users className="w-4 h-4 mr-1" />
                        <span>{group.member_count} members</span>
                      </div>
                    </div>
                    <div className="ml-4">
                      {group.is_member ? (
                        <span className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg">
                          Joined
                        </span>
                      ) : (
                        <Button
                          onClick={() => handleJoinGroup(group.id)}
                          disabled={joiningGroupId === group.id}
                          size="sm"
                        >
                          {joiningGroupId === group.id ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Joining
                            </>
                          ) : (
                            'Join Group'
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Globe className="w-12 h-12 mx-auto mb-2 text-gray-400" />
              <p>No open groups found matching "{searchQuery}"</p>
            </div>
          )}

          {!searchQuery.trim() && searchResults.length === 0 && !isSearching && (
            <div className="text-center py-8 text-gray-500">
              <Search className="w-12 h-12 mx-auto mb-2 text-gray-400" />
              <p>Search for open groups by name</p>
              <p className="text-sm mt-1">Open groups can be joined by anyone</p>
            </div>
          )}
        </div>

        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={handleClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
