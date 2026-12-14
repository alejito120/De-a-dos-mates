import { useEffect, useState } from "react";
import { adminFetchStats, formatPriceArs, type StatsResponse } from "../../lib/api";

export default function StatsManager() {
  const [period, setPeriod] = useState("30d");
  const [excludeCancelled, setExcludeCancelled] = useState(true);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    adminFetchStats({ period, excludeCancelled })
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error cargando estadísticas");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [period, excludeCancelled]);

  const maxUnits = stats?.topProducts[0]?.totalUnits || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-yerba-900">Estadísticas de demanda</h2>
          <p className="text-sm text-stone-500">
            Ranking de los productos más solicitados por WhatsApp y demanda por categoría.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            <option value="7d">Últimos 7 días</option>
            <option value="30d">Últimos 30 días</option>
            <option value="90d">Últimos 90 días</option>
            <option value="all">Todo el historial</option>
          </select>

          <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeCancelled}
              onChange={(e) => setExcludeCancelled(e.target.checked)}
              className="accent-yerba-800"
            />
            Excluir cancelados
          </label>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading || !stats ? (
        <p className="text-sm text-stone-500">Calculando estadísticas...</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase text-stone-500">Pedidos generados</p>
              <p className="mt-2 text-3xl font-extrabold text-yerba-900">
                {stats.summary.totalOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase text-stone-500">Unidades solicitadas</p>
              <p className="mt-2 text-3xl font-extrabold text-yerba-900">
                {stats.summary.totalUnits}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase text-stone-500">Monto estimado</p>
              <p className="mt-2 text-3xl font-extrabold text-yerba-900">
                {formatPriceArs(stats.summary.totalEstimatedAmount)}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase text-stone-500">Ticket promedio</p>
              <p className="mt-2 text-3xl font-extrabold text-yerba-900">
                {formatPriceArs(stats.summary.averageOrderValue)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <h3 className="text-base font-bold text-stone-900">
                Ranking de productos más solicitados
              </h3>

              {stats.topProducts.length === 0 ? (
                <p className="mt-4 text-sm text-stone-500">
                  Todavía no hay productos solicitados en este período.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {stats.topProducts.map((item, index) => {
                    const widthPct = Math.max(8, Math.round((item.totalUnits / maxUnits) * 100));
                    return (
                      <div key={`${item.productName}-${index}`} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-yerba-100 text-xs font-extrabold text-yerba-900">
                              #{index + 1}
                            </span>
                            <span className="font-bold text-stone-900">{item.productName}</span>
                            <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] text-stone-600">
                              {item.categoryName}
                            </span>
                            {item.isDeleted && (
                              <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] text-stone-600">
                                Eliminado
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-stone-600">
                            <strong className="text-yerba-900">{item.totalUnits} u.</strong> ·{" "}
                            {item.orderCount} pedido(s) · {formatPriceArs(item.totalAmount)}
                          </div>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-yerba-700 transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
                <h3 className="text-base font-bold text-stone-900">Demanda por categoría</h3>
                {stats.byCategory.length === 0 ? (
                  <p className="mt-3 text-sm text-stone-500">Sin datos en el período.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-stone-100 text-sm">
                    {stats.byCategory.map((cat) => (
                      <li key={cat.categoryName} className="flex items-center justify-between py-2.5">
                        <div>
                          <p className="font-bold text-stone-900">{cat.categoryName}</p>
                          <p className="text-xs text-stone-500">{cat.orderCount} pedido(s)</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-yerba-900">{cat.totalUnits} u.</p>
                          <p className="text-xs text-stone-500">
                            {formatPriceArs(cat.totalAmount)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
                <h3 className="text-base font-bold text-stone-900">Pedidos por estado</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  <li className="flex justify-between">
                    <span className="text-stone-600">Pendiente WhatsApp</span>
                    <span className="font-bold">{stats.byStatus.PENDING_WHATSAPP ?? 0}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-stone-600">Confirmados</span>
                    <span className="font-bold">{stats.byStatus.CONFIRMED ?? 0}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-stone-600">En preparación</span>
                    <span className="font-bold">{stats.byStatus.PREPARING ?? 0}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-stone-600">Completados</span>
                    <span className="font-bold">{stats.byStatus.COMPLETED ?? 0}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-stone-600">Cancelados</span>
                    <span className="font-bold">{stats.byStatus.CANCELLED ?? 0}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
