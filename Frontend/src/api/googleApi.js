import axiosInstance from "./axiosInstance";

export const fetchGoogleOAuthStatus = () =>
  axiosInstance.get("/google/oauth/status").then((res) => res.data);

export const startGoogleOAuth = (returnTo) =>
  axiosInstance
    .get("/google/oauth/start", { params: returnTo ? { returnTo } : {} })
    .then((res) => res.data);

export const exchangeGoogleOAuthCode = (payload) =>
  axiosInstance.post("/google/oauth/exchange", payload).then((res) => res.data);

export const disconnectGoogleOAuth = () =>
  axiosInstance.post("/google/oauth/disconnect").then((res) => res.data);

export const createBatchMeet = (batchId) =>
  axiosInstance.post(`/google/meet/batches/${batchId}`).then((res) => res.data);
