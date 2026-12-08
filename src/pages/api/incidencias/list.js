/**
 * ============================================================================
 * ENDPOINT API: LISTADO DE INCIDENCIAS PARA LA CONSOLA ADMINISTRATIVA
 * ============================================================================
 * UBICACIÓN: src/pages/api/incidencias/list.js
 * MÉTODO HTTP: GET
 *
 * Devuelve todos los tickets de mantenimiento registrados. Solo accesible con
 * sesión de administrador.
 * ============================================================================
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { readJsonDb } from '@lib/server/jsonDb';
import incidenciasIniciales from '@data/incidencias.json';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function GET({ cookies }) {
  if (!getAdminSession(cookies)) {
    return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
  }

  const incidencias = await readJsonDb('incidencias.json', incidenciasIniciales);
  return json({ success: true, incidencias });
}
