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
} from "../../../lib/api";
import ProductsManager from "../ProductsManager/ProductsManager";
import SettingsManager from "../SettingsManager/SettingsManager";
import "./AdminApp.css";

type AdminTab = "products" | "settings";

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
      fetchCategories(),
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

    Promise.all([adminMe(), loadCatalogData()])
      .then(([res]) => {
        setAdminUser(res.admin);
      })
      .catch(() => {
        setAdminToken(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const handlePatchProduct = (
    id: number,
    patch: Partial<Pick<Product, "isAvailable" | "isActive" | "isFeatured">>
  ) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleRemoveProduct = (id: number) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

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
    return <div className="admin-login-loading">Verificando sesión...</div>;
  }

  if (!adminUser) {
    return (
      <div className="admin-login-screen">
        <div className="admin-login-card">
          <div className="admin-login-header">
            <img src="/logo.png" alt="De a dos mates" className="admin-login-logo" />
            <h1 className="admin-login-title">Gestión · De a dos mates</h1>
            <p className="admin-login-subtitle">
              Ingresá con tu usuario administrador para gestionar los productos de la tienda.
            </p>
          </div>

          {loginError && <div className="alert-error">{loginError}</div>}

          <form onSubmit={handleLogin} className="admin-login-form">
            <div>
              <label className="admin-label">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="admin-login-input"
              />
            </div>

            <div>
              <label className="admin-label">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="admin-login-input"
              />
            </div>

            <button type="submit" disabled={loggingIn} className="admin-login-submit">
              {loggingIn ? "Ingresando..." : "Ingresar al panel"}
            </button>
          </form>

          <div className="admin-login-footer">
            <a href="/" className="admin-login-back">
              ← Volver a la tienda
            </a>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "products", label: "Productos" },
    { id: "settings", label: "Configuración" },
  ];

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-header-brand">
            <img src="/logo.png" alt="De a dos mates" className="admin-header-logo" />
            <div>
              <h1 className="admin-header-title">Panel de Gestión · De a dos mates</h1>
              <p className="admin-header-session">Sesión: {adminUser.email}</p>
            </div>
          </div>

          <div className="admin-header-actions">
            <a href="/" className="admin-header-store-btn">
              Ver tienda
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="admin-header-logout-btn"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <nav className="admin-tabs-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`admin-tab ${
                activeTab === tab.id ? "admin-tab-active" : "admin-tab-idle"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="admin-main">
        {activeTab === "products" && (
          <ProductsManager
            products={products}
            categories={categories}
            onRefresh={loadCatalogData}
            onPatchProduct={handlePatchProduct}
            onRemoveProduct={handleRemoveProduct}
          />
        )}
        {activeTab === "settings" && <SettingsManager />}
      </main>
    </div>
  );
}
