import { createClient } from '@supabase/supabase-js';

// Standalone geocoding function for script
interface GeocodingResult {
  country: string | null;
  error?: string;
}

async function getCountryFromLocation(location: string): Promise<GeocodingResult> {
  if (!location || !location.trim()) {
    return { country: null };
  }

  const normalizedLocation = location.trim();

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
        return { country };
      }
    }

    return { country: null };
  } catch (error) {
    console.error('Error geocoding location:', error);
    return { country: null, error: 'Failed to geocode location' };
  }
}

// Initialize Supabase client directly
const supabase = createClient(
  'https://vnmrsatjhuuhknnfxvgy.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZubXJzYXRqaHV1aGtubmZ4dmd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDE0Nzk0MzcsImV4cCI6MjA1NzA1NTQzN30.PqHI8Qf-E_FoZZe31sFfywM4zFzOxkQGVcVBmWvBN2Y'
);

async function revalidateAllLocations() {
  console.log('Starting location revalidation...');

  let totalChecked = 0;
  let totalCleared = 0;
  let totalKept = 0;
  let errors = 0;

  // Fetch all media_items with locations
  const { data: mediaItems, error: mediaError } = await supabase
    .from('media_items')
    .select('id, location, country')
    .not('country', 'is', null);

  if (mediaError) {
    console.error('Error fetching media items:', mediaError);
    return;
  }

  console.log(`\nFound ${mediaItems?.length || 0} media items with countries set`);

  // Revalidate each media item
  for (const item of mediaItems || []) {
    totalChecked++;
    console.log(`\nChecking media item ${item.id}: "${item.location}" -> ${item.country}`);

    try {
      const result = await getCountryFromLocation(item.location);

      if (!result.country || result.country !== item.country) {
        // Clear invalid country
        const { error: updateError } = await supabase
          .from('media_items')
          .update({ country: null })
          .eq('id', item.id);

        if (updateError) {
          console.error(`  ❌ Error updating media item ${item.id}:`, updateError);
          errors++;
        } else {
          console.log(`  ✓ CLEARED: "${item.location}" no longer validates to ${item.country}`);
          totalCleared++;
        }

        // Add delay to respect API rate limits
        await new Promise(resolve => setTimeout(resolve, 1100));
      } else {
        console.log(`  ✓ KEPT: "${item.location}" still validates to ${item.country}`);
        totalKept++;
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
    } catch (error) {
      console.error(`  ❌ Error processing media item ${item.id}:`, error);
      errors++;
    }
  }

  // Fetch all tracks with locations
  const { data: tracks, error: tracksError } = await supabase
    .from('tracks')
    .select('id, location, country')
    .not('country', 'is', null);

  if (tracksError) {
    console.error('Error fetching tracks:', tracksError);
    return;
  }

  console.log(`\nFound ${tracks?.length || 0} tracks with countries set`);

  // Revalidate each track
  for (const track of tracks || []) {
    totalChecked++;
    console.log(`\nChecking track ${track.id}: "${track.location}" -> ${track.country}`);

    try {
      const result = await getCountryFromLocation(track.location);

      if (!result.country || result.country !== track.country) {
        // Clear invalid country
        const { error: updateError } = await supabase
          .from('tracks')
          .update({ country: null })
          .eq('id', track.id);

        if (updateError) {
          console.error(`  ❌ Error updating track ${track.id}:`, updateError);
          errors++;
        } else {
          console.log(`  ✓ CLEARED: "${track.location}" no longer validates to ${track.country}`);
          totalCleared++;
        }

        // Add delay to respect API rate limits
        await new Promise(resolve => setTimeout(resolve, 1100));
      } else {
        console.log(`  ✓ KEPT: "${track.location}" still validates to ${track.country}`);
        totalKept++;
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
    } catch (error) {
      console.error(`  ❌ Error processing track ${track.id}:`, error);
      errors++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('REVALIDATION COMPLETE');
  console.log('='.repeat(60));
  console.log(`Total items checked: ${totalChecked}`);
  console.log(`Countries kept (still valid): ${totalKept}`);
  console.log(`Countries cleared (no longer valid): ${totalCleared}`);
  console.log(`Errors: ${errors}`);
  console.log('='.repeat(60));

  // Now backfill missing countries
  console.log('\n' + '='.repeat(60));
  console.log('STARTING BACKFILL FOR MISSING COUNTRIES');
  console.log('='.repeat(60));

  let totalBackfilled = 0;
  let totalSkipped = 0;

  // Fetch all media_items with location but no country
  const { data: missingMediaItems, error: missingMediaError } = await supabase
    .from('media_items')
    .select('id, location')
    .not('location', 'is', null)
    .neq('location', '')
    .is('country', null);

  if (missingMediaError) {
    console.error('Error fetching media items for backfill:', missingMediaError);
  } else {
    console.log(`\nFound ${missingMediaItems?.length || 0} media items without countries`);

    for (const item of missingMediaItems || []) {
      console.log(`\nBackfilling media item ${item.id}: "${item.location}"`);

      try {
        const result = await getCountryFromLocation(item.location);

        if (result.country) {
          const { error: updateError } = await supabase
            .from('media_items')
            .update({ country: result.country })
            .eq('id', item.id);

          if (updateError) {
            console.error(`  ❌ Error updating media item ${item.id}:`, updateError);
            errors++;
          } else {
            console.log(`  ✓ BACKFILLED: "${item.location}" → ${result.country}`);
            totalBackfilled++;
          }
        } else {
          console.log(`  ⚠ SKIPPED: "${item.location}" - no valid country found`);
          totalSkipped++;
        }

        await new Promise(resolve => setTimeout(resolve, 1100));
      } catch (error) {
        console.error(`  ❌ Error processing media item ${item.id}:`, error);
        errors++;
      }
    }
  }

  // Fetch all tracks with location but no country
  const { data: missingTracks, error: missingTracksError } = await supabase
    .from('tracks')
    .select('id, location')
    .not('location', 'is', null)
    .neq('location', '')
    .is('country', null);

  if (missingTracksError) {
    console.error('Error fetching tracks for backfill:', missingTracksError);
  } else {
    console.log(`\nFound ${missingTracks?.length || 0} tracks without countries`);

    for (const track of missingTracks || []) {
      console.log(`\nBackfilling track ${track.id}: "${track.location}"`);

      try {
        const result = await getCountryFromLocation(track.location);

        if (result.country) {
          const { error: updateError } = await supabase
            .from('tracks')
            .update({ country: result.country })
            .eq('id', track.id);

          if (updateError) {
            console.error(`  ❌ Error updating track ${track.id}:`, updateError);
            errors++;
          } else {
            console.log(`  ✓ BACKFILLED: "${track.location}" → ${result.country}`);
            totalBackfilled++;
          }
        } else {
          console.log(`  ⚠ SKIPPED: "${track.location}" - no valid country found`);
          totalSkipped++;
        }

        await new Promise(resolve => setTimeout(resolve, 1100));
      } catch (error) {
        console.error(`  ❌ Error processing track ${track.id}:`, error);
        errors++;
      }
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('BACKFILL COMPLETE');
  console.log('='.repeat(60));
  console.log(`Total items backfilled: ${totalBackfilled}`);
  console.log(`Total items skipped: ${totalSkipped}`);
  console.log(`Total errors: ${errors}`);
  console.log('='.repeat(60));
}

revalidateAllLocations().catch(console.error);
