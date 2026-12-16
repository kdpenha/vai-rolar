import { useState } from 'react';

interface SearchInputProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export default function SearchInput({ value, onChange, placeholder = 'Pesquisar...' }: SearchInputProps) {
  return (
    <div className="mb-4">
        <label htmlFor="" className="block text-sm font-medium mb-1">
            Pesquisar
        </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="
          w-full
          rounded-md
          border
          border-input
          bg-card
          py-2
          px-3
          shadow-sm
          focus:outline-none
          focus:border-ring
          focus:ring-2
          focus:ring-ring/50
        "
      />
    </div>
  );
}