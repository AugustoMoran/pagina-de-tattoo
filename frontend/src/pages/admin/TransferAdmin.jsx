import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../../services/studioApi';
import toast from 'react-hot-toast';

const EMPTY = {
  transferenciaActiva: false,
  transferenciaAlias: '',
  transferenciaTitular: '',
  transferenciaCbu: '',
  transferenciaDescuento: 0,
};

const TransferAdmin = () => {
  const { data: settings, isLoading } = useGetSettingsQuery();
  const [updateSettings, { isLoading: isUpdating }] = useUpdateSettingsMutation();
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    if (!settings) return;
    setForm({
      transferenciaActiva: Boolean(settings.transferenciaActiva),
      transferenciaAlias: settings.transferenciaAlias || '',
      transferenciaTitular: settings.transferenciaTitular || '',
      transferenciaCbu: settings.transferenciaCbu || '',
      transferenciaDescuento: Number(settings.transferenciaDescuento) || 0,
    });
  }, [settings]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const alias = form.transferenciaAlias.trim();
    const descuento = Math.min(100, Math.max(0, Number(form.transferenciaDescuento) || 0));
    if (form.transferenciaActiva && !alias) {
      toast.error('Cargá el alias para activar la transferencia');
      return;
    }
    try {
      await updateSettings({
        transferenciaActiva: form.transferenciaActiva,
        transferenciaAlias: alias,
        transferenciaTitular: form.transferenciaTitular.trim(),
        transferenciaCbu: form.transferenciaCbu.trim(),
        transferenciaDescuento: descuento,
      }).unwrap();
      toast.success('Pago por transferencia actualizado');
    } catch (err) {
      toast.error(err?.data?.message || 'No se pudo guardar');
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <p className="text-ink-soft">Cargando…</p>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-2xl font-bold mb-2">Transferencias</h1>
      <p className="text-sm text-ink-soft mb-6 max-w-xl">
        El alias, el titular y el descuento se muestran en el checkout. El pedido queda pendiente hasta que verifiques el comprobante por WhatsApp.
      </p>
      <form onSubmit={handleSubmit} className="card p-6 max-w-xl space-y-4">
        <label className="flex items-center gap-3 p-4 rounded-xl border border-surface-border cursor-pointer">
          <input
            type="checkbox"
            checked={form.transferenciaActiva}
            onChange={(e) => set('transferenciaActiva', e.target.checked)}
            className="w-4 h-4 accent-primary-400"
          />
          <span className="text-sm font-medium text-ink">Mostrar esta opción en el checkout</span>
        </label>

        <div>
          <label className="text-sm font-medium mb-1 block">Alias</label>
          <input
            className="input-field"
            value={form.transferenciaAlias}
            onChange={(e) => set('transferenciaAlias', e.target.value)}
            placeholder="mdfk.tattoo"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Titular</label>
            <input
              className="input-field"
              value={form.transferenciaTitular}
              onChange={(e) => set('transferenciaTitular', e.target.value)}
              placeholder="Nombre de la cuenta"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">CBU / CVU</label>
            <input
              className="input-field"
              value={form.transferenciaCbu}
              onChange={(e) => set('transferenciaCbu', e.target.value)}
              placeholder="Opcional"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Descuento sobre los productos (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            className="input-field max-w-[160px]"
            value={form.transferenciaDescuento}
            onChange={(e) => set('transferenciaDescuento', e.target.value)}
          />
          <p className="text-xs text-ink-soft mt-1">
            Se aplica al subtotal después del cupón. Podés dejarlo en 0. El envío no entra en este descuento.
          </p>
        </div>

        <div className="rounded-xl border border-surface-border bg-pearl p-4 text-sm">
          <p className="font-medium text-ink mb-1">Así lo ve el cliente</p>
          <p className="text-ink-soft">
            Transferencia bancaria
            {Number(form.transferenciaDescuento) > 0 ? ` · ${Number(form.transferenciaDescuento)}% de descuento` : ''}
          </p>
          <p className="text-ink-soft mt-1">Alias: {form.transferenciaAlias.trim() || '— todavía sin alias —'}</p>
          {form.transferenciaTitular.trim() && (
            <p className="text-ink-soft">Titular: {form.transferenciaTitular.trim()}</p>
          )}
        </div>

        <button type="submit" className="btn-primary" disabled={isUpdating}>
          {isUpdating ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </AdminLayout>
  );
};

export default TransferAdmin;
