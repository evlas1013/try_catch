import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../config/firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  authError: string | null;
  youtubeAccessToken: string | null;
  signInWithGoogle: () => Promise<void>;
  connectYoutubeChannel: () => Promise<string | null>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(auth));
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [youtubeAccessToken, setYoutubeAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        const tokenResult = await nextUser.getIdTokenResult();
        if (tokenResult.claims.admin === true) {
          setIsAdmin(true);
        } else if (db) {
          const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
          setIsAdmin(adminDoc.exists());
        } else {
          setIsAdmin(false);
        }
      } catch {
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    if (!auth) {
      setAuthError('Firebase Auth is not configured.');
      return;
    }
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (cred?.accessToken) {
        setYoutubeAccessToken(cred.accessToken);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not yet authorized in Firebase Auth (Authentication > Settings > Authorized domains).',
        );
      } else {
        setAuthError('Could not complete Google Sign-In. Please try again.');
      }
    }
  };

  const connectYoutubeChannel = async (): Promise<string | null> => {
    if (!auth || !auth.currentUser) return null;
    const ytProvider = new GoogleAuthProvider();
    ytProvider.addScope('https://www.googleapis.com/auth/youtube.readonly');
    ytProvider.setCustomParameters({ prompt: 'consent' });

    const result = await reauthenticateWithPopup(auth.currentUser, ytProvider);
    const cred = GoogleAuthProvider.credentialFromResult(result);
    const token = cred?.accessToken ?? null;
    if (token) {
      setYoutubeAccessToken(token);
    }
    return token;
  };

  const signOut = async () => {
    if (!auth) return;
    setYoutubeAccessToken(null);
    await firebaseSignOut(auth);
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        authError,
        youtubeAccessToken,
        signInWithGoogle,
        connectYoutubeChannel,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
