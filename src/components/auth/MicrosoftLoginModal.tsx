import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '@styles/components/microsoft-login-modal.css';

function validateCredentials(email: string, password: string): string | null {
  if (!email.trim()) return 'Por favor ingresa tu correo institucional ULEAM.';
  if (!email.includes('@')) {
    return 'Ingresa un correo institucional válido (ej: tu.correo@live.uleam.edu.ec).';
  }
  if (!password.trim()) return 'Por favor ingresa tu contraseña institucional.';
  return null;
}

/**
 * Botón y modal interactivo de autenticación institucional Microsoft 365 (ULEAM).
 */
export default function MicrosoftLoginModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ message: string; isSuccess: boolean } | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('login') === 'microsoft' || params.get('requireAuth') === '1') {
      setIsOpen(true);
      if (params.get('requireAuth') === '1') {
        setAlert({
          message: 'Por favor inicia sesión con tu cuenta institucional para ingresar al portal.',
          isSuccess: false,
        });
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      if (!email && emailRef.current) emailRef.current.focus();
      else passwordRef.current?.focus();
    }, 50);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleOpen = () => {
    setAlert(null);
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setAlert(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAlert(null);

    const cleanEmail = email.trim();
    const error = validateCredentials(cleanEmail, password);
    if (error) {
      setAlert({ message: error, isSuccess: false });
      if (!cleanEmail) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      // En Vercel una función puede devolver HTML si el endpoint no está
      // disponible; se evita que un `response.json()` fallido oculte el error.
      let data: { success?: boolean; message?: string; user?: unknown; redirectTo?: string } | null = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok && data?.success) {
        setAlert({ message: '¡Autenticación exitosa! Redirigiendo...', isSuccess: true });
        if (data.user) {
          try {
            localStorage.setItem('uleam_session', JSON.stringify(data.user));
          } catch (storageErr) {
            console.warn('No se pudo guardar en localStorage:', storageErr);
          }
        }
        window.setTimeout(() => {
          window.location.assign(data?.redirectTo || '/portal-init');
        }, 400);
        return;
      }

      setAlert({
        message:
          data?.message ||
          (response.status === 401
            ? 'Correo o contraseña incorrectos.'
            : `No fue posible iniciar sesión (HTTP ${response.status}). Intente nuevamente.`),
        isSuccess: false,
      });
      setLoading(false);
    } catch {
      setAlert({
        message: 'Error de conexión con el servidor. Intente nuevamente.',
        isSuccess: false,
      });
      setLoading(false);
    }
  };

  const modalContent = isOpen ? (
    <div
      className="ms-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ms-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="ms-modal-container">
        <div className="ms-modal-card">
          <button
            type="button"
            className="ms-modal-close"
            onClick={handleClose}
            aria-label="Cerrar ventana"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M12 4L4 12M4 4L12 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <div className="ms-header">
            <div className="ms-brand-row">
              <svg className="ms-logo" width="22" height="22" viewBox="0 0 23 23" fill="none">
                <path fill="#f25022" d="M1 1h10v10H1z" />
                <path fill="#00a4ef" d="M1 12h10v10H1z" />
                <path fill="#7fba00" d="M12 1h10v10H12z" />
                <path fill="#ffb900" d="M12 12h10v10H12z" />
              </svg>
              <span className="ms-service-name">Microsoft 365 · ULEAM</span>
            </div>
            <h2 id="ms-modal-title" className="ms-title">
              Iniciar sesión
            </h2>
            <p className="ms-subtitle">
              Usa tu cuenta institucional de estudiante para acceder al portal de residencia.
            </p>
          </div>

          {alert && (
            <div className={`ms-alert ${alert.isSuccess ? 'success' : ''}`} role="alert">
              <span className="ms-alert-icon">{alert.isSuccess ? '✅' : '⚠️'}</span>
              <span>{alert.message}</span>
            </div>
          )}

          <form className="ms-form" onSubmit={handleSubmit} noValidate>
            <div className="ms-field">
              <label htmlFor="ms-input-email" className="ms-label">
                Correo electrónico institucional
              </label>
              <div className="ms-input-wrapper">
                <input
                  ref={emailRef}
                  type="email"
                  id="ms-input-email"
                  name="email"
                  className="ms-input"
                  placeholder="eCEDULA@live.uleam.edu.ec"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="ms-field">
              <label htmlFor="ms-input-password" className="ms-label">
                Contraseña
              </label>
              <div className="ms-input-wrapper">
                <input
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  id="ms-input-password"
                  name="password"
                  className="ms-input"
                  placeholder="Contraseña institucional"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="ms-toggle-pwd"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Mostrar u ocultar contraseña"
                >
                  <span>{showPassword ? '-' : '👁️'}</span>
                </button>
              </div>
            </div>

            <div className="ms-actions">
              <button type="button" className="ms-btn-secondary" onClick={handleClose}>
                Cancelar
              </button>
              <button type="submit" className="ms-btn-primary" disabled={loading}>
                {loading ? (
                  <span className="btn-spinner">
                    <span className="spinner-dot" />
                    Procesando...
                  </span>
                ) : (
                  <span className="btn-text">Iniciar sesión</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" id="btn-open-microsoft-login" className="btn-microsoft" onClick={handleOpen}>
        <span>
          <img src="/assets/icons/microsoft-logo.svg" alt="Logo Microsoft" />
        </span>{' '}
        Ingresar con Microsoft 365 &rarr;
      </button>
      {typeof document !== 'undefined' && modalContent ? createPortal(modalContent, document.body) : null}
    </>
  );
}
