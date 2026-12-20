import { useState, type ChangeEventHandler } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type PasswordFieldProps = {
  id: string
  label: string
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  autoComplete: string
  className?: string
  inputClassName?: string
  required?: boolean
  minLength?: number
  maxLength?: number
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  className = '',
  inputClassName = '',
  required,
  minLength,
  maxLength,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <div className="relative mt-2">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          className={`w-full rounded-lg border p-3 pr-12 ${inputClassName}`}
        />
        <button
          type="button"
          aria-label={`${visible ? '隐藏' : '显示'}密码：${label}`}
          aria-controls={id}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-lg text-slate-500 hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
        >
          {visible ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
        </button>
      </div>
    </div>
  )
}
