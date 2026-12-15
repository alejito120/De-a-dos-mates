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
} from "../../../lib/api";
import "./ProductsManager.css";

interface Props {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  id: number | null;
  categoryId: number;
  name: string;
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
    <div className="pm-root">
      <div className="pm-header">
        <div>
          <h2 className="pm-title">Productos ({products.length})</h2>
          <p className="pm-subtitle">
            Creá, editá o eliminá mates, yerbas, termos y bombillas.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          disabled={categories.length === 0}
          className="pm-new-btn"
        >
          + Nuevo producto
        </button>
      </div>

      {formState && (
        <form onSubmit={handleSubmit} className="pm-form-card">
          <div className="pm-form-header">
            <h3 className="pm-form-title">
              {formState.id === null ? "Nuevo producto" : `Editando: ${formState.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="pm-form-cancel-top"
            >
              Cancelar
            </button>
          </div>

          {error && <div className="alert-error">{error}</div>}

          <div className="pm-grid">
            <div>
              <label className="admin-label">Categoría *</label>
              <select
                value={formState.categoryId}
                onChange={(e) => handleCategoryChange(Number(e.target.value))}
                className="admin-input"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pm-col-span-2">
              <label className="admin-label">Nombre del producto *</label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Ej. Mate Imperial Calabaza Virola Cincelada"
                className="admin-input"
              />
            </div>

            <div>
              <label className="admin-label">Precio (ARS) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={formState.price}
                onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                className="admin-input"
              />
            </div>

            <div>
              <label className="admin-label">Precio anterior (opcional)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={formState.compareAtPrice}
                onChange={(e) => setFormState({ ...formState, compareAtPrice: e.target.value })}
                placeholder="Para mostrar oferta"
                className="admin-input"
              />
            </div>
          </div>

          <div>
            <label className="admin-label">Descripción</label>
            <textarea
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              className="admin-input"
            />
          </div>

          {selectedCategory && selectedCategory.attributeSchema.length > 0 && (
            <div className="pm-attrs-box">
              <h4 className="pm-attrs-title">
                Atributos de {selectedCategory.name}
              </h4>
              <div className="pm-grid">
                {selectedCategory.attributeSchema.map((field) => {
                  const val = formState.attributes[field.key];
                  const datalistId = `datalist-${selectedCategory.id}-${field.key}`;

                  return (
                    <div key={field.key}>
                      <label className="pm-attr-label">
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
                          className="pm-input-white"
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
                          className="pm-input-white"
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
                          className="pm-input-white"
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
                            className="pm-input-white"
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

          <div className="pm-images-section">
            <label className="admin-label">
              Imágenes del producto (JPG, PNG, WebP · máx 5 MB)
            </label>

            {formState.existingImages.length > 0 && (
              <div className="pm-images-grid">
                {formState.existingImages.map((img) => (
                  <div key={img.id} className="pm-image-card">
                    <img
                      src={resolveAssetUrl(img.url)}
                      alt={img.altText || formState.name}
                      className="pm-image-preview"
                    />
                    <div className="pm-image-actions">
                      <button
                        type="button"
                        onClick={() =>
                          formState.id !== null && handleSetPrimary(formState.id, img.id)
                        }
                        className={`pm-image-primary-btn ${
                          img.isPrimary ? "pm-image-primary-active" : "pm-image-primary-idle"
                        }`}
                      >
                        {img.isPrimary ? "Principal" : "Hacer ppal"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          formState.id !== null && handleRemoveImage(formState.id, img.id)
                        }
                        className="pm-image-delete-btn"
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
              className="pm-file-input"
            />
          </div>

          <div className="pm-checks-row">
            <label className="pm-check-label">
              <input
                type="checkbox"
                checked={formState.isAvailable}
                onChange={(e) => setFormState({ ...formState, isAvailable: e.target.checked })}
                className="pm-checkbox"
              />
              Disponible para la venta
            </label>

            <label className="pm-check-label">
              <input
                type="checkbox"
                checked={formState.isFeatured}
                onChange={(e) => setFormState({ ...formState, isFeatured: e.target.checked })}
                className="pm-checkbox"
              />
              Destacado en portada
            </label>

            <label className="pm-check-label">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                className="pm-checkbox"
              />
              Visible en catálogo
            </label>
          </div>

          <div className="pm-form-footer">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="pm-btn-cancel"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="pm-btn-save">
              {saving ? "Guardando..." : "Guardar producto"}
            </button>
          </div>
        </form>
      )}

      <div className="pm-filter-bar">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto..."
          className="pm-search-input"
        />
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="pm-cat-select"
        >
          <option value="">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="pm-table-wrap">
        <table className="pm-table">
          <thead className="pm-table-head">
            <tr>
              <th className="pm-th">Producto</th>
              <th className="pm-th">Categoría</th>
              <th className="pm-th">Atributos</th>
              <th className="pm-th">Precio</th>
              <th className="pm-th">Estado</th>
              <th className="pm-th-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="pm-table-body">
            {filteredProducts.map((product) => {
              const img = product.images.find((i) => i.isPrimary) ?? product.images[0];
              const schema = product.category?.attributeSchema ?? [];
              return (
                <tr key={product.id} className="pm-row">
                  <td className="pm-td">
                    <div className="pm-product-cell">
                      {img ? (
                        <img
                          src={resolveAssetUrl(img.url)}
                          alt={product.name}
                          className="pm-thumb"
                        />
                      ) : (
                        <div className="pm-thumb-placeholder">
                          🧉
                        </div>
                      )}
                      <div>
                        <p className="pm-product-name">{product.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="pm-td-cat">
                    {product.category?.name ?? "—"}
                  </td>
                  <td className="pm-td">
                    <div className="pm-attrs-chips">
                      {schema.map((field) => (
                        <span key={field.key} className="pm-attr-chip">
                          {field.label}:{" "}
                          {formatAttributeValue(field, product.attributes[field.key])}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="pm-td-price">
                    {formatPriceArs(product.price)}
                  </td>
                  <td className="pm-td">
                    <button
                      type="button"
                      onClick={() => handleToggleAvailable(product)}
                      className={
                        product.isAvailable ? "pm-status-available" : "pm-status-paused"
                      }
                    >
                      {product.isAvailable ? "Disponible" : "Pausado"}
                    </button>
                  </td>
                  <td className="pm-td-actions">
                    <button
                      type="button"
                      onClick={() => openEditForm(product)}
                      className="pm-btn-edit"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      className="pm-btn-delete"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={6} className="pm-td-empty">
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
