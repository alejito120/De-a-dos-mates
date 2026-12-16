import { useState } from "react";
import { fetchProducts, type Product } from "../../lib/api";
import ProductCard from "../ProductCard/ProductCard";
import "./FeaturedProductsSection.css";

interface Props {
  initialProducts: Product[];
  initialTotal: number;
  featuredOnly: boolean;
}

const PAGE_SIZE = 12;

export default function FeaturedProductsSection({
  initialProducts,
  initialTotal,
  featuredOnly,
}: Props) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMore = products.length < total;

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError(null);

    try {
      const res = await fetchProducts({
        featured: featuredOnly || undefined,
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
      setError(err instanceof Error ? err.message : "No se pudieron cargar más productos.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <div className="products-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {error && <div className="alert-error mt-4">{error}</div>}

      {hasMore && (
        <div className="load-more-row">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="load-more-btn"
          >
            <span>{loadingMore ? "Cargando..." : "Ver más"}</span>
            {!loadingMore && (
              <span className="material-symbols-outlined load-more-icon" aria-hidden="true">
                expand_more
              </span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
