import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { HiCheckCircle, HiXCircle } from 'react-icons/hi';
import { FaWhatsapp } from 'react-icons/fa';
import SEO from '../components/common/SEO';
import { useGetAppointmentByCodeQuery, useGetSettingsQuery } from '../services/studioApi';
import { generateAppointmentWhatsAppLink } from '../utils/generateWhatsAppLink';

const TurnoConfirmacion = () => {
  const [params] = useSearchParams();
  const status = params.get('status') || 'pending';
  const codigo = params.get('codigo');
  const isSuccess = status === 'success' || status === 'approved';

  const { data: settings } = useGetSettingsQuery();
  const { data: appointment, isError } = useGetAppointmentByCodeQuery(codigo, {
    skip: !codigo || !isSuccess,
  });

  const whatsappUrl = appointment
    ? generateAppointmentWhatsAppLink(appointment, settings?.whatsappNumero)
    : '';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!whatsappUrl || !codigo) return;
    const key = `wa_turno_${codigo}`;
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
    window.location.assign(whatsappUrl);
  }, [whatsappUrl, codigo]);

  const copy = isSuccess
    ? {
        title: 'Reserva abonada',
        text: 'Te llevamos a WhatsApp para que el estudio confirme el turno y los detalles.',
      }
    : status === 'pending'
      ? {
          title: 'Pago pendiente',
          text: 'Cuando Mercado Pago acredite el pago, volvé a esta página para avisarle al estudio.',
        }
      : {
          title: 'Pago no completado',
          text: 'La seña no se acreditó. Podés intentarlo de nuevo desde la reserva.',
        };

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center px-4 py-16">
      <SEO title={`${copy.title} | MDFK Tattoo`} />
      <div className="card max-w-md w-full p-10 text-center animate-fade-in">
        {isSuccess ? (
          <HiCheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
        ) : (
          <HiXCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        )}
        <h1 className="font-display text-2xl font-bold mb-2">{copy.title}</h1>
        <p className="text-ink-soft text-sm mb-8">{copy.text}</p>
        {isError && (
          <p className="text-sm text-red-400 mb-6">No pudimos cargar el turno para armar el mensaje.</p>
        )}
        <div className="flex flex-col gap-3">
          {isSuccess && whatsappUrl && (
            <a
              href={whatsappUrl}
              className="flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold px-6 py-2.5 rounded-lg"
            >
              <FaWhatsapp size={18} />
              Contactar al estudio
            </a>
          )}
          <Link to="/turnos" className="btn-secondary">
            {isSuccess ? 'Volver a turnos' : 'Intentar de nuevo'}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TurnoConfirmacion;
