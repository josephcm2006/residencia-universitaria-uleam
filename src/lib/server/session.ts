import type { AstroCookies } from 'astro';

export interface SessionPayload {
  id?: string;
  email?: string;
  correo?: string;
  cedula?: string;
  rol?: string;
  nombre?: string;
  nombreCompleto?: string;
  aceptado?: number;
  [key: string]: unknown;
}

/**
 * Extrae y deserializa la cookie de sesión institucional `uleam_session`.
 */
export function getSessionFromCookies(cookies: AstroCookies): SessionPayload | null {
  const rawCookie = cookies.get('uleam_session')?.value;
  if (!rawCookie) return null;

  try {
    return JSON.parse(rawCookie) as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Busca el registro completo del usuario en el catálogo a partir de su sesión.
 */
export function findMatchingUser<
  T extends { email?: string; correo?: string; cedula?: string }
>(users: T[], session: SessionPayload | null): T | undefined {
  if (!session) return undefined;
  const sessionEmail = String(session.email || session.correo || '').toLowerCase().trim();
  const sessionCedula = String(session.cedula || '').trim();

  return users.find((user) => {
    const userEmail = String(user.email || user.correo || '').toLowerCase().trim();
    const userCedula = String(user.cedula || '').trim();
    return (
      (sessionEmail && userEmail === sessionEmail) ||
      (sessionCedula && userCedula === sessionCedula)
    );
  });
}

/**
 * Calcula las iniciales para avatares institucionales.
 */
export function getInitials(nombreCompleto?: string, fallback = 'U'): string {
  const parts = String(nombreCompleto || '')
    .split(' ')
    .filter(Boolean);

  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return (parts[0]?.charAt(0) || fallback).toUpperCase();
}
