import { getSupabase } from "../lib/supabase";

// Albums live in `gallery_albums` (managed in the admin). Photos not yet filed
// into an album are grouped under a synthetic album so they are still reachable.
export const UNCATEGORIZED_SLUG = "more";
export const UNCATEGORIZED_TITLE = "More Photos";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function albumSlug(album) {
  return album.id === null ? UNCATEGORIZED_SLUG : album.id;
}

// Published albums that have photos, newest first, with the unsorted album (if any) last.
export async function listGalleryAlbums() {
  const supabase = getSupabase();
  const [albumsResult, unsortedResult] = await Promise.all([
    supabase
      .from("gallery_album_summaries")
      .select("id, name, description, album_date, cover_url, photo_count, created_at")
      .gt("photo_count", 0)
      .order("album_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("gallery_images")
      .select("image_url", { count: "exact" })
      .is("album_id", null)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  if (albumsResult.error) throw albumsResult.error;
  if (unsortedResult.error) throw unsortedResult.error;

  const albums = (albumsResult.data ?? []).map((a) => ({
    id: a.id,
    title: a.name,
    description: a.description,
    cover: a.cover_url,
    count: a.photo_count,
  }));

  const unsortedCount = unsortedResult.count ?? 0;
  if (unsortedCount > 0 && unsortedResult.data?.[0]) {
    albums.push({
      id: null,
      title: UNCATEGORIZED_TITLE,
      description: null,
      cover: unsortedResult.data[0].image_url,
      count: unsortedCount,
    });
  }
  return albums;
}

// Resolves a URL slug to an album. Accepts album ids, the unsorted slug, and
// legacy category-name slugs from links shared before albums existed.
// Returns null when no published album matches.
export async function getGalleryAlbum(slug) {
  if (slug === UNCATEGORIZED_SLUG) {
    return { id: null, title: UNCATEGORIZED_TITLE, description: null };
  }
  let query = getSupabase().from("gallery_albums").select("id, name, description");
  query = UUID_RE.test(slug)
    ? query.eq("id", slug)
    : query.ilike("name", escapeLike(safeDecode(slug).trim()));
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { id: data.id, title: data.name, description: data.description };
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// A page of images in one album (`albumId` null = unsorted), newest first.
// Pass the last item's `created_at` as `before` to load the next page.
export async function listGalleryImages({ albumId, before, limit = 24 }) {
  let query = getSupabase()
    .from("gallery_images")
    .select("id, title, image_url, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  query = albumId === null ? query.is("album_id", null) : query.eq("album_id", albumId);
  if (before) query = query.lt("created_at", before);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
