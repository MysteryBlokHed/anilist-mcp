import { anilistRequest } from "./anilistRequest.js";

const FAVOURITE_TYPES = {
  anime: { argument: "animeId", field: "anime" },
  manga: { argument: "mangaId", field: "manga" },
  character: { argument: "characterId", field: "characters" },
  staff: { argument: "staffId", field: "staff" },
  studio: { argument: "studioId", field: "studios" },
} as const;

// AniList returns at most 25 favourites per page and allows a field to be used 8 times
const PAGES = Array.from({ length: 8 }, (_, index) => index + 1);

interface FavouritePage {
  pageInfo: { hasNextPage: boolean };
  nodes: { id: number }[];
}

/**
 * Favourite or unfavourite an item and describe the result.
 * The new state is read from the favourites returned by the mutation, because
 * isFavourite is cached by AniList and may be outdated right after toggling.
 */
export async function toggleFavourite(
  type: keyof typeof FAVOURITE_TYPES,
  id: number,
  anilistToken?: string,
): Promise<string> {
  const { argument, field } = FAVOURITE_TYPES[type];
  const { ToggleFavourite } = await anilistRequest<{
    ToggleFavourite: Record<string, FavouritePage>;
  }>(
    `mutation ($id: Int) {
      ToggleFavourite(${argument}: $id) {
        ${PAGES.map(
          (page) =>
            `page${page}: ${field}(page: ${page}, perPage: 25) { pageInfo { hasNextPage } nodes { id } }`,
        ).join("\n")}
      }
    }`,
    { id },
    anilistToken,
  );

  const pages = PAGES.map((page) => ToggleFavourite[`page${page}`]);
  if (pages.some(({ nodes }) => nodes.some((node) => node.id === id))) {
    return `Successfully added ${type} with ID ${id} to favourites.`;
  }
  if (pages[pages.length - 1].pageInfo.hasNextPage) {
    return `Toggled ${type} with ID ${id}, but there are too many favourites to tell whether it was added or removed.`;
  }
  return `Successfully removed ${type} with ID ${id} from favourites.`;
}
