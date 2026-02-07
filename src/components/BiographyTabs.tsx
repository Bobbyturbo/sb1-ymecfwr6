import { useState, useEffect } from 'react';
import { MapPin, Wallet, X, Cloud, Droplets, Wind } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { useWeather } from '@/hooks/useWeather';

interface BiographyTabsProps {
  profileName: string;
  username: string;
  location?: string;
  isOwnProfile?: boolean;
}

export default function BiographyTabs({ profileName, username, location: propLocation, isOwnProfile = false }: BiographyTabsProps) {
  const [isLocationDialogOpen, setIsLocationDialogOpen] = useState(false);
  const [location, setLocation] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const user = useAuthStore(state => state.user);
  const { weather, isLoading: isWeatherLoading } = useWeather(location);

  useEffect(() => {
    const loadLocation = async () => {
      if (!user) return;

      if (isOwnProfile) {
        try {
          const { data, error } = await supabase
            .from('users')
            .select('id, location')
            .eq('id', user.id)
            .maybeSingle();

          if (error) {
            console.error('Error loading location:', error);
            setLocation(propLocation || '');
            setEditLocation(propLocation || '');
            return;
          }

          if (data?.location) {
            setLocation(data.location);
            setEditLocation(data.location);
          } else if (propLocation) {
            setLocation(propLocation || '');
            setEditLocation(propLocation || '');
          } else {
            setLocation('');
            setEditLocation('');
          }
        } catch (error) {
          console.error('Error loading location:', error);
          setLocation('');
          setEditLocation('');
        }
      } else {
        setLocation(propLocation || '');
        setEditLocation(propLocation || '');
      }
    };

    loadLocation();
  }, [user, propLocation, isOwnProfile]);

  const handleSaveLocation = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('users')
        .update({ location: editLocation })
        .eq('id', user.id);

      if (error) throw error;

      setLocation(editLocation);
      setIsLocationDialogOpen(false);
    } catch (error) {
      console.error('Error updating location:', error);
    }
  };

  return (
    <>
      <Tabs defaultValue="name" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="name" className="text-xs">Name</TabsTrigger>
          <TabsTrigger value="location" className="text-xs">Location</TabsTrigger>
          <TabsTrigger value="wallet" className="text-xs">Wallet</TabsTrigger>
        </TabsList>
        <TabsContent value="name">
          <div className="space-y-2 p-4 bg-white rounded-lg mt-2">
            <div className="space-y-1">
              <p className="text-gray-600 text-sm">Name</p>
              <p className="font-medium">{profileName}</p>
              <p className="text-gray-600 text-sm">Username</p>
              <p className="font-medium">{username}</p>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="location">
          <div className="space-y-3 p-4 bg-white rounded-lg mt-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-gray-600 text-sm">Current Location</p>
                {isOwnProfile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditLocation(location);
                      setIsLocationDialogOpen(true);
                    }}
                    className="text-blue-600 hover:text-blue-700 text-sm"
                  >
                    Edit
                  </Button>
                )}
              </div>
              <div className="flex items-center">
                <MapPin className="h-4 w-4 mr-1 text-gray-500" />
                <p className="font-medium">{location || 'Not set'}</p>
              </div>
            </div>

            {location && location !== 'Not set' && (
              <div className="pt-3 border-t border-gray-100">
                {isWeatherLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                ) : weather ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-3xl">{weather.icon}</span>
                        <div>
                          <p className="text-2xl font-semibold text-gray-900">
                            {weather.temperature}°C
                          </p>
                          <p className="text-xs text-gray-500">
                            Feels like {weather.feelsLike}°C
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-700">
                          {weather.condition}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <div className="flex items-center space-x-1 text-xs text-gray-600">
                        <Droplets className="h-3 w-3" />
                        <span>{weather.humidity}%</span>
                      </div>
                      <div className="flex items-center space-x-1 text-xs text-gray-500">
                        <Cloud className="h-3 w-3" />
                        <span>Live Weather</span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </TabsContent>
        <TabsContent value="wallet">
          <div className="space-y-2 p-4 bg-white rounded-lg mt-2">
            <div className="space-y-1">
              <p className="text-gray-600 text-sm">Wallet</p>
              <div className="flex items-center">
                <Wallet className="h-4 w-4 mr-1 text-gray-500" />
                <p className="font-medium">Connected</p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isLocationDialogOpen} onOpenChange={setIsLocationDialogOpen}>
        <DialogContent>
          <DialogTitle>Edit Location</DialogTitle>
          <div className="space-y-4">
            <div className="flex justify-end">
              <button 
                onClick={() => setIsLocationDialogOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                Location
              </label>
              <input
                type="text"
                id="location"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter your location"
              />
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setEditLocation(location);
                  setIsLocationDialogOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveLocation}
                disabled={!editLocation.trim()}
              >
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}