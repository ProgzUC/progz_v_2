import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    startClass,
    joinClass,
    markAttendance,
    updateSessionTopic,
    endClass,
    getClassSessions,
    getBatchAttendanceReport,
    getTrainerDailyReport,
    getStudentDailyReport,
} from "../api/classSessionApi";

/**
 * Start a new class session
 */
export const useStartClass = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (batchId) => startClass(batchId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classSessions"] });
        },
    });
};

/**
 * Join class — starts/fetches session + Google Meet link; marks student attendance
 */
export const useJoinClass = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload) => {
            if (payload && typeof payload === "object" && payload.batchId) {
                return joinClass(payload.batchId, payload.currentTopic);
            }
            return joinClass(payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classSessions"] });
            queryClient.invalidateQueries({ queryKey: ["studentAttendance"] });
        },
    });
};

export const useUpdateSessionTopic = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ sessionId, currentTopic }) =>
            updateSessionTopic(sessionId, currentTopic),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: ["classSessions"] });
            if (variables?.sessionId) {
                queryClient.invalidateQueries({
                    queryKey: ["classSession", variables.sessionId],
                });
            }
        },
    });
};

/**
 * Mark attendance for students
 */
export const useMarkAttendance = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ sessionId, attendance }) => markAttendance(sessionId, attendance),
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ["classSessions"] });
            queryClient.invalidateQueries({ queryKey: ["classSession", variables.sessionId] });
        },
    });
};

/**
 * End a class session
 */
export const useEndClass = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ sessionId, notes }) => endClass(sessionId, notes),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classSessions"] });
            queryClient.invalidateQueries({ queryKey: ["trainerBootstrap"] });
            queryClient.invalidateQueries({ queryKey: ["trainerBatches"] });
            queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
            queryClient.invalidateQueries({ queryKey: ["studentBatches"] });
        },
    });
};

/**
 * Get class sessions for a batch
 */
export const useClassSessions = (batchId, filters = {}, options = {}) => {
    return useQuery({
        queryKey: ["classSessions", batchId, filters],
        queryFn: () => getClassSessions(batchId, filters),
        enabled: !!batchId,
        ...options,
    });
};

/**
 * Get batch attendance report
 */
export const useBatchAttendanceReport = (batchId) => {
    return useQuery({
        queryKey: ["batchAttendanceReport", batchId],
        queryFn: () => getBatchAttendanceReport(batchId),
        enabled: !!batchId,
    });
};

export const useTrainerDailyReport = (date) => {
    return useQuery({
        queryKey: ["trainerDailyReport", date || "today"],
        queryFn: () => getTrainerDailyReport(date),
        refetchOnWindowFocus: false,
    });
};

export const useStudentDailyReport = (date) => {
    return useQuery({
        queryKey: ["studentDailyReport", date || "today"],
        queryFn: () => getStudentDailyReport(date),
        refetchOnWindowFocus: false,
    });
};
