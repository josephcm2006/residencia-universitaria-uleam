import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '@styles/components/microsoft-login-modal.css';

interface DemoProfile {
  label: string;
  title: string;
  email: string;
  password: string;
  variantClass?: string;
}

const DEMO_PROFILES: DemoProfile[] = [
  {
    label: 'Nuevo (Sin postular)',
    title: 'Rellenar como Estudiante Nuevo (Sin postular)',
    email: 'e1318765432@live.uleam.edu.ec',
    password: 'contraUSER123',
    variantClass: 'btn-fill-creds--new',
  },
  {
    label: 'Estudiante',
    title: 'Rellenar como Estudiante',
    email: 'e0953920949@live.uleam.edu.ec',
    password: 'contraUSER123',
  },
  {
    label: 'Admin',
    title: 'Rellenar como Administrador',
    email: 'admin.residencia@uleam.edu.ec',
    password: 'contraADMIN123',
    variantClass: 'btn-fill-creds--admin',
  },
];

function validateCredentials(email: string, password: string): string | null {
  if (!email.trim()) return 'Por favor ingresa tu correo institucional ULEAM.';
  if (!email.includes('@')) {
    return 'Ingresa un correo institucional válido (ej: e0953920949@live.uleam.edu.ec).';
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
  const [remember, setRemember] = useState(true);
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

  const applyDemoProfile = (profile: DemoProfile) => {
    setEmail(profile.email);
    setPassword(profile.password);
    setAlert(null);
    passwordRef.current?.focus();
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

      const data = await response.json();

      if (response.ok && data.success) {
        setAlert({ message: '¡Autenticación exitosa! Redirigiendo...', isSuccess: true });
        if (data.user) {
          try {
            localStorage.setItem('uleam_session', JSON.stringify(data.user));
          } catch (storageErr) {
            console.warn('No se pudo guardar en localStorage:', storageErr);
          }
        }
        window.setTimeout(() => {
          window.location.href = data.redirectTo || '/portal-init';
        }, 400);
        return;
      }

      setAlert({
        message: data.message || 'Correo o contraseña incorrectos.',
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

          <div className="ms-test-helper">
            <div>
              <span className="ms-test-badge">Acceso Rápido de Prueba</span>
              <p className="ms-test-email">Selecciona el perfil a probar:</p>
            </div>
            <div className="ms-test-actions">
              {DEMO_PROFILES.map((profile) => (
                <button
                  key={profile.email}
                  type="button"
                  title={profile.title}
                  className={`btn-fill-creds ${profile.variantClass ?? ''}`}
                  onClick={() => applyDemoProfile(profile)}
                >
                  {profile.label}
                </button>
              ))}
            </div>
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
                  placeholder="e0953920949@live.uleam.edu.ec"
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

            <div className="ms-options-row">
              <label className="ms-checkbox-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Mantener la sesión iniciada</span>
              </label>
              <a href="#olvide-contrasena" className="ms-link-forgot" tabIndex={-1}>
                ¿Olvidaste tu contraseña?
              </a>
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

          <div className="ms-footer">
            <span className="ms-secure-tag">🔒 Autenticación Institucional Segura ULEAM</span>
            <div className="ms-footer-links">
              <a href="#terminos">Términos de uso</a>
              <span>·</span>
              <a href="#privacidad">Privacidad y cookies</a>
            </div>
          </div>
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
