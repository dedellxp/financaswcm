import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, User as UserIcon } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  AUTHORIZED_USERS,
  resolveEmailFromUsername,
} from '../types/finance';

interface LoginViewProps {
  unverifiedUser?: User | null;
  unauthorizedEmail?: string | null;
  onVerificationRefresh?: () => Promise<void>;
}

function translateAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Usuário ou senha inválidos.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde alguns instantes.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail/senha não habilitado no Firebase Authentication.';
    case 'auth/email-already-in-use':
      return 'Usuário já cadastrado. Utilize a opção Entrar.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/popup-closed-by-user':
      return 'Autenticação cancelada.';
    case 'auth/network-request-failed':
      return 'Erro de conexão com a internet.';
    default:
      return 'Não foi possível autenticar. Verifique suas credenciais.';
  }
}

export const LoginView: React.FC<LoginViewProps> = ({
  unverifiedUser,
  unauthorizedEmail,
  onVerificationRefresh,
}) => {
  const [selectedUser, setSelectedUser] = useState<string>(AUTHORIZED_USERS[0].username);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const linkedEmail = resolveEmailFromUsername(selectedUser);

  if (unauthorizedEmail) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-7 space-y-5">
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">Acesso restrito</h1>
            <p className="text-sm text-slate-500 break-all">{unauthorizedEmail}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            Sair
          </button>
        </div>
      </div>
    );
  }

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-7 space-y-5">
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">Verificação de e-mail</h1>
            <p className="text-sm text-slate-500 break-all">{unverifiedUser.email}</p>
          </div>

          {info && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{info}</p>}
          {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  if (onVerificationRefresh) await onVerificationRefresh();
                } catch {
                  setError('E-mail ainda não confirmado.');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              Confirmar acesso
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                setInfo('');
                try {
                  await sendEmailVerification(unverifiedUser);
                  setInfo('E-mail de verificação enviado.');
                } catch (err: unknown) {
                  const code = (err as { code?: string })?.code;
                  setError(translateAuthError(code));
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full h-11 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Reenviar verificação
            </button>

            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full h-10 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              Voltar ao login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!password.trim()) {
      setError('Informe a senha.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, linkedEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, linkedEmail, password);
        await sendEmailVerification(cred.user);
        setInfo('Conta criada. Verifique o e-mail enviado.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(translateAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(translateAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-[380px] bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xl font-bold tracking-tight text-slate-900">Finanças</span>
          <span className="text-xs font-mono-num text-slate-400">WCM</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-user" className="block text-xs font-medium text-slate-600">
              Usuário
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="login-user"
                value={selectedUser}
                onChange={(e) => {
                  setSelectedUser(e.target.value);
                  setError('');
                }}
                className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition-colors"
              >
                {AUTHORIZED_USERS.map((u) => (
                  <option key={u.email} value={u.username}>
                    {u.username}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-400 pl-0.5 truncate">{linkedEmail}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-600">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="w-10 h-11 flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
              {error}
            </p>
          )}
          {info && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Cadastrar senha'}
          </button>
        </form>

        <div className="space-y-3 pt-1 border-t border-slate-100">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleLogin()}
            className="w-full h-11 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Entrar com Google
          </button>

          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'login' ? 'register' : 'login'));
              setError('');
              setInfo('');
            }}
            className="w-full h-9 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            {mode === 'login' ? 'Primeiro acesso' : 'Já tenho senha'}
          </button>
        </div>
      </div>
    </div>
  );
};
