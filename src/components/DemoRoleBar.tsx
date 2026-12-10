import React from 'react';
import { ShieldCheck, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const DemoRoleBar: React.FC = () => {
  const { demoRole, setDemoRole } = useAuth();

  const btn = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
      active ? 'bg-white text-[#310052] shadow-sm' : 'text-white/80 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div className="bg-[#310052] text-white px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
      <span className="font-black tracking-wide">VERSIÓN DEMO · datos ficticios</span>

      <div className="flex items-center bg-white/10 rounded-xl p-1 gap-1">
        <button type="button" onClick={() => setDemoRole('admin')} className={btn(demoRole === 'admin')}>
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Administrador</span>
        </button>
        <button type="button" onClick={() => setDemoRole('visor')} className={btn(demoRole === 'visor')}>
          <Eye className="w-3.5 h-3.5" />
          <span>Visor</span>
        </button>
      </div>

      <span className="text-white/75 hidden md:inline">
        {demoRole === 'admin'
          ? 'Puedes agregar, editar y eliminar proveedores, y gestionar usuarios.'
          : 'Así lo ve un usuario con rol Visor: solo consulta y evalúa.'}
      </span>
    </div>
  );
};