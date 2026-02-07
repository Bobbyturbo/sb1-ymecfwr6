import { useEffect, useRef } from 'react';
import { Play, Pause, X, Music } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useAudioPlayerStore } from '@/store/audioPlayerStore';

export function GlobalMusicPlayer() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressInterval = useRef<number>();

  const {
    currentTrack,
    isPlaying,
    progress,
    setAudioElement,
    togglePlayPause,
    setProgress,
    setDuration,
    seekTo,
    stop
  } = useAudioPlayerStore();

  useEffect(() => {
    if (audioRef.current) {
      console.log('Setting audio element in store:', audioRef.current);
      setAudioElement(audioRef.current);
    }
  }, [setAudioElement]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    const loadAndPlay = async () => {
      if (audio.src !== currentTrack.audio_url) {
        audio.src = currentTrack.audio_url;
        audio.load();
      }

      if (isPlaying && audio.paused) {
        try {
          await audio.play();
        } catch (error) {
          console.error('Error playing audio:', error);
        }
      } else if (!isPlaying && !audio.paused) {
        audio.pause();
      }
    };

    loadAndPlay();
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleEnded = () => {
      stop();
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [setDuration, stop]);

  useEffect(() => {
    if (isPlaying && audioRef.current) {
      progressInterval.current = window.setInterval(() => {
        if (audioRef.current && !isNaN(audioRef.current.duration)) {
          const currentProgress = (audioRef.current.currentTime / audioRef.current.duration) * 100;
          setProgress(currentProgress);
        }
      }, 100);
    } else {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    }

    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    };
  }, [isPlaying, setProgress]);

  const handleSeek = (value: number[]) => {
    console.log('Seek called with value:', value);
    const audio = audioRef.current;
    if (!audio || isNaN(audio.duration)) return;

    const newTime = (value[0] / 100) * audio.duration;
    seekTo(newTime);
  };

  const handlePlayPauseClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Play/Pause clicked');
    togglePlayPause();
  };

  const handleStopClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Stop clicked');
    stop();
  };

  const formatTime = (seconds: number): string => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <audio ref={audioRef} crossOrigin="anonymous" />

      {!currentTrack ? null : (

      <div className="fixed bottom-16 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-[60] pointer-events-auto">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="w-12 h-12 bg-gray-200 rounded flex-shrink-0 flex items-center justify-center overflow-hidden">
                {currentTrack.cover_url ? (
                  <img
                    src={currentTrack.cover_url}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Music className="w-6 h-6 text-gray-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900 truncate text-sm">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {currentTrack.artist}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={handlePlayPauseClick}
                className="p-2 bg-blue-600 hover:bg-blue-700 rounded-full text-white transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 pointer-events-none" />
                ) : (
                  <Play className="w-5 h-5 pointer-events-none" />
                )}
              </button>

              <button
                type="button"
                onClick={handleStopClick}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-gray-600 pointer-events-none" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center space-x-2">
            <span className="text-xs text-gray-500 w-10 text-right">
              {audioRef.current ? formatTime(audioRef.current.currentTime) : '0:00'}
            </span>
            <Slider
              value={[progress]}
              max={100}
              step={0.1}
              onValueChange={handleSeek}
              className="flex-1"
            />
            <span className="text-xs text-gray-500 w-10">
              {audioRef.current ? formatTime(audioRef.current.duration) : '0:00'}
            </span>
          </div>
        </div>
      </div>
      )}
    </>
  );
}
