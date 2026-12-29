import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type AniList from "@yuna0x0/anilist-node";
import type { ConfigSchema } from "../utils/schemas.js";
import { requireAuth } from "../utils/auth.js";
import { anilistRequest } from "../utils/anilistRequest.js";

const ACTIVITY_FIELDS = `id type createdAt replies { id text likeCount }
  isLocked isSubscribed isLiked likes { id name }`;

export function registerActivityTools(
  server: McpServer,
  anilist: AniList,
  config: z.infer<typeof ConfigSchema>,
) {
  // DeleteActivity
  server.tool(
    "delete_activity",
    "[Requires Login] Delete the current authorized user's activity post",
    {
      id: z.number().describe("The AniList activity ID to delete"),
    },
    {
      title: "Delete an AniList Activity",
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

        const { DeleteActivity: result } = await anilistRequest<{
          DeleteActivity: { deleted: boolean };
        }>(
          `mutation ($id: Int) { DeleteActivity(id: $id) { deleted } }`,
          { id },
          config.anilistToken,
        );
        return {
          content: [
            {
              type: "text",
              text: result.deleted
                ? `Successfully deleted activity with ID ${id}.`
                : `Failed to delete activity with ID ${id}.`,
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

  // anilist.activity.get()
  server.tool(
    "get_activity",
    "Get a specific AniList activity by its ID",
    {
      activityID: z.number().describe("The AniList activity ID"),
    },
    {
      title: "Get an AniList Activity",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ activityID }) => {
      try {
        const activity = await anilist.activity.get(activityID);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(activity, null, 2),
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

  // anilist.activity.getUserActivity()
  server.tool(
    "get_user_activity",
    "Fetch activities from a user",
    {
      user: z.number().describe("The user's AniList ID"),
      page: z
        .number()
        .optional()
        .default(1)
        .describe("The page number to display"),
      perPage: z
        .number()
        .optional()
        .default(25)
        .describe("How many entries to display on one page (max 25)"),
    },
    {
      title: "Get a User's AniList Activities",
      readOnlyHint: true,
      openWorldHint: true,
    },
    async ({ user, page, perPage }) => {
      try {
        const activities = await anilist.activity.getUserActivity(
          user,
          page,
          perPage,
        );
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

  // SaveMessageActivity
  server.tool(
    "post_message_activity",
    "[Requires Login] Post a new message activity or update an existing one",
    {
      text: z.string().describe("The activity message text"),
      recipientId: z
        .number()
        .describe("The target user to send the message to"),
      isPrivate: z
        .boolean()
        .optional()
        .default(false)
        .describe("Set to true if it is a private message"),
      id: z
        .number()
        .nullable()
        .optional()
        .describe(
          "AniList Activity ID to update (leave it as undefined to create new)",
        ),
    },
    {
      title: "Post or Update an AniList Message Activity",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    async ({ text, recipientId, isPrivate, id }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const { SaveMessageActivity: result } = await anilistRequest<{
          SaveMessageActivity: unknown;
        }>(
          `mutation ($id: Int, $message: String, $recipientId: Int, $private: Boolean) {
            SaveMessageActivity(id: $id, message: $message, recipientId: $recipientId, private: $private) {
              ${ACTIVITY_FIELDS} message isPrivate
              recipient { id name } user: messenger { id name }
            }
          }`,
          {
            id: id ?? undefined,
            message: text,
            recipientId,
            private: isPrivate,
          },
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

  // SaveTextActivity
  server.tool(
    "post_text_activity",
    "[Requires Login] Post a new text activity or update an existing one",
    {
      text: z.string().describe("The content of the activity"),
      id: z
        .number()
        .nullable()
        .optional()
        .describe(
          "AniList Activity ID to update (leave it as undefined to create new)",
        ),
    },
    {
      title: "Post or Update an AniList Text Activity",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    async ({ text, id }) => {
      try {
        const auth = requireAuth(config.anilistToken);
        if (!auth.isAuthorized) {
          return auth.errorResponse;
        }

        const { SaveTextActivity: result } = await anilistRequest<{
          SaveTextActivity: unknown;
        }>(
          `mutation ($id: Int, $text: String) {
            SaveTextActivity(id: $id, text: $text) {
              ${ACTIVITY_FIELDS} text user { id name }
            }
          }`,
          { id: id ?? undefined, text },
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
