import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser } from '../../api/userApi';
import { showError, showSuccess } from '../../utils/toast';
import { getErrorMessage } from '../../utils/apiError';
import AuthLayout from '../AuthLayout';
import PersonalDetails from './PersonalDetails';
import Role from './Role';
import EducationEmployment from './EducationEmployment';

const STEPS = ['About you', 'Role', 'Education and work'];

const StudentSignup = () => {
    const navigate = useNavigate();
    const [activeStep, setActiveStep] = useState(1);

    // State to store data from all steps
    const [formData, setFormData] = useState({
        personalDetails: {},
        role: '',
        educationEmployment: {}
    });

    const handleNextStep = (stepData) => {
        // Save the current step's data
        if (activeStep === 1) {
            setFormData(prev => ({ ...prev, personalDetails: stepData }));
        } else if (activeStep === 2) {
            setFormData(prev => ({ ...prev, role: stepData }));
        }

        if (activeStep < 3) {
            setActiveStep(activeStep + 1);
        }
    };

    const handlePreviousStep = () => {
        if (activeStep > 1) {
            setActiveStep(activeStep - 1);
        } else {
            navigate('/login');
        }
    };

    const handleFinalSubmit = async (educationData) => {
        const personal = { ...(formData.personalDetails || {}) };
        delete personal.confirmPassword;

        const completeData = {
            ...personal,
            role: formData.role,
            ...educationData,
        };

        try {
            await registerUser(completeData);

            showSuccess('Account request sent. You can log in once an admin approves it.');
            navigate('/login');
        } catch (error) {
            showError(getErrorMessage(error, "Couldn't send your registration. Try again."));
        }
    };

    const renderCurrentStep = () => {
        switch (activeStep) {
            case 1:
                return (
                    <PersonalDetails
                        initialValues={formData.personalDetails}
                        onNext={handleNextStep}
                        onCancel={handlePreviousStep}
                    />
                );
            case 2:
                return (
                    <Role
                        initialRole={formData.role}
                        onNext={handleNextStep}
                        onCancel={handlePreviousStep}
                    />
                );
            case 3:
                return (
                    <EducationEmployment
                        initialValues={formData.educationEmployment}
                        onCancel={handlePreviousStep}
                        onSubmit={(data) => {
                            setFormData((prev) => ({ ...prev, educationEmployment: data }));
                            handleFinalSubmit(data);
                        }}
                    />
                );
            default:
                return (
                    <PersonalDetails
                        initialValues={formData.personalDetails}
                        onNext={handleNextStep}
                        onCancel={handlePreviousStep}
                    />
                );
        }
    };

    return (
        <AuthLayout
            wide
            title="Create your account"
            subtitle="An admin approves new accounts before the first log in."
        >
            <ol className="auth-steps" aria-label="Steps">
                {STEPS.map((step, index) => (
                    <li
                        key={step}
                        className={index < activeStep ? 'is-on' : ''}
                        aria-current={index + 1 === activeStep ? 'step' : undefined}
                    >
                        {step}
                    </li>
                ))}
            </ol>
            {renderCurrentStep()}
            <p className="auth-foot">
                Already have an account?{' '}
                <Link to="/login" className="pz-link">Log in</Link>
            </p>
        </AuthLayout>
    );
};

export default StudentSignup;
