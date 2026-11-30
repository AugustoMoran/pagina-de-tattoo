import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { logout, setCredentials } from '../features/auth/authSlice';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  credentials: 'include', // 🔒 Cookies enviadas automáticamente (accessToken + refreshToken)
  prepareHeaders: (headers, { getState }) => {
    // Fallback: si las cookies fallan (ej: móvil), envía el token en header Authorization
    const state = getState();
    const token = state.auth.accessToken;
    
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    
    return headers;
  },
});

let refreshPromise = null;

const requestUrl = (args) => (typeof args === 'string' ? args : args?.url || '');

const baseQueryWithReauth = async (args, api, extraOptions) => {
  let result = await baseQuery(args, api, extraOptions);

  if (result.error?.status !== 401) return result;

  const url = requestUrl(args);
  if (url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh')) {
    return result;
  }

  if (!refreshPromise) {
    const refreshToken = api.getState().auth.refreshToken;
    refreshPromise = baseQuery(
      {
        url: '/auth/refresh',
        method: 'POST',
        body: refreshToken ? { refreshToken } : {},
      },
      api,
      extraOptions
    ).finally(() => {
      refreshPromise = null;
    });
  }

  const refreshResult = await refreshPromise;

  if (refreshResult.data?.accessToken) {
    const state = api.getState();
    api.dispatch(
      setCredentials({
        accessToken: refreshResult.data.accessToken,
        refreshToken: refreshResult.data.refreshToken || state.auth.refreshToken,
        user: state.auth.user,
      })
    );
    result = await baseQuery(args, api, extraOptions);
  } else {
    api.dispatch(logout());
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Product', 'Category', 'Order', 'Cart', 'User', 'Coupon', 'Upload', 'Banner', 'Popup',
    'Portfolio', 'Artists', 'Appointments', 'Settings',
  ],
  endpoints: () => ({}),
});
