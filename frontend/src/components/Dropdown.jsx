import { Children, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

// Nilai dan onChange mengikuti select agar aturan form tetap memakai alur yang sama.
export default function Dropdown({ children, value, onChange, searchable = false, required = false, className = '', 'aria-label': label }) {
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const list = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');
  const [above, setAbove] = useState(false);
  const [height, setHeight] = useState(280);
  const options = Children.toArray(children).filter(Boolean).map((child) => ({
    value: String(child.props.value),
    label: Children.toArray(child.props.children).join(''),
    disabled: Boolean(child.props.disabled),
  }));
  const selected = options.find((option) => option.value === String(value));
  const filtered = options.filter((option) => option.label.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));
  const enabled = filtered.filter((option) => !option.disabled);
  const activeIndex = filtered.findIndex((option) => option.value === active);

  function close(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }

  function show() {
    setQuery('');
    setActive(selected && !selected.disabled ? selected.value : options.find((option) => !option.disabled)?.value ?? '');
    setOpen(true);
  }

  function choose(option) {
    if (!option || option.disabled) return;
    onChange({ target: { value: option.value } });
    close(true);
  }

  useEffect(() => {
    if (!open) return undefined;
    const position = () => {
      const box = trigger.current.getBoundingClientRect();
      const scale = box.width / trigger.current.offsetWidth || 1;
      const below = window.innerHeight - box.bottom;
      const useAbove = below < 300 * scale && box.top > below;
      setAbove(useAbove);
      setHeight(Math.max(80, Math.min(280, (useAbove ? box.top : below) / scale - (searchable ? 130 : 24))));
    };
    position();
    (searchable ? search.current : list.current)?.focus();
    const outside = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, searchable]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      const item = list.current?.children[activeIndex];
      if (item && list.current) {
        const bottom = item.offsetTop + item.offsetHeight;
        if (item.offsetTop < list.current.scrollTop) list.current.scrollTop = item.offsetTop;
        else if (bottom > list.current.scrollTop + list.current.clientHeight) list.current.scrollTop = bottom - list.current.clientHeight;
      }
    }
  }, [open, activeIndex]);

  function keyboard(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
    if (event.key === 'Tab') close();
    if (event.key === 'Enter' || (!searchable && event.key === ' ')) {
      event.preventDefault();
      choose(enabled.find((option) => option.value === active));
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      if (searchable && ['Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const current = enabled.findIndex((option) => option.value === active);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length;
      setActive(enabled[next]?.value ?? '');
    }
  }

  return (
    <div ref={root} className="relative min-w-0" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      <select aria-hidden="true" tabIndex={-1} className="sr-only" value={value} required={required}
        onChange={onChange} onInvalid={(event) => { event.preventDefault(); trigger.current?.focus(); show(); }}>
        {children}
      </select>
      <button ref={trigger} type="button" aria-label={label} aria-haspopup="listbox"
        aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => open ? close() : show()}
        onKeyDown={(event) => {
          if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); show(); }
        }}
        className={`${className} flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:border-maroon-400 ${open ? 'ring-2 ring-maroon-600 border-maroon-600' : ''}`}>
        <span className="truncate">{selected?.label || 'Pilih salah satu'}</span>
        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={`absolute left-0 right-0 z-[70] rounded-xl border border-ink-200 bg-white p-1.5 shadow-xl ${above ? 'bottom-full mb-2' : 'top-full mt-2'}`} onKeyDown={keyboard}>
          {searchable && (
            <div className="border-b border-ink-100 p-2 mb-1">
              <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-2.5 transition-colors focus-within:border-maroon-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-maroon-100">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-600">
                <Search aria-hidden="true" className="h-4 w-4" />
              </span>
              <input ref={search} value={query} role="combobox" aria-label={`Cari ${label}`}
                aria-expanded="true" aria-controls={id} aria-autocomplete="list"
                aria-activedescendant={activeIndex >= 0 ? `${id}-${activeIndex}` : undefined}
                placeholder="Cari nama dokter atau spesialisasi..."
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(options.find((option) => !option.disabled && option.label.toLocaleLowerCase('id').includes(event.target.value.trim().toLocaleLowerCase('id')))?.value ?? '');
                }}
                autoComplete="off" spellCheck={false}
                className="min-w-0 w-full appearance-none border-0 bg-transparent p-0 text-base leading-6 text-ink-800 shadow-none outline-none placeholder:text-ink-400 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0 focus:outline-none" />
              {query && (
                <button type="button" aria-label="Hapus pencarian" title="Hapus pencarian"
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation(); }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setQuery('');
                    setActive(selected?.value ?? options.find((option) => !option.disabled)?.value ?? '');
                    search.current?.focus();
                  }}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-maroon-50 hover:text-maroon-700">
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              )}
              </div>
              <div className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-1 text-xs text-ink-500">
                <span>Cari berdasarkan nama atau spesialisasi</span>
                <span role="status" className="shrink-0 rounded-full bg-ink-100 px-2 py-0.5 font-medium text-ink-600">
                  {filtered.filter((option) => option.value).length} pilihan
                </span>
              </div>
            </div>
          )}
          <div ref={list} id={id} role="listbox" aria-label={label} tabIndex={searchable ? -1 : 0}
            aria-activedescendant={!searchable && activeIndex >= 0 ? `${id}-${activeIndex}` : undefined}
            style={{ maxHeight: height }} className="relative overflow-y-auto overscroll-contain focus-visible:ring-0">
            {filtered.map((option, index) => (
              <div key={`${option.value}-${index}`} id={`${id}-${index}`} role="option"
                aria-selected={option.value === String(value)} aria-disabled={option.disabled || undefined}
                onPointerMove={() => { if (!option.disabled) setActive(option.value); }}
                onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}
                className={`flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-base ${option.disabled ? 'text-ink-300 cursor-not-allowed' : `cursor-pointer ${option.value === active ? 'bg-maroon-50 text-maroon-800' : 'text-ink-700'} ${option.value === String(value) ? 'font-semibold' : ''}`}`}>
                <span>{option.label}</span>
                {option.value === String(value) && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-maroon-600" />}
              </div>
            ))}
          </div>
          {filtered.length === 0 && <p role="status" className="px-3 py-6 text-center text-sm text-ink-500">Tidak ada pilihan yang cocok.</p>}
        </div>
      )}
    </div>
  );
}
