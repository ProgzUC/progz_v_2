import axios from "axios";

export async function googleApiRequest(accessToken, method, url, { params, data } = {}) {
  try {
    const res = await axios({
      method,
      url,
      params,
      data,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });
    return res.data;
  } catch (error) {
    const status = error.response?.status;
    const body = error.response?.data;
    const message =
      body?.error?.message ||
      body?.message ||
      error.message ||
      "Google API request failed";
    const err = new Error(message);
    err.code = "GOOGLE_API_ERROR";
    err.status = status;
    err.details = body;
    throw err;
  }
}
