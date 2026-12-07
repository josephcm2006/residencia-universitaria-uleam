/**
 * ============================================================================
 * API: IMPORTACIÓN MASIVA DE PADRÓN (CSV PARSEADO EN EL CLIENTE)
 * ============================================================================
 * UBICACIÓN: src/pages/api/padron/import.js
 * MÉTODO: POST
 * CUERPO: { estudiantes: [ { ...fila }, ... ] }
 *
 * Cada fila se valida por separado: las válidas se guardan y las inválidas se
 * reportan con su número de línea para que el administrador corrija el CSV.
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { normalizarEstudiantePadron } from '@lib/server/padronValidacion';
import { guardarEnPadron } from '@lib/server/padronRepository';

export const prerender = false;

const LIMITE_FILAS = 500;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function POST({ request, cookies }) {
  try {
    const session = getAdminSession(cookies);
    if (!session) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const body = await request.json();
    const filas = Array.isArray(body?.estudiantes) ? body.estudiantes : [];

    if (filas.length === 0) {
      return json({ success: false, message: 'No se recibieron filas para importar.' }, 400);
    }

    if (filas.length > LIMITE_FILAS) {
      return json(
        { success: false, message: `El máximo permitido es ${LIMITE_FILAS} filas por importación.` },
        400
      );
    }

    const adminEmail = String(session.email || 'admin.residencia@uleam.edu.ec');
    const validos = [];
    const errores = [];

    filas.forEach((fila, indice) => {
      const { registro, errores: filaErrores } = normalizarEstudiantePadron(fila || {}, adminEmail);
      if (registro && filaErrores.length === 0) {
        validos.push(registro);
      } else {
        errores.push({ fila: indice + 1, mensaje: filaErrores.join(' ') });
      }
    });

    if (validos.length === 0) {
      return json(
        { success: false, message: 'Ninguna fila del CSV pasó la validación.', errores },
        400
      );
    }

    const resultado = await guardarEnPadron(validos);

    return json({
      success: true,
      message: `Importación completada: ${resultado.creados} nuevo(s), ${resultado.actualizados} actualizado(s) y ${resultado.cuentasCreadas} cuenta(s) institucional(es) habilitada(s).`,
      padron: resultado.padron,
      creados: resultado.creados,
      actualizados: resultado.actualizados,
      errores
    });
  } catch (error) {
    console.error('Error en POST /api/padron/import:', error);
    return json({ success: false, message: 'No fue posible importar el padrón.' }, 500);
  }
}
