import { POSTS, CATEGORIES } from "@/lib/blogData";
import { IMAGE_POSTS } from "@/app/art/ai-images/data";
import { MUSIC_TRACKS } from "@/app/art/ai-music/data";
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

  return (
    <PersonalClient
      postCount={POSTS.length}
      blogPreviews={blogPreviews}
      blogCategories={CATEGORIES.slice(0, 3)}
      imageCount={IMAGE_POSTS.length}
      trackCount={MUSIC_TRACKS.length}
      artPreviews={artPreviews}
    />
  );
}
