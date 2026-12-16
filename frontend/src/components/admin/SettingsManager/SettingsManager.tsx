import { useEffect, useState, type FormEvent } from "react";
import {
  adminChangePassword,
  adminUpdateAccount,
  adminUpdateSettings,
  fetchPublicSettings,
  setAdminToken,
  type AdminProfile,
} from "../../../lib/api";
import "./SettingsManager.css";

interface Props {
  adminUser: AdminProfile;
  onAdminUpdated: (admin: AdminProfile) => void;
}

export default function SettingsManager({ adminUser, onAdminUpdated }: Props) {
  const [whatsappSalesPhone, setWhatsappSalesPhone] = useState("5493413633233");
  const [storeName, setStoreName] = useState("De a dos mates");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const [email, setEmail] = useState(adminUser.email);
  const [recoveryPhone, setRecoveryPhone] = useState(adminUser.recoveryPhone ?? "");
  const [accountPassword, setAccountPassword] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setEmail(adminUser.email);
    setRecoveryPhone(adminUser.recoveryPhone ?? "");
  }, [adminUser.email, adminUser.recoveryPhone]);

  useEffect(() => {
    fetchPublicSettings()
      .then((s) => {
        setWhatsappSalesPhone(s.whatsappSalesPhone);
        setStoreName(s.storeName);
      })
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsFeedback(null);
    try {
      const updated = await adminUpdateSettings({ whatsappSalesPhone, storeName });
      setWhatsappSalesPhone(updated.whatsappSalesPhone);
      setStoreName(updated.storeName);
      setSettingsFeedback({ ok: true, text: "Configuración guardada correctamente." });
    } catch (err) {
      setSettingsFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Error guardando configuración",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateAccount = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    setAccountFeedback(null);
    try {
      const res = await adminUpdateAccount({
        email: email.trim(),
        recoveryPhone: recoveryPhone.trim() || null,
        currentPassword: accountPassword,
      });
      setAdminToken(res.token);
      onAdminUpdated(res.admin);
      setAccountPassword("");
      setAccountFeedback({ ok: true, text: res.message });
    } catch (err) {
      setAccountFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "No se pudieron actualizar los datos",
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);

    if (newPassword !== confirmPassword) {
      setPwdFeedback({ ok: false, text: "La nueva contraseña y su confirmación no coinciden." });
      return;
    }

    setSavingPwd(true);
    try {
      await adminChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdFeedback({ ok: true, text: "Contraseña actualizada correctamente." });
    } catch (err) {
      setPwdFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "No se pudo cambiar la contraseña",
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="settings-grid">
      <form onSubmit={handleSaveSettings} className="admin-card">
        <div>
          <h2 className="settings-heading">Configuración de la tienda</h2>
          <p className="settings-desc">
            Número de WhatsApp al que llegan tanto los pedidos del carrito como el botón flotante.
          </p>
        </div>

        <div>
          <label className="admin-label">Nombre del emprendimiento</label>
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="admin-input"
          />
        </div>

        <div>
          <label className="admin-label">
            Número de WhatsApp de ventas (sin + ni espacios)
          </label>
          <input
            type="text"
            required
            value={whatsappSalesPhone}
            onChange={(e) => setWhatsappSalesPhone(e.target.value)}
            placeholder="5493413633233"
            className="admin-input"
          />
          <p className="settings-hint">
            Formato recomendado Argentina: 549 + código de área + número (ej. 5493413633233).
          </p>
        </div>

        {settingsFeedback && (
          <p className={settingsFeedback.ok ? "settings-feedback" : "settings-error"}>
            {settingsFeedback.text}
          </p>
        )}

        <button type="submit" disabled={savingSettings} className="admin-btn-primary">
          {savingSettings ? "Guardando..." : "Guardar configuración"}
        </button>
      </form>

      <form onSubmit={handleUpdateAccount} className="admin-card">
        <div>
          <h2 className="settings-heading">Gmail y teléfono de recuperación</h2>
          <p className="settings-desc">
            Modificá tu correo (Gmail) de acceso al panel y el teléfono asociado para recuperar tu
            contraseña.
          </p>
        </div>

        <div>
          <label className="admin-label">Gmail / Correo de acceso</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tuemail@gmail.com"
            className="admin-input"
          />
        </div>

        <div>
          <label className="admin-label">Teléfono de recuperación (sin + ni espacios)</label>
          <input
            type="text"
            value={recoveryPhone}
            onChange={(e) => setRecoveryPhone(e.target.value)}
            placeholder="5493413633233"
            className="admin-input"
          />
          <p className="settings-hint">
            Se utiliza si necesitás recuperar la contraseña por teléfono / WhatsApp.
          </p>
        </div>

        <div>
          <label className="admin-label">Contraseña actual (para confirmar)</label>
          <input
            type="password"
            required
            value={accountPassword}
            onChange={(e) => setAccountPassword(e.target.value)}
            className="admin-input"
          />
        </div>

        {accountFeedback && (
          <p className={accountFeedback.ok ? "settings-feedback" : "settings-error"}>
            {accountFeedback.text}
          </p>
        )}

        <button type="submit" disabled={savingAccount} className="admin-btn-primary">
          {savingAccount ? "Guardando..." : "Guardar Gmail y teléfono"}
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="admin-card settings-card-full">
        <div>
          <h2 className="settings-heading">Cambiar contraseña</h2>
          <p className="settings-desc">Cambiá tu contraseña de acceso al panel.</p>
        </div>

        <div className="settings-pwd-grid">
          <div>
            <label className="admin-label">Contraseña actual</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="admin-input"
            />
          </div>

          <div>
            <label className="admin-label">Nueva contraseña (mín. 8 caracteres)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="admin-input"
            />
          </div>

          <div>
            <label className="admin-label">Confirmar nueva contraseña</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="admin-input"
            />
          </div>
        </div>

        {pwdFeedback && (
          <p className={pwdFeedback.ok ? "settings-feedback" : "settings-error"}>
            {pwdFeedback.text}
          </p>
        )}

        <div>
          <button type="submit" disabled={savingPwd} className="admin-btn-dark">
            {savingPwd ? "Actualizando..." : "Actualizar contraseña"}
          </button>
        </div>
      </form>
    </div>
  );
}
