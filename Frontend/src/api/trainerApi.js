import axiosInstance from './axiosInstance';

export const fetchTrainerBootstrap = () =>
    axiosInstance.get("/trainer/trainer-summary").then(res => res.data);

export const fetchBatchDetails = batchId =>
    axiosInstance.get(`/trainer/trainer-batch-details/${batchId}`).then(res => res.data);

/** Google Meet Add-on: batch + live session by meeting code / batchId */
export const fetchMeetAddonContext = (params = {}) =>
    axiosInstance
        .get("/trainer/meet-addon/context", { params })
        .then((res) => res.data);

export const toggleSectionCompletion = payload =>
    axiosInstance.post("/trainer/trainer-section-complete", payload).then(res => res.data);

export const updateTopicProgress = payload =>
    axiosInstance.post("/trainer/trainer-topic-progress", payload).then(res => res.data);

export const addTopicVideo = payload =>
    axiosInstance.post("/trainer/topic-video", payload).then(res => res.data);

export const fetchTrainerProfile = () =>
    axiosInstance.get("/trainer/trainer-profile").then(res => res.data);

export const updateTrainerProfile = data =>
    axiosInstance.put("/trainer/trainer-profile", data).then(res => res.data);

export const fetchTrainerCourses = () =>
    axiosInstance.get("/trainer/trainer-courses").then(res => res.data);

export const fetchTrainerStudentRequests = () =>
    axiosInstance.get("/trainer/students").then((res) => res.data);

export const createTrainerStudentRequest = (payload) =>
    axiosInstance.post("/trainer/students", payload).then((res) => res.data);

export const cancelTrainerStudentRequest = (id) =>
    axiosInstance.delete(`/trainer/students/${id}`).then((res) => res.data);

export const fetchTrainerAnnouncements = () =>
    axiosInstance.get("/trainer/announcements").then((res) => res.data);

export const fetchTrainerBatchAnnouncements = (batchId) =>
    axiosInstance.get(`/trainer/batches/${batchId}/announcements`).then((res) => res.data);

export const createTrainerBatchAnnouncement = (batchId, payload) =>
    axiosInstance
        .post(`/trainer/batches/${batchId}/announcements`, payload, { timeout: 120000 })
        .then((res) => res.data);

export const updateTrainerBatchAnnouncement = (id, payload) =>
    axiosInstance.patch(`/trainer/announcements/${id}`, payload).then((res) => res.data);

export const deleteTrainerBatchAnnouncement = (id) =>
    axiosInstance.delete(`/trainer/announcements/${id}`).then((res) => res.data);
