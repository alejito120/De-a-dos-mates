import type { Product } from "../../lib/api";
import { formatAttributeValue, formatPriceArs, resolveAssetUrl } from "../../lib/api";
import AddToCartButton from "../AddToCartButton/AddToCartButton";
import "./ProductCard.css";

interface Props {
  product: Product;
}

export default function ProductCard({ product }: Props) {
  const primaryImage = product.images.find((i) => i.isPrimary) ?? product.images[0];
  const schema = product.category?.attributeSchema ?? [];
  const highlights = schema.slice(0, 2);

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

        <div className="product-card-badges">
          {product.category && (
            <span className="badge-category">{product.category.name}</span>
          )}
          {product.isFeatured && <span className="badge-featured">Destacado</span>}
        </div>

        {!product.isAvailable && <span className="badge-unavailable">Sin disponibilidad</span>}
      </a>

      <div className="product-card-body">
        <div>
          <a href={`/productos/${product.slug}`} className="product-card-title">
            {product.name}
          </a>

          {highlights.length > 0 && (
            <div className="product-card-attrs">
              {highlights.map((field) => (
                <span key={field.key} className="product-card-attr-chip">
                  {field.label}: {formatAttributeValue(field, product.attributes[field.key])}
                </span>
              ))}
            </div>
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
