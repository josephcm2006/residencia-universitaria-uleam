import type { AstroCookies } from 'astro';
import { getSessionFromCookies, type SessionPayload } from './session';

/**
 * Verifica que la petición pertenezca a un administrador autenticado.
 * Devuelve la sesión o `null` para que el endpoint responda HTTP 401/403.
 */
export function getAdminSession(cookies: AstroCookies): SessionPayload | null {
  const session = getSessionFromCookies(cookies);
  if (!session || session.rol !== 'Administrador') return null;
  return session;
}
