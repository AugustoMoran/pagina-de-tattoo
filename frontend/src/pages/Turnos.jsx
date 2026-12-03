import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetArtistsQuery,
  useGetArtistAvailabilityQuery,
  useGetSettingsQuery,
  useCreateAppointmentMutation,
} from '../services/studioApi';
import { useGetProductsQuery } from '../services/productsApi';
import useAuth from '../hooks/useAuth';
import SEO from '../components/common/SEO';
import { formatCurrency } from '../utils/formatCurrency';
import { mapsUrlFor, studioAddress } from '../utils/studioContact';
import { FaWhatsapp, FaCreditCard } from 'react-icons/fa';
import toast from 'react-hot-toast';

const Turnos = () => {
  const { user, isAuthenticated } = useAuth();
  const { data: artists = [] } = useGetArtistsQuery();
  const { data: settings } = useGetSettingsQuery();
  const [createAppointment, { isLoading }] = useCreateAppointmentMutation();
  const { data: suggestedData } = useGetProductsQuery({ sugerirEnTurno: true, linea: 'insumo', limit: 24 });
  const suggested = suggestedData?.products || [];

  const [artistaId, setArtistaId] = useState('');
  const [fechaHora, setFechaHora] = useState('');
  const [metodoPago, setMetodoPago] = useState('whatsapp');
  const [picked, setPicked] = useState({});
  const [form, setForm] = useState({
    nombreCliente: user?.nombre || '',
    emailCliente: user?.email || '',
    telefonoCliente: user?.telefono || '',
    notas: '',
  });
  const [result, setResult] = useState(null);

  const range = useMemo(() => {
    const from = new Date();
    const to = new Date();
    to.setDate(to.getDate() + 45);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const { data: availability, isFetching: loadingSlots } = useGetArtistAvailabilityQuery(
    { id: artistaId, ...range },
    { skip: !artistaId }
  );

  const slots = availability?.slots || [];

  const slotsByDay = useMemo(() => {
    const map = {};
    for (const iso of slots) {
      const d = new Date(iso);
      const key = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
      if (!map[key]) map[key] = [];
      map[key].push(iso);
    }
    return map;
  }, [slots]);

  const unitPrice = (product) => Number(product.precioOferta || product.precio || 0);

  const extrasTotal = suggested.reduce((sum, product) => {
    const pick = picked[product._id];
    if (!pick?.on) return sum;
    return sum + unitPrice(product) * (pick.cantidad || 1);
  }, 0);
  const senia = Number(settings?.montoSenia ?? 0);
  const chargeTotal = senia + extrasTotal;

  const toggleProduct = (product) => {
    setPicked((prev) => {
      const current = prev[product._id];
      if (current?.on) return { ...prev, [product._id]: { ...current, on: false } };
      const tallas = product.atributos?.usaTallas ? product.tallas?.habilitadas || [] : [];
      const medidas = product.atributos?.usaMedidas ? product.medidas?.habilitadas || [] : [];
      const colores = product.atributos?.usaColores
        ? (product.colores || []).filter((c) => c.habilitado !== false)
        : [];
      return {
        ...prev,
        [product._id]: {
          on: true,
          cantidad: 1,
          talla: tallas.length === 1 ? tallas[0] : '',
          medida: medidas.length === 1 ? medidas[0] : '',
          color: colores.length === 1 ? colores[0].nombre : '',
        },
      };
    });
  };

  const patchPick = (id, patch) => {
    setPicked((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!artistaId || !fechaHora) {
      toast.error('Elegí artista y horario');
      return;
    }
    const items = [];
    for (const product of suggested) {
      const pick = picked[product._id];
      if (!pick?.on) continue;
      if (product.atributos?.usaTallas && !pick.talla) {
        toast.error(`Elegí un talle de ${product.nombre}`);
        return;
      }
      if (product.atributos?.usaMedidas && !pick.medida) {
        toast.error(`Elegí la medida de ${product.nombre}`);
        return;
      }
      if (product.atributos?.usaColores && !pick.color) {
        toast.error(`Elegí un color de ${product.nombre}`);
        return;
      }
      items.push({
        producto: product._id,
        cantidad: pick.cantidad || 1,
        talla: pick.talla || '',
        medida: pick.medida || '',
        color: pick.color || '',
      });
    }
    try {
      const res = await createAppointment({
        artistaId,
        fechaHora,
        metodoPago,
        items,
        ...form,
      }).unwrap();
      setResult(res);
      toast.success('Turno solicitado');
      if (metodoPago === 'whatsapp' && res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank');
      }
      if (metodoPago === 'mercadopago' && res.mpData?.initPoint) {
        window.location.href = res.mpData.initPoint;
      }
    } catch (err) {
      toast.error(err?.data?.message || 'No se pudo solicitar el turno');
    }
  };

  if (result && metodoPago === 'whatsapp') {
    return (
      <div className="page-wrap py-16 max-w-lg mx-auto text-center">
        <SEO title="Turno solicitado | MDFK Tattoo" />
        <p className="section-kicker mb-2">Listo</p>
        <h1 className="section-title mb-3">Turno solicitado</h1>
        <p className="text-ink-soft text-sm mb-2">
          Código <span className="text-primary-400 font-semibold">{result.appointment?.codigo}</span>
        </p>
        <p className="text-ink-soft text-sm mb-3">
          Quedó pendiente de confirmación. Ya te abrimos WhatsApp para coordinar los detalles con el estudio.
        </p>
        <p className="text-sm text-ink-soft mb-8">
          Nos encontrás en{' '}
          <a
            href={mapsUrlFor(studioAddress(settings))}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-400 font-medium hover:underline"
          >
            {studioAddress(settings)}
          </a>
          .
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="btn-primary inline-flex items-center justify-center gap-2">
            <FaWhatsapp /> Abrir WhatsApp
          </a>
          <Link to="/" className="btn-secondary">Volver al inicio</Link>
        </div>
        {!isAuthenticated && (
          <p className="text-xs text-ink-soft mt-8">
            ¿Querés seguir tus pedidos y turnos?{' '}
            <Link to="/registro" className="text-primary-400 underline">Registrate</Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="page-wrap py-10 max-w-3xl">
      <SEO title="Reservar turno | MDFK Tattoo" description="Pedí tu turno con seña en MDFK Tattoo." />

      <div className="mb-10">
        <p className="section-kicker mb-1">Agenda</p>
        <h1 className="section-title mb-2">Reservar turno</h1>
        <p className="text-ink-soft text-sm">
          Seña actual:{' '}
          <span className="text-ink font-semibold">
            {formatCurrency(settings?.montoSenia ?? 0)}
          </span>
          . Si sumás insumos, se cobran junto con la seña. El estudio confirma el turno y los detalles.
        </p>
        <p className="text-sm text-ink-soft mt-3">
          El estudio está en{' '}
          <a
            href={mapsUrlFor(studioAddress(settings))}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-400 font-medium hover:underline"
          >
            {studioAddress(settings)}
          </a>
          .
        </p>
      </div>

      {!isAuthenticated && (
        <div className="mb-6 p-4 rounded-xl border border-surface-border bg-surface text-sm text-ink-soft">
          Podés reservar como invitado. Si ya tenés cuenta,{' '}
          <Link to="/login" className="text-primary-400 underline">iniciá sesión</Link>
          {' '}o{' '}
          <Link to="/registro" className="text-primary-400 underline">registrate</Link>.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <div>
          <label className="block text-sm font-semibold mb-3">1. Artista</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {artists.map((a) => (
              <button
                key={a._id}
                type="button"
                onClick={() => { setArtistaId(a._id); setFechaHora(''); }}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  artistaId === a._id
                    ? 'border-primary-400 bg-primary-400/10'
                    : 'border-surface-border bg-surface hover:border-ink/30'
                }`}
              >
                <p className="font-semibold text-ink">{a.nombre}</p>
                {a.especialidades?.length > 0 && (
                  <p className="text-xs text-ink-soft mt-1">{a.especialidades.join(' · ')}</p>
                )}
              </button>
            ))}
            {artists.length === 0 && (
              <p className="text-sm text-ink-soft col-span-2">Todavía no hay artistas cargados.</p>
            )}
          </div>
        </div>

        {artistaId && (
          <div>
            <label className="block text-sm font-semibold mb-3">2. Horario disponible</label>
            {loadingSlots ? (
              <p className="text-sm text-ink-soft">Cargando horarios…</p>
            ) : Object.keys(slotsByDay).length === 0 ? (
              <p className="text-sm text-ink-soft">No hay horarios libres en las próximas semanas.</p>
            ) : (
              <div className="space-y-5 max-h-80 overflow-y-auto pr-1">
                {Object.entries(slotsByDay).map(([day, daySlots]) => (
                  <div key={day}>
                    <p className="text-xs uppercase tracking-wider text-ink-soft mb-2 capitalize">{day}</p>
                    <div className="flex flex-wrap gap-2">
                      {daySlots.map((iso) => {
                        const t = new Date(iso).toLocaleTimeString('es-AR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => setFechaHora(iso)}
                            className={`px-3 py-1.5 text-sm rounded-lg border ${
                              fechaHora === iso
                                ? 'border-primary-400 text-primary-400'
                                : 'border-surface-border text-ink hover:border-ink/40'
                            }`}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {suggested.length > 0 && (
          <div>
            <label className="block text-sm font-semibold mb-1">3. Insumos recomendados</label>
            <p className="text-xs text-ink-soft mb-3">
              Opcionales. Se suman al pago de la seña. El estudio te contacta para los detalles, no hay entrega que coordinar.
            </p>
            <div className="space-y-3">
              {suggested.map((product) => {
                const pick = picked[product._id] || { on: false, cantidad: 1, talla: '', medida: '', color: '' };
                const tallas = product.atributos?.usaTallas ? product.tallas?.habilitadas || [] : [];
                const medidas = product.atributos?.usaMedidas ? product.medidas?.habilitadas || [] : [];
                const colores = product.atributos?.usaColores
                  ? (product.colores || []).filter((c) => c.habilitado !== false)
                  : [];
                return (
                  <div
                    key={product._id}
                    className={`rounded-xl border p-4 ${pick.on ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border bg-surface'}`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pick.on}
                        onChange={() => toggleProduct(product)}
                      />
                      {product.imagenes?.[0]?.url && (
                        <img src={product.imagenes[0].url} alt="" className="w-12 h-12 rounded-lg object-cover" />
                      )}
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-ink truncate">{product.nombre}</span>
                        <span className="block text-xs text-ink-soft">{formatCurrency(unitPrice(product))}</span>
                      </span>
                    </label>
                    {pick.on && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <label className="text-xs text-ink-soft">
                          Cantidad
                          <input
                            type="number"
                            min={1}
                            max={product.stock}
                            value={pick.cantidad}
                            onChange={(e) => patchPick(product._id, {
                              cantidad: Math.max(1, Math.min(product.stock, Number(e.target.value) || 1)),
                            })}
                            className="input-field mt-1 py-1.5"
                          />
                        </label>
                        {tallas.length > 0 && (
                          <label className="text-xs text-ink-soft">
                            Talle
                            <select
                              value={pick.talla}
                              onChange={(e) => patchPick(product._id, { talla: e.target.value })}
                              className="input-field mt-1 py-1.5"
                            >
                              <option value="">Elegir</option>
                              {tallas.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                          </label>
                        )}
                        {medidas.length > 0 && (
                          <label className="text-xs text-ink-soft">
                            {product.medidas?.etiqueta || 'Medida'}
                            <select
                              value={pick.medida}
                              onChange={(e) => patchPick(product._id, { medida: e.target.value })}
                              className="input-field mt-1 py-1.5"
                            >
                              <option value="">Elegir</option>
                              {medidas.map((m) => <option key={m} value={m}>{m}{product.medidas?.unidad || ''}</option>)}
                            </select>
                          </label>
                        )}
                        {colores.length > 0 && (
                          <label className="text-xs text-ink-soft">
                            Color
                            <select
                              value={pick.color}
                              onChange={(e) => patchPick(product._id, { color: e.target.value })}
                              className="input-field mt-1 py-1.5"
                            >
                              <option value="">Elegir</option>
                              {colores.map((c) => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
                            </select>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold mb-3">{suggested.length ? '4' : '3'}. Tus datos</label>
          </div>
          <input
            className="input-field"
            placeholder="Nombre"
            required
            value={form.nombreCliente}
            onChange={(e) => setForm({ ...form, nombreCliente: e.target.value })}
          />
          <input
            className="input-field"
            placeholder="Teléfono"
            required
            value={form.telefonoCliente}
            onChange={(e) => setForm({ ...form, telefonoCliente: e.target.value })}
          />
          <input
            className="input-field sm:col-span-2"
            type="email"
            placeholder="Email"
            required
            value={form.emailCliente}
            onChange={(e) => setForm({ ...form, emailCliente: e.target.value })}
          />
          <textarea
            className="input-field sm:col-span-2"
            rows={3}
            placeholder="Notas (idea, tamaño, zona…)"
            value={form.notas}
            onChange={(e) => setForm({ ...form, notas: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">{suggested.length ? '5' : '4'}. Pago</label>
          <p className="text-xs text-ink-soft mb-3">
            Seña {formatCurrency(senia)}
            {extrasTotal > 0 ? ` + insumos ${formatCurrency(extrasTotal)}` : ''}.
            Total {formatCurrency(chargeTotal)}.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMetodoPago('whatsapp')}
              className={`flex items-center gap-3 p-4 rounded-xl border ${
                metodoPago === 'whatsapp' ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border'
              }`}
            >
              <FaWhatsapp className="text-[#25D366]" size={22} />
              <div className="text-left">
                <p className="font-semibold text-sm">WhatsApp</p>
                <p className="text-xs text-ink-soft">Coordinás el pago con el estudio</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMetodoPago('mercadopago')}
              className={`flex items-center gap-3 p-4 rounded-xl border ${
                metodoPago === 'mercadopago' ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border'
              }`}
            >
              <FaCreditCard className="text-sky-400" size={20} />
              <div className="text-left">
                <p className="font-semibold text-sm">Mercado Pago</p>
                <p className="text-xs text-ink-soft">Pagás la seña y los insumos online</p>
              </div>
            </button>
          </div>
        </div>

        <button type="submit" disabled={isLoading} className="btn-primary w-full sm:w-auto">
          {isLoading ? 'Enviando…' : `Solicitar turno · ${formatCurrency(chargeTotal)}`}
        </button>
      </form>
    </div>
  );
};

export default Turnos;
