import React from 'react';

import './UserEnrollment.css';

const getRoleConfig = (subtitle) => {
    if (subtitle === "Add Student") {
        return [{ id: 'student', label: 'Student', value: 'student' }];
    }
    return [{ id: 'trainer', label: 'Instructor', value: 'trainer' }];
};

const Role = ({ formData, setFormData, onNext, onBack, subtitle }) => {
    const roleConfig = getRoleConfig(subtitle);

    return (
        <div className="role-container">
            <h2 className="section-title">Role</h2>
            <div className="role-selection">
                {roleConfig.map((role) => (
                    <label key={role.id} className="role-option">
                        <input
                            type="radio"
                            name="role"
                            value={role.value}
                            checked={formData.role === role.value}
                            onChange={() => setFormData(prev => ({ ...prev, role: role.value }))}
                            className="role-radio"
                        />
                        <span className="role-custom-radio"></span>
                        <span className="role-label">{role.label}</span>
                    </label>
                ))}
            </div>

            <div className="form-actions">
                <button type="button" className="pz-btn" onClick={onBack}>Back</button>
                <button type="button" className="pz-btn is-primary" onClick={onNext}>Next</button>
            </div>
        </div>
    );
};

export default Role;
