import { POSTS, CATEGORIES } from "@/lib/blogData";
import { IMAGE_POSTS } from "@/app/art/ai-images/data";
import { MUSIC_TRACKS } from "@/app/art/ai-music/data";
import { PHOTOGRAPHY_PHOTOS, getPhotoThumbSrc } from "@/app/photography/data";
import { PersonalClient } from "./PersonalClient";

export default function PersonalPage() {
  const blogPreviews = POSTS.filter((p) => p.coverImage)
    .slice(0, 4)
    .map((p) => ({
      src: p.coverImage!.src,
      alt: p.coverImage!.alt,
    }));

  const artPreviews = [
    ...IMAGE_POSTS.slice(0, 2).map((p) => ({
      src: p.images[0],
      alt: p.title,
    })),
    ...MUSIC_TRACKS.slice(0, 2).map((t) => ({
      src: t.thumbnail,
      alt: t.title,
    })),
  ];

  const photoPreviews = PHOTOGRAPHY_PHOTOS.slice(-4)
    .reverse()
    .map((p) => ({
      src: getPhotoThumbSrc(p),
      alt:
        p.description.trim() ||
        (p.location.trim()
          ? `${p.location.trim()} (${p.date})`
          : `Photograph ${p.date}`),
    }));

  const firstYear = PHOTOGRAPHY_PHOTOS[0]?.date.slice(0, 4);
  const lastYear = PHOTOGRAPHY_PHOTOS[PHOTOGRAPHY_PHOTOS.length - 1]?.date.slice(0, 4);
  const photoYearSpan =
    firstYear && lastYear
      ? firstYear === lastYear
        ? firstYear
        : `${firstYear} – ${lastYear}`
      : "Archive";

  return (
    <PersonalClient
      postCount={POSTS.length}
      blogPreviews={blogPreviews}
      blogCategories={CATEGORIES.slice(0, 3)}
      imageCount={IMAGE_POSTS.length}
      trackCount={MUSIC_TRACKS.length}
      artPreviews={artPreviews}
      photoCount={PHOTOGRAPHY_PHOTOS.length}
      photoYearSpan={photoYearSpan}
      photoPreviews={photoPreviews}
    />
  );
}
