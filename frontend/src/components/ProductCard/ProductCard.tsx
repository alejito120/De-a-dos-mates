import type { Product } from "../../lib/api";
import { formatPriceArs, resolveAssetUrl } from "../../lib/api";
import AddToCartButton from "../AddToCartButton/AddToCartButton";
import "./ProductCard.css";

interface Props {
  product: Product;
}

export default function ProductCard({ product }: Props) {
  const primaryImage = product.images.find((i) => i.isPrimary) ?? product.images[0];

  return (
    <article className="product-card">
      <a href={`/productos/${product.slug}`} className="product-card-media">
        {primaryImage ? (
          <img
            src={resolveAssetUrl(primaryImage.url)}
            alt={primaryImage.altText || product.name}
            loading="lazy"
            className="product-card-img"
          />
        ) : (
          <div className="product-card-placeholder">🧉</div>
        )}

        {!product.isAvailable && <span className="badge-unavailable">Sin disponibilidad</span>}
      </a>

      <div className="product-card-body">
        <div>
          <a href={`/productos/${product.slug}`} className="product-card-title">
            {product.name}
          </a>

          {product.description && (
            <p className="product-card-desc">{product.description}</p>
          )}
        </div>

        <div className="product-card-footer">
          <div className="product-price-row">
            <span className="product-price-main">{formatPriceArs(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="product-price-old">
                {formatPriceArs(product.compareAtPrice)}
              </span>
            )}
          </div>

          <AddToCartButton
            productId={product.id}
            slug={product.slug}
            name={product.name}
            categoryName={product.category?.name ?? "Producto"}
            price={product.price}
            imageUrl={primaryImage?.url ?? null}
            isAvailable={product.isAvailable}
            compact
          />
        </div>
      </div>
    </article>
  );
}
