import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AuthLayout from "../AuthLayout";
import PasswordField from "../PasswordField";
import { resetPassword } from "../../api/authApi";
import { showError, showSuccess } from "../../utils/toast";

const ResetPassword = () => {
    const { token } = useParams();
    const navigate = useNavigate();

    // Reset Password State
    const [resetData, setResetData] = useState({
        newPassword: "",
        confirmPassword: "",
    });

    const [loading, setLoading] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});

    const handleResetSubmit = async (e) => {
        e.preventDefault();

        const next = {};
        if (!resetData.newPassword) {
            next.newPassword = "Choose a password.";
        } else if (resetData.newPassword.length < 8) {
            next.newPassword = "Use at least 8 characters.";
        }
        if (!resetData.confirmPassword) {
            next.confirmPassword = "Type the password again.";
        } else if (resetData.newPassword !== resetData.confirmPassword) {
            next.confirmPassword = "The two passwords are different.";
        }
        setFieldErrors(next);
        if (Object.keys(next).length > 0) return;

        setLoading(true);
        try {
            const res = await resetPassword({ password: resetData.newPassword }, token);
            showSuccess(res.msg || "Password changed. Log in with the new one.");
            navigate("/");
        } catch (err) {
            showError(err.message || "Couldn't change the password. Ask for a new link and try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleResetDataChange = (field, value) => {
        setResetData((prev) => ({ ...prev, [field]: value }));
        if (fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        }
    };

    return (
        <AuthLayout title="Set a new password" subtitle="Use at least 8 characters.">
            <form onSubmit={handleResetSubmit} className="auth-form" noValidate>
                <PasswordField
                    id="newPassword"
                    label="New password"
                    autoComplete="new-password"
                    value={resetData.newPassword}
                    onChange={(e) => handleResetDataChange("newPassword", e.target.value)}
                    error={fieldErrors.newPassword}
                />
                <PasswordField
                    id="confirmPassword"
                    label="Type it again"
                    autoComplete="new-password"
                    value={resetData.confirmPassword}
                    onChange={(e) => handleResetDataChange("confirmPassword", e.target.value)}
                    error={fieldErrors.confirmPassword}
                />
                <button className="pz-btn is-primary" type="submit" disabled={loading}>
                    {loading ? "Saving…" : "Save new password"}
                </button>
            </form>
        </AuthLayout>
    );
};

export default ResetPassword;
