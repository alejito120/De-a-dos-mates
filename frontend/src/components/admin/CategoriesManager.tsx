import { useState, type FormEvent } from "react";
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminUpdateCategory,
  type AttributeFieldType,
  type Category,
  type CategoryAttributeField,
} from "../../lib/api";

interface Props {
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface EditableField {
  key: string;
  label: string;
  type: AttributeFieldType;
  required: boolean;
  optionsText: string;
  allowCustom: boolean;
  unit: string;
}

interface CategoryFormState {
  id: number | null;
  name: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  fields: EditableField[];
}

function toEditableField(f: CategoryAttributeField): EditableField {
  return {
    key: f.key,
    label: f.label,
    type: f.type,
    required: f.required,
    optionsText: (f.options ?? []).join(", "),
    allowCustom: Boolean(f.allowCustom),
    unit: f.unit ?? "",
  };
}

export default function CategoriesManager({ categories, onRefresh }: Props) {
  const [form, setForm] = useState<CategoryFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setError(null);
    setForm({
      id: null,
      name: "",
      description: "",
      displayOrder: categories.length + 1,
      isActive: true,
      fields: [],
    });
  };

  const openEdit = (cat: Category) => {
    setError(null);
    setForm({
      id: cat.id,
      name: cat.name,
      description: cat.description ?? "",
      displayOrder: cat.displayOrder,
      isActive: cat.isActive,
      fields: cat.attributeSchema.map(toEditableField),
    });
  };

  const addField = () => {
    if (!form) return;
    setForm({
      ...form,
      fields: [
        ...form.fields,
        {
          key: "",
          label: "",
          type: "text",
          required: false,
          optionsText: "",
          allowCustom: true,
          unit: "",
        },
      ],
    });
  };

  const updateField = (idx: number, patch: Partial<EditableField>) => {
    if (!form) return;
    const next = form.fields.slice();
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, fields: next });
  };

  const removeField = (idx: number) => {
    if (!form) return;
    setForm({ ...form, fields: form.fields.filter((_, i) => i !== idx) });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);

    try {
      const attributeSchema = form.fields.map((f) => ({
        key: f.key.trim(),
        label: f.label.trim(),
        type: f.type,
        required: f.required,
        ...(f.type === "select"
          ? {
              options: f.optionsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              allowCustom: f.allowCustom,
            }
          : {}),
        ...(f.unit.trim() ? { unit: f.unit.trim() } : {}),
      }));

      const payload = {
        name: form.name,
        description: form.description || null,
        displayOrder: form.displayOrder,
        isActive: form.isActive,
        attributeSchema,
      };

      if (form.id === null) {
        await adminCreateCategory(payload);
      } else {
        await adminUpdateCategory(form.id, payload);
      }

      await onRefresh();
      setForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la categoría");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`¿Eliminar categoría "${cat.name}"?`)) return;
    try {
      await adminDeleteCategory(cat.id);
      await onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo eliminar la categoría");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-yerba-900">Categorías escalables</h2>
          <p className="text-sm text-stone-500">
            Sumá nuevas líneas de productos (ej. Materas, Sets, Accesorios) definiendo sus atributos propios.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-yerba-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-yerba-700 cursor-pointer"
        >
          + Nueva categoría
        </button>
      </div>

      {form && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-lg font-bold text-stone-900">
              {form.id === null ? "Nueva categoría" : `Editando: ${form.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="text-sm font-semibold text-stone-500 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Nombre *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ej. Materas"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Orden visual
              </label>
              <input
                type="number"
                min={0}
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
              Descripción
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-stone-800">Esquema de atributos personalizados</h4>
              <button
                type="button"
                onClick={addField}
                className="rounded-lg bg-yerba-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                + Agregar campo
              </button>
            </div>

            {form.fields.length === 0 && (
              <p className="text-xs text-stone-500">
                Esta categoría no tiene atributos específicos aún. Podés agregar campos como material, color, tamaño, etc.
              </p>
            )}

            {form.fields.map((field, idx) => (
              <div
                key={idx}
                className="grid gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:grid-cols-6"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">Clave *</label>
                  <input
                    type="text"
                    required
                    value={field.key}
                    onChange={(e) => updateField(idx, { key: e.target.value })}
                    placeholder="ej. material"
                    className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">Etiqueta *</label>
                  <input
                    type="text"
                    required
                    value={field.label}
                    onChange={(e) => updateField(idx, { label: e.target.value })}
                    placeholder="ej. Material"
                    className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">Tipo</label>
                  <select
                    value={field.type}
                    onChange={(e) =>
                      updateField(idx, { type: e.target.value as AttributeFieldType })
                    }
                    className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="text">Texto</option>
                    <option value="select">Lista de opciones</option>
                    <option value="number">Número</option>
                    <option value="boolean">Sí / No</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  {field.type === "select" ? (
                    <>
                      <label className="mb-1 block text-[11px] font-bold text-stone-500">
                        Opciones (separadas por coma)
                      </label>
                      <input
                        type="text"
                        value={field.optionsText}
                        onChange={(e) => updateField(idx, { optionsText: e.target.value })}
                        placeholder="Cuero, Tela, Ecocuero"
                        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                    </>
                  ) : field.type === "number" ? (
                    <>
                      <label className="mb-1 block text-[11px] font-bold text-stone-500">
                        Unidad (opcional)
                      </label>
                      <input
                        type="text"
                        value={field.unit}
                        onChange={(e) => updateField(idx, { unit: e.target.value })}
                        placeholder="ej. L, cm"
                        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                    </>
                  ) : null}
                </div>
                <div className="flex items-end justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-stone-700">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) => updateField(idx, { required: e.target.checked })}
                    />
                    Oblig.
                  </label>
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-yerba-800"
              />
              Categoría visible en tienda
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-yerba-800 px-5 py-2 text-sm font-bold text-white hover:bg-yerba-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar categoría"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-stone-900">{cat.name}</h3>
                <span className="rounded-full bg-yerba-100 px-2.5 py-0.5 text-xs font-bold text-yerba-900">
                  {cat.productCount ?? 0} producto(s)
                </span>
              </div>
              {cat.description && (
                <p className="mt-1 text-sm text-stone-600">{cat.description}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {cat.attributeSchema.map((field) => (
                  <span
                    key={field.key}
                    className="rounded-md bg-stone-100 px-2 py-1 text-xs text-stone-700"
                  >
                    {field.label} ({field.type})
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 border-t border-stone-100 pt-3">
              <button
                type="button"
                onClick={() => openEdit(cat)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                Editar atributos
              </button>
              <button
                type="button"
                onClick={() => handleDelete(cat)}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
