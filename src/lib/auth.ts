import { create } from 'zustand';
import { supabase } from './supabase';
import type { User } from '@supabase/supabase-js';
import { useUserStore } from '@/store/userStore';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  signUp: (email: string, password: string, username: string, fullName: string) => Promise<{ success: boolean; isNewUser?: boolean; }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setError: (error: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  error: null,

  signUp: async (email, password, username, fullName) => {
    try {
      set({ isLoading: true, error: null });
      
      console.log('Starting signup process for:', email);
      
      // Sign up the user with Supabase Auth - trigger will handle profile creation
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username: username,
            full_name: fullName
          }
        }
      });

      console.log('Supabase auth response:', { data, error: authError });

      if (authError) throw authError;
      if (!data.user) throw new Error('No user data returned');

      console.log('Auth user created successfully - profile will be created by trigger:', data.user.id);

      // Set basic user data immediately
      useUserStore.getState().setUser({
        id: data.user.id,
        name: fullName,
        username: `@${username}`,
        bio: '',
        avatarUrl: null,
        location: null,
        email: email,
        lastSignIn: new Date().toISOString()
      });
      
      set({ user: data.user });
      return { success: true, isNewUser: true };
    } catch (error) {
      console.error('Signup error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Signup failed';
      set({ error: errorMessage });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  signIn: async (email, password) => {
    try {
      set({ isLoading: true, error: null });
      
      // Check if session exists and is valid
      const { data: sessionData } = await supabase.auth.getSession();
      
      if (sessionData?.session?.user) {
        await loadUserProfile(sessionData.session.user);
        set({ user: sessionData.session.user });
        return;
      }
      
      // Sign in with password
      const { data, error } = await supabase.auth.signInWithPassword({ 
        email,
        password,
      });

      if (error) throw error;

      if (data.user) {
        await loadUserProfile(data.user);

        // Update last sign in time (ignore errors)
        try {
          await supabase
            .from('users')
            .update({ last_sign_in: new Date().toISOString() })
            .eq('id', data.user.id);
        } catch (updateError) {
          console.log('Could not update last sign in time');
        }
      }

      set({ user: data.user });
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  signOut: async () => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      useUserStore.getState().clearUser();
      set({ user: null });
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  setError: (error) => set({ error }),
}));

// Function to load user profile data
const loadUserProfile = async (user: User) => {
  try {
    // Check if user is authenticated
    if (!user || !user.id) {
      console.warn('loadUserProfile: No authenticated user provided');
      return;
    }

    console.log('Loading profile for user:', user.id);
    
    // Fetch existing profile
    const { data: profileData, error } = await supabase
      .from('users')
      .select('full_name, username, avatar_url, location')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error loading user profile:', error);
      // Set basic user data even if profile loading fails
      const username = user.email?.split('@')[0] || 'user';
      const fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
      
      useUserStore.getState().setUser({
        id: user.id,
        name: fullName,
        username: `@${username}`,
        bio: '',
        avatarUrl: null,
        location: null,
        email: user.email,
        lastSignIn: new Date().toISOString()
      });
      return;
    }

    if (profileData) {
      console.log('Profile found:', profileData);
      // Update user store with profile data
      useUserStore.getState().setUser({
        id: user.id,
        name: profileData.full_name || '',
        username: profileData.username ? `@${profileData.username}` : '',
        bio: '',
        avatarUrl: profileData.avatar_url,
        location: profileData.location,
        email: user.email,
        lastSignIn: new Date().toISOString()
      });
    } else {
      // No profile found, set basic user data without database operations
      console.log('No profile found for user, setting basic data:', user.id);
      
      const username = user.email?.split('@')[0] || 'user';
      const fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
      
      // Set user store with basic data
      useUserStore.getState().setUser({
        id: user.id,
        name: fullName,
        username: `@${username}`,
        bio: '',
        avatarUrl: null,
        location: null,
        email: user.email,
        lastSignIn: new Date().toISOString()
      });
    }
  } catch (error) {
    console.error('Error in loadUserProfile:', error);
    // Still set basic user data even if profile loading fails
    const username = user.email?.split('@')[0] || 'user';
    const fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
    
    useUserStore.getState().setUser({
      id: user.id,
      name: fullName,
      username: `@${username}`,
      bio: '',
      avatarUrl: null,
      location: null,
      email: user.email,
      lastSignIn: new Date().toISOString()
    });
  }
};

// Single auth state change handler
supabase.auth.onAuthStateChange((event, session) => {
  const user = session?.user || null;
  
  console.log('Auth state changed:', event, user ? `User ${user.id}` : 'No user');
  
  useAuthStore.setState({ user });
  
  if (!user) {
    useUserStore.getState().clearUser();
  } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
    loadUserProfile(user);
  }
});

// Initialize auth state on load
(async () => {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      console.log('Initial session found:', data.session.user.id);
      useAuthStore.setState({ user: data.session.user });
      await loadUserProfile(data.session.user);
    } else {
      console.log('No initial session found');
    }
  } catch (error) {
    console.error('Error initializing auth state:', error);
  }
})();