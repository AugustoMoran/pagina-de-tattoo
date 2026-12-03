import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { selectCartItems, selectCartTotal, clearGuestCart } from '../features/cart/cartSlice';
import { useDispatch } from 'react-redux';
import { useCreateOrderMutation, useValidateCouponMutation } from '../services/ordersApi';
import { useClearCartMutation } from '../services/cartApi';
import { selectCurrentUser } from '../features/auth/authSlice';
import { formatCurrency } from '../utils/formatCurrency';
import { generateWhatsAppLink } from '../utils/generateWhatsAppLink';
import { productCover, variantDescription } from '../utils/productMedia';
import { mapsUrlFor, studioAddress } from '../utils/studioContact';
import { useGetSettingsQuery } from '../services/studioApi';
import toast from 'react-hot-toast';
import { FaWhatsapp, FaCreditCard, FaUniversity } from 'react-icons/fa';
import { HiOutlineLocationMarker, HiOutlineTruck } from 'react-icons/hi';

const REQUIRED_GUEST_FIELDS = ['nombre', 'apellido', 'email', 'telefono'];

const Checkout = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectCurrentUser);
  const items = useSelector(selectCartItems);
  const total = useSelector(selectCartTotal);
  const [createOrder, { isLoading }] = useCreateOrderMutation();
  const [clearCartApi] = useClearCartMutation();
  const [validateCoupon] = useValidateCouponMutation();

  const { data: settings } = useGetSettingsQuery();
  const address = studioAddress(settings);
  const mapsUrl = mapsUrlFor(address);
  const [guestData, setGuestData] = useState({ nombre: '', apellido: '', email: '', telefono: '' });
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [payMethod, setPayMethod] = useState('mercadopago');
  const [tipoEntrega, setTipoEntrega] = useState('retiro');
  const [searchParams] = useSearchParams();
  const transferEnabled = Boolean(settings?.transferenciaActiva && settings?.transferenciaAlias?.trim());
  const transferPct = transferEnabled
    ? Math.min(100, Math.max(0, Number(settings.transferenciaDescuento) || 0))
    : 0;

  useEffect(() => {
    if (searchParams.get('metodo') === 'transferencia' && transferEnabled) {
      setPayMethod('transferencia');
    }
  }, [searchParams, transferEnabled]);

  useEffect(() => {
    if (payMethod === 'transferencia' && settings && !transferEnabled) {
      setPayMethod('mercadopago');
    }
  }, [payMethod, settings, transferEnabled]);

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado`);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <p className="text-ink-soft mb-4">Tu carrito está vacío.</p>
        <button onClick={() => navigate('/insumos')} className="btn-primary">Ver insumos</button>
      </div>
    );
  }

  const orderItems = items.map((i) => ({
    producto: i.producto?._id || i.producto,
    cantidad: i.cantidad,
    talla: i.talla || null,
    medida: i.medida || null,
    color: i.color || null,
  }));

  const couponDiscount = couponResult?.descuento || 0;
  const afterCoupon = Math.max(0, total - couponDiscount);
  const transferDiscount = payMethod === 'transferencia' ? Math.round(afterCoupon * (transferPct / 100)) : 0;
  const finalTotal = afterCoupon - transferDiscount;

  const handleApplyCoupon = async () => {
    try {
      const result = await validateCoupon({ codigo: couponCode, subtotal: total }).unwrap();
      setCouponResult(result);
      toast.success(`Cupón aplicado: -${formatCurrency(result.descuento)}`);
    } catch (err) {
      toast.error(err?.data?.message || 'Cupón inválido');
      setCouponResult(null);
    }
  };

  const handleOrder = async (metodoPago) => {
    if (!user) {
      for (const field of REQUIRED_GUEST_FIELDS) {
        if (!guestData[field]) {
          toast.error(`El campo "${field}" es requerido`);
          return;
        }
      }
    }

    if (metodoPago === 'transferencia' && !transferEnabled) {
      toast.error('El pago por transferencia no está disponible');
      return;
    }

    try {
      const payload = {
        items: orderItems,
        metodoPago,
        tipoEntrega,
        cuponCodigo: couponResult ? couponCode : undefined,
        ...(user ? {} : { guestData }),
      };

      const result = await createOrder(payload).unwrap();

      if (metodoPago === 'mercadopago' && result.mpData?.initPoint) {
        // Cart is cleared by the webhook once MP confirms the payment
        window.location.href = result.mpData.initPoint;
        return;
      }

      if (metodoPago === 'whatsapp' || metodoPago === 'transferencia') {
        if (user) {
          await clearCartApi().unwrap().catch(() => {});
        } else {
          dispatch(clearGuestCart());
        }
      }

      if (metodoPago === 'whatsapp') {
        const waLink = generateWhatsAppLink(items, finalTotal, undefined, { tipoEntrega, address });
        window.open(waLink, '_blank');
      }

      if (metodoPago === 'transferencia') {
        const pago = result.order.pagoTransferencia || {};
        const params = new URLSearchParams({
          order: result.order._id,
          codigo: result.order.codigo,
          status: 'success',
          metodo: 'transferencia',
          total: String(result.order.total),
          alias: pago.alias || '',
          titular: pago.titular || '',
          cbu: pago.cbu || '',
        });
        navigate(`/orden/confirmacion?${params.toString()}`);
        return;
      }

      navigate(`/orden/confirmacion?order=${result.order._id}&status=success`);
    } catch (err) {
      toast.error(err?.data?.message || 'Error al procesar la orden');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <p className="section-kicker mb-1">Checkout</p>
      <h1 className="section-title mb-8">Finalizar compra</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-6">
          {!user && (
            <div className="card p-6">
              <h2 className="font-display font-semibold text-lg mb-4">Tus datos</h2>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { name: 'nombre', label: 'Nombre', required: true },
                  { name: 'apellido', label: 'Apellido', required: true },
                  { name: 'email', label: 'Email', type: 'email', required: true },
                  { name: 'telefono', label: 'Teléfono', required: true },
                ].map(({ name, label, type = 'text', required }) => (
                  <div key={name} className={name === 'email' ? 'col-span-2' : ''}>
                    <label className="block text-sm font-medium mb-1">
                      {label} {required && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type={type}
                      value={guestData[name]}
                      onChange={(e) => setGuestData({ ...guestData, [name]: e.target.value })}
                      className="input-field"
                      required={required}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Coupon */}
          <div className="card p-6">
            <h2 className="font-display font-semibold text-lg mb-4">Cupón de descuento</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="CODIGO2024"
                className="input-field uppercase"
              />
              <button onClick={handleApplyCoupon} className="btn-secondary whitespace-nowrap">
                Aplicar
              </button>
            </div>
            {couponResult && (
              <p className="text-green-600 text-sm mt-2">✓ Descuento: -{formatCurrency(couponResult.descuento)}</p>
            )}
          </div>

          <div className="card p-6">
            <h2 className="font-display font-semibold text-lg mb-1">Entrega</h2>
            <p className="text-xs text-ink-soft mb-4">Elegí cómo recibís el pedido. El envío, si corresponde, no se suma a este total.</p>
            <div className="space-y-3">
              <label className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${tipoEntrega === 'retiro' ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border hover:border-primary-400/40'}`}>
                <input type="radio" name="tipoEntrega" value="retiro" checked={tipoEntrega === 'retiro'} onChange={() => setTipoEntrega('retiro')} className="sr-only" />
                <HiOutlineLocationMarker size={20} className={`mt-0.5 flex-shrink-0 ${tipoEntrega === 'retiro' ? 'text-primary-400' : 'text-ink-soft'}`} />
                <div className="min-w-0">
                  <p className="font-medium text-sm text-ink">Retiro en el local</p>
                  <p className="text-xs text-ink mt-0.5">{address}</p>
                  <p className="text-xs text-ink-soft mt-1">Sin costo. El horario se coordina por WhatsApp después del pago.</p>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs font-semibold text-primary-400 mt-2 hover:underline"
                  >
                    Ver en Google Maps
                  </a>
                </div>
              </label>
              <label className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${tipoEntrega === 'envio' ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border hover:border-primary-400/40'}`}>
                <input type="radio" name="tipoEntrega" value="envio" checked={tipoEntrega === 'envio'} onChange={() => setTipoEntrega('envio')} className="sr-only" />
                <HiOutlineTruck size={20} className={`mt-0.5 flex-shrink-0 ${tipoEntrega === 'envio' ? 'text-primary-400' : 'text-ink-soft'}`} />
                <div>
                  <p className="font-medium text-sm text-ink">Envío a domicilio</p>
                  <p className="text-xs text-ink-soft mt-1">Se coordina con el vendedor luego de realizar el pago. El envío se cotiza aparte y no está incluido en este total.</p>
                </div>
              </label>
            </div>
          </div>

          {/* Payment method */}
          <div className="card p-6">
            <h2 className="font-display font-semibold text-lg mb-1">Método de pago</h2>
            <p className="text-xs text-ink-soft mb-4">
              {payMethod === 'transferencia'
                ? 'Al confirmar te mostramos los datos de la cuenta y te pedimos el comprobante por WhatsApp.'
                : 'Al terminar te abrimos WhatsApp con el pedido y la forma de entrega que elegiste.'}
            </p>
            <div className="space-y-3">
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${payMethod === 'mercadopago' ? 'border-primary-400 bg-primary-400/10' : 'border-surface-border hover:border-primary-400/40'}`}>
                <input type="radio" value="mercadopago" checked={payMethod === 'mercadopago'} onChange={() => setPayMethod('mercadopago')} className="sr-only" />
                <FaCreditCard size={20} className={payMethod === 'mercadopago' ? 'text-primary-400' : 'text-ink-soft'} />
                <div>
                  <p className="font-medium text-sm text-ink">Mercado Pago</p>
                  <p className="text-xs text-ink-soft">Tarjeta, dinero en cuenta o efectivo</p>
                </div>
              </label>
              {transferEnabled && (
                <label className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${payMethod === 'transferencia' ? 'border-amber-500 bg-amber-500/10' : 'border-surface-border hover:border-amber-500/40'}`}>
                  <input type="radio" value="transferencia" checked={payMethod === 'transferencia'} onChange={() => setPayMethod('transferencia')} className="sr-only" />
                  <FaUniversity size={20} className={`mt-0.5 flex-shrink-0 ${payMethod === 'transferencia' ? 'text-amber-300' : 'text-ink-soft'}`} />
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-ink">Transferencia bancaria</p>
                    <p className="text-xs text-ink-soft mt-0.5">
                      {transferPct > 0 ? `${transferPct}% de descuento sobre los productos. ` : ''}
                      Alias {settings.transferenciaAlias}
                      {settings.transferenciaTitular ? ` · ${settings.transferenciaTitular}` : ''}
                    </p>
                  </div>
                </label>
              )}
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${payMethod === 'whatsapp' ? 'border-[#25D366] bg-[#25D366]/10' : 'border-surface-border hover:border-[#25D366]/40'}`}>
                <input type="radio" value="whatsapp" checked={payMethod === 'whatsapp'} onChange={() => setPayMethod('whatsapp')} className="sr-only" />
                <FaWhatsapp size={20} className={payMethod === 'whatsapp' ? 'text-[#25D366]' : 'text-ink-soft'} />
                <div>
                  <p className="font-medium text-sm text-ink">WhatsApp</p>
                  <p className="text-xs text-ink-soft">Coordiná el pago directamente</p>
                </div>
              </label>
            </div>
            {payMethod === 'transferencia' && (
              <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
                <p className="font-medium text-ink mb-2">Datos para transferir</p>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink-soft">Alias <span className="text-ink font-semibold">{settings.transferenciaAlias}</span></p>
                  <button type="button" onClick={() => copyText(settings.transferenciaAlias, 'Alias')} className="text-xs font-semibold text-amber-300 hover:underline">Copiar</button>
                </div>
                {settings.transferenciaTitular && (
                  <p className="text-ink-soft mt-1">Titular <span className="text-ink">{settings.transferenciaTitular}</span></p>
                )}
                {settings.transferenciaCbu && (
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <p className="text-ink-soft break-all">CBU/CVU <span className="text-ink">{settings.transferenciaCbu}</span></p>
                    <button type="button" onClick={() => copyText(settings.transferenciaCbu, 'CBU')} className="text-xs font-semibold text-amber-300 hover:underline flex-shrink-0">Copiar</button>
                  </div>
                )}
                <p className="text-xs text-ink-soft mt-3">El pedido queda pendiente. Después transferís este total y enviás el comprobante por WhatsApp.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right: order summary */}
        <div className="lg:col-span-2">
          <div className="card p-6 sticky top-24">
            <h2 className="font-display font-semibold text-lg mb-4">Resumen</h2>
            <ul className="divide-y divide-pearl-dark mb-4">
              {items.map((item) => {
                const price = item.producto?.precioOferta || item.producto?.precio || 0;
                const nombre = item.producto?.nombre || '';
                const detalle = variantDescription(item);
                const imagen = productCover(item.producto, item.color);
                const key = `${item.producto?._id || item.producto}-${item.talla || ''}-${item.medida || ''}-${item.color || ''}`;
                return (
                  <li key={key} className="py-2 flex items-center gap-2 text-sm">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-pearl flex-shrink-0">
                      {imagen && <img src={imagen} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <span className="text-ink-soft min-w-0 flex-1">
                      <span className="block truncate">{nombre} <span className="text-ink-soft/60">x{item.cantidad}</span></span>
                      {detalle && <span className="block text-xs text-ink">{detalle}</span>}
                    </span>
                    <span className="font-medium">{formatCurrency(price * item.cantidad)}</span>
                  </li>
                );
              })}
            </ul>

            {couponResult && (
              <div className="flex justify-between text-sm text-green-600 mb-2">
                <span>Descuento cupón</span>
                <span>-{formatCurrency(couponResult.descuento)}</span>
              </div>
            )}
            {transferDiscount > 0 && (
              <div className="flex justify-between text-sm text-amber-300 mb-2">
                <span>Descuento por transferencia ({transferPct}%)</span>
                <span>-{formatCurrency(transferDiscount)}</span>
              </div>
            )}

            <div className="flex justify-between text-sm mb-1">
              <span className="text-ink-soft">Entrega</span>
              <span className="text-ink text-right">{tipoEntrega === 'retiro' ? 'Retiro en local · sin costo' : 'A cotizar aparte'}</span>
            </div>
            <p className="text-xs text-ink-soft mb-3">
              {tipoEntrega === 'retiro'
                ? 'Retirás en el estudio. Coordinamos el horario por WhatsApp.'
                : 'El envío no está incluido en el total. Se cotiza después del pago.'}
            </p>

            <div className="flex justify-between font-bold text-lg border-t border-surface-border pt-3 mb-5">
              <span>Total</span>
              <span>{formatCurrency(finalTotal)}</span>
            </div>

            <button
              onClick={() => handleOrder(payMethod)}
              disabled={isLoading}
              className={`w-full flex items-center justify-center gap-2 text-sm font-bold px-4 py-3 rounded-full transition-all active:scale-95 disabled:opacity-50 ${
                payMethod === 'whatsapp'
                  ? 'bg-green-500 hover:bg-green-400 text-white'
                  : payMethod === 'transferencia'
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'btn-primary'
              }`}
            >
              {isLoading ? 'Procesando...' : payMethod === 'whatsapp' ? (
                <><FaWhatsapp size={18} /> Comprar por WhatsApp</>
              ) : payMethod === 'transferencia' ? (
                <><FaUniversity size={18} /> Confirmar transferencia</>
              ) : (
                <><FaCreditCard size={18} /> Pagar con Mercado Pago</>
              )}
            </button>

            {!user && (
              <p className="text-xs text-center text-ink-soft mt-3">
                ¿Tenés cuenta?{' '}
                <a href="/login" className="text-primary-400 font-semibold hover:underline">Iniciá sesión</a> para guardar tu historial
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
