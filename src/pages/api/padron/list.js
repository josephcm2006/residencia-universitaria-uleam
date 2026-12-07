/**
 * ============================================================================
 * API: LISTADO DEL PADRÓN CON ESTADO DE ELEGIBILIDAD
 * ============================================================================
 * UBICACIÓN: src/pages/api/padron/list.js
 * MÉTODO: GET
 *
 * Devuelve el padrón completo (incluidos los inactivos) junto al veredicto de
 * elegibilidad de cada estudiante y los conteos que usa la consola.
 */

import { readJsonDb } from '@lib/server/jsonDb';
import usuariosIniciales from '@data/usuarios.json';
import postulacionesIniciales from '@data/postulaciones.json';
import convocatoriaInicial from '@data/convocatoria.json';
import { getAdminSession } from '@lib/server/adminAuth';
import { evaluarElegibilidad, resumenPadron } from '@lib/shared/elegibilidad';
import { leerPadron } from '@lib/server/padronRepository';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function GET({ cookies }) {
  try {
    const session = getAdminSession(cookies);
    if (!session) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const [padron, usuarios, postulaciones] = await Promise.all([
      leerPadron(),
      readJsonDb('usuarios.json', usuariosIniciales),
      readJsonDb('postulaciones.json', postulacionesIniciales)
    ]);

    const convocatoria = convocatoriaInicial;

    const detalle = padron.map((registro) => {
      const usuario = usuarios.find((u) => String(u.cedula) === String(registro.cedula)) || null;
      const resultado = evaluarElegibilidad({
        cedula: registro.cedula,
        email: registro.email,
        padron,
        postulaciones,
        usuario,
        convocatoria
      });

      return {
        ...registro,
        elegibilidad: {
          elegible: resultado.elegible,
          codigo: resultado.codigo,
          mensaje: resultado.mensaje
        }
      };
    });

    return json({
      success: true,
      padron: detalle,
      resumen: resumenPadron(padron, usuarios, postulaciones, convocatoria)
    });
  } catch (error) {
    console.error('Error en GET /api/padron/list:', error);
    return json({ success: false, message: 'No fue posible cargar el padrón.' }, 500);
  }
}
