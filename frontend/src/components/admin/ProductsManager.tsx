import { useMemo, useState, type FormEvent } from "react";
import {
  adminCreateProduct,
  adminDeleteProduct,
  adminDeleteProductImage,
  adminSetPrimaryImage,
  adminUpdateProduct,
  adminUploadProductImages,
  formatAttributeValue,
  formatPriceArs,
  resolveAssetUrl,
  type Category,
  type CategoryAttributeField,
  type Product,
} from "../../lib/api";

interface Props {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  id: number | null;
  categoryId: number;
  name: string;
  sku: string;
  description: string;
  price: string;
  compareAtPrice: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  attributes: Record<string, string | number | boolean>;
  existingImages: Product["images"];
}

function buildDefaultAttributes(
  schema: CategoryAttributeField[],
  existing: Record<string, string | number | boolean> = {}
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const field of schema) {
    if (existing[field.key] !== undefined) {
      result[field.key] = existing[field.key];
    } else if (field.type === "boolean") {
      result[field.key] = false;
    } else {
      result[field.key] = "";
    }
  }
  return result;
}

export default function ProductsManager({ products, categories, onRefresh }: Props) {
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("");
  const [formState, setFormState] = useState<ProductFormState | null>(null);
  const [pendingFiles, setPendingFiles] = useState<FileList | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCat && p.category?.slug !== filterCat) return false;
      if (q) {
        const hay = `${p.name} ${p.sku ?? ""} ${p.category?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, filterCat]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === formState?.categoryId) ?? null,
    [categories, formState?.categoryId]
  );

  const openCreateForm = () => {
    const firstCat = categories[0];
    if (!firstCat) return;
    setError(null);
    setPendingFiles(null);
    setFormState({
      id: null,
      categoryId: firstCat.id,
      name: "",
      sku: "",
      description: "",
      price: "",
      compareAtPrice: "",
      isAvailable: true,
      isFeatured: false,
      isActive: true,
      attributes: buildDefaultAttributes(firstCat.attributeSchema),
      existingImages: [],
    });
  };

  const openEditForm = (product: Product) => {
    const cat = categories.find((c) => c.id === product.categoryId);
    setError(null);
    setPendingFiles(null);
    setFormState({
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      sku: product.sku ?? "",
      description: product.description ?? "",
      price: String(product.price),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : "",
      isAvailable: product.isAvailable,
      isFeatured: product.isFeatured,
      isActive: product.isActive,
      attributes: buildDefaultAttributes(cat?.attributeSchema ?? [], product.attributes),
      existingImages: product.images,
    });
  };

  const handleCategoryChange = (newCatId: number) => {
    if (!formState) return;
    const cat = categories.find((c) => c.id === newCatId);
    setFormState({
      ...formState,
      categoryId: newCatId,
      attributes: buildDefaultAttributes(cat?.attributeSchema ?? []),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    setSaving(true);
    setError(null);

    try {
      const payload = {
        categoryId: formState.categoryId,
        name: formState.name,
        sku: formState.sku || null,
        description: formState.description || null,
        price: Number(formState.price),
        compareAtPrice: formState.compareAtPrice ? Number(formState.compareAtPrice) : null,
        isAvailable: formState.isAvailable,
        isFeatured: formState.isFeatured,
        isActive: formState.isActive,
        attributes: formState.attributes,
      };

      let savedProduct: Product;
      if (formState.id === null) {
        const res = await adminCreateProduct(payload);
        savedProduct = res.product;
      } else {
        const res = await adminUpdateProduct(formState.id, payload);
        savedProduct = res.product;
      }

      if (pendingFiles && pendingFiles.length > 0) {
        await adminUploadProductImages(savedProduct.id, pendingFiles);
      }

      await onRefresh();
      setFormState(null);
      setPendingFiles(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el producto");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!window.confirm(`¿Eliminar "${product.name}"? Esta acción no afecta pedidos anteriores.`)) {
      return;
    }
    try {
      await adminDeleteProduct(product.id);
      await onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo eliminar el producto");
    }
  };

  const handleToggleAvailable = async (product: Product) => {
    try {
      await adminUpdateProduct(product.id, {
        categoryId: product.categoryId,
        name: product.name,
        sku: product.sku,
        description: product.description,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        attributes: product.attributes,
        isAvailable: !product.isAvailable,
        isFeatured: product.isFeatured,
        isActive: product.isActive,
      });
      await onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error actualizando disponibilidad");
    }
  };

  const handleRemoveImage = async (productId: number, imageId: number) => {
    try {
      await adminDeleteProductImage(productId, imageId);
      setFormState((prev) =>
        prev
          ? { ...prev, existingImages: prev.existingImages.filter((i) => i.id !== imageId) }
          : null
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando imagen");
    }
  };

  const handleSetPrimary = async (productId: number, imageId: number) => {
    try {
      await adminSetPrimaryImage(productId, imageId);
      setFormState((prev) =>
        prev
          ? {
              ...prev,
              existingImages: prev.existingImages.map((i) => ({
                ...i,
                isPrimary: i.id === imageId,
              })),
            }
          : null
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error marcando imagen principal");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-yerba-900">Productos ({products.length})</h2>
          <p className="text-sm text-stone-500">
            Creá, editá o eliminá mates, yerbas, termos, bombillas y nuevas categorías.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          disabled={categories.length === 0}
          className="rounded-xl bg-yerba-800 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-yerba-700 disabled:opacity-50 cursor-pointer"
        >
          + Nuevo producto
        </button>
      </div>

      {formState && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-lg font-bold text-stone-900">
              {formState.id === null ? "Nuevo producto" : `Editando: ${formState.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="text-sm font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Categoría *
              </label>
              <select
                value={formState.categoryId}
                onChange={(e) => handleCategoryChange(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Nombre del producto *
              </label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Ej. Mate Imperial Calabaza Virola Cincelada"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Precio (ARS) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={formState.price}
                onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Precio anterior (opcional)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={formState.compareAtPrice}
                onChange={(e) => setFormState({ ...formState, compareAtPrice: e.target.value })}
                placeholder="Para mostrar oferta"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                SKU / Código (opcional)
              </label>
              <input
                type="text"
                value={formState.sku}
                onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
              Descripción
            </label>
            <textarea
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          {selectedCategory && selectedCategory.attributeSchema.length > 0 && (
            <div className="rounded-xl border border-yerba-100 bg-yerba-50/60 p-4">
              <h4 className="mb-3 text-sm font-bold text-yerba-900">
                Atributos de {selectedCategory.name}
              </h4>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {selectedCategory.attributeSchema.map((field) => {
                  const val = formState.attributes[field.key];
                  const datalistId = `datalist-${selectedCategory.id}-${field.key}`;

                  return (
                    <div key={field.key}>
                      <label className="mb-1 block text-xs font-semibold text-stone-700">
                        {field.label}
                        {field.unit ? ` (${field.unit})` : ""}
                        {field.required ? " *" : ""}
                      </label>

                      {field.type === "boolean" ? (
                        <select
                          value={String(Boolean(val))}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              attributes: {
                                ...formState.attributes,
                                [field.key]: e.target.value === "true",
                              },
                            })
                          }
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="true">Sí</option>
                          <option value="false">No</option>
                        </select>
                      ) : field.type === "number" ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required={field.required}
                          value={val === undefined ? "" : String(val)}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              attributes: {
                                ...formState.attributes,
                                [field.key]: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                        />
                      ) : field.type === "select" && !field.allowCustom ? (
                        <select
                          required={field.required}
                          value={val === undefined ? "" : String(val)}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              attributes: {
                                ...formState.attributes,
                                [field.key]: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">Seleccionar...</option>
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <>
                          <input
                            type="text"
                            list={field.options?.length ? datalistId : undefined}
                            required={field.required}
                            value={val === undefined ? "" : String(val)}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                attributes: {
                                  ...formState.attributes,
                                  [field.key]: e.target.value,
                                },
                              })
                            }
                            placeholder={
                              field.options?.length
                                ? `Elegí o escribí (ej. ${field.options[0]})`
                                : ""
                            }
                            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                          />
                          {field.options?.length ? (
                            <datalist id={datalistId}>
                              {field.options.map((opt) => (
                                <option key={opt} value={opt} />
                              ))}
                            </datalist>
                          ) : null}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-stone-600">
              Imágenes del producto (JPG, PNG, WebP · máx 5 MB)
            </label>

            {formState.existingImages.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {formState.existingImages.map((img) => (
                  <div
                    key={img.id}
                    className="relative w-28 overflow-hidden rounded-xl border border-stone-200 bg-stone-50 p-1.5"
                  >
                    <img
                      src={resolveAssetUrl(img.url)}
                      alt={img.altText || formState.name}
                      className="h-20 w-full rounded-lg object-cover"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          formState.id !== null && handleSetPrimary(formState.id, img.id)
                        }
                        className={`text-[10px] font-bold cursor-pointer ${
                          img.isPrimary ? "text-emerald-700" : "text-stone-500 hover:text-yerba-800"
                        }`}
                      >
                        {img.isPrimary ? "Principal" : "Hacer ppal"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          formState.id !== null && handleRemoveImage(formState.id, img.id)
                        }
                        className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Borrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPendingFiles(e.target.files)}
              className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-yerba-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-yerba-900 hover:file:bg-yerba-200"
            />
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isAvailable}
                onChange={(e) => setFormState({ ...formState, isAvailable: e.target.checked })}
                className="h-4 w-4 accent-yerba-800"
              />
              Disponible para la venta
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isFeatured}
                onChange={(e) => setFormState({ ...formState, isFeatured: e.target.checked })}
                className="h-4 w-4 accent-yerba-800"
              />
              Destacado en portada
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                className="h-4 w-4 accent-yerba-800"
              />
              Visible en catálogo
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-yerba-800 px-5 py-2 text-sm font-bold text-white hover:bg-yerba-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar producto"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto o SKU..."
          className="flex-1 min-w-52 rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
        >
          <option value="">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Producto</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3">Atributos</th>
              <th className="px-4 py-3">Precio</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredProducts.map((product) => {
              const img = product.images.find((i) => i.isPrimary) ?? product.images[0];
              const schema = product.category?.attributeSchema ?? [];
              return (
                <tr key={product.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {img ? (
                        <img
                          src={resolveAssetUrl(img.url)}
                          alt={product.name}
                          className="h-11 w-11 rounded-lg object-cover bg-stone-100"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-yerba-50 text-lg">
                          🧉
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-stone-900">{product.name}</p>
                        {product.sku && (
                          <p className="text-xs text-stone-400">SKU: {product.sku}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-stone-700">
                    {product.category?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {schema.map((field) => (
                        <span
                          key={field.key}
                          className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] text-stone-700"
                        >
                          {field.label}:{" "}
                          {formatAttributeValue(field, product.attributes[field.key])}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-yerba-900">
                    {formatPriceArs(product.price)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleAvailable(product)}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        product.isAvailable
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {product.isAvailable ? "Disponible" : "Pausado"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditForm(product)}
                      className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                  No hay productos que coincidan con el filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
