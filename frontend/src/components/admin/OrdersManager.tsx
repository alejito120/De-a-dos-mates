import { useEffect, useState } from "react";
import {
  adminDeleteOrder,
  adminFetchOrders,
  adminUpdateOrderStatus,
  formatPriceArs,
  type OrderDTO,
} from "../../lib/api";

const STATUS_LABELS: Record<string, { label: string; badge: string }> = {
  PENDING_WHATSAPP: { label: "Pendiente WhatsApp", badge: "bg-amber-100 text-amber-800" },
  CONFIRMED: { label: "Confirmado", badge: "bg-blue-100 text-blue-800" },
  PREPARING: { label: "En preparación", badge: "bg-purple-100 text-purple-800" },
  COMPLETED: { label: "Completado", badge: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Cancelado", badge: "bg-red-100 text-red-800" },
};

export default function OrdersManager() {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetchOrders({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando pedidos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  const handleStatusChange = async (orderId: number, nextStatus: string) => {
    try {
      const res = await adminUpdateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo actualizar el estado");
    }
  };

  const handleDeleteOrder = async (order: OrderDTO) => {
    if (!window.confirm(`¿Eliminar el pedido #${order.orderNumber}?`)) return;
    try {
      await adminDeleteOrder(order.id);
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo eliminar el pedido");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-yerba-900">Pedidos hacia WhatsApp</h2>
        <p className="text-sm text-stone-500">
          Historial de carritos confirmados por clientes y seguimiento de estado.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadOrders()}
          placeholder="Buscar por código o nombre del cliente..."
          className="flex-1 min-w-52 rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
        >
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABELS).map(([key, info]) => (
            <option key={key} value={key}>
              {info.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={loadOrders}
          className="rounded-xl bg-yerba-800 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          Buscar
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500">Cargando pedidos...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Todavía no hay pedidos registrados con esos filtros.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusInfo = STATUS_LABELS[order.status] ?? {
              label: order.status,
              badge: "bg-stone-100 text-stone-700",
            };
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-yerba-900">#{order.orderNumber}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusInfo.badge}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-stone-900">
                      Cliente: {order.customerName}
                      {order.customerPhone ? ` · Tel: ${order.customerPhone}` : ""}
                    </p>
                    <p className="text-xs text-stone-400">
                      {new Date(order.createdAt).toLocaleString("es-AR")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {Object.entries(STATUS_LABELS).map(([key, info]) => (
                        <option key={key} value={key}>
                          {info.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(order)}
                      className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                <ul className="divide-y divide-stone-100 rounded-xl bg-stone-50 px-3 py-2 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-1.5">
                      <span>
                        <strong>{item.quantity}x</strong> {item.productName}{" "}
                        <span className="text-xs text-stone-500">({item.categoryName})</span>
                      </span>
                      <span className="font-semibold text-stone-900">
                        {formatPriceArs(item.subtotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.customerNotes && (
                  <p className="text-xs text-stone-600">
                    <strong>Notas:</strong> {order.customerNotes}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-stone-100 pt-2 text-sm font-bold text-yerba-900">
                  <span>Total del pedido</span>
                  <span>{formatPriceArs(order.totalAmount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
