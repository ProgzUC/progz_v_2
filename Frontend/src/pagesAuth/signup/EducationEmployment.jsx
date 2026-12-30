import React, { useState } from 'react';
import TextField from '../TextField';
import AppSelect from '../../components/common/AppSelect/AppSelect';

const EducationEmployment = ({ onCancel, onSubmit, initialValues = {} }) => {

    const [formData, setFormData] = useState({
        education: '',
        university: '',
        profession: '',
        experience: '',
        employmentStatus: '',
        ...initialValues,
    });

    const [errors, setErrors] = useState({});

    const experienceOptions = [
        { value: '', label: 'Choose experience' },
        { value: 'fresher', label: 'Fresher' },
        { value: '1-3', label: '1 to 3 years' },
        { value: '3-5', label: '3 to 5 years' },
        { value: '5+', label: '5+ years' }
    ];

    const formFields = [
        { id: 'education', label: 'Education', type: 'text', placeholder: 'e.g. B.E. Computer Science', required: 'Enter your education.' },
        { id: 'university', label: 'University or school', type: 'text', required: 'Enter your university or school.' },
        { id: 'profession', label: 'Profession', type: 'text', placeholder: 'e.g. Student, Developer', required: 'Enter your profession.' },
        { id: 'experience', label: 'Experience', type: 'select', options: experienceOptions, required: 'Choose your experience.' },
        { id: 'employmentStatus', label: 'Employment status', type: 'text', placeholder: 'e.g. Looking for a job', required: 'Enter your employment status.' },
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

    const handleCreate = () => {
        const newErrors = {};
        let isValid = true;

        formFields.forEach(field => {
            if (!formData[field.id].trim()) {
                newErrors[field.id] = field.required;
                isValid = false;
            }
        });

        setErrors(newErrors);

        if (isValid) {
            onSubmit(formData);
        }
    };

    return (
        <form
            className="auth-form"
            noValidate
            onSubmit={(e) => {
                e.preventDefault();
                handleCreate();
            }}
        >
            <div className="auth-grid">
                {formFields.map((field) => field.type === 'select' ? (
                    <div key={field.id} className="pz-field">
                        <span>{field.label}</span>
                        <AppSelect
                            className={errors[field.id] ? 'error' : ''}
                            name={field.id}
                            value={formData[field.id]}
                            onChange={handleChange}
                            aria-label={field.label}
                            options={field.options}
                        />
                        {errors[field.id] && <span className="pz-field-error">{errors[field.id]}</span>}
                    </div>
                ) : (
                    <TextField
                        key={field.id}
                        id={`signup-${field.id}`}
                        type="text"
                        name={field.id}
                        label={field.label}
                        placeholder={field.placeholder}
                        value={formData[field.id]}
                        onChange={handleChange}
                        error={errors[field.id]}
                    />
                ))}
            </div>
            <div className="auth-actions">
                <button type="button" className="pz-btn" onClick={onCancel}>Back</button>
                <button type="submit" className="pz-btn is-primary">Create account</button>
            </div>
        </form>
    );
};

export default EducationEmployment;
