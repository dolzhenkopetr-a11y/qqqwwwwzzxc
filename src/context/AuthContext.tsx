import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AuthContextType {
  username: string | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const API_URL = import.meta.env.VITE_API_URL || '';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('chat_token');
    const savedUsername = localStorage.getItem('chat_username');
    if (savedToken && savedUsername) {
      // Verify token with server
      fetch(`${API_URL}/api/me`, {
        headers: { Authorization: `Bearer ${savedToken}` }
      })
        .then(res => {
          if (res.ok) return res.json();
          throw new Error('Invalid token');
        })
        .then(data => {
          setUsername(data.username);
          setToken(savedToken);
        })
        .catch(() => {
          localStorage.removeItem('chat_token');
          localStorage.removeItem('chat_username');
        })
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (username: string, password: string) => {
    const res = await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    
    setToken(data.token);
    setUsername(data.username);
    localStorage.setItem('chat_token', data.token);
    localStorage.setItem('chat_username', data.username);
  };

  const register = async (username: string, password: string) => {
    const res = await fetch(`${API_URL}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    
    setToken(data.token);
    setUsername(data.username);
    localStorage.setItem('chat_token', data.token);
    localStorage.setItem('chat_username', data.username);
  };

  const logout = () => {
    setToken(null);
    setUsername(null);
    localStorage.removeItem('chat_token');
    localStorage.removeItem('chat_username');
  };

  return (
    <AuthContext.Provider value={{ username, token, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
