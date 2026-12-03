import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useGetProductQuery, useGetRelatedProductsQuery } from '../services/productsApi';
import { useGetSettingsQuery } from '../services/studioApi';
import { useToggleFavoriteMutation, useGetMeQuery } from '../services/authApi';
import { formatCurrency } from '../utils/formatCurrency';
import useCart from '../hooks/useCart';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../features/auth/authSlice';
import ProductCard from '../components/products/ProductCard';
import { HiOutlineHeart, HiHeart, HiOutlineShoppingCart, HiChevronLeft, HiOutlineFilm, HiChevronRight } from 'react-icons/hi';
import { FaWhatsapp, FaCreditCard, FaUniversity } from 'react-icons/fa';
import { generateWhatsAppLink } from '../utils/generateWhatsAppLink';
import { productCover, variantDescription, catalogBase } from '../utils/productMedia';
import SEO from '../components/common/SEO';
import toast from 'react-hot-toast';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const user = useSelector(selectCurrentUser);
  const { data: product, isLoading, error } = useGetProductQuery(id);
  const { data: settings } = useGetSettingsQuery();
  const { data: related = [] } = useGetRelatedProductsQuery(id, { skip: !product });
  const { data: me } = useGetMeQuery(undefined, { skip: !user });
  const [toggleFavorite] = useToggleFavoriteMutation();
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedTalla, setSelectedTalla] = useState(null);
  const [selectedMedida, setSelectedMedida] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const drag = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setSelectedImage(0);
    setSelectedColor(null);
    setSelectedTalla(null);
    setSelectedMedida(null);
  }, [id]);

  const media = useMemo(() => {
    if (!product) return [];
    const list = [];
    const colorByUrl = new Map();
    (product.colores || []).forEach((c) => {
      if (c.habilitado === false || !c.imagen?.url || colorByUrl.has(c.imagen.url)) return;
      colorByUrl.set(c.imagen.url, c.nombre);
    });
    (product.imagenes || []).forEach((img) => {
      list.push({ type: 'image', url: img.url, publicId: img.publicId, color: colorByUrl.get(img.url) || null });
    });
    (product.colores || []).forEach((c) => {
      if (c.habilitado === false || !c.imagen?.url) return;
      if (list.some((item) => item.url === c.imagen.url)) return;
      list.push({ type: 'image', url: c.imagen.url, publicId: c.imagen.publicId, color: c.nombre });
    });
    (product.videos || []).forEach((vid) => list.push({ type: 'video', url: vid.url, publicId: vid.publicId, color: null }));
    if (list.length === 0) {
      list.push({ type: 'image', url: 'https://via.placeholder.com/600x600?text=Sin+imagen', color: null });
    }
    return list;
  }, [product]);

  const goTo = (index) => {
    if (media.length < 2) return;
    const next = ((index % media.length) + media.length) % media.length;
    setSelectedImage(next);
    if (media[next]?.color) setSelectedColor(media[next].color);
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (media.length < 2) return;
      event.preventDefault();
      goTo(event.key === 'ArrowLeft' ? selectedImage - 1 : selectedImage + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [media, selectedImage]);

  const mainDisplay = media[selectedImage] || media[0];

  const selectColor = (nombre) => {
    setSelectedColor(nombre);
    const index = media.findIndex((item) => item.color === nombre);
    if (index >= 0) setSelectedImage(index);
  };

  const attrs = product
    ? {
        usaTallas:
          !!product.atributos?.usaTallas || (product.tallas?.habilitadas?.length > 0),
        usaMedidas:
          !!product.atributos?.usaMedidas || (product.medidas?.habilitadas?.length > 0),
        usaColores:
          !!product.atributos?.usaColores || (product.colores || []).some((c) => c.habilitado !== false),
      }
    : { usaTallas: false, usaMedidas: false, usaColores: false };

  const tallasActivas = attrs.usaTallas ? product?.tallas?.habilitadas || [] : [];
  const medidasActivas = attrs.usaMedidas ? product?.medidas?.habilitadas || [] : [];
  const coloresActivos = attrs.usaColores
    ? (product?.colores || []).filter((c) => c.habilitado !== false)
    : [];
  const medidaUnidad = product?.medidas?.unidad || 'mm';
  const medidaEtiqueta = product?.medidas?.etiqueta || 'Medida';

  const selectionLine = variantDescription({
    producto: product,
    color: selectedColor,
    talla: selectedTalla,
    medida: selectedMedida,
  });

  const missingOptions = () => {
    const missing = [];
    if (tallasActivas.length && !selectedTalla) missing.push('talle');
    if (medidasActivas.length && !selectedMedida) missing.push(medidaEtiqueta.toLowerCase());
    if (coloresActivos.length && !selectedColor) missing.push('color');
    return missing;
  };

  const variantsReady = () => missingOptions().length === 0;

  const guardVariants = () => {
    const missing = missingOptions();
    if (!missing.length) return true;
    toast.error(`Elegí ${missing.join(', ')} antes de continuar`);
    return false;
  };

  const handleBuyWithMP = () => {
    if (!guardVariants()) return;
    addToCart(product, qty, selectedTalla, selectedColor, selectedMedida);
    navigate('/checkout');
  };

  const handleBuyWithTransfer = () => {
    if (!guardVariants()) return;
    addToCart(product, qty, selectedTalla, selectedColor, selectedMedida);
    navigate('/checkout?metodo=transferencia');
  };

  if (isLoading) {
    return (
      <div className="page-wrap py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 animate-pulse">
          <div className="aspect-square bg-surface rounded-xl" />
          <div className="space-y-4">
            <div className="h-8 bg-surface rounded w-3/4" />
            <div className="h-6 bg-surface rounded w-1/4" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page-wrap py-16 text-center text-ink-soft">
        <p className="font-display text-xl text-ink mb-4">Producto no encontrado.</p>
        <Link to="/insumos" className="btn-primary mt-4 inline-block">Ver la tienda</Link>
      </div>
    );
  }

  const listPath = catalogBase(product);
  const listLabel = listPath === '/productos' ? 'Productos' : 'Insumos';
  const isFavorite = me?.favoritos?.includes(product._id);
  const displayPrice = product.precioOferta || product.precio;
  const hasDiscount = product.precioOferta && product.precioOferta < product.precio;
  const transferEnabled = Boolean(settings?.transferenciaActiva && settings?.transferenciaAlias?.trim());
  const transferPct = transferEnabled
    ? Math.min(100, Math.max(0, Number(settings.transferenciaDescuento) || 0))
    : 0;

  const waLink = generateWhatsAppLink(
    [{ producto: product, cantidad: qty, talla: selectedTalla, medida: selectedMedida, color: selectedColor }],
    displayPrice * qty
  );

  return (
    <div className="page-wrap py-8">
      <SEO
        title={`${product.nombre} | MDFK Tattoo`}
        description={product.descripcion?.substring(0, 160)}
        image={productCover(product, selectedColor)}
        type="product"
      />

      <div className="flex items-center gap-2 text-sm text-ink-soft mb-8">
        <Link to={listPath} className="flex items-center gap-1 hover:text-ink">
          <HiChevronLeft size={16} /> {listLabel}
        </Link>
        <span>/</span>
        <span>{product.categoria?.nombre}</span>
        <span>/</span>
        <span className="text-ink font-medium truncate max-w-[200px]">{product.nombre}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14 mb-16">
        <div>
          <div
            className="rounded-xl overflow-hidden bg-surface border border-surface-border mb-3 relative aspect-square touch-pan-y"
            onPointerDown={(event) => {
              if (event.target.closest('button')) {
                drag.current = null;
                return;
              }
              drag.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={(event) => {
              if (!drag.current) return;
              const dx = event.clientX - drag.current.x;
              const dy = event.clientY - drag.current.y;
              drag.current = null;
              if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
              goTo(dx > 0 ? selectedImage - 1 : selectedImage + 1);
            }}
            onPointerCancel={() => { drag.current = null; }}
          >
            {mainDisplay?.type === 'video' ? (
              <video
                src={mainDisplay?.url}
                controls
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <img
                src={mainDisplay?.url}
                alt={mainDisplay?.color ? `${product.nombre} — ${mainDisplay.color}` : product.nombre}
                draggable={false}
                className="w-full h-full object-contain select-none"
                key={`${selectedImage}-${mainDisplay?.url}`}
              />
            )}

            {media.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  onClick={() => goTo(selectedImage - 1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white p-2 rounded-full z-10"
                >
                  <HiChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  aria-label="Foto siguiente"
                  onClick={() => goTo(selectedImage + 1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white p-2 rounded-full z-10"
                >
                  <HiChevronRight size={22} />
                </button>
                <span className="absolute bottom-3 right-3 text-xs font-medium text-white bg-black/55 px-2 py-1 rounded-full">
                  {selectedImage + 1} / {media.length}
                </span>
              </>
            )}

            {mainDisplay?.color && (
              <span className="absolute bottom-3 left-3 text-xs font-medium text-white bg-black/55 px-2.5 py-1 rounded-full">
                {mainDisplay.color}
              </span>
            )}
          </div>

          {media.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {media.map((item, i) => (
                <button
                  key={`${item.url}-${i}`}
                  type="button"
                  onClick={() => goTo(i)}
                  title={item.color || (item.type === 'video' ? 'Video' : 'Foto')}
                  className={`relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-colors ${
                    selectedImage === i ? 'border-primary-400' : 'border-surface-border'
                  }`}
                >
                  {item.type === 'video' ? (
                    <>
                      <video src={item.url} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <HiOutlineFilm size={20} className="text-white" />
                      </div>
                    </>
                  ) : (
                    <img src={item.url} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col md:sticky md:top-24 md:self-start">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-xs uppercase tracking-wider text-ink-soft">{product.categoria?.nombre}</p>
            <button
              onClick={() => toggleFavorite(product._id)}
              className="p-2 rounded-lg hover:bg-white/5 transition-colors flex-shrink-0"
            >
              {isFavorite ? <HiHeart size={22} className="text-red-500" /> : <HiOutlineHeart size={22} className="text-ink-soft" />}
            </button>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink mb-4">{product.nombre}</h1>

          <div className="flex items-baseline gap-3 mb-4">
            <span className="font-display text-3xl font-extrabold text-ink">{formatCurrency(displayPrice)}</span>
            {hasDiscount && (
              <>
                <span className="text-lg text-ink-soft line-through">{formatCurrency(product.precio)}</span>
                <span className="badge bg-primary-400/20 text-primary-400 font-bold">
                  -{Math.round(((product.precio - product.precioOferta) / product.precio) * 100)}%
                </span>
              </>
            )}
          </div>
          {transferEnabled && transferPct > 0 && (
            <p className="text-sm text-amber-300 -mt-2 mb-4">
              {formatCurrency(Math.round(displayPrice * (1 - transferPct / 100)))} por transferencia ({transferPct}% off)
            </p>
          )}

          <p className="text-ink-soft leading-relaxed mb-6">{product.descripcion}</p>

          <div className="mb-6">
            {product.stock > 0 ? (
              <span className="badge bg-emerald-500/15 text-emerald-400">En stock ({product.stock})</span>
            ) : (
              <span className="badge bg-red-500/15 text-red-400">Sin stock</span>
            )}
          </div>

          {tallasActivas.length > 0 && (
            <div className="mb-6">
              <label className="block text-sm font-semibold text-ink mb-2">
                Talle {product.tallas?.rango && `(${product.tallas.rango})`}
              </label>
              <div className="flex gap-2 flex-wrap">
                {tallasActivas.map((talla) => (
                  <button
                    key={talla}
                    type="button"
                    onClick={() => setSelectedTalla(talla)}
                    className={`min-w-[3rem] px-4 py-2 border rounded-lg font-medium transition-all ${
                      selectedTalla === talla
                        ? 'border-primary-400 bg-primary-400 text-white'
                        : 'border-surface-border bg-surface text-ink-soft hover:border-ink/40'
                    }`}
                  >
                    {talla}
                  </button>
                ))}
              </div>
            </div>
          )}

          {medidasActivas.length > 0 && (
            <div className="mb-6">
              <label className="block text-sm font-semibold text-ink mb-2">{medidaEtiqueta}</label>
              <div className="flex gap-2 flex-wrap">
                {medidasActivas.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMedida(m)}
                    className={`min-w-[3rem] px-4 py-2 border rounded-lg font-medium transition-all ${
                      selectedMedida === m
                        ? 'border-primary-400 bg-primary-400 text-white'
                        : 'border-surface-border bg-surface text-ink-soft hover:border-ink/40'
                    }`}
                  >
                    {m}
                    {medidaUnidad}
                  </button>
                ))}
              </div>
            </div>
          )}

          {coloresActivos.length > 0 && (
            <div className="mb-6">
              <label className="block text-sm font-semibold text-ink mb-2">
                Color{selectedColor ? `: ${selectedColor}` : ''}
              </label>
              <div className="flex gap-3 flex-wrap">
                {coloresActivos.map((color) => (
                  <button
                    key={`${color.nombre}-${color.codigo}`}
                    type="button"
                    onClick={() => selectColor(color.nombre)}
                    className={`relative w-11 h-11 rounded-full border-2 transition-all ${
                      selectedColor === color.nombre
                        ? 'border-primary-400 ring-2 ring-offset-2 ring-offset-pearl ring-primary-400'
                        : 'border-surface-border hover:border-ink/50'
                    }`}
                    style={{ backgroundColor: color.codigo }}
                    title={color.nombre}
                  />
                ))}
              </div>
            </div>
          )}

          {product.stock > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <label className="text-sm font-semibold text-ink">Cantidad</label>
                <div className="flex items-center border border-surface-border bg-surface rounded-lg overflow-hidden">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3.5 py-2 hover:bg-white/5 text-lg">-</button>
                  <span className="px-4 py-2 font-medium">{qty}</span>
                  <button onClick={() => setQty((q) => Math.min(product.stock, q + 1))} className="px-3.5 py-2 hover:bg-white/5 text-lg">+</button>
                </div>
              </div>

              {selectionLine && (
                <p className="text-sm text-ink">{selectionLine}</p>
              )}
              {!variantsReady() && (
                <p className="text-xs text-ink-soft">Elegí {missingOptions().join(', ')} para continuar.</p>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!guardVariants()) return;
                  addToCart(product, qty, selectedTalla, selectedColor, selectedMedida);
                }}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3"
              >
                <HiOutlineShoppingCart size={20} />
                Agregar al carrito
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleBuyWithMP}
                  className="flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 text-white font-bold px-4 py-3 rounded-lg transition-all disabled:opacity-40"
                  disabled={!variantsReady()}
                >
                  <FaCreditCard size={18} />
                  <span className="text-sm">Mercado Pago</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!guardVariants()) return;
                    window.open(waLink, '_blank', 'noopener,noreferrer');
                  }}
                  className="flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1ebe57] text-white font-bold px-4 py-3 rounded-lg transition-all"
                >
                  <FaWhatsapp size={18} />
                  <span className="text-sm">WhatsApp</span>
                </button>
              </div>
              {transferEnabled && (
                <button
                  type="button"
                  onClick={handleBuyWithTransfer}
                  disabled={!variantsReady()}
                  className="w-full flex items-center justify-center gap-2 border border-amber-500/50 text-amber-200 font-bold px-4 py-3 rounded-lg transition-all hover:bg-amber-500/10 disabled:opacity-40"
                >
                  <FaUniversity size={16} />
                  <span className="text-sm">
                    Pagar por transferencia{transferPct > 0 ? ` · ${transferPct}% off` : ''}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="pb-16">
          <p className="section-kicker mb-1">Seguí explorando</p>
          <h2 className="section-title mb-6">Relacionados</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {related.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default ProductDetail;
