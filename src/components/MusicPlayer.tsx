import { Play, Pause, SkipBack, SkipForward, Volume2, Repeat } from 'lucide-react';
import { Slider } from '@/components/ui/slider';

interface MusicPlayerProps {
  isPlaying: boolean;
  currentTrack: {
    title: string;
    artist: string;
    coverUrl: string;
  } | null;
  onPlayPause: () => void;
}

export function MusicPlayer({ isPlaying, currentTrack, onPlayPause }: MusicPlayerProps) {
  if (!currentTrack) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-12 h-12 rounded"
          />
          <div>
            <h4 className="font-medium text-gray-900">{currentTrack.title}</h4>
            <p className="text-sm text-gray-500">{currentTrack.artist}</p>
          </div>
        </div>

        <div className="flex-1 max-w-xl mx-8">
          <div className="flex items-center justify-center space-x-6">
            <button className="p-2 hover:bg-gray-100 rounded-full">
              <SkipBack className="w-5 h-5 text-gray-600" />
            </button>
            <button
              onClick={onPlayPause}
              className="p-3 bg-orange-500 hover:bg-orange-600 rounded-full text-white"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6" />
              ) : (
                <Play className="w-6 h-6" />
              )}
            </button>
            <button className="p-2 hover:bg-gray-100 rounded-full">
              <SkipForward className="w-5 h-5 text-gray-600" />
            </button>
          </div>
          <div className="mt-2">
            <Slider
              defaultValue={[0]}
              max={100}
              step={1}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <button className="p-2 hover:bg-gray-100 rounded-full">
            <Repeat className="w-5 h-5 text-gray-600" />
          </button>
          <div className="flex items-center space-x-2">
            <Volume2 className="w-5 h-5 text-gray-600" />
            <Slider
              defaultValue={[75]}
              max={100}
              step={1}
              className="w-24"
            />
          </div>
        </div>
      </div>
    </div>
  );
}