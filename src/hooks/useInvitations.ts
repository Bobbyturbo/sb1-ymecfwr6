import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

export function useInvitations() {
  const [pendingCount, setPendingCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const user = useAuthStore(state => state.user);

  const fetchPendingCount = async () => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    try {
      setIsLoading(true);

      // Count pending invitations
      const { count: invitationCount, error: invitationError } = await supabase
        .from('group_invitations')
        .select('*', { count: 'exact', head: true })
        .eq('invitee_id', user.id)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString());

      if (invitationError) throw invitationError;

      // Count unread notifications
      const { count: notificationCount, error: notificationError } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('read', false);

      if (notificationError) throw notificationError;

      setPendingCount((invitationCount || 0) + (notificationCount || 0));
    } catch (error) {
      console.error('Error fetching notification count:', error);
      setPendingCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingCount();

    // Set up real-time subscriptions for invitation and notification changes
    if (user) {
      const subscription = supabase
        .channel('notifications_combined')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'group_invitations',
            filter: `invitee_id=eq.${user.id}`
          },
          () => {
            fetchPendingCount();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchPendingCount();
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [user]);

  return {
    pendingCount,
    isLoading,
    refreshCount: fetchPendingCount
  };
}