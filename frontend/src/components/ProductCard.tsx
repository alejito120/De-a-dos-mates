import type { Product } from "../lib/api";
import { formatAttributeValue, formatPriceArs, resolveAssetUrl } from "../lib/api";
import AddToCartButton from "./AddToCartButton";

interface Props {
  product: Product;
}

export default function ProductCard({ product }: Props) {
  const primaryImage = product.images.find((i) => i.isPrimary) ?? product.images[0];
  const schema = product.category?.attributeSchema ?? [];
  const highlights = schema.slice(0, 2);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
      <a href={`/productos/${product.slug}`} className="relative block aspect-square overflow-hidden bg-stone-100">
        {primaryImage ? (
          <img
            src={resolveAssetUrl(primaryImage.url)}
            alt={primaryImage.altText || product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-yerba-50 text-5xl">
            🧉
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.category && (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-yerba-900 backdrop-blur-xs">
              {product.category.name}
            </span>
          )}
          {product.isFeatured && (
            <span className="rounded-full bg-cuero-500 px-2.5 py-1 text-[11px] font-semibold text-white">
              Destacado
            </span>
          )}
        </div>

        {!product.isAvailable && (
          <span className="absolute inset-x-3 bottom-3 rounded-lg bg-stone-900/80 py-1 text-center text-xs font-semibold text-white">
            Sin disponibilidad
          </span>
        )}
      </a>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <a
            href={`/productos/${product.slug}`}
            className="line-clamp-2 text-base font-bold text-stone-900 hover:text-yerba-700"
          >
            {product.name}
          </a>

          {highlights.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {highlights.map((field) => (
                <span
                  key={field.key}
                  className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-600"
                >
                  {field.label}: {formatAttributeValue(field, product.attributes[field.key])}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-yerba-900">
              {formatPriceArs(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-stone-400 line-through">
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
