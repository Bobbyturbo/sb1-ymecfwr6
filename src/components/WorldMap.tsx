import { useEffect, useState } from 'react';
import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { useGroupStore } from '@/store/groupStore';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { X } from 'lucide-react';

interface WorldMapProps {
  className?: string;
}

interface CountryVisitor {
  id: string;
  username: string;
  avatar_url: string | null;
}

const geoUrl = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

const normalizeCountryName = (geoName: string): string => {
  const nameMap: Record<string, string> = {
    'United States of America': 'United States',
    'Bosnia and Herz.': 'Bosnia and Herzegovina',
    'Central African Rep.': 'Central African Republic',
    'Dem. Rep. Congo': 'Democratic Republic of the Congo',
    'Dominican Rep.': 'Dominican Republic',
    'Eq. Guinea': 'Equatorial Guinea',
    'S. Sudan': 'South Sudan',
    'W. Sahara': 'Western Sahara',
    'Falkland Is.': 'Falkland Islands',
    'Solomon Is.': 'Solomon Islands',
    'Fr. S. Antarctic Lands': 'French Southern and Antarctic Lands',
    'N. Cyprus': 'Northern Cyprus',
  };

  return nameMap[geoName] || geoName;
};

export const WorldMap = ({ className = '' }: WorldMapProps) => {
  const [activeCountries, setActiveCountries] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [countryVisitors, setCountryVisitors] = useState<CountryVisitor[]>([]);
  const [loadingVisitors, setLoadingVisitors] = useState(false);
  const user = useAuthStore(state => state.user);
  const { groups } = useGroupStore();

  useEffect(() => {
    const loadLocationData = async () => {
      if (!user) return;

      try {
        setIsLoading(true);

        const currentGroups = groups.length > 0 ? groups : useGroupStore.getState().groups;
        const userGroupIds = currentGroups.map(group => group.id);

        console.log('[WorldMap] Loading location data for user:', user.id);
        console.log('[WorldMap] User groups:', userGroupIds);

        const countries = new Set<string>();

        // Fetch personal media (not in any group)
        const [personalMediaResult, personalTracksResult] = await Promise.all([
          supabase
            .from('media_items')
            .select('country')
            .eq('user_id', user.id)
            .is('group_id', null)
            .not('country', 'is', null),
          supabase
            .from('tracks')
            .select('country')
            .eq('user_id', user.id)
            .is('group_id', null)
            .not('country', 'is', null)
        ]);

        // Add personal media countries
        if (personalMediaResult.data) {
          personalMediaResult.data.forEach(item => {
            if (item.country) {
              countries.add(item.country.trim());
            }
          });
        }

        if (personalTracksResult.data) {
          personalTracksResult.data.forEach(item => {
            if (item.country) {
              countries.add(item.country.trim());
            }
          });
        }

        // Fetch group media if user is in any groups
        if (userGroupIds.length > 0) {
          const [groupMediaResult, groupTracksResult] = await Promise.all([
            supabase
              .from('media_items')
              .select('country')
              .in('group_id', userGroupIds)
              .not('country', 'is', null),
            supabase
              .from('tracks')
              .select('country')
              .in('group_id', userGroupIds)
              .not('country', 'is', null)
          ]);

          // Add group media countries
          if (groupMediaResult.data) {
            groupMediaResult.data.forEach(item => {
              if (item.country) {
                countries.add(item.country.trim());
              }
            });
          }

          if (groupTracksResult.data) {
            groupTracksResult.data.forEach(item => {
              if (item.country) {
                countries.add(item.country.trim());
              }
            });
          }

          // Fetch all users who are members of the same groups
          const { data: groupMembers } = await supabase
            .from('group_members')
            .select('user_id')
            .in('group_id', userGroupIds);

          console.log('[WorldMap] Group members count:', groupMembers?.length || 0);

          if (groupMembers && groupMembers.length > 0) {
            const sharedUserIds = groupMembers.map(member => member.user_id);

            // Fetch personal media from all group members
            const [sharedPersonalMediaResult, sharedPersonalTracksResult] = await Promise.all([
              supabase
                .from('media_items')
                .select('country')
                .in('user_id', sharedUserIds)
                .is('group_id', null)
                .not('country', 'is', null),
              supabase
                .from('tracks')
                .select('country')
                .in('user_id', sharedUserIds)
                .is('group_id', null)
                .not('country', 'is', null)
            ]);

            console.log('[WorldMap] Shared personal media items:', sharedPersonalMediaResult.data?.length || 0);
            console.log('[WorldMap] Shared personal tracks:', sharedPersonalTracksResult.data?.length || 0);

            if (sharedPersonalMediaResult.error) {
              console.error('[WorldMap] Error fetching shared personal media:', sharedPersonalMediaResult.error);
            }
            if (sharedPersonalTracksResult.error) {
              console.error('[WorldMap] Error fetching shared personal tracks:', sharedPersonalTracksResult.error);
            }

            // Add shared personal media countries
            if (sharedPersonalMediaResult.data) {
              sharedPersonalMediaResult.data.forEach(item => {
                if (item.country) {
                  countries.add(item.country.trim());
                }
              });
            }

            if (sharedPersonalTracksResult.data) {
              sharedPersonalTracksResult.data.forEach(item => {
                if (item.country) {
                  countries.add(item.country.trim());
                }
              });
            }
          }
        }

        console.log('[WorldMap] Total unique countries:', countries.size);
        console.log('[WorldMap] Countries list:', Array.from(countries).sort());

        setActiveCountries(countries);
      } catch (error) {
        console.error('Error loading location data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadLocationData();
  }, [user, groups]);

  const handleCountryClick = async (countryName: string) => {
    const normalizedName = normalizeCountryName(countryName);
    setSelectedCountry(normalizedName);
    setCountryVisitors([]);

    const isActive = activeCountries.has(normalizedName);
    if (!isActive) return;

    try {
      setLoadingVisitors(true);

      const currentGroups = groups.length > 0 ? groups : useGroupStore.getState().groups;
      const userGroupIds = currentGroups.map(group => group.id);

      const userIds = new Set<string>();

      if (userGroupIds.length > 0) {
        const { data: groupMembers } = await supabase
          .from('group_members')
          .select('user_id')
          .in('group_id', userGroupIds);

        if (groupMembers && groupMembers.length > 0) {
          const sharedUserIds = groupMembers.map(member => member.user_id);

          const [
            sharedPersonalMediaResult,
            sharedPersonalTracksResult,
            groupMediaResult,
            groupTracksResult
          ] = await Promise.all([
            supabase
              .from('media_items')
              .select('user_id')
              .eq('country', normalizedName)
              .in('user_id', sharedUserIds)
              .is('group_id', null),
            supabase
              .from('tracks')
              .select('user_id')
              .eq('country', normalizedName)
              .in('user_id', sharedUserIds)
              .is('group_id', null),
            supabase
              .from('media_items')
              .select('user_id')
              .eq('country', normalizedName)
              .in('group_id', userGroupIds),
            supabase
              .from('tracks')
              .select('user_id')
              .eq('country', normalizedName)
              .in('group_id', userGroupIds)
          ]);

          if (sharedPersonalMediaResult.data) {
            sharedPersonalMediaResult.data.forEach(item => userIds.add(item.user_id));
          }
          if (sharedPersonalTracksResult.data) {
            sharedPersonalTracksResult.data.forEach(item => userIds.add(item.user_id));
          }
          if (groupMediaResult.data) {
            groupMediaResult.data.forEach(item => userIds.add(item.user_id));
          }
          if (groupTracksResult.data) {
            groupTracksResult.data.forEach(item => userIds.add(item.user_id));
          }
        }
      }

      if (userIds.size > 0) {
        const { data: usersData } = await supabase
          .from('users')
          .select('id, username, avatar_url')
          .in('id', Array.from(userIds));

        if (usersData) {
          setCountryVisitors(usersData);
        }
      }
    } catch (error) {
      console.error('Error loading country visitors:', error);
    } finally {
      setLoadingVisitors(false);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative w-full rounded-lg overflow-hidden shadow-sm bg-white">
        <ComposableMap
          projection="geoMercator"
          projectionConfig={{
            scale: 100,
          }}
        >
          <Geographies geography={geoUrl}>
            {({ geographies }) => {
              return geographies.map((geo) => {
                const geoName = geo.properties.name;
                const normalizedName = normalizeCountryName(geoName);
                const isActive = activeCountries.has(normalizedName);

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={isActive ? '#10b981' : '#e5e7eb'}
                    stroke="#ffffff"
                    strokeWidth={0.5}
                    onClick={() => handleCountryClick(geoName)}
                    style={{
                      default: { outline: 'none', cursor: 'pointer' },
                      hover: { outline: 'none', fill: isActive ? '#059669' : '#d1d5db', cursor: 'pointer' },
                      pressed: { outline: 'none' },
                    }}
                  />
                );
              });
            }}
          </Geographies>
        </ComposableMap>

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75">
            <div className="text-sm text-gray-500">Loading map...</div>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-center space-x-4 text-xs text-gray-600">
        <div className="flex items-center">
          <div className="w-3 h-3 bg-green-500 rounded mr-1"></div>
          <span>Has media</span>
        </div>
        <div className="flex items-center">
          <div className="w-3 h-3 bg-gray-300 rounded mr-1"></div>
          <span>No media</span>
        </div>
      </div>

      <Dialog open={!!selectedCountry} onOpenChange={(open) => !open && setSelectedCountry(null)}>
        <DialogContent className="sm:max-w-md">
          <div className="flex items-center justify-between mb-4">
            <DialogTitle className="text-xl font-semibold">{selectedCountry}</DialogTitle>
            <button
              onClick={() => setSelectedCountry(null)}
              className="rounded-full p-1 hover:bg-gray-100 transition-colors"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {loadingVisitors ? (
            <div className="py-8 text-center text-sm text-gray-500">Loading visitors...</div>
          ) : countryVisitors.length > 0 ? (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Visited by {countryVisitors.length} {countryVisitors.length === 1 ? 'person' : 'people'}:
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {countryVisitors.map((visitor) => (
                  <div key={visitor.id} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-50 transition-colors">
                    {visitor.avatar_url ? (
                      <img
                        src={visitor.avatar_url}
                        alt={visitor.username}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                        <span className="text-white font-medium text-sm">
                          {visitor.username.substring(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <span className="text-sm font-medium text-gray-900">{visitor.username}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-gray-500">No visitors found</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
