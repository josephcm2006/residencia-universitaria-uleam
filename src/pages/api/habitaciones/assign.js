/**
 * ============================================================================
 * ENDPOINT API: GESTIÓN DIRECTA Y ASIGNACIÓN DE ESTUDIANTES A HABITACIONES
 * ============================================================================
 * UBICACIÓN: src/pages/api/habitaciones/assign.js
 * MÉTODO HTTP: POST
 * FORMATO ENTRADA / SALIDA: JSON
 * ============================================================================
 */

import { readJsonDb, writeJsonDb } from '@lib/server/jsonDb';
import habitacionesIniciales from '@data/habitaciones.json';
import usuariosIniciales from '@data/usuarios.json';
import postulacionesIniciales from '@data/postulaciones.json';

export const prerender = false;

export async function POST({ request }) {
  try {
    const body = await request.json();
    const { habitacionId, estudianteCedula, accion = 'asignar' } = body;

    if (!habitacionId || !estudianteCedula) {
      return new Response(
        JSON.stringify({ success: false, message: 'habitacionId y estudianteCedula son requeridos.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 1-3. Cargar catálogos actualizados
    const [listaUsuarios, listaHabitaciones, listaPostulaciones] = await Promise.all([
      readJsonDb('usuarios.json', usuariosIniciales),
      readJsonDb('habitaciones.json', habitacionesIniciales),
      readJsonDb('postulaciones.json', postulacionesIniciales)
    ]);

    const hab = listaHabitaciones.find((h) => h.id === habitacionId);
    if (!hab) {
      return new Response(
        JSON.stringify({ success: false, message: 'Habitación no encontrada.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const userIndex = listaUsuarios.findIndex((u) => u.cedula === estudianteCedula);
    if (userIndex === -1) {
      return new Response(
        JSON.stringify({ success: false, message: 'Estudiante no encontrado en el sistema.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const postIndex = listaPostulaciones.findIndex((p) => p.estudiante?.cedula === estudianteCedula);

    if (accion === 'asignar') {
      // Regla de negocio: no se puede adjudicar una plaza a quien nunca postuló.
      if (postIndex === -1) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'El estudiante no tiene una postulación registrada. Solo los postulantes pueden recibir una habitación.'
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (listaPostulaciones[postIndex].estado === 'Rechazada') {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'La postulación de este estudiante fue rechazada; no puede recibir una habitación.'
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Asignar estudiante a la habitación
      listaUsuarios[userIndex].aceptado = 1;
      listaUsuarios[userIndex].habitacionId = hab.id;
      listaUsuarios[userIndex].habitacionNumero = hab.numero;
      listaUsuarios[userIndex].edificio = hab.edificio;
      listaUsuarios[userIndex].piso = hab.piso;
      listaUsuarios[userIndex].pagosAlDia = true;
      listaUsuarios[userIndex].montoPendiente = 0;
      listaUsuarios[userIndex].becaPorcentaje = 100;
      listaUsuarios[userIndex].documentosRenovacion = {
        requiereRenovacion: false,
        estado: 'Al día',
        mensaje: `Plaza adjudicada en Habitación ${hab.numero}.`,
        proximaFecha: '15 Mar 2027'
      };

      if (postIndex !== -1) {
        listaPostulaciones[postIndex].estado = 'Aprobada';
        listaPostulaciones[postIndex].habitacionSugerida = hab.id;
        listaPostulaciones[postIndex].observacionesAdmin = `Asignación manual en Habitación ${hab.numero} por el administrador.`;
        listaPostulaciones[postIndex].fechaRevision = new Date().toLocaleDateString('es-EC', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      }
    } else if (accion === 'liberar') {
      // Desasignar estudiante y liberar cupo
      listaUsuarios[userIndex].aceptado = 0;
      listaUsuarios[userIndex].habitacionId = null;
      listaUsuarios[userIndex].habitacionNumero = null;
      listaUsuarios[userIndex].edificio = null;
      listaUsuarios[userIndex].piso = null;
      listaUsuarios[userIndex].documentosRenovacion = {
        requiereRenovacion: false,
        estado: 'Pendiente de postulación',
        mensaje: 'Aún no cuentas con una plaza habitacional adjudicada.',
        proximaFecha: 'N/A'
      };

      if (postIndex !== -1) {
        listaPostulaciones[postIndex].estado = 'Pendiente';
        listaPostulaciones[postIndex].observacionesAdmin = 'Cupo liberado por reasignación administrativa.';
      }
    }

    // 4. Recalcular ocupación de todas las habitaciones
    listaHabitaciones.forEach((h) => {
      const ocupantes = listaUsuarios.filter((u) => u.aceptado === 1 && u.habitacionId === h.id);
      h.ocupantesActuales = ocupantes.length;
      h.ocupantes = ocupantes.map((u) => u.cedula);
      h.estado = h.ocupantesActuales >= h.capacidad ? 'Ocupada' : 'Disponible';
    });

    // 5. Guardar archivos atómicamente
    await Promise.all([
      writeJsonDb('usuarios.json', listaUsuarios),
      writeJsonDb('habitaciones.json', listaHabitaciones),
      writeJsonDb('postulaciones.json', listaPostulaciones)
    ]);

    // Se devuelven las colecciones completas y actualizadas para que la consola
    // de administración refleje el cambio en pantalla sin recargar la página.
    return new Response(
      JSON.stringify({
        success: true,
        message: accion === 'asignar'
          ? `Estudiante asignado correctamente a la Habitación ${hab.numero}.`
          : `Cupo liberado correctamente en la Habitación ${hab.numero}.`,
        habitaciones: listaHabitaciones,
        usuarios: listaUsuarios,
        postulaciones: listaPostulaciones
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error en POST /api/habitaciones/assign:', error);
    return new Response(
      JSON.stringify({ success: false, message: 'Error en el servidor al procesar asignación.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
