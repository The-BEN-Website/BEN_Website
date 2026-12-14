import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Container from "../../components/ui/Container";
import ErrorState from "../../components/ui/ErrorState";
import LoadMore from "../../components/ui/LoadMore";
import RemoteImage from "../../components/ui/RemoteImage";
import Lightbox from "../../sections/media/Lightbox";
import SubpageHeader from "../../sections/media/SubpageHeader";
import Socials from "../../sections/shared/Socials";
import usePaginatedList from "../../hooks/usePaginatedList";
import useAsync from "../../hooks/useAsync";
import { getGalleryAlbum, listGalleryImages } from "../../api/gallery";
import { cloudinaryResize } from "../../lib/cloudinary";
import usePageMeta from "../../hooks/usePageMeta";

const PAGE_SIZE = 24;
const cursorOf = (image) => image.created_at;
const noImages = async () => [];

function ImageAlbum() {
  const { album: slug } = useParams();
  const albumState = useAsync(() => getGalleryAlbum(slug), [slug], {
    cacheKey: `gallery:album:${slug}`,
  });
  const album = albumState.status === "success" ? albumState.data : null;
  const notFound = albumState.status === "success" && !album;
  const title = album?.title ?? (notFound ? "Album not found" : "Photos");
  usePageMeta({
    title: `${title} Photos`,
    description: album?.description || `Photos from ${title}, Believers Equipping Network.`,
  });

  const albumId = album ? album.id : undefined;
  const fetchPage = useCallback(
    (before) =>
      albumId === undefined ? noImages() : listGalleryImages({ albumId, before, limit: PAGE_SIZE }),
    [albumId],
  );
  const paged = usePaginatedList(fetchPage, cursorOf, PAGE_SIZE, {
    cacheKey: albumId === undefined ? null : `gallery:photos:${albumId ?? "unsorted"}`,
  });
  const { items: images, hasMore, loadMore } = paged;
  // Until the album resolves, show the page as loading (or the album lookup's error).
  const status = albumState.status === "success" ? paged.status : albumState.status;
  const error = albumState.status === "error" ? albumState.error : paged.error;
  const retry = albumState.status === "error" ? albumState.reload : paged.retry;
  const [viewerIndex, setViewerIndex] = useState(null);

  useEffect(() => setViewerIndex(null), [slug]);

  return (
    <main>
      <Container className="py-10 md:py-14">
        <SubpageHeader title={title} backTo="/media/images" />

        {status === "error" && images.length === 0 && (
          <ErrorState title="We couldn't load these photos" error={error} onRetry={retry} />
        )}
        {album?.description && (
          <p className="mx-auto mt-4 max-w-2xl text-center text-body text-secondary">{album.description}</p>
        )}
        {notFound && (
          <p className="mt-10 text-center text-body text-secondary">This album isn&apos;t available.</p>
        )}
        {!notFound && status === "success" && images.length === 0 && (
          <p className="mt-10 text-center text-body text-secondary">No photos in this album yet.</p>
        )}

        <ul
          aria-busy={status === "loading"}
          className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"
        >
          {status === "loading" &&
            Array.from({ length: 8 }, (_, i) => (
              <li
                key={i}
                aria-hidden="true"
                className="aspect-[3/2] animate-pulse rounded-[14px] bg-placeholder"
              />
            ))}
          {images.map((image, i) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => setViewerIndex(i)}
                aria-label={`Open photo ${i + 1}`}
                className="group block aspect-[3/2] w-full overflow-hidden rounded-[14px] bg-placeholder focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <RemoteImage
                  src={cloudinaryResize(image.image_url, { width: 600, height: 400 })}
                  alt={image.title ?? ""}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </button>
            </li>
          ))}
        </ul>

        <LoadMore
          status={status}
          hasMore={hasMore}
          error={error}
          itemCount={images.length}
          onLoadMore={loadMore}
          onRetry={retry}
        />
      </Container>

      <Lightbox
        images={images}
        index={viewerIndex}
        onClose={() => setViewerIndex(null)}
        onIndexChange={setViewerIndex}
      />

      <Socials />
    </main>
  );
}

export default ImageAlbum;
