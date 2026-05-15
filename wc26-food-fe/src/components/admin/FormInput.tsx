'use client';

interface FormInputProps {
  label: string;
  name: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  step?: string;
  min?: string;
  onBlur?: () => void;
}

export default function FormInput({
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
  disabled = false,
  error,
  hint,
  step,
  min,
  onBlur,
}: FormInputProps) {
  const isControlled = value !== undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-semibold text-foreground">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        {...(isControlled ? { value, onChange } : {})}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        step={step}
        min={min}
        onBlur={onBlur}
        className={`w-full px-4 py-3 rounded-xl border text-sm transition-colors bg-background
          ${error ? 'border-red-400 focus:ring-red-400' : 'border-border focus:ring-accent'}
          focus:outline-none focus:ring-2 focus:ring-offset-1
          disabled:opacity-50 disabled:cursor-not-allowed
          placeholder:text-muted/60`}
      />
      {hint && !error && (
        <p className="text-xs text-muted">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-red-500 font-medium">{error}</p>
      )}
    </div>
  );
}
