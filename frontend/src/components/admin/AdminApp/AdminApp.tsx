import { useEffect, useState, type FormEvent } from "react";
import {
  adminForgotPassword,
  adminLogin,
  adminMe,
  adminResetPassword,
  fetchCategories,
  fetchProducts,
  getAdminToken,
  setAdminToken,
  type AdminProfile,
  type Category,
  type Product,
} from "../../../lib/api";
import ProductsManager from "../ProductsManager/ProductsManager";
import SettingsManager from "../SettingsManager/SettingsManager";
import "./AdminApp.css";

type AdminTab = "products" | "settings";
type AuthView = "login" | "forgot_request" | "forgot_verify";
type RecoveryChannel = "email" | "phone";

export default function AdminApp() {
  const [adminUser, setAdminUser] = useState<AdminProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [authView, setAuthView] = useState<AuthView>("login");
  const [email, setEmail] = useState("admin@deadosmates.com");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [recoveryChannel, setRecoveryChannel] = useState<RecoveryChannel>("email");
  const [recoveryIdentifier, setRecoveryIdentifier] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryNewPassword, setRecoveryNewPassword] = useState("");
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<{
    message: string;
    devCode?: string;
    whatsappUrl?: string;
  } | null>(null);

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
    setLoginSuccess(null);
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

  const openRecovery = () => {
    setLoginError(null);
    setLoginSuccess(null);
    setRecoveryError(null);
    setRecoveryInfo(null);
    setRecoveryCode("");
    setRecoveryNewPassword("");
    setRecoveryConfirmPassword("");
    setRecoveryIdentifier(recoveryChannel === "email" ? email : "");
    setAuthView("forgot_request");
  };

  const handleChannelChange = (channel: RecoveryChannel) => {
    setRecoveryChannel(channel);
    setRecoveryError(null);
    setRecoveryIdentifier(channel === "email" ? email : "");
  };

  const handleRequestRecovery = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryLoading(true);
    setRecoveryError(null);
    setRecoveryInfo(null);
    try {
      const res = await adminForgotPassword({
        channel: recoveryChannel,
        identifier: recoveryIdentifier.trim(),
      });
      setRecoveryInfo({
        message: res.message,
        devCode: res.devCode,
        whatsappUrl: res.whatsappUrl,
      });
      setAuthView("forgot_verify");
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : "No se pudo solicitar el código de recuperación"
      );
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (recoveryNewPassword !== recoveryConfirmPassword) {
      setRecoveryError("La nueva contraseña y su confirmación no coinciden.");
      return;
    }

    setRecoveryLoading(true);
    try {
      const res = await adminResetPassword({
        channel: recoveryChannel,
        identifier: recoveryIdentifier.trim(),
        code: recoveryCode.trim(),
        newPassword: recoveryNewPassword,
      });
      if (recoveryChannel === "email") {
        setEmail(recoveryIdentifier.trim());
      }
      setPassword("");
      setRecoveryInfo(null);
      setLoginSuccess(res.message);
      setAuthView("login");
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : "No se pudo restablecer la contraseña"
      );
    } finally {
      setRecoveryLoading(false);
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
              {authView === "login"
                ? "Ingresá con tu usuario administrador para gestionar los productos de la tienda."
                : "Recuperá el acceso a tu cuenta usando tu Gmail o número de teléfono."}
            </p>
          </div>

          {authView === "login" && (
            <>
              {loginError && <div className="alert-error">{loginError}</div>}
              {loginSuccess && <div className="admin-alert-success">{loginSuccess}</div>}

              <form onSubmit={handleLogin} className="admin-login-form">
                <div>
                  <label className="admin-label">Gmail / Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="admin-login-input"
                  />
                </div>

                <div>
                  <div className="admin-label-row">
                    <label className="admin-label">Contraseña</label>
                    <button
                      type="button"
                      onClick={openRecovery}
                      className="admin-forgot-link"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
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
            </>
          )}

          {authView === "forgot_request" && (
            <>
              {recoveryError && <div className="alert-error">{recoveryError}</div>}

              <div className="admin-channel-tabs" role="group" aria-label="Método de recuperación">
                <button
                  type="button"
                  onClick={() => handleChannelChange("email")}
                  className={`admin-channel-btn ${
                    recoveryChannel === "email"
                      ? "admin-channel-active"
                      : "admin-channel-idle"
                  }`}
                >
                  Por Gmail
                </button>
                <button
                  type="button"
                  onClick={() => handleChannelChange("phone")}
                  className={`admin-channel-btn ${
                    recoveryChannel === "phone"
                      ? "admin-channel-active"
                      : "admin-channel-idle"
                  }`}
                >
                  Por teléfono
                </button>
              </div>

              <form onSubmit={handleRequestRecovery} className="admin-login-form">
                <div>
                  <label className="admin-label">
                    {recoveryChannel === "email"
                      ? "Gmail / Correo registrado"
                      : "Teléfono de recuperación (con código de país)"}
                  </label>
                  <input
                    type={recoveryChannel === "email" ? "email" : "text"}
                    required
                    value={recoveryIdentifier}
                    onChange={(e) => setRecoveryIdentifier(e.target.value)}
                    placeholder={
                      recoveryChannel === "email" ? "tuemail@gmail.com" : "5493413633233"
                    }
                    className="admin-login-input"
                  />
                </div>

                <button type="submit" disabled={recoveryLoading} className="admin-login-submit">
                  {recoveryLoading ? "Enviando código..." : "Enviar código de recuperación"}
                </button>

                <button
                  type="button"
                  onClick={() => setAuthView("login")}
                  className="admin-recovery-back-btn"
                >
                  ← Volver al inicio de sesión
                </button>
              </form>
            </>
          )}

          {authView === "forgot_verify" && (
            <>
              {recoveryError && <div className="alert-error">{recoveryError}</div>}

              {recoveryInfo && (
                <div className="admin-recovery-notice">
                  <p>{recoveryInfo.message}</p>
                  {recoveryInfo.devCode && (
                    <p className="admin-recovery-dev-code">
                      Código generado (entorno local): <strong>{recoveryInfo.devCode}</strong>
                    </p>
                  )}
                  {recoveryInfo.whatsappUrl && (
                    <a
                      href={recoveryInfo.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-recovery-wa-link"
                    >
                      Abrir código por WhatsApp →
                    </a>
                  )}
                </div>
              )}

              <form onSubmit={handleResetPassword} className="admin-login-form">
                <div>
                  <label className="admin-label">Código de 6 dígitos</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="123456"
                    className="admin-login-input font-mono tracking-widest"
                  />
                </div>

                <div>
                  <label className="admin-label">Nueva contraseña (mín. 8 caracteres)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={recoveryNewPassword}
                    onChange={(e) => setRecoveryNewPassword(e.target.value)}
                    className="admin-login-input"
                  />
                </div>

                <div>
                  <label className="admin-label">Confirmar nueva contraseña</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={recoveryConfirmPassword}
                    onChange={(e) => setRecoveryConfirmPassword(e.target.value)}
                    className="admin-login-input"
                  />
                </div>

                <button type="submit" disabled={recoveryLoading} className="admin-login-submit">
                  {recoveryLoading ? "Restableciendo..." : "Restablecer contraseña"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryError(null);
                    setAuthView("forgot_request");
                  }}
                  className="admin-recovery-back-btn"
                >
                  ← Solicitar otro código
                </button>
              </form>
            </>
          )}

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
          />
        )}
        {activeTab === "settings" && (
          <SettingsManager adminUser={adminUser} onAdminUpdated={setAdminUser} />
        )}
      </main>
    </div>
  );
}
