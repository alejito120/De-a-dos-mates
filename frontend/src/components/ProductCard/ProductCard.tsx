import { useState } from "react";
import type { Product } from "../../lib/api";
import { formatPriceArs, resolveAssetUrl } from "../../lib/api";
import AddToCartButton from "../AddToCartButton/AddToCartButton";
import "./ProductCard.css";

interface Props {
  product: Product;
}

export default function ProductCard({ product }: Props) {
  const defaultImage = product.images.find((i) => i.isPrimary) ?? product.images[0] ?? null;
  const [selectedImageId, setSelectedImageId] = useState<number | null>(null);

  const activeImage =
    product.images.find((i) => i.id === selectedImageId) ?? defaultImage;

  const thumbs = product.images.slice(0, 5);

  return (
    <article
      data-component-id="card-action"
      data-component-type="card"
      data-component-variant="action"
      className="product-card"
    >
      <div className="product-card-top">
        <div className="product-card-media">
          <a
            href={`/productos/${product.slug}`}
            data-astro-prefetch="hover"
            className="product-card-media-link"
          >
            {activeImage ? (
              <img
                src={resolveAssetUrl(activeImage.url)}
                alt={activeImage.altText || product.name}
                loading="lazy"
                decoding="async"
                className="product-card-img"
              />
            ) : (
              <div className="product-card-placeholder">🧉</div>
            )}
          </a>

          {thumbs.length > 1 && (
            <div className="product-card-thumbs" role="group" aria-label="Fotos del producto">
              {thumbs.map((img, index) => {
                const isSelected = activeImage?.id === img.id;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageId(img.id)}
                    aria-label={`Foto ${index + 1}`}
                    aria-pressed={isSelected}
                    className={`product-card-thumb-dot ${
                      isSelected ? "product-card-thumb-active" : "product-card-thumb-idle"
                    }`}
                  >
                    <img
                      src={resolveAssetUrl(img.url)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="product-card-thumb-img"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <header className="product-card-header">
          <span className="product-card-category">
            {product.category?.name ?? "Producto"}
          </span>

          <h3 className="product-card-title">
            <a
              href={`/productos/${product.slug}`}
              data-astro-prefetch="hover"
              className="product-card-title-link"
            >
              {product.name}
            </a>
          </h3>

          {product.description && (
            <p className="product-card-desc">{product.description}</p>
          )}
        </header>
      </div>

      <footer className="product-card-footer">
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
          imageUrl={defaultImage?.url ?? null}
          isAvailable={product.isAvailable}
          compact
        />
      </footer>
    </article>
  );
}
