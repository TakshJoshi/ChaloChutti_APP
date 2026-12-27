type TokenOptions = { name?: string; roles?: string[]; expiresInMs?: number };

/** Token response as the backend sends it, with a decodable access token. */
export function tokens({ name = "a", roles = [], expiresInMs = 3_600_000 }: TokenOptions = {}) {
  return {
    accessToken: `h.${btoa(JSON.stringify({ name, roles }))}.s`,
    refreshToken: `refresh-${name}`,
    // The backend sends nanoseconds.
    accessTokenExpiry: new Date(Date.now() + expiresInMs).toISOString().replace("Z", "123456Z"),
    refreshTokenExpiry: new Date(Date.now() + 86_400_000).toISOString(),
  };
}

export function jsonResponse(body: unknown, status = 200) {
  return { ok: status < 400, status, text: async () => JSON.stringify(body) };
}
