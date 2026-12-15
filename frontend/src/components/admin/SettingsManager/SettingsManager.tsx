import { useEffect, useState, type FormEvent } from "react";
import {
  adminChangePassword,
  adminUpdateSettings,
  fetchPublicSettings,
} from "../../../lib/api";
import "./SettingsManager.css";

export default function SettingsManager() {
  const [whatsappSalesPhone, setWhatsappSalesPhone] = useState("5493413633233");
  const [storeName, setStoreName] = useState("De a dos mates");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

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
    setSettingsMsg(null);
    try {
      const updated = await adminUpdateSettings({ whatsappSalesPhone, storeName });
      setWhatsappSalesPhone(updated.whatsappSalesPhone);
      setStoreName(updated.storeName);
      setSettingsMsg("Configuración guardada correctamente.");
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : "Error guardando configuración");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    setPwdMsg(null);
    try {
      await adminChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPwdMsg("Contraseña actualizada correctamente.");
    } catch (err) {
      setPwdMsg(err instanceof Error ? err.message : "No se pudo cambiar la contraseña");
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

        {settingsMsg && <p className="settings-feedback">{settingsMsg}</p>}

        <button type="submit" disabled={savingSettings} className="admin-btn-primary">
          {savingSettings ? "Guardando..." : "Guardar configuración"}
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="admin-card">
        <div>
          <h2 className="settings-heading">Seguridad del administrador</h2>
          <p className="settings-desc">Cambiá tu contraseña de acceso al panel.</p>
        </div>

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

        {pwdMsg && <p className="settings-feedback">{pwdMsg}</p>}

        <button type="submit" disabled={savingPwd} className="admin-btn-dark">
          {savingPwd ? "Actualizando..." : "Actualizar contraseña"}
        </button>
      </form>
    </div>
  );
}
