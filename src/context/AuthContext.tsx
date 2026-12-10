import React, { createContext, useContext, useState } from 'react';

export type UserRole = 'admin' | 'visor';

export interface User {
  email: string;
  name: string;
  role: UserRole;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  users: User[];
  loading: boolean;
  logout: () => void;
  changeRole: (email: string, newRole: UserRole) => void;
  deleteUser: (email: string) => void;

  // Compatibilidad con componentes que aún las referencian
  login: (email: string, pass: string) => boolean;
  register: (email: string, name: string, pass: string) => boolean;
  resetPassword: (email: string, newPass: string) => boolean;

  // Exclusivo de la demo: alternar entre vista admin y visor
  isDemo: boolean;
  demoRole: UserRole;
  setDemoRole: (role: UserRole) => void;
}

const DEMO_ADMIN: User = {
  email: 'admin@demo.com',
  name: 'Admin Demo',
  role: 'admin',
  createdAt: '2026-01-10T09:00:00.000Z',
};

const DEMO_VISOR: User = {
  email: 'visor@demo.com',
  name: 'Visor Demo',
  role: 'visor',
  createdAt: '2026-02-15T09:00:00.000Z',
};

const INITIAL_USERS: User[] = [
  DEMO_ADMIN,
  DEMO_VISOR,
  { email: 'ana.torres@demo.com', name: 'Ana Torres', role: 'admin', createdAt: '2026-03-02T09:00:00.000Z' },
  { email: 'luis.ramirez@demo.com', name: 'Luis Ramírez', role: 'visor', createdAt: '2026-04-18T09:00:00.000Z' },
  { email: 'mariana.soto@demo.com', name: 'Mariana Soto', role: 'visor', createdAt: '2026-05-27T09:00:00.000Z' },
  { email: 'carlos.vega@demo.com', name: 'Carlos Vega', role: 'visor', createdAt: '2026-07-09T09:00:00.000Z' },
];

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Por defecto la demo se abre como administrador
  const [demoRole, setDemoRole] = useState<UserRole>('admin');
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);

  const user = demoRole === 'admin' ? DEMO_ADMIN : DEMO_VISOR;

  // En la demo todo ocurre solo en el navegador de quien la visita
  const changeRole = (email: string, newRole: UserRole) => {
    setUsers((prev) => prev.map((u) => (u.email === email ? { ...u, role: newRole } : u)));
  };

  const deleteUser = (email: string) => {
    setUsers((prev) => prev.filter((u) => u.email !== email));
  };

  const logout = () => {};
  const login = () => true;
  const register = () => true;
  const resetPassword = () => true;

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        loading: false,
        logout,
        changeRole,
        deleteUser,
        login,
        register,
        resetPassword,
        isDemo: true,
        demoRole,
        setDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
};