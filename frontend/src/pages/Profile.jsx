import React, { useState, useEffect } from 'react';
import { useGetMeQuery, useUpdateProfileMutation } from '../services/authApi';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../features/auth/authSlice';
import { useSelector } from 'react-redux';
import { selectAccessToken } from '../features/auth/authSlice';
import toast from 'react-hot-toast';

const Profile = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const { data: user, isLoading } = useGetMeQuery();
  const token = useSelector(selectAccessToken);
  const dispatch = useDispatch();
  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();
  const [form, setForm] = useState(null);

  React.useEffect(() => {
    if (user && !form) {
      setForm({
        nombre: user.nombre || '',
        apellido: user.apellido || '',
        telefono: user.telefono || '',
        direccion: user.direccion?.calle || '',
        ciudad: user.direccion?.ciudad || '',
        provincia: user.direccion?.provincia || '',
      });
    }
  }, [user]);

  if (isLoading || !form) return (
    <div className="max-w-xl mx-auto px-4 py-12 animate-pulse space-y-4">
      <div className="h-8 bg-pearl rounded w-1/3" />
      <div className="h-12 bg-pearl rounded" />
      <div className="h-12 bg-pearl rounded" />
    </div>
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        nombre: form.nombre,
        apellido: form.apellido,
        telefono: form.telefono,
        direccion: { calle: form.direccion, ciudad: form.ciudad, provincia: form.provincia },
      };
      const result = await updateProfile(payload).unwrap();
      dispatch(setCredentials({ accessToken: token, user: result.user }));
      toast.success('Perfil actualizado');
    } catch (err) {
      toast.error(err?.data?.message || 'Error al actualizar');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <p className="section-kicker mb-1">Cuenta</p>
      <h1 className="section-title mb-8">Mi perfil</h1>

      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-surface-border">
          <div className="w-14 h-14 bg-primary-400 rounded-full flex items-center justify-center">
            <span className="text-ink font-display font-bold text-xl">
              {user.nombre?.[0]?.toUpperCase()}
            </span>
          </div>
          <div>
            <p className="font-display font-bold">{user.nombre} {user.apellido}</p>
            <p className="text-sm text-ink-soft">{user.email}</p>
            {user.role === 'admin' && (
              <span className="badge bg-primary-400/15 text-primary-300 text-xs mt-1">Administrador</span>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nombre</label>
              <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Apellido</label>
              <input type="text" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} className="input-field" required />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Teléfono</label>
            <input type="tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className="input-field" />
          </div>
          <h3 className="font-medium text-sm text-ink-soft pt-2">Dirección</h3>
          <div>
            <label className="block text-sm font-medium mb-1">Calle y número</label>
            <input type="text" value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Ciudad</label>
              <input type="text" value={form.ciudad} onChange={(e) => setForm({ ...form, ciudad: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Provincia</label>
              <input type="text" value={form.provincia} onChange={(e) => setForm({ ...form, provincia: e.target.value })} className="input-field" />
            </div>
          </div>

          <button type="submit" disabled={isSaving} className="btn-primary w-full mt-2">
            {isSaving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
