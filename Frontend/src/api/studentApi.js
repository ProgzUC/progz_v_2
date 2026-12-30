import axiosInstance from './axiosInstance';

// Profile endpoints
export const fetchStudentProfile = () =>
    axiosInstance.get("/student/profile").then(res => res.data);

export const updateStudentProfile = (data) =>
    axiosInstance.put("/student/profile", data).then(res => res.data);

export const changeStudentPassword = (payload) =>
    axiosInstance.post("/student/change-password", payload).then(res => res.data);

// Course endpoints
export const fetchStudentCourses = () =>
    axiosInstance
        .get("/student/my-courses", {
            params: { _t: Date.now() },
            headers: {
                "Cache-Control": "no-cache",
                Pragma: "no-cache",
            },
        })
        .then((res) => res.data);

export const fetchStudentBatches = () =>
    axiosInstance.get("/student/my-batches").then((res) => res.data);

export const fetchStudentCatalog = () =>
    axiosInstance.get("/student/catalog").then(res => res.data);

export const fetchStudentCatalogCourse = (courseId) =>
    axiosInstance.get(`/student/catalog/${courseId}`).then(res => res.data);

export const fetchCourseProgress = (courseId) =>
    axiosInstance.get(`/student/course/${courseId}/progress`).then(res => res.data);

export const fetchCourseClassDays = (courseId) =>
    axiosInstance.get(`/student/course/${courseId}/class-days`).then((res) => res.data);

export const fetchStudentAnnouncements = () =>
    axiosInstance.get("/student/announcements").then((res) => res.data);
