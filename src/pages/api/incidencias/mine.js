/**
 * ============================================================================
 * ENDPOINT API: INCIDENCIAS DEL ESTUDIANTE AUTENTICADO
 * ============================================================================
 * UBICACIÓN: src/pages/api/incidencias/mine.js
 * MÉTODO HTTP: GET
 *
 * Devuelve únicamente los tickets que pertenecen al estudiante con sesión
 * activa. Lo consume el aviso reactivo del panel del residente para mostrar
 * cuando una incidencia pasa a "En Proceso" o "Resuelta" sin recargar.
 * ============================================================================
 */

import { getSessionFromCookies } from '@lib/server/session';
import { readJsonDb } from '@lib/server/jsonDb';
import incidenciasIniciales from '@data/incidencias.json';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function GET({ cookies }) {
  const session = getSessionFromCookies(cookies);

  if (!session) {
    return json({ success: false, message: 'Sesión no válida.', incidencias: [] }, 401);
  }

  const cedula = String(session.cedula || '').trim();
  const correo = String(session.email || session.correo || '')
    .trim()
    .toLowerCase();

  const lista = await readJsonDb('incidencias.json', incidenciasIniciales);

  const incidencias = lista.filter((incidencia) => {
    const coincideCedula =
      cedula && String(incidencia.estudianteCedula || '').trim() === cedula;
    const coincideCorreo =
      correo &&
      String(incidencia.estudianteCorreo || '')
        .trim()
        .toLowerCase() === correo;
    return Boolean(coincideCedula || coincideCorreo);
  });

  return json({ success: true, incidencias });
}
