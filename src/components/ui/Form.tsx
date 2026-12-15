/* Form builder — declarative field definitions (same shape as the legacy UI.form), validated on submit.
     const form = useForm(fields, initialValues);
     <FormFields form={form} />
     if (form.validate()) save(form.values);
   `fields` may be a function of the current values, so dependent fields update automatically. */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FormValues = Record<string, any>;
export interface Option { value: string; label: string }
export type OptionsDef = ReadonlyArray<string | Option> | ((values: FormValues) => ReadonlyArray<string | Option>);

export type FieldType =
  | 'text' | 'email' | 'tel' | 'number' | 'date' | 'month' | 'password' | 'url'
  | 'select' | 'textarea' | 'radio' | 'checkboxes' | 'switch' | 'section' | 'hidden';

export interface FieldDef {
  key?: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  options?: OptionsDef;
  placeholder?: string;
  help?: ReactNode;
  span?: 1 | 2;
  disabled?: boolean;
  rows?: number;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  maxlength?: number;
  pattern?: string;
  patternMsg?: string;
  /** return an error message, or '' / undefined when valid */
  validate?: (value: unknown, all: FormValues) => string | null | undefined | false;
  switchLabel?: string;
  /** legacy flag — kept for compatibility (fields always re-evaluate in React) */
  rerender?: boolean;
  /** called after this field changes; may mutate `values` (e.g. reset a dependent field) */
  onChange?: (values: FormValues) => void;
}

export const optList = (opts: OptionsDef | undefined, values: FormValues = {}): Option[] =>
  (typeof opts === 'function' ? opts(values) : opts || []).map((o) => (typeof o === 'object' ? o : { value: o, label: o }));

export interface FormApi {
  values: FormValues;
  fields: FieldDef[];
  errors: Record<string, string>;
  set: (key: string, value: unknown) => void;
  setValues: (patch: FormValues) => void;
  validate: () => boolean;
  setError: (key: string, msg: string) => void;
  formRef: React.RefObject<HTMLFormElement>;
}

export function useForm(fieldsDef: FieldDef[] | ((values: FormValues) => FieldDef[]), initial: FormValues = {}, onChange?: (values: FormValues, key: string) => void): FormApi {
  const [values, setVals] = useState<FormValues>(() => ({ ...initial }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const fields = useMemo(() => (typeof fieldsDef === 'function' ? fieldsDef(values) : fieldsDef), [fieldsDef, values]);
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const set = useCallback((key: string, value: unknown) => {
    const next = { ...valuesRef.current, [key]: value };
    const f = fieldsRef.current.find((x) => x.key === key);
    f?.onChange?.(next);
    valuesRef.current = next;
    setVals(next);
    setErrors((e) => { if (!e[key]) return e; const c = { ...e }; delete c[key]; return c; });
    onChange?.(next, key);
  }, [onChange]);

  const setValues = useCallback((patch: FormValues) => {
    const next = { ...valuesRef.current, ...patch };
    valuesRef.current = next;
    setVals(next);
  }, []);

  const validate = useCallback(() => {
    const vals = valuesRef.current;
    const errs: Record<string, string> = {};
    for (const f of fieldsRef.current) {
      if (!f.key || f.type === 'section' || f.type === 'hidden') continue;
      const v = vals[f.key];
      const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
      let err = '';
      if (f.required && empty) err = `${f.label} is required.`;
      else if (!empty && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v))) err = 'Enter a valid email address.';
      else if (!empty && f.pattern && !new RegExp(f.pattern).test(String(v))) err = f.patternMsg || 'Invalid format.';
      else if (!empty && f.type === 'number' && f.min !== undefined && Number(v) < Number(f.min)) err = `Must be at least ${f.min}.`;
      else if (!empty && f.type === 'number' && f.max !== undefined && Number(v) > Number(f.max)) err = `Must be at most ${f.max}.`;
      else if (f.validate) err = f.validate(v, vals) || '';
      if (err) errs[f.key] = err;
    }
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) setTimeout(() => formRef.current?.querySelector<HTMLElement>(`.field[data-key="${first}"] input, .field[data-key="${first}"] select, .field[data-key="${first}"] textarea`)?.focus(), 0);
    return !first;
  }, []);

  const setError = useCallback((key: string, msg: string) => setErrors((e) => ({ ...e, [key]: msg })), []);

  return { values, fields, errors, set, setValues, validate, setError, formRef };
}

export function FormFields({ form }: { form: FormApi }) {
  const { values, fields, errors, set, formRef } = form;
  return (
    <form className="form-grid" noValidate ref={formRef} onSubmit={(e) => e.preventDefault()}>
      {fields.map((f, i) => {
        if (f.type === 'section') return <div key={`s${i}`} className="form-section">{f.label}</div>;
        if (f.type === 'hidden' || !f.key) return null;
        const key = f.key;
        const id = 'f_' + key;
        const v = values[key] ?? '';
        const err = errors[key];
        let input: ReactNode;
        switch (f.type) {
          case 'select':
            input = (
              <select className="select" id={id} name={key} disabled={f.disabled} required={f.required} value={String(v)} onChange={(e) => set(key, e.target.value)}>
                <option value="">{f.placeholder || 'Select…'}</option>
                {optList(f.options, values).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            );
            break;
          case 'textarea':
            input = <textarea className="textarea" id={id} name={key} disabled={f.disabled} rows={f.rows || 3} placeholder={f.placeholder || ''} value={String(v)} onChange={(e) => set(key, e.target.value)} />;
            break;
          case 'radio':
            input = (
              <div className="radio-row">
                {optList(f.options, values).map((o) => (
                  <label className="check" key={o.value}>
                    <input type="radio" name={key} value={o.value} checked={String(o.value) === String(v)} disabled={f.disabled} onChange={() => set(key, o.value)} /> {o.label}
                  </label>
                ))}
              </div>
            );
            break;
          case 'checkboxes': {
            const arr: string[] = Array.isArray(v) ? v : [];
            input = (
              <div className="check-grid">
                {optList(f.options, values).map((o) => (
                  <label className="check" key={o.value}>
                    <input type="checkbox" name={key} value={o.value} checked={arr.includes(o.value)} disabled={f.disabled}
                      onChange={(e) => set(key, e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} /> {o.label}
                  </label>
                ))}
              </div>
            );
            break;
          }
          case 'switch':
            input = (
              <label className="check">
                <span className="switch"><input type="checkbox" id={id} name={key} disabled={f.disabled} checked={!!v} onChange={(e) => set(key, e.target.checked)} /><span /></span> {f.switchLabel || ''}
              </label>
            );
            break;
          default:
            input = (
              <input
                className="input" type={f.type || 'text'} id={id} name={key} disabled={f.disabled} required={f.required}
                value={String(v)} placeholder={f.placeholder || ''} min={f.min} max={f.max} step={f.step} maxLength={f.maxlength} autoComplete="off"
                onChange={(e) => set(key, f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
              />
            );
        }
        return (
          <div key={key} className={`field ${f.span === 2 ? 'span-2' : ''} ${err ? 'invalid' : ''}`} data-key={key}>
            <label htmlFor={id}>{f.label}{f.required && <span className="req">*</span>}</label>
            {input}
            {f.help ? <div className="field-help">{f.help}</div> : null}
            <div className="field-error">{err}</div>
          </div>
        );
      })}
    </form>
  );
}
