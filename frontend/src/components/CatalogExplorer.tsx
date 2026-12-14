import { useEffect, useMemo, useState } from "react";
import {
  fetchProducts,
  type Category,
  type CategoryAttributeField,
  type Product,
} from "../lib/api";
import ProductCard from "./ProductCard";

interface Props {
  initialCategories: Category[];
  initialProducts: Product[];
  initialCategorySlug?: string;
}

export default function CatalogExplorer({
  initialCategories,
  initialProducts,
  initialCategorySlug = "",
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [attrFilters, setAttrFilters] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCategoryObj = useMemo(
    () => initialCategories.find((c) => c.slug === selectedCategory) ?? null,
    [initialCategories, selectedCategory]
  );

  const filterableFields: CategoryAttributeField[] = useMemo(() => {
    if (!activeCategoryObj) return [];
    return activeCategoryObj.attributeSchema.filter(
      (f) => f.type === "select" || f.type === "boolean"
    );
  }, [activeCategoryObj]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchProducts({
          category: selectedCategory || undefined,
          search: search.trim() || undefined,
          sort,
          available: availableOnly || undefined,
          attributes: attrFilters,
          limit: 60,
        });
        if (!cancelled) {
          setProducts(res.products);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error cargando el catálogo");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedCategory, search, sort, availableOnly, attrFilters]);

  const handleSelectCategory = (slug: string) => {
    setSelectedCategory(slug);
    setAttrFilters({});
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSelectCategory("")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition cursor-pointer ${
              selectedCategory === ""
                ? "bg-yerba-800 text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            Todos
          </button>
          {initialCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCategory(cat.slug)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                selectedCategory === cat.slug
                  ? "bg-yerba-800 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mate, yerba, termo..."
            className="rounded-xl border border-stone-300 bg-crema px-3.5 py-2 text-sm outline-none focus:border-yerba-700"
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-stone-300 bg-crema px-3.5 py-2 text-sm outline-none focus:border-yerba-700"
          >
            <option value="newest">Destacados y recientes</option>
            <option value="price_asc">Menor precio</option>
            <option value="price_desc">Mayor precio</option>
            <option value="name_asc">Nombre A - Z</option>
          </select>

          <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-crema px-3.5 py-2 text-sm text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="h-4 w-4 accent-yerba-800"
            />
            Solo disponibles
          </label>

          {Object.values(attrFilters).some(Boolean) && (
            <button
              type="button"
              onClick={() => setAttrFilters({})}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Limpiar filtros de categoría
            </button>
          )}
        </div>

        {filterableFields.length > 0 && (
          <div className="mt-4 grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            {filterableFields.map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                  {field.label}
                </label>
                {field.type === "boolean" ? (
                  <select
                    value={attrFilters[field.key] ?? ""}
                    onChange={(e) =>
                      setAttrFilters((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
                  >
                    <option value="">Todos</option>
                    <option value="true">Sí</option>
                    <option value="false">No</option>
                  </select>
                ) : (
                  <select
                    value={attrFilters[field.key] ?? ""}
                    onChange={(e) =>
                      setAttrFilters((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
                  >
                    <option value="">Todos</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-stone-200" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
          <p className="text-lg font-bold text-stone-800">No encontramos productos con esos filtros</p>
          <p className="mt-1 text-sm text-stone-500">
            Probá limpiar la búsqueda o cambiar de categoría.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
