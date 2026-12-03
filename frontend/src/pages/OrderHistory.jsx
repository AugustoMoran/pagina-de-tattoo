import React, { useEffect } from 'react';
import { useGetMyOrdersQuery } from '../services/ordersApi';
import { formatCurrency } from '../utils/formatCurrency';
import { deliveryShortLabel } from '../utils/studioContact';
import { Link } from 'react-router-dom';

const STATUS_LABELS = {
  pendiente: { label: 'Pendiente', color: 'bg-yellow-500/15 text-yellow-300' },
  preparando: { label: 'Preparando', color: 'bg-primary-400/15 text-primary-300' },
  enviado: { label: 'Enviado', color: 'bg-white/10 text-ink' },
  entregado: { label: 'Entregado', color: 'bg-[#25D366]/15 text-[#3DDC78]' },
  cancelado: { label: 'Cancelado', color: 'bg-red-500/15 text-red-300' },
};

const PAY_LABELS = {
  pendiente: { label: 'Pendiente', color: 'bg-yellow-500/15 text-yellow-300' },
  aprobado: { label: 'Aprobado', color: 'bg-[#25D366]/15 text-[#3DDC78]' },
  rechazado: { label: 'Rechazado', color: 'bg-red-500/15 text-red-300' },
};

const OrderHistory = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const { data, isLoading } = useGetMyOrdersQuery();

  if (isLoading) return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="card p-5 animate-pulse space-y-3">
          <div className="h-4 bg-pearl rounded w-1/3" />
          <div className="h-3 bg-pearl rounded w-1/4" />
        </div>
      ))}
    </div>
  );

  const orders = data?.orders || [];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <p className="section-kicker mb-1">Cuenta</p>
      <h1 className="section-title mb-8">Mis pedidos</h1>

      {orders.length === 0 ? (
        <div className="text-center text-ink-soft py-16">
          <p className="mb-4">No tenés pedidos aún.</p>
          <Link to="/insumos" className="btn-primary">Ver insumos</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const envio = STATUS_LABELS[order.estadoEnvio] || STATUS_LABELS.pendiente;
            const pago = PAY_LABELS[order.estadoPago] || PAY_LABELS.pendiente;

            return (
              <div key={order._id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-mono font-bold text-ink">{order.codigo}</p>
                    <p className="text-xs text-ink-soft mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString('es-AR', { dateStyle: 'long' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatCurrency(order.total)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mb-3">
                  <span className={`badge text-xs ${envio.color}`}>{envio.label}</span>
                  <span className={`badge text-xs ${pago.color}`}>Pago: {pago.label}</span>
                  <span className="badge bg-white/5 text-ink-soft text-xs capitalize">{order.metodoPago}</span>
                  {deliveryShortLabel(order.tipoEntrega) && (
                    <span className="badge bg-primary-400/15 text-primary-300 text-xs">{deliveryShortLabel(order.tipoEntrega)}</span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-ink-soft">
                  {order.items?.slice(0, 3).map((item) => (
                    <span key={`${item.nombre}-${item.color || ''}-${item.talla || ''}`} className="truncate max-w-[180px]">
                      {item.nombre}{item.descripcion ? ` · ${item.descripcion}` : ''}
                    </span>
                  ))}
                  {order.items?.length > 3 && <span>+{order.items.length - 3} más</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OrderHistory;
