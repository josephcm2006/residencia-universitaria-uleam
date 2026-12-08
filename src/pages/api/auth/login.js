/**
 * ============================================================================
 * ENDPOINT DE AUTENTICACIÓN (LOGIN) - API INSTITUCIONAL ULEAM
 * ============================================================================
 * UBICACIÓN: src/pages/api/auth/login.js
 * MÉTODO: POST
 * FORMATO: JSON
 *
 * PROPÓSITO:
 * Valida las credenciales (correo institucional y contraseña) de estudiantes
 * y administradores, creando la cookie de sesión institucional ('uleam_session')
 * y redirigiendo al portal correspondiente.
 *
 * FLUJO DE EJECUCIÓN:
 * 1. Recibe 'email' y 'password' desde el formulario cliente.
 * 2. Valida que los campos no estén vacíos.
 * 3. Busca primero en la lista de estudiantes ('usuarios.json').
 * 4. Si no coincide, busca en la lista de administradores ('administradores.json').
 * 5. Si no existe usuario válido, responde con HTTP 401 (No autorizado).
 * 6. Si es correcto, emite la cookie de sesión 'uleam_session' (activa por 7 días).
 * 7. Determina la ruta según el rol:
 *    - Administrador -> '/dashboard'
 *    - Estudiante    -> '/portal-init' o '/residente-dashboard'
 * 8. Responde con HTTP 200 OK y la ruta de destino.
 *
 * DESPLIEGUE EN VERCEL:
 * Este archivo se ejecuta como función serverless. No depende de rutas
 * absolutas del disco: los catálogos se importan estáticamente y `readJsonDb`
 * usa el respaldo del bundle si el sistema de archivos no está disponible.
 * La cookie se marca `secure` automáticamente cuando corre en Vercel.
 */

import { readJsonDb } from '@lib/server/jsonDb';
import usuarios from '@data/usuarios.json';
import administradores from '@data/administradores.json';

// Indicador para que Astro ejecute este endpoint en el servidor de forma dinámica
export const prerender = false;

const EN_VERCEL = Boolean(process.env.VERCEL);

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });

export async function POST({ request, cookies }) {
  try {
    // ------------------------------------------------------------------------
    // PASO 1: EXTRAER DATOS ENVIADOS EN LA PETICIÓN
    // ------------------------------------------------------------------------
    let datosEntrada;
    try {
      datosEntrada = await request.json();
    } catch {
      return json(
        {
          success: false,
          message: 'La solicitud de inicio de sesión no tiene un formato válido.'
        },
        400
      );
    }

    const email = datosEntrada?.email;
    const password = datosEntrada?.password;

    // ------------------------------------------------------------------------
    // PASO 2: VALIDACIÓN BÁSICA DE CAMPOS OBLIGATORIOS
    // ------------------------------------------------------------------------
    if (!email || !password) {
      return json(
        {
          success: false,
          message: 'Por favor ingrese su correo institucional y su contraseña.'
        },
        400
      );
    }

    // ------------------------------------------------------------------------
    // PASO 3: LIMPIAR Y NORMALIZAR VALORES
    // ------------------------------------------------------------------------
    // Convertimos el correo a minúsculas y sin espacios para evitar errores de tipeo
    const correoNormalizado = String(email).toLowerCase().trim();
    const claveNormalizada = String(password).trim();

    if (!correoNormalizado || !claveNormalizada) {
      return json(
        {
          success: false,
          message: 'Por favor ingrese su correo institucional y su contraseña.'
        },
        400
      );
    }

    // ------------------------------------------------------------------------
    // PASO 4: BUSCAR EN ESTUDIANTES Y ADMINISTRADORES
    // ------------------------------------------------------------------------
    // Cargar listas actualizadas. En Vercel se usa el bundle estático.
    const [listaUsuarios, listaAdmins] = await Promise.all([
      readJsonDb('usuarios.json', usuarios),
      readJsonDb('administradores.json', administradores)
    ]);

    const coincideCredenciales = (registro) =>
      String(registro?.email || '')
        .toLowerCase()
        .trim() === correoNormalizado &&
      String(registro?.password || '') === claveNormalizada;

    // Buscar primero en la lista de estudiantes
    let usuarioEncontrado = (listaUsuarios || []).find(coincideCredenciales);

    // Variable booleana para saber si el usuario tiene privilegios de administrador
    let esAdmin = false;

    // Si no fue un estudiante, buscar en la lista de administradores
    if (!usuarioEncontrado) {
      usuarioEncontrado = (listaAdmins || []).find(coincideCredenciales);
      if (usuarioEncontrado) {
        esAdmin = true;
      }
    }

    // ------------------------------------------------------------------------
    // PASO 5: SI NO COINCIDE NINGUNO, RECHAZAR CON CÓDIGO HTTP 401
    // ------------------------------------------------------------------------
    if (!usuarioEncontrado) {
      return json(
        {
          success: false,
          message: 'El correo electrónico o la contraseña son incorrectos.'
        },
        401
      );
    }

    // ------------------------------------------------------------------------
    // PASO 6: CONSTRUIR LA INFORMACIÓN DE SESIÓN (SIN INCLUIR LA CONTRASEÑA)
    // ------------------------------------------------------------------------
    const sessionData = {
      id: usuarioEncontrado.id,
      email: usuarioEncontrado.email,
      nombre: usuarioEncontrado.nombre,
      nombreCompleto: usuarioEncontrado.nombreCompleto,
      rol: usuarioEncontrado.rol,
      cedula: usuarioEncontrado.cedula,
      carrera: usuarioEncontrado.carrera || null,
      cargo: usuarioEncontrado.cargo || null,
      departamento: usuarioEncontrado.departamento || null
    };

    // ------------------------------------------------------------------------
    // PASO 7: GUARDAR LA COOKIE DE SESIÓN EN EL NAVEGADOR
    // ------------------------------------------------------------------------
    // Duración de 7 días (60 * 60 * 24 * 7 segundos). En Vercel (HTTPS) la
    // cookie viaja con `secure`; en local se omite para permitir `pnpm preview`.
    cookies.set('uleam_session', JSON.stringify(sessionData), {
      path: '/',
      httpOnly: false,
      secure: EN_VERCEL,
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax'
    });

    // ------------------------------------------------------------------------
    // PASO 8: DETERMINAR LA RUTA DE DESTINO SEGÚN EL ROL
    // ------------------------------------------------------------------------
    // Administradores van a '/dashboard'. Los estudiantes con plaza adjudicada
    // entran directo a su panel de residente; el resto al portal estudiantil.
    const tienePlaza =
      usuarioEncontrado.aceptado === 1 ||
      usuarioEncontrado.aceptado === true ||
      usuarioEncontrado.aceptado === '1' ||
      usuarioEncontrado.aceptado === 'true';

    const rutaDestino = esAdmin
      ? '/dashboard'
      : tienePlaza
        ? '/residente-dashboard'
        : '/portal-init';

    // ------------------------------------------------------------------------
    // PASO 9: RESPUESTA EXITOSA (HTTP 200)
    // ------------------------------------------------------------------------
    return json({
      success: true,
      user: sessionData,
      redirectTo: rutaDestino
    });
  } catch (error) {
    // Manejo de errores imprevistos
    console.error('Error en POST /api/auth/login:', error);
    return json(
      {
        success: false,
        message: 'Ocurrió un error al procesar el inicio de sesión.'
      },
      500
    );
  }
}
