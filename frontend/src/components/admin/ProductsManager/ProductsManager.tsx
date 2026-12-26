import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  adminCreateProduct,
  adminDeleteProduct,
  adminDeleteProductImage,
  adminSetPrimaryImage,
  adminUpdateProduct,
  adminUpdateProductStatus,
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
  onPatchProduct: (
    id: number,
    patch: Partial<Pick<Product, "isAvailable" | "isActive" | "isFeatured">>
  ) => void;
  onRemoveProduct: (id: number) => void;
}

interface PendingImage {
  file: File;
  previewUrl: string;
}

const MIN_PRODUCT_IMAGES = 1;
const MAX_PRODUCT_IMAGES = 3;
const ADMIN_PAGE_SIZE = 10;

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

export default function ProductsManager({
  products,
  categories,
  onRefresh,
  onPatchProduct,
  onRemoveProduct,
}: Props) {
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState(ADMIN_PAGE_SIZE);
  const [formState, setFormState] = useState<ProductFormState | null>(null);
  const [pendingFiles, setPendingFiles] = useState<PendingImage[]>([]);
  const [pendingPrimaryIndex, setPendingPrimaryIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearPendingFiles = (items: PendingImage[] = pendingFiles) => {
    for (const item of items) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setPendingFiles([]);
    setPendingPrimaryIndex(null);
  };

  useEffect(() => {
    return () => {
      for (const item of pendingFiles) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, [pendingFiles]);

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

  useEffect(() => {
    setVisibleCount(ADMIN_PAGE_SIZE);
  }, [search, filterCat]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const hasMoreAdminProducts = visibleCount < filteredProducts.length;

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === formState?.categoryId) ?? null,
    [categories, formState?.categoryId]
  );

  const openCreateForm = () => {
    const firstCat = categories[0];
    if (!firstCat) return;
    setError(null);
    clearPendingFiles();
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
    clearPendingFiles();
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

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    if (!formState) return;
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;

    const currentTotal = formState.existingImages.length + pendingFiles.length;
    const remainingSlots = MAX_PRODUCT_IMAGES - currentTotal;

    if (remainingSlots <= 0) {
      setError(`Cada producto puede tener como máximo ${MAX_PRODUCT_IMAGES} fotos.`);
      return;
    }

    if (picked.length > remainingSlots) {
      setError(
        `Solo podés agregar ${remainingSlots} foto(s) más (máximo ${MAX_PRODUCT_IMAGES} por producto).`
      );
    } else {
      setError(null);
    }

    const accepted = picked.slice(0, remainingSlots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    const nextPending = [...pendingFiles, ...accepted];
    setPendingFiles(nextPending);
    if (formState.existingImages.length === 0 && pendingPrimaryIndex === null && nextPending.length > 0) {
      setPendingPrimaryIndex(0);
    }
  };

  const handleRemovePendingFile = (index: number) => {
    const target = pendingFiles[index];
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const next = pendingFiles.filter((_, idx) => idx !== index);
    setPendingFiles(next);

    if (pendingPrimaryIndex === index) {
      setPendingPrimaryIndex(
        formState && formState.existingImages.length === 0 && next.length > 0 ? 0 : null
      );
    } else if (pendingPrimaryIndex !== null && pendingPrimaryIndex > index) {
      setPendingPrimaryIndex(pendingPrimaryIndex - 1);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState) return;

    const totalImages = formState.existingImages.length + pendingFiles.length;
    if (totalImages < MIN_PRODUCT_IMAGES) {
      setError(`Debés cargar al menos ${MIN_PRODUCT_IMAGES} foto para el producto.`);
      return;
    }
    if (totalImages > MAX_PRODUCT_IMAGES) {
      setError(`Cada producto puede tener como máximo ${MAX_PRODUCT_IMAGES} fotos.`);
      return;
    }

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
      if (formState.id !== null) {
        const res = await adminUpdateProduct(formState.id, payload);
        savedProduct = res.product;
        if (pendingFiles.length > 0) {
          await adminUploadProductImages(
            savedProduct.id,
            pendingFiles.map((p) => p.file),
            pendingPrimaryIndex
          );
        }
      } else {
        const res = await adminCreateProduct(payload);
        savedProduct = res.product;
        try {
          await adminUploadProductImages(
            savedProduct.id,
            pendingFiles.map((p) => p.file),
            pendingPrimaryIndex ?? 0
          );
        } catch (uploadErr) {
          await adminDeleteProduct(savedProduct.id).catch(() => {});
          throw uploadErr;
        }
      }

      await onRefresh();
      clearPendingFiles();
      setFormState(null);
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
    onRemoveProduct(product.id);
    try {
      await adminDeleteProduct(product.id);
    } catch (err) {
      await onRefresh();
      alert(err instanceof Error ? err.message : "No se pudo eliminar el producto");
    }
  };

  const handleToggleAvailable = async (product: Product) => {
    const prevValue = product.isAvailable;
    const nextValue = !prevValue;
    onPatchProduct(product.id, { isAvailable: nextValue });
    setFormState((prev) =>
      prev && prev.id === product.id ? { ...prev, isAvailable: nextValue } : prev
    );

    try {
      await adminUpdateProductStatus(product.id, { isAvailable: nextValue });
    } catch (err) {
      onPatchProduct(product.id, { isAvailable: prevValue });
      setFormState((prev) =>
        prev && prev.id === product.id ? { ...prev, isAvailable: prevValue } : prev
      );
      alert(err instanceof Error ? err.message : "Error actualizando stock");
    }
  };

  const handleToggleActive = async (product: Product) => {
    const prevValue = product.isActive;
    const nextValue = !prevValue;
    onPatchProduct(product.id, { isActive: nextValue });
    setFormState((prev) =>
      prev && prev.id === product.id ? { ...prev, isActive: nextValue } : prev
    );

    try {
      await adminUpdateProductStatus(product.id, { isActive: nextValue });
    } catch (err) {
      onPatchProduct(product.id, { isActive: prevValue });
      setFormState((prev) =>
        prev && prev.id === product.id ? { ...prev, isActive: prevValue } : prev
      );
      alert(err instanceof Error ? err.message : "Error actualizando visibilidad");
    }
  };

  const handleRemoveImage = async (productId: number, imageId: number) => {
    if (!formState || formState.existingImages.length <= MIN_PRODUCT_IMAGES) {
      setError(
        "El producto debe tener al menos una foto guardada. Subí y guardá otra antes de borrar esta."
      );
      return;
    }
    try {
      await adminDeleteProductImage(productId, imageId);
      setFormState((prev) => {
        if (!prev) return null;
        const remaining = prev.existingImages.filter((i) => i.id !== imageId);
        const hasPrimary = remaining.some((i) => i.isPrimary);
        return {
          ...prev,
          existingImages: hasPrimary
            ? remaining
            : remaining.map((img, idx) => (idx === 0 ? { ...img, isPrimary: true } : img)),
        };
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando imagen");
    }
  };

  const handleSetPrimary = async (productId: number, imageId: number) => {
    try {
      await adminSetPrimaryImage(productId, imageId);
      setPendingPrimaryIndex(null);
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
      setError(err instanceof Error ? err.message : "Error marcando foto de portada");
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
              onClick={() => {
                clearPendingFiles();
                setFormState(null);
              }}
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
              Fotos del producto ({formState.existingImages.length + pendingFiles.length}/
              {MAX_PRODUCT_IMAGES} · mínimo {MIN_PRODUCT_IMAGES}, máximo {MAX_PRODUCT_IMAGES} · JPG,
              PNG, WebP · máx 5 MB)
            </label>

            {(formState.existingImages.length > 0 || pendingFiles.length > 0) && (
              <div className="pm-images-grid">
                {formState.existingImages.map((img) => {
                  const isCover = img.isPrimary && pendingPrimaryIndex === null;
                  return (
                    <div
                      key={img.id}
                      className={`pm-image-card ${isCover ? "pm-image-card-cover" : ""}`}
                    >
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
                            isCover ? "pm-image-primary-active" : "pm-image-primary-idle"
                          }`}
                        >
                          {isCover ? "★ Portada" : "Elegir portada"}
                        </button>
                        <button
                          type="button"
                          disabled={formState.existingImages.length <= MIN_PRODUCT_IMAGES}
                          title={
                            formState.existingImages.length <= MIN_PRODUCT_IMAGES
                              ? "Subí y guardá otra foto antes de borrar la única imagen actual"
                              : "Borrar imagen"
                          }
                          onClick={() =>
                            formState.id !== null && handleRemoveImage(formState.id, img.id)
                          }
                          className="pm-image-delete-btn"
                        >
                          Borrar
                        </button>
                      </div>
                    </div>
                  );
                })}

                {pendingFiles.map((item, idx) => {
                  const isCover = pendingPrimaryIndex === idx;
                  return (
                    <div
                      key={`${item.file.name}-${idx}`}
                      className={`pm-image-card ${isCover ? "pm-image-card-cover" : ""}`}
                    >
                      <span className="pm-image-badge-pending">Nueva</span>
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="pm-image-preview"
                      />
                      <div className="pm-image-actions">
                        <button
                          type="button"
                          onClick={() => setPendingPrimaryIndex(idx)}
                          className={`pm-image-primary-btn ${
                            isCover ? "pm-image-primary-active" : "pm-image-primary-idle"
                          }`}
                        >
                          {isCover ? "★ Portada" : "Elegir portada"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemovePendingFile(idx)}
                          className="pm-image-delete-btn"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {formState.existingImages.length + pendingFiles.length < MAX_PRODUCT_IMAGES ? (
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFilesSelected}
                className="pm-file-input"
              />
            ) : (
              <p className="pm-images-hint">
                Alcanzaste el máximo de {MAX_PRODUCT_IMAGES} fotos para este producto. Quitá o
                borrá una si querés reemplazarla.
              </p>
            )}
          </div>

          <div className="pm-checks-row">
            <label className="pm-check-label">
              <input
                type="checkbox"
                checked={formState.isAvailable}
                onChange={(e) => setFormState({ ...formState, isAvailable: e.target.checked })}
                className="pm-checkbox"
              />
              En stock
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

          {!formState.isActive && (
            <p className="pm-hidden-warning">
              Atención: mientras "Visible en catálogo" esté desmarcado, este producto permanecerá
              oculto en la tienda pública.
            </p>
          )}

          <div className="pm-form-footer">
            <button
              type="button"
              onClick={() => {
                clearPendingFiles();
                setFormState(null);
              }}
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
            {visibleProducts.map((product) => {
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
                    <div className="pm-status-group">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(product)}
                        className={
                          product.isAvailable ? "pm-status-available" : "pm-status-paused"
                        }
                      >
                        {product.isAvailable ? "En stock" : "Sin stock"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(product)}
                        className={
                          product.isActive ? "pm-visibility-visible" : "pm-visibility-hidden"
                        }
                      >
                        {product.isActive ? "Visible" : "Oculto"}
                      </button>
                    </div>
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

      {hasMoreAdminProducts && (
        <div className="pm-load-more-row">
          <span className="pm-load-more-info">
            Mostrando {visibleProducts.length} de {filteredProducts.length} productos
          </span>
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + ADMIN_PAGE_SIZE)}
            className="pm-load-more-btn"
          >
            <span>Ver más</span>
            <span className="material-symbols-outlined pm-load-more-icon" aria-hidden="true">
              expand_more
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
