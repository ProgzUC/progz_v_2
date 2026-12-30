import React from 'react';
import './UserEnrollment.css';

const Sidebar = ({ currentStep, subtitle }) => {
    const steps = [
        { id: 1, label: 'Personal details' },
        { id: 2, label: 'Role' },
        { id: 3, label: 'Education and work' }
    ];

    return (
        <div className="sidebar">
            <div className="sidebar-header">
                <h1>{subtitle === "Add Student" ? "Add student" : "Add instructor"}</h1>
            </div>

            <div className="steps-container">
                {steps.map((step) => (
                    <div key={step.id} className={`step-item ${currentStep === step.id ? 'active' : ''} ${currentStep > step.id ? 'completed' : ''}`}>
                        <div className="step-indicator">
                            {currentStep > step.id ? (
                                <i className="bi bi-check-lg" aria-hidden="true" />
                            ) : (
                                <span className="step-number">{step.id}</span>
                            )}
                        </div>
                        <span className="step-label">{step.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Sidebar;
