interface GeocodingResult {
  country: string | null;
  error?: string;
}

const cache = new Map<string, string | null>();

export async function getCountryFromLocation(location: string): Promise<GeocodingResult> {
  if (!location || !location.trim()) {
    return { country: null };
  }

  const normalizedLocation = location.trim();

  if (cache.has(normalizedLocation)) {
    return { country: cache.get(normalizedLocation) || null };
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(normalizedLocation)}&format=json&limit=1&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'MediaApp/1.0'
        }
      }
    );

    if (!response.ok) {
      throw new Error('Geocoding request failed');
    }

    const data = await response.json();

    if (data && data.length > 0 && data[0].address) {
      const result = data[0];
      const address = result.address;
      const country = address.country;

      // STRICT: Only accept official cities, towns, villages, or administrative regions
      // Must have a valid settlement type AND reasonable importance score
      const validSettlementTypes = ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'municipality', 'county', 'state'];
      const hasValidSettlementType = result.type && validSettlementTypes.includes(result.type);
      const hasMinimumImportance = result.importance && result.importance > 0.4;
      const isPlaceClass = result.class === 'place' || result.class === 'boundary';

      // Additional validation: result must have proper address components
      const hasProperAddress = address.city || address.town || address.village || address.county || address.state;

      // Must be a real place (class=place or boundary), valid settlement type, reasonable importance, AND proper address
      if (country && isPlaceClass && hasValidSettlementType && hasMinimumImportance && hasProperAddress) {
        cache.set(normalizedLocation, country);
        return { country };
      }
    }

    cache.set(normalizedLocation, null);
    return { country: null };
  } catch (error) {
    console.error('Error geocoding location:', error);
    return { country: null, error: 'Failed to geocode location' };
  }
}

export function clearGeocodingCache() {
  cache.clear();
}
