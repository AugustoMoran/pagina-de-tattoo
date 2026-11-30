import React, { useState, useCallback, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { useGetProductsQuery, useGetCategoriesQuery } from '../services/productsApi';
import ProductCard from '../components/products/ProductCard';
import HeroCarousel from '../components/ui/HeroCarousel';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import { HiAdjustments, HiX } from 'react-icons/hi';
import SEO from '../components/common/SEO';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'popular', label: 'Más vendidos' },
  { value: 'price-asc', label: 'Menor precio' },
  { value: 'price-desc', label: 'Mayor precio' },
];

const Products = () => {

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const location = useLocation();
  const isProductos = location.pathname.startsWith('/productos');
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [allProducts, setAllProducts] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (!filtersOpen) return undefined;
    const narrow = window.matchMedia('(max-width: 767px)');
    if (!narrow.matches) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [filtersOpen]);

  // Solo permitir valores válidos para filtros
  const categoria = searchParams.get('categoria') || '';
  const search = searchParams.get('search') || '';
  const sort = ['newest','popular','price-asc','price-desc'].includes(searchParams.get('sort')) ? searchParams.get('sort') : 'newest';

  const linea = search ? undefined : (isProductos ? 'producto' : 'insumo');
  const { data, isFetching } = useGetProductsQuery(
    { page, limit: 12, categoria, search, sort, linea },
    {
      selectFromResult: ({ data, isFetching }) => ({ data, isFetching }),
    }
  );

  const { data: categories = [] } = useGetCategoriesQuery();


  // Referencia para filtros previos
  const filtersRef = React.useRef({ categoria, search, sort, linea });

  // Resetear productos y página al cambiar filtros
  React.useEffect(() => {
    setPage(1);
    setAllProducts([]);
    filtersRef.current = { categoria, search, sort, linea };
  }, [categoria, search, sort, linea]);

  // Acumular productos solo si los filtros no cambiaron
  React.useEffect(() => {
    if (!data?.products) return;
    const filtrosActuales = { categoria, search, sort, linea };
    const filtrosPrevios = filtersRef.current;
    if (
      filtrosPrevios.categoria !== categoria ||
      filtrosPrevios.search !== search ||
      filtrosPrevios.sort !== sort ||
      filtrosPrevios.linea !== linea ||
      page === 1
    ) {
      setAllProducts(data.products);
      filtersRef.current = filtrosActuales;
    } else {
      setAllProducts((prev) => {
        const ids = new Set(prev.map((p) => p._id));
        const newOnes = data.products.filter((p) => !ids.has(p._id));
        return [...prev, ...newOnes];
      });
    }
  }, [data, page]);

  const hasMore = data ? page < data.pages : false;

  const loadMore = useCallback(() => {
    if (!isFetching && hasMore) setPage((p) => p + 1);
  }, [isFetching, hasMore]);

  const sentinelRef = useInfiniteScroll({ onVisible: loadMore, hasMore, loading: isFetching });

  const lineCategories = categories.filter((cat) =>
    isProductos ? cat.linea === 'producto' : cat.linea !== 'producto'
  );
  const visibleCategories = search ? categories : lineCategories;
  const currentCategory = categories.find(c => c._id === categoria);
  const pageTitle = search
    ? `Búsqueda: ${search}`
    : (currentCategory ? currentCategory.nombre : (isProductos ? 'Todos los productos' : 'Todos los insumos'));
  const countLabel = search ? 'resultados' : (isProductos ? 'productos' : 'insumos');
  const catalogPath = isProductos ? '/productos' : '/insumos';

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "MDFK Tattoo",
        "item": "http://localhost:5173/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": isProductos ? "Productos" : "Insumos",
        "item": `http://localhost:5173${catalogPath}`
      }
    ]
  };

  if (currentCategory) {
    breadcrumbSchema.itemListElement.push({
      "@type": "ListItem",
      "position": 3,
      "name": currentCategory.nombre,
      "item": `http://localhost:5173${catalogPath}?categoria=${currentCategory._id}`
    });
  }

  // Solo permitir valores válidos y limpiar filtros
  const updateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (key === 'sort' && !['newest','popular','price-asc','price-desc'].includes(value)) return;
    if (key === 'categoria' && value === '') params.delete('categoria');
    else if (value) params.set(key, value);
    else params.delete(key);
    // Al cambiar filtro, resetear paginado
    setPage(1);
    setAllProducts([]);
    setSearchParams(params);
  };

  const chooseFilter = (key, value) => {
    updateFilter(key, value);
    if (window.matchMedia('(max-width: 767px)').matches) setFiltersOpen(false);
  };

  const filtersActive = Boolean(categoria) || sort !== 'newest';

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="font-display font-semibold text-sm mb-3">Ordenar por</h3>
        <div className="space-y-1">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => chooseFilter('sort', opt.value)}
              className={`w-full text-left px-3 py-2.5 md:py-2 rounded-xl text-sm transition-colors ${
                sort === opt.value ? 'bg-primary-400 text-white font-semibold' : 'hover:bg-white/5 text-ink-soft'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {visibleCategories.length > 0 && (
        <div>
          <h3 className="font-display font-semibold text-sm mb-3">Categoría</h3>
          <div className="space-y-1">
            <button
              onClick={() => chooseFilter('categoria', '')}
              className={`w-full text-left px-3 py-2.5 md:py-2 rounded-xl text-sm transition-colors ${
                !categoria ? 'bg-primary-400 text-white font-semibold' : 'hover:bg-white/5 text-ink-soft'
              }`}
            >
              Todas
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat._id}
                onClick={() => chooseFilter('categoria', cat._id)}
                className={`w-full text-left px-3 py-2.5 md:py-2 rounded-xl text-sm transition-colors ${
                  categoria === cat._id ? 'bg-primary-400 text-white font-semibold' : 'hover:bg-white/5 text-ink-soft'
                }`}
              >
                {cat.nombre}
              </button>
            ))}
          </div>
        </div>
      )}

      {(categoria || search) && (
        <button
          onClick={() => {
            setSearchParams({});
            setFiltersOpen(false);
          }}
          className="w-full flex items-center gap-2 text-red-400 text-sm hover:text-red-300"
        >
          <HiX size={14} /> Limpiar filtros
        </button>
      )}
    </div>
  );

  return (
    <div>
      <HeroCarousel onlyApi />
      <div className="page-wrap py-6 md:py-10">
      <SEO 
        title={`${pageTitle} | MDFK Tattoo`}
        description={`Insumos y productos del estudio MDFK Tattoo: ${pageTitle.toLowerCase()}.`}
        schemaData={breadcrumbSchema}
      />
      <div className="flex items-start justify-between gap-3 mb-6 md:mb-8">
        <div className="min-w-0">
          <p className="section-kicker mb-1">Tienda</p>
          <h1 className="section-title break-words">
            {search ? `Resultados para “${search}”` : pageTitle}
          </h1>
          {data && (
            <p className="text-sm text-ink-soft mt-1.5">{data.total} {countLabel}</p>
          )}
        </div>
        <button
          onClick={() => setFiltersOpen(true)}
          className="md:hidden shrink-0 mt-1 inline-flex items-center gap-1.5 rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold text-ink"
        >
          <HiAdjustments size={16} />
          Filtros
          {filtersActive && <span className="h-1.5 w-1.5 rounded-full bg-primary-400" />}
        </button>
      </div>

      {filtersOpen && (
        <div className="md:hidden fixed inset-0 z-[60]">
          <button
            type="button"
            aria-label="Cerrar filtros"
            className="absolute inset-0 bg-black/60"
            onClick={() => setFiltersOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[min(85vh,40rem)] overflow-y-auto rounded-t-3xl border-t border-surface-border bg-surface pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-surface-border bg-surface px-5 pb-3 pt-4">
              <h2 className="font-display text-lg font-semibold text-ink">Filtros</h2>
              <button type="button" onClick={() => setFiltersOpen(false)} className="icon-btn" aria-label="Cerrar">
                <HiX size={20} />
              </button>
            </div>
            <div className="px-5 py-5">
              {filterPanel}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-8">
        <aside className="hidden md:block w-56 flex-shrink-0">
          <div className="card p-5 sticky top-24">
            {filterPanel}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {allProducts.length === 0 && !isFetching ? (
            <div className="text-center py-20 text-ink-soft">
              <p className="font-display text-lg text-ink mb-2">No hay productos</p>
              <p className="text-sm">Intentá con otros filtros</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {allProducts.map((p) => (
                  <ProductCard key={p._id} product={p} />
                ))}
                {isFetching &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="card animate-pulse">
                      <div className="aspect-square bg-pearl" />
                      <div className="p-3 space-y-2">
                        <div className="h-3 bg-pearl rounded" />
                        <div className="h-4 bg-pearl rounded w-3/4" />
                        <div className="h-4 bg-pearl rounded w-1/2" />
                      </div>
                    </div>
                  ))}
              </div>
              <div ref={sentinelRef} className="h-4" />
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default Products;
