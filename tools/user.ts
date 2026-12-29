import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type AniList from "@yuna0x0/anilist-node";
import type { ConfigSchema } from "../utils/schemas.js";
import { requireAuth } from "../utils/auth.js";
import { UserOptionsInputSchema } from "../utils/schemas.js";
import { anilistRequest } from "../utils/anilistRequest.js";

const LIST_OPTIONS_FIELDS = `sectionOrder splitCompletedSectionByFormat customLists
  advancedScoring advancedScoringEnabled`;

const UPDATE_USER_MUTATION = `mutation (
  $about: String, $titleLanguage: UserTitleLanguage, $displayAdultContent: Boolean,
  $airingNotifications: Boolean, $scoreFormat: ScoreFormat, $rowOrder: String,
  $profileColor: String, $notificationOptions: [NotificationOptionInput],
  $timezone: String, $activityMergeTime: Int, $staffNameLanguage: UserStaffNameLanguage,
  $animeListOptions: MediaListOptionsInput, $mangaListOptions: MediaListOptionsInput
) {
  UpdateUser(
    about: $about, titleLanguage: $titleLanguage, displayAdultContent: $displayAdultContent,
    airingNotifications: $airingNotifications, scoreFormat: $scoreFormat, rowOrder: $rowOrder,
    profileColor: $profileColor, notificationOptions: $notificationOptions,
    timezone: $timezone, activityMergeTime: $activityMergeTime,
    staffNameLanguage: $staffNameLanguage,
    animeListOptions: $animeListOptions, mangaListOptions: $mangaListOptions
  ) {
    id name about
    options {
      titleLanguage displayAdultContent airingNotifications profileColor timezone
      activityMergeTime staffNameLanguage notificationOptions { type enabled }
    }
    mediaListOptions {
      scoreFormat rowOrder
      animeList { ${LIST_OPTIONS_FIELDS} }
      mangaList { ${LIST_OPTIONS_FIELDS} }
    }
  }
}`;

export function registerUserTools(
  server: McpServer,
  anilist: AniList,
  config: z.infer<typeof ConfigSchema>,
) {
  // anilist.user.all()
  server.tool(
    "get_full_user_info",
    "Get a user's complete profile and stats information",
    {
      user: z.union([z.number(), z.string()]).describe("Username or user ID"),
    },
    {
      title: "Get Full User Info",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const userInfo = await anilist.user.all(user);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(userInfo, null, 2),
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

  // ToggleFollow
  server.tool(
    "follow_user",
    "[Requires Login] Follow or unfollow a user by their ID",
    {
      userID: z
        .number()
        .describe("The user ID of the account to follow/unfollow"),
    },
    {
      title: "Follow/Unfollow User",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    async ({ userID }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const { ToggleFollow: result } = await anilistRequest<{
          ToggleFollow: { isFollowing: boolean; isFollowRequested: boolean };
        }>(
          `mutation ($userID: Int) {
            ToggleFollow(userId: $userID) { isFollowing isFollowRequested }
          }`,
          { userID },
          config.anilistToken,
        );
        return {
          content: [
            {
              type: "text",
              text: result.isFollowing
                ? `Successfully followed user with ID ${userID}.`
                : result.isFollowRequested
                  ? `Requested to follow user with ID ${userID}.`
                  : `User with ID ${userID} was unfollowed.`,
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

  // anilist.user.getAuthorized()
  server.tool(
    "get_authorized_user",
    "[Requires Login] Get profile information of the currently authorized user",
    {},
    {
      title: "Get Authorized User",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async () => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const profile = await anilist.user.getAuthorized();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(profile, null, 2),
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

  // anilist.user.getRecentActivity()
  server.tool(
    "get_user_recent_activity",
    "Get recent activity from a user",
    {
      user: z
        .number()
        .describe(
          "The user's AniList ID (Number ID only, DO NOT use username, any kind of string or other types except for numbers.)",
        ),
    },
    {
      title: "Get User Recent Activity",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const activities = await anilist.user.getRecentActivity(user);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(activities, null, 2),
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

  // anilist.user.profile()
  server.tool(
    "get_user_profile",
    "Get a user's AniList profile",
    {
      user: z.union([z.number(), z.string()]).describe("Username or user ID"),
    },
    {
      title: "Get User Profile",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const profile = await anilist.user.profile(user);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(profile, null, 2),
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

  // anilist.user.stats()
  server.tool(
    "get_user_stats",
    "Get a user's AniList statistics",
    {
      user: z.union([z.number(), z.string()]).describe("Username or user ID"),
    },
    {
      title: "Get User Stats",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user }) => {
      try {
        const stats = await anilist.user.stats(user);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(stats, null, 2),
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

  // UpdateUser
  server.tool(
    "update_user",
    "[Requires Login] Update user settings",
    {
      options: UserOptionsInputSchema.describe(
        "User options to update. Only include the ones to change.",
      ),
    },
    {
      title: "Update User Settings",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    async ({ options }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        if (Object.keys(options).length === 0) {
          throw new Error("No options were provided to update.");
        }

        const { UpdateUser: updatedOptions } = await anilistRequest<{
          UpdateUser: unknown;
        }>(UPDATE_USER_MUTATION, options, config.anilistToken);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(updatedOptions, null, 2),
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
