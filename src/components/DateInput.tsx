import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatToDMY, maskDMYInput, parseDMYToISO } from '../utils/dateFormat';

interface DateInputProps {
  id?: string;
  value: string; // ISO YYYY-MM-DD (or '')
  onChange: (isoDate: string) => void;
  required?: boolean;
  className?: string;
  placeholder?: string;
}

export const DateInput: React.FC<DateInputProps> = ({
  id,
  value,
  onChange,
  required = false,
  className = '',
  placeholder = 'dd/mm/yyyy',
}) => {
  const [text, setText] = useState<string>(() => formatToDMY(value));
  const nativePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(formatToDMY(value));
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      setText('');
      onChange('');
      return;
    }

    const masked = maskDMYInput(raw);
    setText(masked);

    if (masked.length === 10) {
      const iso = parseDMYToISO(masked);
      if (iso) {
        onChange(iso);
      }
    }
  };

  const handleBlur = () => {
    if (!text.trim()) {
      setText('');
      onChange('');
      return;
    }
    const iso = parseDMYToISO(text);
    if (iso) {
      setText(formatToDMY(iso));
      if (iso !== value) {
        onChange(iso);
      }
    } else {
      setText(formatToDMY(value));
    }
  };

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const iso = e.target.value;
    setText(formatToDMY(iso));
    onChange(iso);
  };

  const handleOpenPicker = () => {
    const input = nativePickerRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    input.click();
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        required={required}
        maxLength={10}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        title="Format: dd/mm/yyyy"
        className={`${className} pr-9 tabular-nums`}
      />
      <div className="absolute inset-y-0 right-0 flex items-center pr-2">
        <button
          type="button"
          onClick={handleOpenPicker}
          title="Pick date"
          aria-label="Pick date"
          className="relative p-1 text-zinc-500 hover:text-orange-600 rounded transition-colors cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
        </button>
        <input
          ref={nativePickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
          onChange={handlePickerChange}
          className="pointer-events-none absolute right-0 top-0 h-full w-8 opacity-0"
        />
      </div>
    </div>
  );
};
