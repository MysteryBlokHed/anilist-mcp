import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type AniList from "@yuna0x0/anilist-node";
import type { ConfigSchema, MediaTypeSchema } from "../utils/schemas.js";
import { requireAuth } from "../utils/auth.js";
import { UpdateEntryOptionsSchema } from "../utils/schemas.js";
import { anilistRequest } from "../utils/anilistRequest.js";

const SAVE_ENTRY_MUTATION = `mutation (
  $id: Int, $mediaId: Int, $status: MediaListStatus, $score: Float, $scoreRaw: Int,
  $progress: Int, $progressVolumes: Int, $repeat: Int, $priority: Int, $private: Boolean,
  $notes: String, $hiddenFromStatusLists: Boolean, $customLists: [String],
  $advancedScores: [Float], $startedAt: FuzzyDateInput, $completedAt: FuzzyDateInput
) {
  SaveMediaListEntry(
    id: $id, mediaId: $mediaId, status: $status, score: $score, scoreRaw: $scoreRaw,
    progress: $progress, progressVolumes: $progressVolumes, repeat: $repeat,
    priority: $priority, private: $private, notes: $notes,
    hiddenFromStatusLists: $hiddenFromStatusLists, customLists: $customLists,
    advancedScores: $advancedScores, startedAt: $startedAt, completedAt: $completedAt
  ) {
    id mediaId status score progress progressVolumes repeat priority private notes
    hiddenFromStatusLists customLists advancedScores
    startedAt { year month day } completedAt { year month day }
  }
}`;

const USER_LIST_FIELDS = `lists {
  name isCustomList isSplitCompletedList status
  entries {
    id
    media {
      id idMal title { romaji english native userPreferred }
      episodes duration chapters volumes description format
      startDate { year month day } endDate { year month day }
      genres synonyms tags { name isMediaSpoiler } isFavourite isAdult siteUrl
    }
    status score progress progressVolumes repeat priority private notes
    hiddenFromStatusLists customLists advancedScores
    startedAt { year month day } completedAt { year month day } updatedAt createdAt
  }
}`;

interface FuzzyDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

interface UserListEntry {
  startedAt: FuzzyDate;
  completedAt: FuzzyDate;
  updatedAt: number;
  createdAt: number;
}

interface UserList {
  entries: UserListEntry[];
}

/** Get a user's lists, keeping dates as entered instead of applying a time zone. */
async function getUserLists(
  user: number | string,
  type: z.infer<typeof MediaTypeSchema>,
  anilistToken?: string,
) {
  const [variable, argument] =
    typeof user === "number"
      ? ["$user: Int", "userId"]
      : ["$user: String", "userName"];
  const data = await anilistRequest<{
    MediaListCollection: { lists: UserList[] };
  }>(
    `query (${variable}, $type: MediaType) {
      MediaListCollection(${argument}: $user, type: $type) { ${USER_LIST_FIELDS} }
    }`,
    { user, type },
    anilistToken,
  );

  const fuzzyDate = (date: FuzzyDate) =>
    date.year || date.month || date.day ? date : null;
  const timestamp = (seconds: number) =>
    seconds ? new Date(seconds * 1000).toISOString() : null;

  return data.MediaListCollection.lists.map((list) => ({
    ...list,
    entries: list.entries.map(
      ({ startedAt, completedAt, updatedAt, createdAt, ...entry }) => ({
        ...entry,
        dates: {
          startedAt: fuzzyDate(startedAt),
          completedAt: fuzzyDate(completedAt),
          updatedAt: timestamp(updatedAt),
          createdAt: timestamp(createdAt),
        },
      }),
    ),
  }));
}

/** Create or update a list entry, leaving any omitted option untouched. */
async function saveListEntry(
  target: { id: number } | { mediaId: number },
  options: z.infer<typeof UpdateEntryOptionsSchema>,
  anilistToken?: string,
) {
  const data = await anilistRequest<{ SaveMediaListEntry: unknown }>(
    SAVE_ENTRY_MUTATION,
    { ...options, ...target },
    anilistToken,
  );
  return data.SaveMediaListEntry;
}

export function registerListsTools(
  server: McpServer,
  anilist: AniList,
  config: z.infer<typeof ConfigSchema>,
) {
  // SaveMediaListEntry (by media ID)
  server.tool(
    "add_list_entry",
    "[Requires Login] Add an entry to the authorized user's list",
    {
      id: z.number().describe("The AniList ID of the anime or manga to add"),
      options: UpdateEntryOptionsSchema,
    },
    {
      title: "Add List Entry",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    async ({ id, options }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const result = await saveListEntry(
          { mediaId: id },
          options,
          config.anilistToken,
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  // MediaListCollection (ANIME)
  server.tool(
    "get_user_anime_list",
    "Get a user's anime list",
    {
      user: z.union([z.number(), z.string()]).describe("Username or user ID"),
    },
    {
      title: "Get User Anime List",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const list = await getUserLists(user, "ANIME", config.anilistToken);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(list, null, 2),
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  // MediaListCollection (MANGA)
  server.tool(
    "get_user_manga_list",
    "Get a user's manga list",
    {
      user: z.union([z.number(), z.string()]).describe("Username or user ID"),
    },
    {
      title: "Get User Manga List",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const list = await getUserLists(user, "MANGA", config.anilistToken);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(list, null, 2),
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  // DeleteMediaListEntry
  server.tool(
    "remove_list_entry",
    "[Requires Login] Remove an entry from the authorized user's list",
    {
      id: z
        .number()
        .describe("The ID of the list entry to remove (NOT the media ID)"),
    },
    {
      title: "Remove List Entry",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    async ({ id }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const { DeleteMediaListEntry: result } = await anilistRequest<{
          DeleteMediaListEntry: { deleted: boolean };
        }>(
          `mutation ($id: Int) { DeleteMediaListEntry(id: $id) { deleted } }`,
          { id },
          config.anilistToken,
        );
        return {
          content: [
            {
              type: "text",
              text: result.deleted
                ? `Successfully removed list entry with ID ${id}.`
                : `Failed to remove list entry with ID ${id}.`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  // SaveMediaListEntry (by list entry ID)
  server.tool(
    "update_list_entry",
    "[Requires Login] Update an entry on the authorized user's list",
    {
      id: z
        .number()
        .describe(
          "The ID of the list entry to edit (NOT the media ID, use add_list_entry to save by media ID)",
        ),
      options: UpdateEntryOptionsSchema,
    },
    {
      title: "Update List Entry",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    async ({ id, options }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const result = await saveListEntry(
          { id },
          options,
          config.anilistToken,
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );
}
