import { useEffect, useState, type FormEvent } from "react";
import {
  adminLogin,
  adminMe,
  fetchCategories,
  fetchProducts,
  getAdminToken,
  setAdminToken,
  type Category,
  type Product,
} from "../../lib/api";
import ProductsManager from "./ProductsManager";
import CategoriesManager from "./CategoriesManager";
import OrdersManager from "./OrdersManager";
import StatsManager from "./StatsManager";
import SettingsManager from "./SettingsManager";

type AdminTab = "products" | "categories" | "orders" | "stats" | "settings";

export default function AdminApp() {
  const [adminUser, setAdminUser] = useState<{
    id: number;
    email: string;
    name: string;
    role: string;
  } | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [email, setEmail] = useState("admin@deadosmates.com");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("products");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const loadCatalogData = async () => {
    const [cats, prodsRes] = await Promise.all([
      fetchCategories(true),
      fetchProducts({ includeInactive: true, limit: 100 }),
    ]);
    setCategories(cats);
    setProducts(prodsRes.products);
  };

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    adminMe()
      .then(async (res) => {
        setAdminUser(res.admin);
        await loadCatalogData();
      })
      .catch(() => {
        setAdminToken(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await adminLogin(email, password);
      setAdminToken(res.token);
      setAdminUser(res.admin);
      setPassword("");
      await loadCatalogData();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAdminUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-crema text-sm text-stone-600">
        Verificando sesión...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-crema px-4">
        <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-md space-y-6">
          <div className="text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-yerba-800 text-2xl text-white">
              🧉
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-yerba-900">
              Gestión · De a dos mates
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              Ingresá con tu usuario administrador para gestionar productos y estadísticas.
            </p>
          </div>

          {loginError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-yerba-800 px-4 py-3 text-sm font-bold text-white hover:bg-yerba-700 disabled:opacity-60 cursor-pointer"
            >
              {loggingIn ? "Ingresando..." : "Ingresar al panel"}
            </button>
          </form>

          <div className="text-center">
            <a href="/" className="text-xs font-semibold text-yerba-800 hover:underline">
              ← Volver a la tienda
            </a>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "products", label: "Productos" },
    { id: "categories", label: "Categorías" },
    { id: "orders", label: "Pedidos" },
    { id: "stats", label: "Estadísticas" },
    { id: "settings", label: "Configuración" },
  ];

  return (
    <div className="min-h-screen bg-crema">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-yerba-800 text-lg text-white">
              🧉
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-yerba-900">
                Panel de Gestión · De a dos mates
              </h1>
              <p className="text-xs text-stone-500">Sesión: {adminUser.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Ver tienda
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-4 py-3 text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                activeTab === tab.id
                  ? "border-yerba-800 text-yerba-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {activeTab === "products" && (
          <ProductsManager
            products={products}
            categories={categories}
            onRefresh={loadCatalogData}
          />
        )}
        {activeTab === "categories" && (
          <CategoriesManager categories={categories} onRefresh={loadCatalogData} />
        )}
        {activeTab === "orders" && <OrdersManager />}
        {activeTab === "stats" && <StatsManager />}
        {activeTab === "settings" && <SettingsManager />}
      </main>
    </div>
  );
}
