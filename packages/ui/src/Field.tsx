import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import "./field.css";

interface BaseFieldProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
}

export function InputField({
  label,
  error,
  hint,
  id,
  className,
  ...rest
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={`m-field${className ? ` ${className}` : ""}`}>
      <label className="m-field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className="m-field__control"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint && !error ? (
        <p id={`${inputId}-hint`} className="m-field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${inputId}-error`} className="m-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  id,
  className,
  ...rest
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={`m-field${className ? ` ${className}` : ""}`}>
      <label className="m-field__label" htmlFor={inputId}>
        {label}
      </label>
      <textarea
        id={inputId}
        className="m-field__control"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint && !error ? (
        <p id={`${inputId}-hint`} className="m-field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${inputId}-error`} className="m-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({
  label,
  error,
  id,
  children,
  ...rest
}: BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="m-field">
      <label className="m-field__label" htmlFor={inputId}>
        {label}
      </label>
      <select
        id={inputId}
        className="m-field__control"
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p id={`${inputId}-error`} className="m-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
