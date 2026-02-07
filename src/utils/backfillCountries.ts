import { supabase } from '@/lib/supabase';
import { getCountryFromLocation } from '@/lib/geocoding';

export async function backfillCountries() {
  console.log('Starting country backfill...');

  try {
    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('User not authenticated');
    }

    const { data: mediaItems, error: mediaError } = await supabase
      .from('media_items')
      .select('id, location')
      .eq('user_id', user.id)
      .not('location', 'is', null)
      .is('country', null);

    if (mediaError) throw mediaError;

    console.log(`Found ${mediaItems?.length || 0} media items to process`);

    let processed = 0;
    let updated = 0;
    let failed = 0;

    for (const item of mediaItems || []) {
      try {
        console.log(`Processing media item ${processed + 1}/${mediaItems.length}: ${item.location}`);

        const { country, error: geocodeError } = await getCountryFromLocation(item.location);

        if (geocodeError) {
          console.warn(`Geocoding failed for "${item.location}": ${geocodeError}`);
          failed++;
        } else if (country) {
          const { error: updateError } = await supabase
            .from('media_items')
            .update({ country })
            .eq('id', item.id);

          if (updateError) {
            console.error(`Failed to update media item ${item.id}:`, updateError);
            failed++;
          } else {
            console.log(`✓ Updated ${item.location} → ${country}`);
            updated++;
          }
        } else {
          console.warn(`No country found for location: ${item.location}`);
        }

        processed++;

        // Respect rate limit: 1 request per second
        await new Promise(resolve => setTimeout(resolve, 1100));
      } catch (error) {
        console.error(`Error processing item ${item.id}:`, error);
        failed++;
      }
    }

    const { data: tracks, error: tracksError } = await supabase
      .from('tracks')
      .select('id, location')
      .eq('user_id', user.id)
      .not('location', 'is', null)
      .is('country', null);

    if (tracksError) throw tracksError;

    console.log(`Found ${tracks?.length || 0} tracks to process`);

    for (const track of tracks || []) {
      try {
        const trackNum = processed - (mediaItems?.length || 0) + 1;
        console.log(`Processing track ${trackNum}/${tracks.length}: ${track.location}`);

        const { country, error: geocodeError } = await getCountryFromLocation(track.location);

        if (geocodeError) {
          console.warn(`Geocoding failed for "${track.location}": ${geocodeError}`);
          failed++;
        } else if (country) {
          const { error: updateError } = await supabase
            .from('tracks')
            .update({ country })
            .eq('id', track.id);

          if (updateError) {
            console.error(`Failed to update track ${track.id}:`, updateError);
            failed++;
          } else {
            console.log(`✓ Updated ${track.location} → ${country}`);
            updated++;
          }
        } else {
          console.warn(`No country found for location: ${track.location}`);
        }

        processed++;

        // Respect rate limit: 1 request per second
        await new Promise(resolve => setTimeout(resolve, 1100));
      } catch (error) {
        console.error(`Error processing track ${track.id}:`, error);
        failed++;
      }
    }

    console.log(`Backfill complete! Updated: ${updated}, Failed: ${failed}`);
    return { updated, failed, total: processed };
  } catch (error) {
    console.error('Backfill error:', error);
    throw error;
  }
}
