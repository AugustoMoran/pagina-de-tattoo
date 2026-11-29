import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../../services/studioApi';
import { useUploadImageMutation } from '../../services/cartApi';
import toast from 'react-hot-toast';
import { HiOutlinePhotograph } from 'react-icons/hi';

const DEFAULT_PREVIEW =
  'https://images.unsplash.com/photo-1611501275019-9b5cda994e8d?auto=format&fit=crop&w=1600&q=80';

const HomeHeroAdmin = () => {
  const { data } = useGetSettingsQuery();
  const [updateSettings, { isLoading }] = useUpdateSettingsMutation();
  const [uploadImage] = useUploadImageMutation();
  const [imagen, setImagen] = useState('');
  const [publicId, setPublicId] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!data) return;
    setImagen(data.heroImagen || '');
    setPublicId(data.heroImagenPublicId || '');
  }, [data]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { url, publicId: id } = await uploadImage(fd).unwrap();
      setImagen(url);
      setPublicId(id);
      toast.success('Imagen subida. Guardá para publicarla.');
    } catch {
      toast.error('No se pudo subir la imagen');
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      await updateSettings({
        heroImagen: imagen,
        heroImagenPublicId: publicId,
      }).unwrap();
      toast.success('Fondo del home actualizado');
    } catch {
      toast.error('No se pudo guardar');
    }
  };

  const restore = async () => {
    try {
      await updateSettings({ heroImagen: '', heroImagenPublicId: '' }).unwrap();
      setImagen('');
      setPublicId('');
      toast.success('Volviste a la imagen por defecto');
    } catch {
      toast.error('No se pudo restaurar');
    }
  };

  return (
    <AdminLayout>
      <h1 className="font-display text-2xl font-bold mb-2">Fondo del home</h1>
      <p className="text-sm text-ink-soft mb-6">
        Esta imagen cubre la portada. Si no hay una cargada, se usa la foto por defecto.
      </p>
      <form onSubmit={save} className="card p-6 max-w-2xl space-y-4">
        <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-surface-border bg-pearl">
          <img
            src={imagen || DEFAULT_PREVIEW}
            alt="Vista previa del fondo"
            className="w-full h-full object-cover"
          />
        </div>
        <label className="btn-secondary inline-flex items-center gap-2 cursor-pointer w-fit">
          <HiOutlinePhotograph size={16} />
          {uploading ? 'Subiendo…' : 'Elegir imagen'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={onFile}
            disabled={uploading}
          />
        </label>
        <p className="text-xs text-ink-soft">
          Recomendado: 1920×1080 o más, apaisada. Se recorta para cubrir toda la portada.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={isLoading || uploading}>
            {isLoading ? 'Guardando…' : 'Guardar'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={restore}
            disabled={isLoading || uploading || !imagen}
          >
            Usar imagen por defecto
          </button>
        </div>
      </form>
    </AdminLayout>
  );
};

export default HomeHeroAdmin;
