import { useEffect, useMemo, useRef, useState } from "react";
import { fetchProducts, type Category, type Product } from "../../lib/api";
import ProductCard from "../ProductCard/ProductCard";
import "./CatalogExplorer.css";

interface Props {
  initialCategories: Category[];
  initialProducts: Product[];
  initialTotal?: number;
  initialCategorySlug?: string;
}

const MATE_MATERIALS = ["Cuero", "Cuero crudo", "Madera"];
const PAGE_SIZE = 12;

export default function CatalogExplorer({
  initialCategories,
  initialProducts,
  initialTotal,
  initialCategorySlug = "",
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug);
  const [sort, setSort] = useState("newest");
  const [attrFilters, setAttrFilters] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [total, setTotal] = useState<number>(initialTotal ?? initialProducts.length);
  const [page, setPage] = useState(1);
  const [categorySourceProducts, setCategorySourceProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  const activeCategoryObj = useMemo(
    () => initialCategories.find((c) => c.slug === selectedCategory) ?? null,
    [initialCategories, selectedCategory]
  );

  useEffect(() => {
    let cancelled = false;
    if (!selectedCategory) return;

    fetchProducts({
      category: selectedCategory || undefined,
      limit: 100,
    })
      .then((res) => {
        if (!cancelled) setCategorySourceProducts(res.products);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [selectedCategory]);

  const mateModels = useMemo(() => {
    const schemaField = activeCategoryObj?.attributeSchema.find((f) => f.key === "modelo");
    const set = new Set<string>(schemaField?.options ?? []);
    for (const p of categorySourceProducts) {
      if (p.category?.slug === "mates" && p.attributes.modelo) {
        set.add(String(p.attributes.modelo));
      }
    }
    return Array.from(set);
  }, [activeCategoryObj, categorySourceProducts]);

  const availableTermoModels = useMemo(() => {
    const set = new Set<string>();
    for (const p of categorySourceProducts) {
      if (p.category?.slug === "termos" && p.attributes.modelo) {
        set.add(String(p.attributes.modelo));
      }
    }
    return Array.from(set).sort();
  }, [categorySourceProducts]);

  const availableTermoColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of categorySourceProducts) {
      if (p.category?.slug === "termos" && p.attributes.color) {
        set.add(String(p.attributes.color));
      }
    }
    return Array.from(set).sort();
  }, [categorySourceProducts]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setPage(1);

    fetchProducts({
      category: selectedCategory || undefined,
      sort: selectedCategory === "mates" ? sort : "newest",
      attributes: attrFilters,
      page: 1,
      limit: PAGE_SIZE,
    })
      .then((res) => {
        if (!cancelled) {
          setProducts(res.products);
          setTotal(res.pagination.total);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error cargando el catálogo");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategory, sort, attrFilters]);

  const handleSelectCategory = (slug: string) => {
    setSelectedCategory(slug);
    setAttrFilters({});
    setSort("newest");
  };

  const hasActiveSubFilters =
    Object.values(attrFilters).some(Boolean) || sort !== "newest";
  const hasMore = products.length < total;

  const handleLoadMore = async () => {
    if (loadingMore || loading || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError(null);

    try {
      const res = await fetchProducts({
        category: selectedCategory || undefined,
        sort: selectedCategory === "mates" ? sort : "newest",
        attributes: attrFilters,
        page: nextPage,
        limit: PAGE_SIZE,
      });
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const incoming = res.products.filter((p) => !seen.has(p.id));
        return [...prev, ...incoming];
      });
      setTotal(res.pagination.total);
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando más productos");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="catalog-explorer">
      <aside className="catalog-sidebar" aria-label="Filtros del catálogo">
        <div className="catalog-filters-card">
          <div>
            <p className="filter-section-label">Categorías</p>
            <div className="filter-pills-col">
              <button
                type="button"
                onClick={() => handleSelectCategory("")}
                className={`category-pill ${
                  selectedCategory === "" ? "category-pill-active" : "category-pill-idle"
                }`}
              >
                Todos
              </button>
              {initialCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.slug)}
                  className={`category-pill ${
                    selectedCategory === cat.slug ? "category-pill-active" : "category-pill-idle"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {selectedCategory === "mates" && (
            <div className="filter-fields-col">
              <div>
                <label className="filter-label">Precio</label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="filter-select"
                >
                  <option value="newest">Destacados</option>
                  <option value="price_asc">Mín a Máx (menor precio)</option>
                  <option value="price_desc">Máx a Mín (mayor precio)</option>
                </select>
              </div>

              <div>
                <label className="filter-label">Material</label>
                <select
                  value={attrFilters.material ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, material: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todos</option>
                  {MATE_MATERIALS.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="filter-label">Modelo</label>
                <select
                  value={attrFilters.modelo ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todos</option>
                  {mateModels.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {selectedCategory === "yerbas" && (
            <div className="filter-fields-col">
              <div>
                <label className="filter-label">Intensidad</label>
                <select
                  value={attrFilters.intensidad ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, intensidad: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todas</option>
                  <option value="Suave">Suave</option>
                  <option value="Fuerte">Fuerte</option>
                </select>
              </div>

              <div>
                <label className="filter-label">Cantidad</label>
                <select
                  value={attrFilters.peso ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, peso: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todas</option>
                  <option value="500g">500g</option>
                  <option value="1kg">1kg</option>
                </select>
              </div>
            </div>
          )}

          {selectedCategory === "termos" && (
            <div className="filter-fields-col">
              <div>
                <label className="filter-label">Modelo</label>
                <select
                  value={attrFilters.modelo ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todos</option>
                  {availableTermoModels.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="filter-label">Color</label>
                <select
                  value={attrFilters.color ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, color: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todos</option>
                  {availableTermoColors.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {selectedCategory === "bombillas" && (
            <div className="filter-fields-col">
              <div>
                <label className="filter-label">Tipo de bombilla</label>
                <select
                  value={attrFilters.modelo ?? ""}
                  onChange={(e) =>
                    setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                  }
                  className="filter-select"
                >
                  <option value="">Todas</option>
                  <option value="Bombilla">Bombilla</option>
                  <option value="Bombillón">Bombillón</option>
                </select>
              </div>
            </div>
          )}

          {hasActiveSubFilters && (
            <div className="filter-reset-row">
              <button
                type="button"
                onClick={() => handleSelectCategory(selectedCategory)}
                className="filter-reset-btn"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="catalog-results">
        {error && <div className="alert-error">{error}</div>}

        {loading && products.length === 0 ? (
          <div className="catalog-grid">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="catalog-skeleton" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="empty-box">
            <p className="catalog-empty-title">
              No encontramos productos con esos filtros
            </p>
            <p className="catalog-empty-subtitle">
              Probá cambiar las opciones o volver a ver toda la categoría.
            </p>
          </div>
        ) : (
          <>
            <div className={`catalog-grid ${loading ? "catalog-grid-loading" : ""}`}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {hasMore && (
              <div className="catalog-load-more-row">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore || loading}
                  className="catalog-load-more-btn"
                >
                  <span>{loadingMore ? "Cargando..." : "Ver más"}</span>
                  {!loadingMore && (
                    <span className="material-symbols-outlined catalog-load-more-icon" aria-hidden="true">
                      expand_more
                    </span>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
