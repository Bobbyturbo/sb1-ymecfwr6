import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Users, Plus, Music, Film, Image as ImageIcon, X, LogOut, Upload, FileEdit as Edit, Trash2, Settings2, Search, Bell, Loader2, UserPlus, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useGroupStore } from '@/store/groupStore';
import { useAuthStore } from '@/lib/auth';
import { MediaFeed } from '@/components/MediaFeed';
import { useInvitations } from '@/hooks/useInvitations';
import * as tus from 'tus-js-client';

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
import { CreateGroupDialog } from '@/components/CreateGroupDialog';
import { GroupList } from '@/components/GroupList';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { GroupMembersList } from '@/components/GroupMembersList';
import { InvitationNotifications } from '@/components/InvitationNotifications';
import { GroupInvitations } from '@/components/GroupInvitations';
import { SearchOpenGroups } from '@/components/SearchOpenGroups';
import { supabase } from '@/lib/supabase';
import { getCountryFromLocation } from '@/lib/geocoding';

interface GroupMember {
  id: string;
  user_id: string;
  is_admin: boolean;
  users: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

export function GroupPage() {
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isEditGroupDialogOpen, setIsEditGroupDialogOpen] = useState(false);
  const [isCreateGroupDialogOpen, setIsCreateGroupDialogOpen] = useState(false);
  const [isLeaveGroupDialogOpen, setIsLeaveGroupDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadType, setUploadType] = useState<'image' | 'video' | 'music'>('image');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadLocation, setUploadLocation] = useState('');
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUserAdmin, setIsUserAdmin] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDescription, setEditGroupDescription] = useState('');
  const [activeTab, setActiveTab] = useState<'media' | 'settings'>('media');
  const [isMemberManagementOpen, setIsMemberManagementOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [groupMembers, setGroupMembers] = useState<any[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState<string | null>(null);
  const { groups, selectedGroup, setSelectedGroup, fetchGroups, updateGroup, deleteGroup } = useGroupStore();
  const user = useAuthStore((state) => state.user);
  const [addMemberEmail, setAddMemberEmail] = useState('');
  const [isAddingByEmail, setIsAddingByEmail] = useState(false);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMembersListOpen, setIsMembersListOpen] = useState(false);
  const [isLoadingInvitations, setIsLoadingInvitations] = useState(false);
  const [selectedGroupForMembers, setSelectedGroupForMembers] = useState<string | null>(null);
  const [isMembersDialogOpen, setIsMembersDialogOpen] = useState(false);
  const { pendingCount, refreshCount } = useInvitations();
  const [currentGroupMembers, setCurrentGroupMembers] = useState<any[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isSearchOpenGroupsOpen, setIsSearchOpenGroupsOpen] = useState(false);

  // Fetch invitations function
  const fetchInvitations = async () => {
    if (!user) {
      console.warn('GroupPage: No authenticated user, skipping invitation fetch');
      setPendingInvitations([]);
      return;
    }

    if (!user) return;

    try {
      setIsLoadingInvitations(true);
      
      // First, fetch group invitations with groups
      const { data: invitationsData, error: invitationsError } = await supabase
        .from('group_invitations')
        .select(`
          id,
          group_id,
          inviter_id,
          status,
          created_at,
          expires_at,
          groups:group_id (
            id,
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
        setInvitations([]);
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

      setInvitations(invitationsWithInviters);
    } catch (error) {
      console.error('Error fetching invitations:', error);
      setInvitations([]);
    } finally {
      setIsLoadingInvitations(false);
    }
  };

  // Handle invitation response function
  const handleInvitationResponse = async (invitationId: string, status: 'accepted' | 'rejected') => {
    try {
      // If accepting, check if user is already a member first
      if (status === 'accepted') {
        const invitation = invitations.find(inv => inv.id === invitationId);
        if (invitation) {
          const { data: existingMember, error: memberCheckError } = await supabase
            .from('group_members')
            .select('id')
            .eq('group_id', invitation.group_id)
            .eq('user_id', user.id)
            .maybeSingle();

          if (memberCheckError) throw memberCheckError;
        }
      }

      // Update invitation status
      const { error: updateError } = await supabase
        .from('group_invitations')
        .update({ status })
        .eq('id', invitationId);

      if (updateError) throw updateError;

      if (status === 'accepted') {
        // Find the invitation to get group details
        const invitation = invitations.find(inv => inv.id === invitationId);
        if (!invitation || !user) return;

        // Check if user is already a member
        const { data: existingMember } = await supabase
          .from('group_members')
          .select('id')
          .eq('group_id', invitation.group_id)
          .eq('user_id', user.id)
          .maybeSingle();

        if (!existingMember) {
          // Add user to group_members
          const { error: memberError } = await supabase
            .from('group_members')
            .insert([{
              group_id: invitation.group_id,
              user_id: user.id,
              is_admin: false
            }]);

          if (memberError) throw memberError;

          // Update group member count
          const { error: countError } = await supabase
            .from('groups')
            .update({ 
              member_count: supabase.sql`member_count + 1`
            })
            .eq('id', invitation.group_id);

          if (countError) throw countError;
        }

        // Refresh groups to show the newly joined group
        await fetchGroups();
      }

      // Refresh invitations and groups
      await fetchInvitations();
      if (status === 'accepted') {
        await fetchGroups();
      }
      
      // Show success message
      if (status === 'accepted') {
        // You could add a toast notification here if you have one
        console.log('Successfully joined the group!');
      }

    } catch (error) {
      console.error('Error updating invitation:', error);
      // You could add error notification here
      alert('Failed to update invitation: ' + (error as Error).message);
    }
  };

  const handleAcceptInvitation = async (invitationId: string, groupId: string) => {
    if (!user) return;

    try {
      console.log('Accepting invitation:', { invitationId, groupId, userId: user.id });
      
      // First, add user to group_members table
      const { error: memberError } = await supabase
        .from('group_members')
        .insert({
          group_id: groupId,
          user_id: user.id,
          is_admin: false
        });

      if (memberError) {
        console.error('Error adding to group_members:', memberError);
        throw memberError;
      }

      console.log('Successfully added to group_members');

      // Update invitation status to accepted
      const { error: invitationError } = await supabase
        .from('group_invitations')
        .update({ status: 'accepted' })
        .eq('id', invitationId);

      if (invitationError) {
        console.error('Error updating invitation:', invitationError);
        throw invitationError;
      }

      console.log('Successfully updated invitation status');

      // Refresh invitations and groups
      await Promise.all([
        fetchInvitations(),
        fetchGroups()
      ]);
      
      console.log('Refreshed invitations and groups');

    } catch (error) {
      console.error('Error accepting invitation:', error);
      // Show more detailed error message
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert('Failed to accept invitation: ' + errorMessage);
    }
  };

  useEffect(() => {
    if (user) {
      fetchGroups();
    }
  }, [fetchGroups, user]);

  // Refresh groups when invitation count changes (indicates acceptance)
  useEffect(() => {
    if (user && pendingCount === 0) {
      // Small delay to ensure database operations complete
      const timer = setTimeout(() => {
        fetchGroups();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [pendingCount, fetchGroups, user]);

  // Check if current user is admin of selected group
  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user || !selectedGroup) {
        setIsUserAdmin(false);
        return;
      }

      try {
        // Check if user is group creator
        if (selectedGroup.creator_id === user.id) {
          setIsUserAdmin(true);
          return;
        }

        // Check if user is admin member
        const { data, error } = await supabase
          .from('group_members')
          .select('is_admin')
          .eq('group_id', selectedGroup.id)
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Error checking admin status:', error);
          setIsUserAdmin(false);
          return;
        }

        setIsUserAdmin(data ? data.is_admin || false : false);
      } catch (error) {
        console.error('Error checking admin status:', error);
        setIsUserAdmin(false);
      }
    };

    checkAdminStatus();
  }, [user, selectedGroup]);

  // Fetch invitations when component mounts
  useEffect(() => {
    if (user) {
      fetchInvitations();
    }
  }, [user]);

  useEffect(() => {
    if (selectedGroup) {
      setEditGroupName(selectedGroup.name || '');
      setEditGroupDescription(selectedGroup.description || '');
    }
  }, [selectedGroup]);

  const handleLeaveGroup = async () => {
    if (!selectedGroup) return;
    
    try {
      await deleteGroup(selectedGroup.id);
      setIsLeaveGroupDialogOpen(false);
      setSelectedGroup(null);
      navigate('/home/feed');
    } catch (error) {
      console.error('Failed to leave group:', error);
    }
  };

  const handleEditGroup = async () => {
    if (!selectedGroup || !editGroupName?.trim() || !editGroupDescription?.trim()) return;

    try {
      await updateGroup(selectedGroup.id, {
        name: editGroupName,
        description: editGroupDescription
      });

      setIsEditGroupDialogOpen(false);
    } catch (error) {
      console.error('Failed to update group:', error);
    }
  };

  const handleCreateGroupSuccess = (groupId: string) => {
    const newGroup = groups.find(g => g.id === groupId);
    if (newGroup) {
      setSelectedGroup(newGroup);
    }
    fetchGroups();
  };

  // Fetch members when selected group changes
  useEffect(() => {
    if (selectedGroup) {
      fetchGroupMembers(selectedGroup.id);
    } else {
      setGroupMembers([]);
    }
  }, [selectedGroup]);

  const fetchGroupMembers = async (groupId: string) => {
    setLoadingMembers(true);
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

      // Fetch user details separately
      const userIds = data.map(member => member.user_id);
      
      if (userIds.length > 0) {
        const { data: usersData, error: usersError } = await supabase
          .from('users')
          .select('id, username, full_name, avatar_url')
          .in('id', userIds);

        if (usersError) throw usersError;

        // Combine the data
        const combinedData: GroupMember[] = data.map(member => ({
          ...member,
          users: usersData?.find(user => user.id === member.user_id) || null
        }));

        setGroupMembers(combinedData);
      } else {
        setGroupMembers([]);
      }
    } catch (error) {
      console.error('Error fetching group members:', error);
      setGroupMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchCurrentGroupMembers = async () => {
    if (!selectedGroup) return;

    try {
      setLoadingMembers(true);
      // Use the same query pattern as GroupMembersList component
      const { data: membersData, error: membersError } = await supabase
        .from('group_members')
        .select('id, user_id, is_admin, joined_at')
        .eq('group_id', selectedGroup.id)
        .order('is_admin', { ascending: false })
        .order('joined_at', { ascending: true });

      if (membersError) throw membersError;

      if (!membersData || membersData.length === 0) {
        setMembers([]);
        return;
      }

      // Get unique user IDs
      const userIds = [...new Set(membersData.map(member => member.user_id))];
      
      // Fetch user data separately
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .in('id', userIds);

      if (usersError) throw usersError;

      // Create a map of user data for quick lookup
      const userMap = new Map();
      if (usersData) {
        usersData.forEach(user => {
          userMap.set(user.id, user);
        });
      }

      // Combine members with user data
      const transformedMembers = membersData.map(member => {
        const userData = userMap.get(member.user_id);
        return {
          id: member.id,
          user_id: member.user_id,
          is_admin: member.is_admin,
          joined_at: member.joined_at,
          users: {
            username: userData?.username || 'Unknown',
            full_name: userData?.full_name || null,
            avatar_url: userData?.avatar_url || null
          }
        };
      });
      console.log('Fetched members with users:', transformedMembers);
      setMembers(transformedMembers);

    } catch (error) {
      console.error('Error fetching current group members:', error);
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndSetFile(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSetFile(file);
    }
  };

  const validateAndSetFile = (file: File) => {
    if (!user || !selectedGroup) return;

    // Determine file type and validate
    let fileType: 'image' | 'video' | 'music';
    let maxSize: number;
    const fileName = file.name.toLowerCase();

    if (file.type.startsWith('image/')) {
      fileType = 'image';
      const allowedTypes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'image/x-canon-cr2', 'image/x-canon-crw', 'image/x-nikon-nef',
        'image/x-sony-arw', 'image/x-adobe-dng', 'image/x-panasonic-raw',
        'image/x-olympus-orf', 'image/x-fuji-raf', 'image/tiff'
      ];
      if (!allowedTypes.includes(file.type)) {
        setUploadError('Invalid image format. Allowed formats: JPEG, PNG, GIF, WebP, RAW (CR2, NEF, ARW, DNG, etc.)');
        return;
      }
      maxSize = 10 * 1024 * 1024; // 10MB
    } else if (file.type.startsWith('video/')) {
      fileType = 'video';
      const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/mpeg'];
      if (!allowedTypes.includes(file.type)) {
        setUploadError('Invalid video format. Allowed formats: MP4, WebM, MOV, AVI');
        return;
      }
      maxSize = 1024 * 1024 * 1024; // 1GB
    } else if (file.type.startsWith('audio/') || fileName.endsWith('.mp3') || fileName.endsWith('.wav') || fileName.endsWith('.m4a') || fileName.endsWith('.aac') || fileName.endsWith('.ogg') || fileName.endsWith('.flac') || fileName.endsWith('.webm')) {
      fileType = 'music';
      const allowedTypes = [
        'audio/mpeg', 'audio/wav', 'audio/wave', 'audio/x-wav', 'audio/vnd.wave',
        'audio/mp3', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/ogg',
        'audio/flac', 'audio/webm'
      ];
      const allowedExtensions = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.webm'];
      const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));
      if (!allowedTypes.includes(file.type) && !hasValidExtension) {
        setUploadError('Invalid audio format. Allowed formats: MP3, WAV, M4A, AAC, OGG, FLAC, WEBM');
        return;
      }
      maxSize = 100 * 1024 * 1024; // 100MB
    } else {
      setUploadError('Invalid file type. Please upload an image, video, or audio file.');
      return;
    }

    if (file.size > maxSize) {
      setUploadError(`File size exceeds ${Math.round(maxSize / 1024 / 1024)}MB limit`);
      return;
    }

    setSelectedFile(file);
    setUploadType(fileType);
    setUploadTitle('');
    setUploadError(null);
  };


  const handleUpload = async () => {
    if (!selectedFile || !user || !selectedGroup) return;

    try {
      setIsUploading(true);
      setUploadError(null);

      if ((selectedGroup as any).is_open && !isUserAdmin) {
        setUploadError('Only admins can upload content to open groups');
        setIsUploading(false);
        return;
      }

      // Refresh session to ensure valid token for long uploads
      const { data: { session }, error: sessionError } = await supabase.auth.refreshSession();
      if (sessionError) {
        console.error('Failed to refresh session:', sessionError);
        throw new Error('Session expired. Please log in again.');
      }

      if (!session) {
        throw new Error('No active session. Please log in again.');
      }

      // Use the original file without compression
      const fileToUpload = selectedFile;

      const timestamp = Date.now();
      const fileExt = fileToUpload.name.split('.').pop();

      // Use appropriate bucket based on file type
      const bucket = uploadType === 'music' ? 'tracks' : 'avatars';
      const storagePath = `${user.id}/${timestamp}.${fileExt}`;

      let publicUrl: string;

      // Use TUS for files larger than 6MB (recommended by Supabase)
      if (fileToUpload.size > 6 * 1024 * 1024) {
        publicUrl = await new Promise((resolve, reject) => {
          const upload = new tus.Upload(fileToUpload, {
            endpoint: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/upload/resumable`,
            retryDelays: [0, 3000, 5000, 10000, 20000],
            headers: {
              authorization: `Bearer ${session.access_token}`,
            },
            uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            metadata: {
              bucketName: bucket,
              objectName: storagePath,
              contentType: fileToUpload.type || 'application/octet-stream',
              cacheControl: '3600',
            },
            chunkSize: 6 * 1024 * 1024,
            onError: (error) => {
              console.error('TUS upload failed:', error);
              reject(error);
            },
            onProgress: (bytesUploaded, bytesTotal) => {
              const percentage = ((bytesUploaded / bytesTotal) * 100).toFixed(1);
              console.log(`Upload progress: ${percentage}%`);
            },
            onSuccess: () => {
              console.log('Upload completed successfully');
              const { data: { publicUrl: url } } = supabase.storage
                .from(bucket)
                .getPublicUrl(storagePath);
              resolve(url);
            },
          });

          upload.start();
        });
      } else {
        // Use standard upload for smaller files
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(storagePath, fileToUpload, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: { publicUrl: url } } = supabase.storage
          .from(bucket)
          .getPublicUrl(storagePath);
        publicUrl = url;
      }

      // Geocode location to get country
      let country: string | null = null;
      if (uploadLocation?.trim()) {
        const geocodingResult = await getCountryFromLocation(uploadLocation.trim());
        country = geocodingResult.country;

        if (!country) {
          console.warn(`Could not geocode location: "${uploadLocation.trim()}". Location will be saved but won't appear on the map.`);
        }
      }

      // Save to appropriate database table
      if (uploadType === 'music') {
        let coverUrl: string | null = null;

        // Upload cover image if provided
        if (coverImage) {
          const coverTimestamp = Date.now();
          const coverExt = coverImage.name.split('.').pop();
          const coverStoragePath = `${user.id}/${coverTimestamp}_cover.${coverExt}`;

          const { error: coverUploadError } = await supabase.storage
            .from('avatars')
            .upload(coverStoragePath, coverImage, {
              cacheControl: '3600',
              upsert: false
            });

          if (coverUploadError) {
            console.error('Cover image upload error:', coverUploadError);
          } else {
            const { data: { publicUrl: coverPublicUrl } } = supabase.storage
              .from('avatars')
              .getPublicUrl(coverStoragePath);
            coverUrl = coverPublicUrl;
          }
        }

        // Save to tracks table
        const { error: dbError } = await supabase
          .from('tracks')
          .insert([{
            title: uploadTitle.trim() || null,
            artist: uploadArtist || 'Unknown Artist',
            audio_url: publicUrl,
            cover_url: coverUrl,
            duration: '0:00',
            location: uploadLocation || null,
            country: country,
            user_id: user.id,
            group_id: selectedGroup.id // Only save to group, not personal
          }]);

        if (dbError) throw dbError;
      } else {
        // Save to media_items table for images and videos
        const { error: dbError } = await supabase
          .from('media_items')
          .insert([{
            title: uploadTitle.trim() || null,
            type: uploadType,
            url: publicUrl,
            location: uploadLocation || null,
            country: country,
            user_id: user.id,
            group_id: selectedGroup.id,
            storage_path: storagePath,
            file_name: selectedFile.name,
            bucket_name: bucket,
            is_public: false
          }]);

        if (dbError) throw dbError;
      }

      // Reset form and close dialog
      setSelectedFile(null);
      setUploadTitle('');
      setUploadArtist('');
      setUploadLocation('');
      setIsUploadDialogOpen(false);
      
      if ((window as any).refreshMediaFeed) {
        (window as any).refreshMediaFeed();
      } else {
        setTimeout(() => {
          if ((window as any).refreshMediaFeed) {
            (window as any).refreshMediaFeed();
          }
        }, 100);
      }
    } catch (error) {
      console.error('Upload failed:', error);
      setUploadError((error as Error).message);
    } finally {
      setIsUploading(false);
    }
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setUploadTitle('');
    setUploadArtist('');
    setUploadLocation('');
    setCoverImage(null);
    setCoverImagePreview(null);
    setUploadError(null);
  };

  const handleCoverImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        setUploadError('Invalid cover image format. Allowed: JPEG, PNG, GIF, WebP');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setUploadError('Cover image must be less than 5MB');
        return;
      }
      setCoverImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setUploadError(null);
    }
  };

  // Member management functions
  const searchUsers = async (query: string) => {
    if (!query.trim() || !user) return;

    try {
      setIsSearching(true);

      // Search for all users (excluding current user)
      const { data, error } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .neq('id', user.id)
        .or(`username.ilike.%${query}%,full_name.ilike.%${query}%`)
        .limit(10);

      if (error) throw error;
      setSearchResults(data || []);
    } catch (error) {
      console.error('Error searching users:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddMember = async (userId: string) => {
    if (!selectedGroup || isAddingMember) return;

    try {
      setIsAddingMember(userId);

      // Check if user is already a member
      const { data: existingMember, error: memberCheckError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', selectedGroup.id)
        .eq('user_id', userId)
        .maybeSingle();

      if (memberCheckError) {
        console.error('Error checking existing member:', memberCheckError);
        throw memberCheckError;
      }

      if (existingMember) {
        alert('User is already a member of this group');
        return;
      }

      // Check if there's already an invitation
      const { data: existingInvitation, error: inviteCheckError } = await supabase
        .from('group_invitations')
        .select('id, status')
        .eq('group_id', selectedGroup.id)
        .eq('invitee_id', userId)
        .maybeSingle();

      if (inviteCheckError) {
        console.error('Error checking existing invitation:', inviteCheckError);
        throw inviteCheckError;
      }

      if (existingInvitation) {
        if (existingInvitation.status === 'pending') {
          alert('User already has a pending invitation to this group');
        } else if (existingInvitation.status === 'accepted') {
          alert('User has already accepted an invitation to this group');
        } else if (existingInvitation.status === 'rejected') {
          alert('User has previously declined an invitation to this group');
        }
        return;
      }

      // Create invitation instead of directly adding to group
      const { error } = await supabase
        .from('group_invitations')
        .insert([{
          group_id: selectedGroup.id,
          inviter_id: user.id,
          invitee_id: userId,
          status: 'pending',
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        }]);

      if (error) throw error;

      alert('Invitation sent successfully!');

      // Clear search
      setSearchQuery('');
      setSearchResults([]);
    } catch (error) {
      console.error('Error sending invitation:', error);
      alert('Failed to send invitation: ' + (error as Error).message);
    } finally {
      setIsAddingMember(null);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!selectedGroup) return;

    try {
      // Remove member from group
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('id', memberId);

      if (error) throw error;

      // Update group member count
      const { error: updateError } = await supabase
        .from('groups')
        .update({
          member_count: Math.max((selectedGroup.member_count || 1) - 1, 1)
        })
        .eq('id', selectedGroup.id);

      if (updateError) throw updateError;

      // Refresh data
      await fetchGroupMembers(selectedGroup.id);
      await fetchGroups();
    } catch (error) {
      console.error('Error removing member:', error);
    }
  };

  const handlePromoteMember = async (memberId: string) => {
    if (!selectedGroup || !isUserAdmin) return;

    try {
      // Update member to admin
      const { error } = await supabase
        .from('group_members')
        .update({ is_admin: true })
        .eq('id', memberId);

      if (error) throw error;

      // Refresh data
      await fetchGroupMembers(selectedGroup.id);
    } catch (error) {
      console.error('Error promoting member:', error);
      alert('Failed to promote member: ' + (error as Error).message);
    }
  };

  const handleAddMemberByEmail = async () => {
    if (!selectedGroup || !addMemberEmail.trim()) return;

    try {
      setIsAddingByEmail(true);
      
      // First, find the user by email
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, username, full_name, avatar_url')
        .eq('email', addMemberEmail.trim())
        .maybeSingle();

      if (userError) {
        console.error('Error searching for user:', userError);
        throw userError;
      }

      if (!userData) {
        throw new Error('User not found with this email address');
      }

      // Check if user is already a member
      const { data: existingMember, error: checkError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', selectedGroup.id)
        .eq('user_id', userData.id)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking existing member:', checkError);
        throw checkError;
      }

      if (existingMember) {
        throw new Error('User is already a member of this group');
      }

      // Check if there's already a pending invitation
      const { data: existingInvitation, error: inviteCheckError } = await supabase
        .from('group_invitations')
        .select('id, status')
        .eq('group_id', selectedGroup.id)
        .eq('invitee_id', userData.id)
        .maybeSingle();

      if (inviteCheckError) {
        console.error('Error checking existing invitation:', inviteCheckError);
        throw inviteCheckError;
      }

      if (existingInvitation) {
        if (existingInvitation.status === 'pending') {
          throw new Error('User already has a pending invitation to this group');
        } else if (existingInvitation.status === 'accepted') {
          throw new Error('User has already accepted an invitation to this group');
        } else if (existingInvitation.status === 'rejected') {
          throw new Error('User has previously declined an invitation to this group');
        }
      }

      // Create invitation instead of direct membership
      const { error: insertError } = await supabase
        .from('group_invitations')
        .insert([{
          group_id: selectedGroup.id,
          inviter_id: user.id,
          invitee_id: userData.id,
          status: 'pending',
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        }]);

      if (insertError) {
        throw insertError;
      }

      // Clear form
      setAddMemberEmail('');
      alert('Invitation sent successfully!');
    } catch (error) {
      console.error('Error adding member by email:', error);
      alert((error as Error).message);
    } finally {
      setIsAddingByEmail(false);
    }
  };

  // Load group members when dialog opens
  useEffect(() => {
    if (isMemberManagementOpen && selectedGroup) {
      fetchCurrentGroupMembers();
    }
  }, [isMemberManagementOpen, selectedGroup]);

  // Handle search with debouncing
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (searchQuery.trim()) {
        searchUsers(searchQuery);
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchQuery, selectedGroup]);

  // Function to handle showing members for a specific group
  const handleShowGroupMembers = (groupId: string) => {
    setSelectedGroupForMembers(groupId);
    setIsMembersDialogOpen(true);
    setIsDropdownOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-start mb-8">
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center space-x-2 bg-white border rounded-lg px-4 py-2 hover:bg-gray-50"
            >
              <Users className="w-5 h-5 text-gray-500" />
              <span className="font-medium">{selectedGroup?.name || "Select a group"}</span>
              <ChevronDown className={`w-5 h-5 text-gray-500 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDropdownOpen && (
              <div className="absolute top-full left-0 mt-2 w-72 bg-white border rounded-lg shadow-lg py-2 z-10">
                <GroupList 
                  onSelect={(groupId) => {
                    const group = groups.find(g => g.id === groupId);
                    if (group) {
                      setSelectedGroup(group);
                      setIsDropdownOpen(false);
                    }
                  }}
                  selectedId={selectedGroup?.id}
                  onShowMembers={handleShowGroupMembers}
                />
                <div className="border-t mt-2 pt-2 space-y-1">
                  <button
                    onClick={() => {
                      setIsCreateGroupDialogOpen(true);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 text-blue-600 flex items-center"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create New Group
                  </button>
                  <button
                    onClick={() => {
                      setIsSearchOpenGroupsOpen(true);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 text-green-600 flex items-center"
                  >
                    <Globe className="w-4 h-4 mr-2" />
                    Find Open Groups
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-3">
            {/* Notifications Button */}
            <div className="relative">
              <Button
                variant="outline"
                onClick={() => setIsNotificationsOpen(true)}
                className="relative"
              >
                <Bell className="w-4 h-4" />
                {invitations.length > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {invitations.length}
                  </span>
                )}
              </Button>
            </div>

            {selectedGroup && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setIsInviteDialogOpen(true)}
                  size="icon"
                  className="sm:w-auto sm:px-4"
                >
                  <UserPlus className="w-4 h-4" />
                  <span className="hidden sm:inline sm:ml-2">Add Members</span>
                </Button>
                <Button
                  onClick={() => setIsUploadDialogOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700"
                  disabled={(selectedGroup as any).is_open && !isUserAdmin}
                  title={(selectedGroup as any).is_open && !isUserAdmin ? 'Only admins can upload to open groups' : ''}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Media
                </Button>
              </>
            )}
          </div>
        </div>

        {selectedGroup ? (
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'media' | 'settings')}>
            <div className="border-b border-gray-200 mb-6">
              <TabsList className="flex space-x-8">
                <TabsTrigger value="media" className="pb-4 text-sm font-medium text-gray-500 hover:text-gray-700">
                  Media Feed
                </TabsTrigger>
                <TabsTrigger value="settings" className="pb-4 text-sm font-medium text-gray-500 hover:text-gray-700">
                  <Settings2 className="w-4 h-4 mr-2" />
                  Group Settings
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="media">
              <MediaFeed groupId={selectedGroup.id} />
            </TabsContent>

            <TabsContent value="settings">
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-6">Group Settings</h2>
                
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-medium mb-4">Group Information</h3>
                    <Button
                      onClick={() => setIsEditGroupDialogOpen(true)}
                      variant="outline"
                      className="w-full justify-start"
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Group Details
                    </Button>
                  </div>

                  <div>
                    <h3 className="text-lg font-medium mb-4">Member Management</h3>
                    <Button
                      onClick={() => {
                        console.log('Manage Members clicked');
                        setIsMemberManagementOpen(true);
                      }}
                      variant="outline"
                      className="w-full justify-start"
                    >
                      <Users className="w-4 h-4 mr-2" />
                      Manage Members
                    </Button>
                  </div>

                  <div className="pt-6 border-t">
                    <h3 className="text-lg font-medium text-red-600 mb-4">Danger Zone</h3>
                    <Button
                      onClick={() => setIsLeaveGroupDialogOpen(true)}
                      variant="outline"
                      className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      {selectedGroup?.creator_id === user?.id ? (
                        <>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete Group
                        </>
                      ) : (
                        <>
                          <LogOut className="w-4 h-4 mr-2" />
                          Leave Group
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <Users className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No group selected</h3>
            <p className="text-gray-500 mb-4">Select a group or create a new one to get started</p>
            <Button
              onClick={() => setIsCreateGroupDialogOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create New Group
            </Button>
          </div>
        )}

        <Dialog open={isEditGroupDialogOpen} onOpenChange={setIsEditGroupDialogOpen}>
          <DialogContent>
            <DialogTitle>Edit Group Details</DialogTitle>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="groupName" className="block text-sm font-medium text-gray-700 mb-1">
                  Group Name
                </label>
                <input
                  id="groupName"
                  type="text"
                  value={editGroupName}
                  onChange={(e) => setEditGroupName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter group name"
                />
              </div>
              <div>
                <label htmlFor="groupDescription" className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  id="groupDescription"
                  value={editGroupDescription}
                  onChange={(e) => setEditGroupDescription(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter group description"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditGroupName(selectedGroup?.name || '');
                    setEditGroupDescription(selectedGroup?.description || '');
                    setIsEditGroupDialogOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleEditGroup}
                  disabled={!editGroupName.trim() || !editGroupDescription.trim()}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isLeaveGroupDialogOpen} onOpenChange={setIsLeaveGroupDialogOpen}>
          <DialogContent>
            <DialogTitle>
              {selectedGroup?.creator_id === user?.id ? 'Delete Group' : 'Leave Group'}
            </DialogTitle>
            <div className="space-y-4">
              <p className="text-gray-600">
                {selectedGroup?.creator_id === user?.id
                  ? 'Are you sure you want to delete this group? This action cannot be undone.'
                  : 'Are you sure you want to leave this group? You will lose access to all group content.'}
              </p>
              <div className="flex justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setIsLeaveGroupDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleLeaveGroup}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {selectedGroup?.creator_id === user?.id ? 'Delete Group' : 'Leave Group'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Notifications Dialog */}
        <InvitationNotifications
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
          onInvitationUpdate={() => {
            fetchInvitations();
            fetchGroups();
            refreshCount();
          }}
        />

        <CreateGroupDialog
          isOpen={isCreateGroupDialogOpen}
          onClose={() => setIsCreateGroupDialogOpen(false)}
          onSuccess={handleCreateGroupSuccess}
        />

        {/* Add Members Dialog */}
        {selectedGroup && (
          <GroupInvitations
            isOpen={isInviteDialogOpen}
            onClose={() => setIsInviteDialogOpen(false)}
            groupId={selectedGroup.id}
          />
        )}

        {/* Member Management Dialog */}
        <Dialog open={isMemberManagementOpen} onOpenChange={setIsMemberManagementOpen}>
          <DialogContent className="sm:max-w-2xl">
            <div className="flex items-center justify-between">
              <DialogTitle>Manage Members</DialogTitle>
              <button
                onClick={() => setIsMemberManagementOpen(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-6">
              {/* Search Section */}
              <div>
                <h3 className="text-lg font-medium mb-4">Add Members</h3>
                
                {/* Add by Email Section */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Add Member by Email</h4>
                  <div className="flex space-x-2">
                    <input
                      type="email"
                      value={addMemberEmail}
                      onChange={(e) => setAddMemberEmail(e.target.value)}
                      placeholder="Enter user's email address"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                    <Button
                      onClick={handleAddMemberByEmail}
                      disabled={!addMemberEmail.trim() || isAddingByEmail}
                      size="sm"
                    >
                      {isAddingByEmail ? 'Inviting...' : 'Invite'}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Enter the email address of the user you want to invite to this group
                  </p>
                </div>

                {/* Search Section */}
                <div className="relative">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Search Users</h4>
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name or username..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                
                {/* Search Results */}
                {searchQuery.trim() && (
                  <div className="mt-4 max-h-48 overflow-y-auto border border-gray-200 rounded-lg">
                    {isSearching ? (
                      <div className="p-4 text-center text-gray-500">
                        Searching...
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="divide-y divide-gray-200">
                        {searchResults.map((user) => (
                          <div key={user.id} className="p-3 flex items-center justify-between hover:bg-gray-50">
                            <div className="flex items-center space-x-3">
                              <Avatar className="w-8 h-8">
                                {user.avatar_url ? (
                                  <img src={user.avatar_url} alt={user.full_name || user.username} />
                                ) : (
                                  <AvatarFallback>
                                    {(user.full_name || user.username)?.[0]?.toUpperCase()}
                                  </AvatarFallback>
                                )}
                              </Avatar>
                              <div>
                                <p className="font-medium text-sm">{user.full_name || user.username}</p>
                                <p className="text-xs text-gray-500">@{user.username}</p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => handleAddMember(user.id)}
                              disabled={isAddingMember === user.id}
                            >
                              {isAddingMember === user.id ? 'Sending...' : 'Invite'}
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-gray-500">
                        No users found
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Current Members Section */}
              <div>
                <h3 className="text-lg font-medium mb-4">Current Members ({groupMembers.length})</h3>
                {isLoadingMembers ? (
                  <div className="space-y-3">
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
                ) : groupMembers.length > 0 ? (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {groupMembers.map((member) => (
                      <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <button
                          onClick={() => navigate(`/profile/${member.users?.username}`)}
                          className="flex items-center space-x-3 flex-1 min-w-0 text-left"
                        >
                          <Avatar className="w-8 h-8">
                            {member.users?.avatar_url ? (
                              <img
                                src={member.users.avatar_url}
                                alt={member.users.full_name || member.users.username}
                              />
                            ) : (
                              <AvatarFallback>
                                {(member.users?.full_name || member.users?.username)?.[0]?.toUpperCase()}
                              </AvatarFallback>
                            )}
                          </Avatar>
                          <div>
                            <p className="font-medium text-sm">
                              {member.users?.full_name || member.users?.username}
                            </p>
                            <p className="text-xs text-gray-500">@{member.users?.username}</p>
                          </div>
                        </button>
                        <div className="flex items-center space-x-2">
                          {member.is_admin && (
                            <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">
                              Admin
                            </span>
                          )}
                          {!member.is_admin && member.user_id !== user?.id && isUserAdmin && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePromoteMember(member.id);
                                }}
                                className="text-blue-600 hover:text-blue-700"
                              >
                                Make Admin
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveMember(member.id);
                                }}
                                className="text-red-600 hover:text-red-700"
                              >
                                Remove
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No members found
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle>Upload Media</DialogTitle>
            <div className="mt-4 space-y-4">
              {!selectedFile && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Choose media type
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setUploadType('image')}
                      className={`p-4 border-2 rounded-lg text-center hover:bg-gray-50 transition-colors ${
                        uploadType === 'image' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                      }`}
                    >
                      <ImageIcon className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                      <p className="text-sm font-medium">Image</p>
                      <p className="text-xs text-gray-500">JPG, PNG, RAW</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadType('video')}
                      className={`p-4 border-2 rounded-lg text-center hover:bg-gray-50 transition-colors ${
                        uploadType === 'video' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                      }`}
                    >
                      <Film className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                      <p className="text-sm font-medium">Video</p>
                      <p className="text-xs text-gray-500">MP4, WebM, MOV</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadType('music')}
                      className={`p-4 border-2 rounded-lg text-center hover:bg-gray-50 transition-colors ${
                        uploadType === 'music' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                      }`}
                    >
                      <Music className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                      <p className="text-sm font-medium">Music</p>
                      <p className="text-xs text-gray-500">MP3, WAV</p>
                    </button>
                  </div>
                </div>
              )}

              {/* File Upload Area */}
              <div
                className={`relative border-2 border-dashed rounded-lg p-6 ${
                  dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  className="hidden"
                  id="file-upload"
                  accept={
                    uploadType === 'image' ? 'image/jpeg,image/png,image/gif,image/webp,image/x-canon-cr2,image/x-canon-crw,image/x-nikon-nef,image/x-sony-arw,image/x-adobe-dng,image/x-panasonic-raw,image/x-olympus-orf,image/x-fuji-raf,image/tiff' :
                    uploadType === 'video' ? 'video/mp4,video/webm,video/quicktime,video/x-msvideo' :
                    ''
                  }
                  onChange={handleFileSelect}
                  multiple={false}
                />

                {!selectedFile ? (
                  <div className="text-center">
                    {uploadType === 'image' && <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />}
                    {uploadType === 'video' && <Film className="mx-auto h-12 w-12 text-gray-400" />}
                    {uploadType === 'music' && <Music className="mx-auto h-12 w-12 text-gray-400" />}
                    <div className="mt-4">
                      <label
                        htmlFor="file-upload"
                        className="cursor-pointer text-sm font-medium text-blue-600 hover:text-blue-500"
                      >
                        Choose a {uploadType === 'music' ? 'music' : uploadType} file
                      </label>
                      <p className="mt-1 text-xs text-gray-500">or drag and drop</p>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      {uploadType === 'image' && 'JPEG, PNG, GIF, WebP, RAW (CR2, NEF, ARW, DNG, etc.) up to 10MB'}
                      {uploadType === 'video' && 'MP4, WebM, MOV, AVI up to 1GB'}
                      {uploadType === 'music' && 'MP3, WAV up to 100MB'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{selectedFile.name}</p>
                        <p className="text-xs text-gray-500">
                          {Math.round(selectedFile.size / 1024 / 1024 * 10) / 10} MB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={resetUpload}
                        className="text-gray-400 hover:text-gray-500"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Form Fields */}
              {selectedFile && (
                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
                    Title {(uploadType === 'image' || uploadType === 'video') && <span className="text-gray-500 text-xs">(optional)</span>}
                  </label>
                  <input
                    type="text"
                    id="title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={`Enter ${uploadType} title`}
                  />
                </div>
              )}

              {selectedFile && uploadType === 'music' && (
                <>
                  <div>
                    <label htmlFor="artist" className="block text-sm font-medium text-gray-700 mb-1">
                      Artist
                    </label>
                    <input
                      type="text"
                      id="artist"
                      value={uploadArtist}
                      onChange={(e) => setUploadArtist(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter artist name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Cover Image (optional)
                    </label>
                    {coverImagePreview ? (
                      <div className="relative">
                        <img
                          src={coverImagePreview}
                          alt="Cover preview"
                          className="w-full h-48 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCoverImage(null);
                            setCoverImagePreview(null);
                          }}
                          className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <input
                          type="file"
                          id="cover-image-upload"
                          className="hidden"
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          onChange={handleCoverImageSelect}
                        />
                        <label
                          htmlFor="cover-image-upload"
                          className="flex items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
                        >
                          <div className="text-center">
                            <ImageIcon className="mx-auto h-8 w-8 text-gray-400" />
                            <p className="mt-2 text-sm text-gray-600">Click to upload cover image</p>
                            <p className="text-xs text-gray-500">PNG, JPG, GIF up to 5MB</p>
                          </div>
                        </label>
                      </div>
                    )}
                  </div>
                </>
              )}

              {selectedFile && uploadType !== 'music' && (
                <div>
                  <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                    Location (optional)
                  </label>
                  <input
                    type="text"
                    id="location"
                    value={uploadLocation}
                    onChange={(e) => setUploadLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Where was this taken?"
                  />
                </div>
              )}

              {uploadError && (
                <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-md">
                  <p className="text-sm">{uploadError}</p>
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    resetUpload();
                    setIsUploadDialogOpen(false);
                  }}
                >
                  Cancel
                </Button>
                {selectedFile && (
                  <Button
                    onClick={handleUpload}
                    disabled={!selectedFile || (uploadType === 'music' && !uploadTitle.trim()) || isUploading}
                  >
                    {isUploading ? 'Uploading..' : 'Upload'}
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Group Members List Dialog */}
      {selectedGroup && (
        <GroupMembersList
          isOpen={isMembersListOpen}
          onClose={() => setIsMembersListOpen(false)}
          groupId={selectedGroup.id}
          groupName={selectedGroup.name}
          isUserAdmin={isUserAdmin}
        />
      )}

      {/* Members Dialog for dropdown selection */}
      {selectedGroupForMembers && (
        <GroupMembersList
          isOpen={isMembersDialogOpen}
          onClose={() => {
            setIsMembersDialogOpen(false);
            setSelectedGroupForMembers(null);
          }}
          groupId={selectedGroupForMembers}
          groupName={groups.find(g => g.id === selectedGroupForMembers)?.name || 'Group'}
          isUserAdmin={false}
        />
      )}

      {/* Search Open Groups Dialog */}
      <SearchOpenGroups
        isOpen={isSearchOpenGroupsOpen}
        onClose={() => setIsSearchOpenGroupsOpen(false)}
        onJoinSuccess={() => {
          fetchGroups();
          setIsSearchOpenGroupsOpen(false);
        }}
      />
    </div>
  );
}