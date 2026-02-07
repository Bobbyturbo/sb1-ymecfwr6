import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { User, Check, X, Users, Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { useGroupStore } from '@/store/groupStore';

interface Invitation {
  id: string;
  group_id: string;
  inviter_id: string;
  status: string;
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

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  related_id: string | null;
  read: boolean;
  created_at: string;
}

interface InvitationNotificationsProps {
  isOpen: boolean;
  onClose: () => void;
  onInvitationUpdate?: () => void;
}

export const InvitationNotifications = ({ isOpen, onClose, onInvitationUpdate }: InvitationNotificationsProps) => {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    if (isOpen && user) {
      fetchInvitations();
      fetchNotifications();
    }
  }, [isOpen, user]);

  const fetchInvitations = async () => {
    if (!user) return;

    try {
      setIsLoading(true);

      // Fetch group invitations
      const { data: invitationsData, error: invitationsError } = await supabase
        .from('group_invitations')
        .select('id, group_id, inviter_id, status, created_at, expires_at')
        .eq('invitee_id', user.id)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (invitationsError) throw invitationsError;

      if (!invitationsData || invitationsData.length === 0) {
        setInvitations([]);
        return;
      }

      // Extract unique inviter IDs and group IDs
      const inviterIds = [...new Set(invitationsData.map(inv => inv.inviter_id))];
      const groupIds = [...new Set(invitationsData.map(inv => inv.group_id))];

      // Fetch user details for inviters
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', inviterIds);

      if (usersError) throw usersError;

      // Fetch group details
      const { data: groupsData, error: groupsError } = await supabase
        .from('groups')
        .select('id, name, description')
        .in('id', groupIds);

      if (groupsError) throw groupsError;

      // Map user and group details back to invitations
      const invitationsWithDetails = invitationsData.map(invitation => ({
        ...invitation,
        inviter: usersData?.find(user => user.id === invitation.inviter_id) || null,
        groups: groupsData?.find(group => group.id === invitation.group_id) || null
      }));

      setInvitations(invitationsWithDetails);
    } catch (error) {
      console.error('Error fetching invitations:', error);
      setInvitations([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchNotifications = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('read', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setNotifications([]);
    }
  };

  const markNotificationAsRead = async (notificationId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);

      if (error) throw error;

      // Remove from local state
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      onInvitationUpdate?.();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const respondToInvitation = async (invitationId: string, response: 'accepted' | 'rejected') => {
    if (!user) return;

    try {
      setProcessingId(invitationId);

      // Update invitation status
      const { error: updateError } = await supabase
        .from('group_invitations')
        .update({ status: response })
        .eq('id', invitationId);

      if (updateError) throw updateError;

      // Remove from local state
      setInvitations(prev => prev.filter(inv => inv.id !== invitationId));

      // If accepted, refresh groups to show the new group
      if (response === 'accepted') {
        // Wait a moment for the database trigger to complete
        setTimeout(() => {
          // Refresh groups in the group store
          const { fetchGroups } = useGroupStore.getState();
          fetchGroups();
        }, 500);
      }

      onInvitationUpdate?.();

    } catch (error) {
      console.error('Error responding to invitation:', error);
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const totalCount = invitations.length + notifications.length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center">
          <Bell className="w-5 h-5 mr-2" />
          Notifications
        </DialogTitle>

        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-500">Loading notifications...</p>
            </div>
          ) : totalCount === 0 ? (
            <div className="text-center py-8">
              <Bell className="w-12 h-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No notifications</h3>
              <p className="text-gray-500">You'll see notifications and invitations here.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {/* General Notifications */}
              {notifications.map((notification) => (
                <div key={notification.id} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-blue-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-blue-900">{notification.title}</p>
                      <p className="text-sm text-gray-700 mt-1">{notification.message}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        {formatDate(notification.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markNotificationAsRead(notification.id)}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              ))}

              {/* Group Invitations */}
              {invitations.map((invitation) => (
                <div key={invitation.id} className="border border-gray-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-start space-x-3">
                    <Avatar className="w-10 h-10">
                      {invitation.inviter?.avatar_url ? (
                        <img src={invitation.inviter.avatar_url} alt={invitation.inviter.username} />
                      ) : (
                        <AvatarFallback>
                          <User className="w-5 h-5" />
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">
                        <span className="font-medium">{invitation.inviter?.full_name || invitation.inviter?.username || 'Unknown User'}</span>
                        {' '}invited you to join{' '}
                        <span className="font-semibold text-blue-600">{invitation.groups?.name || 'Unknown Group'}</span>
                      </p>
                      {invitation.groups?.description && (
                        <p className="text-sm text-gray-500 mt-1">{invitation.groups.description}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-2">
                        Invited on {formatDate(invitation.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex space-x-2">
                    <Button
                      size="sm"
                      onClick={() => respondToInvitation(invitation.id, 'accepted')}
                      disabled={processingId === invitation.id}
                      className="flex-1"
                    >
                      <Check className="w-4 h-4 mr-1" />
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => respondToInvitation(invitation.id, 'rejected')}
                      disabled={processingId === invitation.id}
                      className="flex-1"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Decline
                    </Button>
                  </div>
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