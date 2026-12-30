const NO_ANSWER = /^(network error|timeout of \d+ms exceeded|failed to fetch)$/i;
const BARE_STATUS = /^request failed with status code \d+$/i;

/** Text written for developers, which people should not see. */
export const plainMessage = (text) => {
  if (NO_ANSWER.test(text)) return "Couldn't reach the server. Check your connection and try again.";
  if (BARE_STATUS.test(text)) return "The server couldn't do that. Try again in a moment.";
  return text;
};

/**
 * Normalize API / Axios / thrown errors into a user-facing message.
 */
export const getErrorMessage = (err, fallback = "Something went wrong. Try again.") => {
  if (!err) return fallback;
  if (typeof err === "string") return plainMessage(err);

  const fromServer = err.response?.data?.msg || err.response?.data?.message;
  if (fromServer) return fromServer;
  if (!err.message || BARE_STATUS.test(err.message)) return fallback;
  return plainMessage(err.message);
};
