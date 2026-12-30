const TextField = ({ label, error, id, multiline = false, className = "", ...input }) => {
  const Control = multiline ? "textarea" : "input";
  return (
    <div className={`pz-field ${className}`.trim()}>
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      <Control
        id={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...input}
      />
      {error ? (
        <span className="pz-field-error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
};

export default TextField;
