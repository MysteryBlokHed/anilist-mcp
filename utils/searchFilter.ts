import type { z } from "zod";
import type {
  ActivityFilterTypesSchema,
  MediaFilterTypesSchema,
} from "./schemas.js";

type MediaFilter = z.infer<typeof MediaFilterTypesSchema>;
type ActivityFilter = z.infer<typeof ActivityFilterTypesSchema>;

/** GraphQL types of the filters accepted by Page.media */
const MEDIA_FILTER_TYPES: Record<keyof MediaFilter, string> = {
  id: "Int",
  idMal: "Int",
  startDate: "FuzzyDateInt",
  endDate: "FuzzyDateInt",
  season: "MediaSeason",
  seasonYear: "Int",
  format: "MediaFormat",
  status: "MediaStatus",
  episodes: "Int",
  duration: "Int",
  chapters: "Int",
  volumes: "Int",
  isAdult: "Boolean",
  genre: "String",
  tag: "String",
  minimumTagRank: "Int",
  tagCategory: "String",
  onList: "Boolean",
  licensedBy: "String",
  averageScore: "Int",
  popularity: "Int",
  source: "MediaSource",
  countryOfOrigin: "CountryCode",
  search: "String",
  id_not: "Int",
  id_in: "[Int]",
  id_not_in: "[Int]",
  idMal_not: "Int",
  idMal_in: "[Int]",
  idMal_not_in: "[Int]",
  startDate_greater: "FuzzyDateInt",
  startDate_lesser: "FuzzyDateInt",
  startDate_like: "String",
  endDate_greater: "FuzzyDateInt",
  endDate_lesser: "FuzzyDateInt",
  endDate_like: "String",
  format_in: "[MediaFormat]",
  format_not: "MediaFormat",
  format_not_in: "[MediaFormat]",
  status_in: "[MediaStatus]",
  status_not: "MediaStatus",
  status_not_in: "[MediaStatus]",
  episodes_greater: "Int",
  episodes_lesser: "Int",
  duration_greater: "Int",
  duration_lesser: "Int",
  chapters_greater: "Int",
  chapters_lesser: "Int",
  volumes_greater: "Int",
  volumes_lesser: "Int",
  genre_in: "[String]",
  genre_not_in: "[String]",
  tag_in: "[String]",
  tag_not_in: "[String]",
  tagCategory_in: "[String]",
  tagCategory_not_in: "[String]",
  licensedBy_in: "[String]",
  averageScore_not: "Int",
  averageScore_greater: "Int",
  averageScore_lesser: "Int",
  popularity_not: "Int",
  popularity_greater: "Int",
  popularity_lesser: "Int",
  source_in: "[MediaSource]",
  sort: "[MediaSort]",
};

/** GraphQL types of the filters accepted by Page.activities */
const ACTIVITY_FILTER_TYPES: Record<keyof ActivityFilter, string> = {
  id: "Int",
  userId: "Int",
  messengerId: "Int",
  mediaId: "Int",
  type: "ActivityType",
  isFollowing: "Boolean",
  hasReplies: "Boolean",
  hasRepliesOrTypeText: "Boolean",
  createdAt: "Int",
  id_not: "Int",
  id_in: "[Int]",
  id_not_in: "[Int]",
  userId_not: "Int",
  userId_in: "[Int]",
  userId_not_in: "[Int]",
  messengerId_not: "Int",
  messengerId_in: "[Int]",
  messengerId_not_in: "[Int]",
  mediaId_not: "Int",
  mediaId_in: "[Int]",
  mediaId_not_in: "[Int]",
  type_not: "ActivityType",
  type_in: "[ActivityType]",
  type_not_in: "[ActivityType]",
  createdAt_greater: "Int",
  createdAt_lesser: "Int",
  sort: "[ActivitySort]",
};

/** Declare and pass a variable for each used filter, so that values are encoded correctly. */
function buildArguments(
  types: Record<string, string>,
  filter: Record<string, unknown>,
) {
  const keys = Object.keys(filter).filter((key) => filter[key] !== undefined);
  return {
    declarations: keys.map((key) => `, $${key}: ${types[key]}`).join(""),
    arguments: keys.map((key) => `, ${key}: $${key}`).join(""),
    variables: Object.fromEntries(keys.map((key) => [key, filter[key]])),
  };
}

/** Convert a date to a FuzzyDateInt (YYYYMMDD, with 0 for unknown parts). */
function toFuzzyDateInt(date: MediaFilter["startDate"]): number | undefined {
  return (
    date && (date.year ?? 0) * 10000 + (date.month ?? 0) * 100 + (date.day ?? 0)
  );
}

const PAGE_INFO = `pageInfo { total currentPage lastPage hasNextPage perPage }`;

export function buildMediaSearch(
  type: "ANIME" | "MANGA",
  term: string | undefined,
  filter: MediaFilter = {},
  page: number,
  perPage: number,
) {
  const args = buildArguments(MEDIA_FILTER_TYPES, {
    ...filter,
    search: term || filter.search,
    startDate: toFuzzyDateInt(filter.startDate),
    endDate: toFuzzyDateInt(filter.endDate),
  });
  return {
    query: `query ($page: Int, $perPage: Int, $type: MediaType${args.declarations}) {
      Page(page: $page, perPage: $perPage) {
        ${PAGE_INFO}
        media(type: $type${args.arguments}) {
          id title { romaji english native userPreferred }
        }
      }
    }`,
    variables: { ...args.variables, type, page, perPage },
  };
}

export function buildActivitySearch(
  activityID: number | undefined,
  filter: ActivityFilter = {},
  page: number,
  perPage: number,
) {
  const args = buildArguments(ACTIVITY_FILTER_TYPES, {
    ...filter,
    id: activityID ?? filter.id,
    // AniList returns the oldest activities first by default
    sort: filter.sort ?? ["ID_DESC"],
  });
  return {
    query: `query ($page: Int, $perPage: Int${args.declarations}) {
      Page(page: $page, perPage: $perPage) {
        activities(${args.arguments.slice(2)}) {
          ... on ListActivity { id type createdAt likeCount }
          ... on TextActivity { id type createdAt likeCount }
          ... on MessageActivity { id type createdAt likeCount }
        }
      }
    }`,
    variables: { ...args.variables, page, perPage },
  };
}
