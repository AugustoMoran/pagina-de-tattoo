import React, { useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { HiCheckCircle, HiXCircle } from 'react-icons/hi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { useGetOrderByCodeQuery } from '../services/ordersApi';
import { useGetSettingsQuery } from '../services/studioApi';
import { buildTransferReceiptMessage, generateOrderWhatsAppLink } from '../utils/generateWhatsAppLink';
import { deliveryShortLabel, mapsUrlFor, studioAddress, whatsappUrl } from '../utils/studioContact';
import { formatCurrency } from '../utils/formatCurrency';

const OrderConfirmation = () => {
  const [params] = useSearchParams();
  const status = params.get('status') || 'success';
  const codigo = params.get('codigo');
  const isSuccess = status === 'success' || status === 'approved';

  const { data: settings } = useGetSettingsQuery();
  const address = studioAddress(settings);
  const { data: order, isError } = useGetOrderByCodeQuery(codigo, {
    skip: !codigo || !isSuccess,
  });

  const isTransfer = params.get('metodo') === 'transferencia' || order?.metodoPago === 'transferencia';
  const pago = order?.pagoTransferencia?.alias
    ? order.pagoTransferencia
    : {
        alias: params.get('alias') || '',
        titular: params.get('titular') || '',
        cbu: params.get('cbu') || '',
      };
  const transferTotal = order?.total ?? Number(params.get('total') || 0);
  const entregaLabel = deliveryShortLabel(order?.tipoEntrega);
  const transferUrl = isTransfer && (order?.codigo || codigo)
    ? whatsappUrl(buildTransferReceiptMessage({
        codigo: order?.codigo || codigo,
        total: transferTotal,
        alias: pago.alias,
        titular: pago.titular,
        cbu: pago.cbu,
        tipoEntrega: order?.tipoEntrega,
        address,
      }), settings?.whatsappNumero)
    : '';
  const whatsappUrlOrder = !isTransfer && order
    ? generateOrderWhatsAppLink(order, settings?.whatsappNumero, address)
    : '';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!codigo) return;
    if (isTransfer) {
      if (!transferUrl || (codigo && !order && !isError)) return;
      const key = `wa_transfer_${codigo}`;
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
      window.open(transferUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!whatsappUrlOrder) return;
    const key = `wa_redirect_${codigo}`;
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
    window.location.assign(whatsappUrlOrder);
  }, [isTransfer, transferUrl, whatsappUrlOrder, codigo, order, isError]);

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado`);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const entregaText = order?.tipoEntrega === 'envio'
    ? 'Elegiste envío a domicilio. Se coordina con el vendedor luego del pago y se cotiza aparte.'
    : order?.tipoEntrega === 'retiro'
      ? `Elegiste retiro en ${address}. El horario se coordina por WhatsApp.`
      : '';

  const copy = isSuccess
    ? isTransfer
      ? {
          title: 'Pedido registrado',
          text: 'Transferí el importe indicado y enviá el comprobante por WhatsApp. El pedido queda pendiente hasta que lo verifiquemos.',
        }
      : {
          title: 'Pago recibido',
          text: whatsappUrlOrder
            ? 'Te llevamos a WhatsApp con el detalle de la compra y la forma de entrega.'
            : 'El pago volvió de Mercado Pago. Si no se abre WhatsApp, escribinos con el código del pedido.',
        }
    : status === 'pending'
      ? {
          title: 'Pago pendiente',
          text: 'Cuando Mercado Pago acredite el pago, volvé a esta página para coordinar la entrega por WhatsApp.',
        }
      : {
          title: 'Pago no completado',
          text: 'El pago no se acreditó. Podés intentarlo de nuevo desde el carrito.',
        };

  const waCta = isTransfer
    ? 'Enviar comprobante por WhatsApp'
    : order?.tipoEntrega === 'envio'
    ? 'Coordinar envío por WhatsApp'
    : order?.tipoEntrega === 'retiro'
      ? 'Coordinar retiro por WhatsApp'
      : 'Coordinar entrega por WhatsApp';

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-4 py-16">
      <div className="card max-w-md w-full p-10 text-center animate-fade-in">
        {isSuccess ? (
          <HiCheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
        ) : (
          <HiXCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        )}

        <h1 className="font-display text-2xl font-bold mb-2">{copy.title}</h1>
        <p className={`text-ink-soft text-sm ${(isSuccess && (entregaLabel || isTransfer)) ? 'mb-3' : 'mb-8'}`}>{copy.text}</p>
        {isSuccess && isTransfer && pago.alias && (
          <div className="text-left rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 mb-6 text-sm">
            <p className="font-medium text-ink mb-2">Datos para la transferencia</p>
            <p className="text-ink">Importe <span className="font-semibold">{formatCurrency(transferTotal)}</span></p>
            <div className="flex items-center justify-between gap-3 mt-1">
              <p className="text-ink-soft">Alias <span className="text-ink font-semibold">{pago.alias}</span></p>
              <button type="button" onClick={() => copyText(pago.alias, 'Alias')} className="text-xs font-semibold text-amber-300 hover:underline">Copiar</button>
            </div>
            {pago.titular && <p className="text-ink-soft mt-1">Titular <span className="text-ink">{pago.titular}</span></p>}
            {pago.cbu && (
              <div className="flex items-center justify-between gap-3 mt-1">
                <p className="text-ink-soft break-all">CBU/CVU <span className="text-ink">{pago.cbu}</span></p>
                <button type="button" onClick={() => copyText(pago.cbu, 'CBU')} className="text-xs font-semibold text-amber-300 hover:underline flex-shrink-0">Copiar</button>
              </div>
            )}
          </div>
        )}
        {isSuccess && entregaLabel && (
          <div className="text-sm mb-8">
            <p className="font-medium text-ink">{entregaLabel}</p>
            <p className="text-ink-soft text-xs mt-1">{entregaText}</p>
            {order?.tipoEntrega === 'retiro' && (
              <a
                href={mapsUrlFor(address)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-semibold text-primary-400 mt-2 hover:underline"
              >
                Ver el local en Google Maps
              </a>
            )}
          </div>
        )}

        {isError && (
          <p className="text-sm text-red-400 mb-6">No pudimos cargar el pedido para armar el mensaje.</p>
        )}

        <div className="flex flex-col gap-3">
          {isSuccess && (isTransfer ? transferUrl : whatsappUrlOrder) && (
            <a
              href={isTransfer ? transferUrl : whatsappUrlOrder}
              className="flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold px-6 py-2.5 rounded-lg"
            >
              <FaWhatsapp size={18} />
              {waCta}
            </a>
          )}
          <Link to="/insumos" className="btn-secondary">
            {isSuccess ? 'Seguir comprando' : 'Volver a insumos'}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrderConfirmation;
