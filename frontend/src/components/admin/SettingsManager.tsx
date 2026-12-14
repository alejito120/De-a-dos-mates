import { useEffect, useState, type FormEvent } from "react";
import {
  adminChangePassword,
  adminUpdateSettings,
  fetchPublicSettings,
} from "../../lib/api";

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
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div>
          <h2 className="text-lg font-bold text-yerba-900">Configuración de la tienda</h2>
          <p className="text-xs text-stone-500">
            Número de WhatsApp al que llegan tanto los pedidos del carrito como el botón flotante.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
            Nombre del emprendimiento
          </label>
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
            Número de WhatsApp de ventas (sin + ni espacios)
          </label>
          <input
            type="text"
            required
            value={whatsappSalesPhone}
            onChange={(e) => setWhatsappSalesPhone(e.target.value)}
            placeholder="5493413633233"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <p className="mt-1 text-[11px] text-stone-400">
            Formato recomendado Argentina: 549 + código de área + número (ej. 5493413633233).
          </p>
        </div>

        {settingsMsg && <p className="text-sm font-semibold text-yerba-800">{settingsMsg}</p>}

        <button
          type="submit"
          disabled={savingSettings}
          className="rounded-xl bg-yerba-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-yerba-700 disabled:opacity-60 cursor-pointer"
        >
          {savingSettings ? "Guardando..." : "Guardar configuración"}
        </button>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div>
          <h2 className="text-lg font-bold text-yerba-900">Seguridad del administrador</h2>
          <p className="text-xs text-stone-500">Cambiá tu contraseña de acceso al panel.</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
            Contraseña actual
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-stone-600">
            Nueva contraseña (mín. 8 caracteres)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        {pwdMsg && <p className="text-sm font-semibold text-yerba-800">{pwdMsg}</p>}

        <button
          type="submit"
          disabled={savingPwd}
          className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-60 cursor-pointer"
        >
          {savingPwd ? "Actualizando..." : "Actualizar contraseña"}
        </button>
      </form>
    </div>
  );
}
