import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import { useGetAllOrdersQuery, useUpdateOrderMutation, useFinalizeOrderMutation, useDeleteOrderMutation } from '../../services/ordersApi';
import { formatCurrency } from '../../utils/formatCurrency';
import { deliveryNote, deliveryShortLabel } from '../../utils/studioContact';
import toast from 'react-hot-toast';
import { HiOutlineCheckCircle, HiOutlineTrash, HiOutlineChevronDown, HiOutlineChevronUp } from 'react-icons/hi';

const ENVIO_OPTIONS = ['pendiente', 'preparando', 'enviado', 'entregado', 'cancelado'];
const PAGO_OPTIONS = ['pendiente', 'aprobado', 'rechazado', 'reembolsado'];

const METODO_BADGE = {
  mercadopago: 'bg-primary-400/15 text-primary-300',
  whatsapp: 'bg-[#25D366]/15 text-[#3DDC78]',
  transferencia: 'bg-amber-500/15 text-amber-300',
  pendiente: 'bg-white/5 text-ink-soft',
};

const METODO_LABEL = {
  mercadopago: 'Mercado Pago',
  whatsapp: 'WhatsApp',
  transferencia: 'Transferencia',
  pendiente: 'Pendiente',
};

const OrdersAdmin = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const { data, isLoading, isFetching } = useGetAllOrdersQuery({ page, limit: 15 });
  const [updateOrder] = useUpdateOrderMutation();
  const [finalizeOrder, { isLoading: finalizing }] = useFinalizeOrderMutation();
  const [deleteOrder] = useDeleteOrderMutation();
  const [finalizingId, setFinalizingId] = useState(null);

  const handleUpdate = async (id, payload) => {
    try {
      await updateOrder({ id, ...payload }).unwrap();
      toast.success('Pedido actualizado');
    } catch {
      toast.error('Error al actualizar');
    }
  };

  const handleFinalize = async (order, force = false) => {
    const isRejectedOrCanceled = ['rechazado', 'cancelado'].includes(order.estadoPago);
    
    let confirmMsg;
    if (isRejectedOrCanceled) {
      confirmMsg = `¿Finalizar el pedido ${order.codigo} (${order.estadoPago})? El stock no será modificado.`;
    } else {
      confirmMsg = force
        ? `⚠️ El stock es insuficiente. ¿Descontar de todas formas y dejar stock en negativo?`
        : `¿Descontar el stock del pedido ${order.codigo}? Esta acción no se puede deshacer.`;
    }
    
    if (!window.confirm(confirmMsg)) return;
    setFinalizingId(order._id);
    try {
      const result = await finalizeOrder({ id: order._id, force }).unwrap();
      if (isRejectedOrCanceled) {
        toast.success(`Pedido ${order.estadoPago} finalizado`);
      } else if (result.agotados?.length > 0) {
        const nombres = result.agotados.map((p) => p.nombre).join(', ');
        toast(
          (t) => (
            <span>
              ⚠️ Sin stock: <strong>{nombres}</strong>.{' '}
              <button
                className="underline font-medium"
                onClick={() => { toast.dismiss(t.id); navigate('/admin/productos?sinStock=1'); }}
              >
                Ver productos
              </button>
            </span>
          ),
          { duration: 8000 }
        );
      } else {
        toast.success('Stock descontado correctamente');
      }
    } catch (err) {
      if (err?.data?.code === 'STOCK_INSUFICIENTE') {
        toast.error(err.data.message, { duration: 4000 });
        // Offer force option
        handleFinalize(order, true);
        return;
      }
      toast.error(err?.data?.message || 'Error al finalizar pedido');
    } finally {
      setFinalizingId(null);
    }
  };

  const handleDelete = async (order) => {
    if (!window.confirm(`¿Eliminar el pedido ${order.codigo} del historial? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteOrder(order._id).unwrap();
      toast.success('Pedido eliminado del historial');
    } catch (err) {
      toast.error(err?.data?.message || 'Error al eliminar');
    }
  };

  return (
    <AdminLayout>
      <h1 className="font-display text-2xl font-bold mb-6">Pedidos</h1>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-border text-left text-ink-soft">
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Método</th>
              <th className="px-4 py-3 font-medium">Entrega</th>
              <th className="px-4 py-3 font-medium">Pago</th>
              <th className="px-4 py-3 font-medium">Envío</th>
              <th className="px-4 py-3 font-medium">Fecha</th>
              <th className="px-4 py-3 font-medium">Acción</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}><td colSpan={9} className="px-4 py-4"><div className="h-4 bg-white/5 rounded animate-pulse" /></td></tr>
              ))
            ) : (data?.orders || []).map((order) => (
              <React.Fragment key={order._id}>
                <tr className="border-b border-surface-border/60 last:border-0 hover:bg-white/5">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setExpandedOrderId(expandedOrderId === order._id ? null : order._id)}
                      className="p-1 hover:bg-white/10 rounded inline-flex mr-2 text-ink-soft"
                    >
                      {expandedOrderId === order._id ? <HiOutlineChevronUp size={16} /> : <HiOutlineChevronDown size={16} />}
                    </button>
                    <span className="font-mono font-bold text-primary-400">{order.codigo}</span>
                  </td>
                <td className="px-4 py-3 text-ink max-w-[140px] truncate">
                  {order.usuario ? `${order.usuario.nombre} ${order.usuario.apellido}` : order.guestData?.nombre}
                </td>
                <td className="px-4 py-3 font-medium text-ink">{formatCurrency(order.total)}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${METODO_BADGE[order.metodoPago] || METODO_BADGE.pendiente}`}>
                    {METODO_LABEL[order.metodoPago] || order.metodoPago}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {deliveryShortLabel(order.tipoEntrega) ? (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${order.tipoEntrega === 'envio' ? 'bg-white/10 text-ink' : 'bg-primary-400/15 text-primary-300'}`}>
                      {deliveryShortLabel(order.tipoEntrega)}
                    </span>
                  ) : (
                    <span className="text-xs text-ink-soft">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={order.estadoPago}
                    onChange={(e) => handleUpdate(order._id, { estadoPago: e.target.value })}
                    className="text-xs border border-surface-border rounded-lg px-2 py-1.5 bg-surface text-ink [color-scheme:dark]"
                  >
                    {PAGO_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={order.estadoEnvio}
                    onChange={(e) => handleUpdate(order._id, { estadoEnvio: e.target.value })}
                    className="text-xs border border-surface-border rounded-lg px-2 py-1.5 bg-surface text-ink [color-scheme:dark]"
                  >
                    {ENVIO_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3 text-ink-soft text-xs whitespace-nowrap">
                  {new Date(order.createdAt).toLocaleDateString('es-AR')}
                </td>
                <td className="px-4 py-3">
                  {!order.stockDeducido && ['aprobado', 'rechazado', 'cancelado'].includes(order.estadoPago) && (order.estadoPago !== 'aprobado' || order.estadoEnvio === 'entregado' || order.estadoEnvio === 'enviado') ? (
                    <button
                      onClick={() => handleFinalize(order)}
                      disabled={finalizingId === order._id || finalizing}
                      className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#25D366] text-white hover:bg-[#1ebe5d] disabled:opacity-50 whitespace-nowrap"
                    >
                      <HiOutlineCheckCircle size={14} />
                      {finalizingId === order._id ? 'Finalizando...' : 'Finalizar pedido'}
                    </button>
                  ) : order.stockDeducido ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ink-soft flex items-center gap-1">
                        <HiOutlineCheckCircle size={14} className="text-[#3DDC78]" /> Finalizado
                      </span>
                      <button
                        onClick={() => handleDelete(order)}
                        title="Eliminar del historial"
                        className="p-1 rounded-lg hover:bg-red-500/15 text-red-400"
                      >
                        <HiOutlineTrash size={13} />
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
              {expandedOrderId === order._id && (
                <tr className="bg-pearl border-b border-surface-border">
                  <td colSpan={9} className="px-4 py-4">
                    <div className="bg-surface rounded-lg p-4 border border-surface-border">
                      <h4 className="font-semibold text-sm text-ink mb-3">Detalles del pedido</h4>
                      {order.tipoEntrega && (
                        <p className="text-xs text-ink-soft mb-3">{deliveryNote(order.tipoEntrega)}</p>
                      )}
                      {order.pagoTransferencia?.alias && (
                        <p className="text-xs text-ink-soft mb-3">
                          Transferencia pendiente de comprobante · Alias {order.pagoTransferencia.alias}
                          {order.pagoTransferencia.titular ? ` · ${order.pagoTransferencia.titular}` : ''}
                          {order.pagoTransferencia.cbu ? ` · CBU ${order.pagoTransferencia.cbu}` : ''}
                          {order.pagoTransferencia.porcentaje ? ` · ${order.pagoTransferencia.porcentaje}% off` : ''}
                        </p>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-surface-border text-ink-soft">
                              <th className="text-left px-2 py-2">Producto</th>
                              <th className="text-right px-2 py-2">Cantidad</th>
                              <th className="text-left px-2 py-2">Variante</th>
                              <th className="text-left px-2 py-2">Color</th>
                              <th className="text-right px-2 py-2">Precio unit.</th>
                              <th className="text-right px-2 py-2">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.items?.map((item, i) => (
                              <tr key={i} className="border-b border-surface-border/60 last:border-0 text-ink">
                                <td className="px-2 py-2">
                                  <div className="flex items-center gap-2">
                                    {item.imagen && (
                                      <img src={item.imagen} alt="" className="w-8 h-8 rounded object-cover flex-shrink-0" />
                                    )}
                                    <div>
                                      <p>{item.nombre}</p>
                                      {item.descripcion && <p className="text-ink-soft">{item.descripcion}</p>}
                                    </div>
                                  </div>
                                </td>
                                <td className="text-right px-2 py-2">{item.cantidad}</td>
                                <td className="px-2 py-2">
                                  <div className="space-y-1">
                                    {item.talla && (
                                      <span className="inline-block text-xs bg-white/5 border border-surface-border text-ink px-2 py-1 rounded font-medium">
                                        Talle {item.talla}
                                      </span>
                                    )}
                                    {item.medida && (
                                      <span className="inline-block text-xs bg-white/5 border border-surface-border text-ink px-2 py-1 rounded font-medium">
                                        {item.medida}
                                      </span>
                                    )}
                                    {!item.talla && !item.medida && <span className="text-ink-soft">—</span>}
                                  </div>
                                </td>
                                <td className="px-2 py-2">
                                  <div className="flex items-center gap-2">
                                    {item.color && (
                                      <>
                                        <div
                                          className="w-4 h-4 rounded-full border border-surface-border"
                                          style={{ backgroundColor: item.color.includes('#') ? item.color : '#000' }}
                                          title={item.color}
                                        />
                                        <span className="text-xs text-ink-soft">{item.color}</span>
                                      </>
                                    )}
                                    {!item.color && <span className="text-ink-soft">—</span>}
                                  </div>
                                </td>
                                <td className="text-right px-2 py-2">{formatCurrency(item.precio)}</td>
                                <td className="text-right px-2 py-2 font-medium">
                                  {formatCurrency(item.precio * item.cantidad)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-3 p-3 bg-pearl rounded border border-surface-border text-sm text-ink">
                        <div className="flex justify-between">
                          <span>Total:</span>
                          <span className="font-bold text-primary-400">{formatCurrency(order.total)}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          {Array.from({ length: data.pages }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i + 1)}
              disabled={isFetching}
              className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                page === i + 1 ? 'bg-primary-400 text-white' : 'bg-surface border border-surface-border text-ink hover:bg-white/5'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default OrdersAdmin;

