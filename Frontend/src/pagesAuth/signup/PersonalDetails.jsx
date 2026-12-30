import React, { useState } from 'react';
import PasswordField from '../PasswordField';
import TextField from '../TextField';

const REQUIRED = {
    name: 'Enter your name.',
    email: 'Enter your email.',
    password: 'Choose a password.',
    confirmPassword: 'Type the password again.',
    phone: 'Enter your phone number.',
    dob: 'Choose your date of birth.',
    address: 'Enter your address.',
};

const PersonalDetails = ({ onNext, onCancel, initialValues = {} }) => {

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        phone: '',
        altPhone: '',
        dob: '',
        address: '',
        ...initialValues,
    });

    const [errors, setErrors] = useState({});

    const formFields = [
        { id: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
        { id: 'email', label: 'Email', type: 'email', placeholder: 'name@example.com', autoComplete: 'email' },
        { id: 'password', label: 'Password', type: 'password', placeholder: 'At least 8 characters', autoComplete: 'new-password' },
        { id: 'confirmPassword', label: 'Type the password again', type: 'password', autoComplete: 'new-password' },
        { id: 'phone', label: 'Phone', type: 'tel', placeholder: '10-digit number', autoComplete: 'tel-national' },
        { id: 'altPhone', label: 'Another phone (optional)', type: 'tel', placeholder: '10-digit number' },
        { id: 'dob', label: 'Date of birth', type: 'date', autoComplete: 'bday' },
        { id: 'address', label: 'Address', type: 'textarea', autoComplete: 'street-address' },
    ];

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const validateForm = () => {
        const newErrors = {};
        let isValid = true;

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^\d{10}$/;

        formFields.forEach(field => {
            const value = formData[field.id]?.trim();
            if (!value) {
                // altPhone is NOT mandatory
                if (field.id !== 'altPhone') {
                    newErrors[field.id] = REQUIRED[field.id];
                    isValid = false;
                }
            } else {
                if (field.id === 'email' && !emailRegex.test(value)) {
                    newErrors[field.id] = "Add the full email, like name@example.com.";
                    isValid = false;
                }

                if (field.id === 'password' && value.length < 8) {
                    newErrors[field.id] = "Use at least 8 characters.";
                    isValid = false;
                }

                if (field.type === 'tel' && !phoneRegex.test(value)) {
                    newErrors[field.id] = "Enter a 10-digit number.";
                    isValid = false;
                }

                if (field.id === 'address' && value.length < 10) {
                    newErrors[field.id] = "Add a little more: door number, street and city.";
                    isValid = false;
                }
            }
        });

        if (formData.password && formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = "The two passwords are different.";
            isValid = false;
        }

        if (formData.phone && formData.altPhone && formData.phone === formData.altPhone) {
            newErrors.altPhone = "Use a different number from the first one.";
            isValid = false;
        }

        setErrors(newErrors);
        return isValid;
    };

    const handleNext = () => {
        if (validateForm()) {
            onNext(formData);
        }
    };

    const handleFieldChange = (field) => (e) => {
        if (field.type === 'tel' && !/^\d*$/.test(e.target.value)) return;
        handleChange(e);
    };

    return (
        <form
            className="auth-form"
            noValidate
            onSubmit={(e) => {
                e.preventDefault();
                handleNext();
            }}
        >
            <div className="auth-grid">
                {formFields.map((field) => {
                    const props = {
                        id: `signup-${field.id}`,
                        name: field.id,
                        label: field.label,
                        placeholder: field.placeholder,
                        value: formData[field.id],
                        onChange: handleFieldChange(field),
                        error: errors[field.id],
                        autoComplete: field.autoComplete,
                    };
                    if (field.type === 'password') return <PasswordField key={field.id} {...props} />;
                    if (field.type === 'textarea') {
                        return <TextField key={field.id} multiline className="is-full" {...props} />;
                    }
                    return (
                        <TextField
                            key={field.id}
                            type={field.type}
                            maxLength={field.type === 'tel' ? 10 : undefined}
                            {...props}
                        />
                    );
                })}
            </div>
            <div className="auth-actions">
                <button type="button" className="pz-btn" onClick={onCancel}>Cancel</button>
                <button type="submit" className="pz-btn is-primary">Next</button>
            </div>
        </form>
    );
};

export default PersonalDetails;
