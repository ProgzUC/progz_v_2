import React, { useState } from 'react';

const ROLES = [
    { id: 'student', label: 'Student', hint: 'I want to learn a course' },
    { id: 'trainer', label: 'Trainer', hint: 'I teach classes' },
];

const Role = ({ onNext, onCancel, initialRole = null }) => {
    const [selectedRole, setSelectedRole] = useState(initialRole);
    const [error, setError] = useState('');

    const handleNext = (e) => {
        e.preventDefault();
        if (!selectedRole) {
            setError('Choose one to continue.');
            return;
        }
        onNext(selectedRole);
    };

    return (
        <form className="auth-form" onSubmit={handleNext}>
            <fieldset className="auth-roles">
                <legend>I am a</legend>
                {ROLES.map((role) => (
                    <label key={role.id} className="auth-role">
                        <input
                            type="radio"
                            name="role"
                            value={role.id}
                            checked={selectedRole === role.id}
                            onChange={() => {
                                setSelectedRole(role.id);
                                setError('');
                            }}
                        />
                        <b>{role.label}</b>
                        <small>{role.hint}</small>
                    </label>
                ))}
            </fieldset>
            {error && <span className="pz-field-error" role="alert">{error}</span>}
            <div className="auth-actions">
                <button type="button" className="pz-btn" onClick={onCancel}>Back</button>
                <button type="submit" className="pz-btn is-primary">Next</button>
            </div>
        </form>
    );
};

export default Role;
