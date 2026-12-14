import { useEffect, useMemo, useState } from "react";
import { fetchProducts, type Category, type Product } from "../lib/api";
import ProductCard from "./ProductCard";

interface Props {
  initialCategories: Category[];
  initialProducts: Product[];
  initialCategorySlug?: string;
}

const MATE_MATERIALS = ["Cuero", "Cuero crudo", "Madera"];

export default function CatalogExplorer({
  initialCategories,
  initialProducts,
  initialCategorySlug = "",
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug);
  const [sort, setSort] = useState("newest");
  const [attrFilters, setAttrFilters] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categorySourceProducts, setCategorySourceProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCategoryObj = useMemo(
    () => initialCategories.find((c) => c.slug === selectedCategory) ?? null,
    [initialCategories, selectedCategory]
  );

  // Fetch base list for the selected category (for Termos available models/colors and Mates models)
  useEffect(() => {
    let cancelled = false;
    if (!selectedCategory) return;

    fetchProducts({
      category: selectedCategory,
      available: selectedCategory === "termos" ? true : undefined,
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

  // Available dynamic options derived from category products + schema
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
      if (p.category?.slug === "termos" && p.isAvailable && p.attributes.modelo) {
        set.add(String(p.attributes.modelo));
      }
    }
    return Array.from(set).sort();
  }, [categorySourceProducts]);

  const availableTermoColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of categorySourceProducts) {
      if (p.category?.slug === "termos" && p.isAvailable && p.attributes.color) {
        set.add(String(p.attributes.color));
      }
    }
    return Array.from(set).sort();
  }, [categorySourceProducts]);

  // Fetch filtered products
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchProducts({
          category: selectedCategory || undefined,
          available: selectedCategory === "termos" ? true : undefined,
          sort: selectedCategory === "mates" ? sort : "newest",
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
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedCategory, sort, attrFilters]);

  const handleSelectCategory = (slug: string) => {
    setSelectedCategory(slug);
    setAttrFilters({});
    setSort("newest");
  };

  const hasActiveSubFilters =
    Object.values(attrFilters).some(Boolean) || sort !== "newest";

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 space-y-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">
            Elegí un tipo de producto
          </p>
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
        </div>

        {/* Filtros específicos para MATES */}
        {selectedCategory === "mates" && (
          <div className="grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Precio
              </label>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="newest">Destacados</option>
                <option value="price_asc">Mín a Máx (menor precio)</option>
                <option value="price_desc">Máx a Mín (mayor precio)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Material
              </label>
              <select
                value={attrFilters.material ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, material: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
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
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Modelo
              </label>
              <select
                value={attrFilters.modelo ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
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

        {/* Filtros específicos para YERBAS */}
        {selectedCategory === "yerbas" && (
          <div className="grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Intensidad
              </label>
              <select
                value={attrFilters.intensidad ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, intensidad: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="">Todas</option>
                <option value="Suave">Suave</option>
                <option value="Fuerte">Fuerte</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Cantidad
              </label>
              <select
                value={attrFilters.peso ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, peso: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="">Todas</option>
                <option value="500g">500g</option>
                <option value="1kg">1kg</option>
              </select>
            </div>
          </div>
        )}

        {/* Filtros específicos para TERMOS (solo disponibles) */}
        {selectedCategory === "termos" && (
          <div className="grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Modelo (disponibles)
              </label>
              <select
                value={attrFilters.modelo ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="">Todos los modelos disponibles</option>
                {availableTermoModels.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Color (disponibles)
              </label>
              <select
                value={attrFilters.color ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, color: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="">Todos los colores disponibles</option>
                {availableTermoColors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Filtros específicos para BOMBILLAS */}
        {selectedCategory === "bombillas" && (
          <div className="grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                Tipo de bombilla
              </label>
              <select
                value={attrFilters.modelo ?? ""}
                onChange={(e) =>
                  setAttrFilters((prev) => ({ ...prev, modelo: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-yerba-700"
              >
                <option value="">Todas</option>
                <option value="Bombilla">Bombilla</option>
                <option value="Bombillón">Bombillón</option>
              </select>
            </div>
          </div>
        )}

        {hasActiveSubFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => handleSelectCategory(selectedCategory)}
              className="rounded-xl border border-stone-300 px-3.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Limpiar filtros
            </button>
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
            Probá cambiar las opciones o volver a ver toda la categoría.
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
