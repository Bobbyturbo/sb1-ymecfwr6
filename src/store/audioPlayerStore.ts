import { create } from 'zustand';

interface Track {
  id: string;
  title: string;
  artist: string;
  audio_url: string;
  cover_url?: string | null;
}

interface AudioPlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  audioElement: HTMLAudioElement | null;

  setAudioElement: (element: HTMLAudioElement | null) => void;
  playTrack: (track: Track) => void;
  togglePlayPause: () => void;
  pause: () => void;
  play: () => void;
  setProgress: (progress: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  seekTo: (time: number) => void;
  stop: () => void;
}

export const useAudioPlayerStore = create<AudioPlayerState>((set, get) => ({
  currentTrack: null,
  isPlaying: false,
  progress: 0,
  duration: 0,
  volume: 75,
  audioElement: null,

  setAudioElement: (element) => {
    console.log('setAudioElement called with:', element);
    set({ audioElement: element });
    console.log('audioElement set, current state:', get().audioElement);
  },

  playTrack: (track) => {
    const { audioElement, currentTrack } = get();

    if (currentTrack?.id === track.id) {
      get().togglePlayPause();
      return;
    }

    set({ currentTrack: track, progress: 0, isPlaying: true });

    if (audioElement) {
      audioElement.src = track.audio_url;
      audioElement.play().catch((error) => {
        console.error('Error playing audio:', error);
        set({ isPlaying: false });
      });
    }
  },

  togglePlayPause: () => {
    const { audioElement, isPlaying } = get();
    console.log('togglePlayPause called', { audioElement, isPlaying });

    if (audioElement) {
      if (isPlaying) {
        console.log('Pausing audio');
        audioElement.pause();
        set({ isPlaying: false });
      } else {
        console.log('Playing audio');
        audioElement.play().then(() => {
          set({ isPlaying: true });
        }).catch((error) => {
          console.error('Error playing audio:', error);
        });
      }
    } else {
      console.error('No audio element available');
    }
  },

  pause: () => {
    const { audioElement } = get();
    if (audioElement) {
      audioElement.pause();
      set({ isPlaying: false });
    }
  },

  play: () => {
    const { audioElement } = get();
    if (audioElement && audioElement.src) {
      audioElement.play().then(() => {
        set({ isPlaying: true });
      }).catch((error) => {
        console.error('Error playing audio:', error);
      });
    }
  },

  setProgress: (progress) => set({ progress }),

  setDuration: (duration) => set({ duration }),

  setVolume: (volume) => {
    const { audioElement } = get();
    console.log('setVolume called', { volume, audioElement });
    set({ volume });
    if (audioElement) {
      audioElement.volume = volume / 100;
      console.log('Volume set to', audioElement.volume);
    }
  },

  seekTo: (time) => {
    const { audioElement } = get();
    console.log('seekTo called', { time, audioElement, duration: audioElement?.duration });
    if (audioElement && !isNaN(audioElement.duration)) {
      audioElement.currentTime = time;
      set({ progress: (time / audioElement.duration) * 100 });
      console.log('Seek successful', { currentTime: audioElement.currentTime });
    } else {
      console.error('Cannot seek - audio element or duration invalid');
    }
  },

  stop: () => {
    const { audioElement } = get();
    if (audioElement) {
      audioElement.pause();
      audioElement.currentTime = 0;
    }
    set({ currentTrack: null, isPlaying: false, progress: 0 });
  }
}));
