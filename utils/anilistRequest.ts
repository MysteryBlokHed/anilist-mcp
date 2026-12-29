const ANILIST_API_URL = "https://graphql.anilist.co";
const REQUEST_TIMEOUT_MS = 15000;

interface AniListError {
  message: string;
  validation?: Record<string, string[]>;
}

interface AniListResponse<T> {
  data?: T | null;
  errors?: AniListError[];
}

function formatErrors(errors: AniListError[]): string {
  return errors
    .map(({ message, validation }) =>
      validation
        ? `${message} (${Object.entries(validation)
            .map(([field, reasons]) => `${field}: ${reasons.join(" ")}`)
            .join("; ")})`
        : message,
    )
    .join("; ");
}

/**
 * Send a GraphQL request directly to the AniList API.
 * Values must be passed as variables so that they are always encoded correctly.
 * Throws with the reason given by AniList if the request fails.
 */
export async function anilistRequest<T>(
  query: string,
  variables: Record<string, unknown> = {},
  anilistToken?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(ANILIST_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(anilistToken && { Authorization: `Bearer ${anilistToken}` }),
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error: any) {
    throw new Error(
      error.name === "TimeoutError"
        ? `AniList API request timed out after ${REQUEST_TIMEOUT_MS}ms`
        : `Could not reach the AniList API: ${error.message}`,
    );
  }

  const json = (await response
    .json()
    .catch(() => null)) as AniListResponse<T> | null;

  if (!response.ok || json?.errors?.length || !json?.data) {
    const reason = json?.errors?.length
      ? formatErrors(json.errors)
      : response.statusText || "Unexpected response";
    const retryAfter = response.headers.get("Retry-After");
    throw new Error(
      `AniList API returned ${response.status}: ${reason}${
        retryAfter ? ` Retry after ${retryAfter} seconds.` : ""
      }`,
    );
  }

  return json.data;
}
