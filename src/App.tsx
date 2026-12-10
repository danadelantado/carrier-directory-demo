/**
 * Logistics Carrier Directory — versión demo
 * Sin inicio de sesión: el rol (admin / visor) se alterna desde la barra superior.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Carrier, TransportMode, CarrierEvaluation, AltaEntity } from './types';
import { INITIAL_CARRIERS } from './data/initialCarriers';
import { Navbar } from './components/Navbar';
import { BrandHero } from './components/BrandHero';
import { UniversalSearchBar } from './components/UniversalSearchBar';
import { CarrierCard } from './components/CarrierCard';
import { CarrierTable } from './components/CarrierTable';
import { QuoteModal } from './components/QuoteModal';
import { CompareModal } from './components/CompareModal';
import { CarrierFormModal } from './components/CarrierFormModal';
import { CarrierBulkImportModal } from './components/CarrierBulkImportModal';
import { CarrierServiceInfoModal } from './components/CarrierServiceInfoModal';
import { InteractiveLogisticsMap } from './components/InteractiveLogisticsMap';
import { CarrierEvaluationModal } from './components/CarrierEvaluationModal';
import { DeleteCarrierModal } from './components/DeleteCarrierModal';
import { AdminPanel } from './components/AdminPanel';
import { DemoRoleBar } from './components/DemoRoleBar';
import { matchesCarrierResidenceSearch, getCarrierResidence } from './utils/geoResidence';
import { LayoutGrid, Table, CheckCircle2, RotateCcw, ArrowUpDown } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { supabase } from './supabaseClient';

/* ---------- Orden de proveedores ---------- */

export type SortOption = 'name-asc' | 'name-desc' | 'score-desc' | 'score-asc' | 'newest' | 'oldest';

// Fecha de alta: usa createdAt; si no existe, intenta leerla del id (carrier-custom-<timestamp>)
function getCreatedTime(c: Carrier): number {
  if (c.createdAt) {
    const t = Date.parse(c.createdAt);
    if (!Number.isNaN(t)) return t;
  }
  const m = c.id.match(/(\d{12,})$/);
  return m ? Number(m[1]) : 0;
}

function sortCarriers(list: Carrier[], sortBy: SortOption): Carrier[] {
  const byName = (a: Carrier, b: Carrier) =>
    (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base', numeric: true });
  const sorted = [...list];
  switch (sortBy) {
    case 'name-desc':
      return sorted.sort((a, b) => byName(b, a));
    case 'score-desc':
      return sorted.sort((a, b) => (b.scoreOutOf10 || 0) - (a.scoreOutOf10 || 0) || byName(a, b));
    case 'score-asc':
      return sorted.sort((a, b) => (a.scoreOutOf10 || 0) - (b.scoreOutOf10 || 0) || byName(a, b));
    case 'newest':
      return sorted.sort((a, b) => getCreatedTime(b) - getCreatedTime(a) || byName(a, b));
    case 'oldest':
      return sorted.sort((a, b) => getCreatedTime(a) - getCreatedTime(b) || byName(a, b));
    default:
      return sorted.sort(byName);
  }
}

const toRows = (list: Carrier[]) => list.map((c) => ({ id: c.id, name: c.name, data: c }));

/* ---------- App ---------- */

export default function App() {
  const { user } = useAuth();

  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  // Si se cambia a vista Visor, se cierra el panel de administración
  useEffect(() => {
    if (user?.role !== 'admin') setIsAdminPanelOpen(false);
  }, [user?.role]);

  // Estado único de proveedores (arranca con el catálogo demo local)
  const [carriers, setCarriers] = useState<Carrier[]>(INITIAL_CARRIERS);

  // Descargar proveedores de Supabase; si la tabla está vacía, sembrarla con el catálogo demo
  useEffect(() => {
    const cargarProveedores = async () => {
      const { data, error } = await supabase.from('carriers').select('data');

      if (error) {
        console.error('Error al descargar proveedores:', error);
        return; // se queda con el catálogo local
      }

      if (data && data.length > 0) {
        setCarriers(data.map((fila: any) => fila.data));
      } else {
        const { error: seedError } = await supabase
          .from('carriers')
          .upsert(toRows(INITIAL_CARRIERS), { onConflict: 'id' });
        if (seedError) console.error('Error al sembrar el catálogo demo:', seedError);
        else setCarriers(INITIAL_CARRIERS);
      }
    };

    cargarProveedores();
  }, []);

  // UI View Mode (Grid vs Table)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Filter & sort states
  const [activeMode, setActiveMode] = useState<TransportMode | 'Todos'>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<string>('Todos');
  const [selectedRegion, setSelectedRegion] = useState<string>('Todas');
  const [hazmatOnly, setHazmatOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');

  // Modals & Active selections
  const [selectedForQuote, setSelectedForQuote] = useState<Carrier | null>(null);
  const [selectedForServiceInfo, setSelectedForServiceInfo] = useState<Carrier | null>(null);
  const [selectedForEvaluation, setSelectedForEvaluation] = useState<Carrier | null>(null);
  const [comparedCarrierIds, setComparedCarrierIds] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState<boolean>(false);

  const [isFormModalOpen, setIsFormModalOpen] = useState<boolean>(false);
  const [carrierToEdit, setCarrierToEdit] = useState<Carrier | null>(null);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState<boolean>(false);

  // Deletion modal & toast notification states
  const [carrierToDelete, setCarrierToDelete] = useState<Carrier | null>(null);
  const [deleteToast, setDeleteToast] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);

  const totalCounts = useMemo(() => {
    return {
      todos: carriers.filter((c) => c.active).length,
      terrestre: carriers.filter((c) => c.active && (c.mode === 'Terrestre' || c.additionalModes?.includes('Terrestre'))).length,
      aereo: carriers.filter((c) => c.active && (c.mode === 'Aereo' || c.additionalModes?.includes('Aereo'))).length,
      wca: carriers.filter((c) => c.active && (c.mode === 'WCA' || c.additionalModes?.includes('WCA'))).length,
      lcl: carriers.filter((c) => c.active && (c.mode === 'LCL' || c.additionalModes?.includes('LCL'))).length,
      fcl: carriers.filter((c) => c.active && (c.mode === 'FCL' || c.additionalModes?.includes('FCL'))).length,
    };
  }, [carriers]);

  // Reset all filters function
  const handleResetFilters = () => {
    setActiveMode('Todos');
    setSearchQuery('');
    setSelectedChannel('Todos');
    setSelectedRegion('Todas');
    setHazmatOnly(false);
  };

  // Filtro inteligente + orden
  const filteredCarriers = useMemo(() => {
    const filtered = carriers.filter((carrier) => {
      if (!carrier.active) return false;

      if (activeMode !== 'Todos') {
        const matchesMode = carrier.mode === activeMode || (carrier.additionalModes && carrier.additionalModes.includes(activeMode));
        if (!matchesMode) return false;
      }

      if (selectedChannel !== 'Todos') {
        if (selectedChannel === 'WhatsApp' && carrier.contactChannel !== 'WhatsApp') return false;
        if (selectedChannel === 'Correo' && carrier.contactChannel !== 'Correo' && carrier.contactChannel !== 'Correo o Pagina') return false;
        if (selectedChannel === 'Pagina' && carrier.contactChannel !== 'Pagina Web' && carrier.contactChannel !== 'Correo o Pagina') return false;
      }

      if (selectedRegion !== 'Todas') {
        const res = getCarrierResidence(carrier);
        if (selectedRegion === 'Europa') {
          if (res.continent !== 'Europa') return false;
        } else if (selectedRegion === 'Asia / China') {
          if (res.continent !== 'Asia / China') return false;
        } else if (selectedRegion === 'USA - MEX') {
          if (res.continent !== 'USA - MEX') return false;
        } else if (selectedRegion === 'México / Local') {
          if (res.continent !== 'México / Local') return false;
        } else if (selectedRegion === 'Sudamérica') {
          if (res.continent !== 'Sudamérica') return false;
        } else {
          const queryRegion = selectedRegion.toLowerCase();
          const matchesRes = res.continent.toLowerCase().includes(queryRegion);
          const matchesRegionList = carrier.regions.some((r) => r.toLowerCase().includes(queryRegion) || queryRegion.includes(r.toLowerCase()));
          if (!matchesRes && !matchesRegionList) return false;
        }
      }

      if (hazmatOnly && !carrier.hazmat) return false;

      if (searchQuery.trim()) {
        if (!matchesCarrierResidenceSearch(carrier, searchQuery)) return false;
      }

      return true;
    });

    return sortCarriers(filtered, sortBy);
  }, [carriers, activeMode, selectedChannel, selectedRegion, hazmatOnly, searchQuery, sortBy]);

  // Toggle comparison
  const handleToggleCompare = (carrier: Carrier) => {
    if (comparedCarrierIds.includes(carrier.id)) {
      setComparedCarrierIds(comparedCarrierIds.filter((id) => id !== carrier.id));
    } else {
      if (comparedCarrierIds.length >= 3) {
        setDeleteToast('Puedes comparar un máximo de 3 proveedores simultáneamente.');
        setTimeout(() => setDeleteToast(null), 3500);
        return;
      }
      setComparedCarrierIds([...comparedCarrierIds, carrier.id]);
    }
  };

  const comparedCarriers = useMemo(() => {
    return carriers.filter((c) => comparedCarrierIds.includes(c.id));
  }, [carriers, comparedCarrierIds]);

  // Save new / edited carrier (el formulario ya lo guarda en Supabase)
  const handleSaveCarrier = (updatedCarrier: Carrier) => {
    if (carrierToEdit) {
      setCarriers(carriers.map((c) => (c.id === updatedCarrier.id ? updatedCarrier : c)));
      setDeleteToast(`Datos del proveedor "${updatedCarrier.name}" actualizados correctamente.`);
      setTimeout(() => setDeleteToast(null), 3000);
    } else {
      setCarriers([updatedCarrier, ...carriers]);
      setDeleteToast(`Nuevo proveedor "${updatedCarrier.name}" agregado al catálogo.`);
      setTimeout(() => setDeleteToast(null), 3000);
    }
  };

  // Quick toggle Alta entity
  const handleToggleAlta = (carrierId: string, newAlta: AltaEntity) => {
    setCarriers((prev) => prev.map((c) => (c.id === carrierId ? { ...c, altaEntity: newAlta } : c)));
  };

  // Quick toggle WhatsApp group presence
  const handleToggleWhatsappGroup = (carrierId: string, hasGroup: boolean) => {
    setCarriers((prev) => prev.map((c) => (c.id === carrierId ? { ...c, hasWhatsappGroup: hasGroup } : c)));
  };

  // Bulk import with deduplication
  const handleImportCarriers = (newCarriers: Carrier[], updatedCarriers: Carrier[]) => {
    setCarriers((prev) => {
      const updatedMap = new Map(updatedCarriers.map((c) => [c.id, c]));
      const currentUpdated = prev.map((c) => updatedMap.get(c.id) || c);
      const currentIds = new Set(currentUpdated.map((c) => c.id));
      const trulyNew = newCarriers.filter((c) => !currentIds.has(c.id));
      return [...trulyNew, ...currentUpdated];
    });

    setDeleteToast(
      `Importación exitosa: ${newCarriers.length} proveedores nuevos agregados, ${updatedCarriers.length} existentes actualizados sin duplicar.`
    );
    setTimeout(() => setDeleteToast(null), 4500);
  };

  // Save new carrier evaluation
  const handleSaveEvaluation = async (carrierId: string, newEvaluation: CarrierEvaluation) => {
    const carrier = carriers.find((c) => c.id === carrierId);
    if (!carrier) return;

    const updatedEvals = [newEvaluation, ...(carrier.evaluations || [])];
    const totalScore = updatedEvals.reduce((acc, curr) => acc + curr.overallScore, 0);
    const newAverage = Number((totalScore / updatedEvals.length).toFixed(1));

    const updatedCarrier = { ...carrier, evaluations: updatedEvals, scoreOutOf10: newAverage };

    const { error } = await supabase.from('carriers').update({ data: updatedCarrier }).eq('id', carrierId);

    if (error) {
      console.error('Error al guardar evaluación en Supabase:', error);
      alert('Hubo un error al guardar la evaluación en la nube.');
      return;
    }

    setCarriers((prev) => prev.map((c) => (c.id === carrierId ? updatedCarrier : c)));
    if (selectedForEvaluation?.id === carrierId) setSelectedForEvaluation(updatedCarrier);
    if (selectedForServiceInfo?.id === carrierId) setSelectedForServiceInfo(updatedCarrier);
  };

  // Borrar una evaluación: el admin o quien la escribió
  const handleDeleteEvaluation = async (carrierId: string, evaluationId: string) => {
    const carrier = carriers.find((c) => c.id === carrierId);
    if (!carrier) return;

    const target = (carrier.evaluations || []).find((e) => e.id === evaluationId);
    const isAdmin = user?.role === 'admin';
    const isAuthor =
      Boolean(target?.authorEmail) &&
      target!.authorEmail!.toLowerCase() === user?.email.toLowerCase();

    if (!target || (!isAdmin && !isAuthor)) {
      alert('Solo puedes borrar tus propias evaluaciones.');
      return;
    }

    const updatedEvals = (carrier.evaluations || []).filter((e) => e.id !== evaluationId);
    const newAverage =
      updatedEvals.length > 0
        ? Number((updatedEvals.reduce((acc, curr) => acc + curr.overallScore, 0) / updatedEvals.length).toFixed(1))
        : 0;

    const updatedCarrier = { ...carrier, evaluations: updatedEvals, scoreOutOf10: newAverage };

    const { error } = await supabase.from('carriers').update({ data: updatedCarrier }).eq('id', carrierId);
    if (error) {
      console.error('Error al borrar evaluación en Supabase:', error);
      alert(`No se pudo borrar la evaluación: ${error.message}`);
      return;
    }

    setCarriers((prev) => prev.map((c) => (c.id === carrierId ? updatedCarrier : c)));
    if (selectedForEvaluation?.id === carrierId) setSelectedForEvaluation(updatedCarrier);
    if (selectedForServiceInfo?.id === carrierId) setSelectedForServiceInfo(updatedCarrier);
  };

  // Prompt delete confirmation modal
  const handlePromptDelete = (carrierId: string, carrierName?: string) => {
    const target = carriers.find((c) => c.id === carrierId);
    if (target) {
      setCarrierToDelete(target);
    } else {
      setCarrierToDelete({
        id: carrierId,
        name: carrierName || 'Proveedor seleccionado',
        mode: 'Terrestre',
        coverage: '',
        regions: [],
        contactChannel: 'WhatsApp',
        originalChannel: 'WHA',
        responseTimeMinutes: 30,
        responseTimeLabel: '30 min',
        urgencyLevel: 'Media',
        hazmat: false,
        active: true,
      });
    }
  };

  // Confirmed delete -> remove carrier from catalog and database
  const handleConfirmDelete = async () => {
    if (!carrierToDelete) return;
    const targetId = carrierToDelete.id;
    const targetName = carrierToDelete.name;

    try {
      const { error } = await supabase.from('carriers').delete().eq('id', targetId);

      if (error) {
        console.error('Error al eliminar de Supabase:', error);
        setDeleteToast(`Error al eliminar en la nube: ${error.message}`);
        return;
      }

      setCarriers(carriers.filter((c) => c.id !== targetId));
      setComparedCarrierIds((prev) => prev.filter((id) => id !== targetId));

      if (selectedForServiceInfo?.id === targetId) setSelectedForServiceInfo(null);
      if (selectedForQuote?.id === targetId) setSelectedForQuote(null);
      if (selectedForEvaluation?.id === targetId) setSelectedForEvaluation(null);
      if (carrierToEdit?.id === targetId) {
        setCarrierToEdit(null);
        setIsFormModalOpen(false);
      }

      setCarrierToDelete(null);

      setDeleteToast(`El proveedor "${targetName}" ha sido eliminado.`);
      setTimeout(() => setDeleteToast(null), 4500);
    } catch (e) {
      console.error('Error en proceso de eliminación:', e);
    }
  };

  // Cancel deletion -> return to start
  const handleCancelDeleteAndReturnHome = () => {
    setCarrierToDelete(null);
    setSelectedForServiceInfo(null);
    setSelectedForQuote(null);
    setSelectedForEvaluation(null);
    setCarrierToEdit(null);
    setIsFormModalOpen(false);
    setIsCompareModalOpen(false);
    handleResetFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Restaurar el catálogo demo (borra todo en Supabase y vuelve a sembrar)
  const handleResetData = () => {
    setIsResetConfirmOpen(true);
  };

  const handleConfirmResetData = async () => {
    setIsResetConfirmOpen(false);

    await supabase.from('carriers').delete().neq('id', '');
    const { error } = await supabase.from('carriers').upsert(toRows(INITIAL_CARRIERS), { onConflict: 'id' });

    if (error) {
      console.error('Error al restaurar el catálogo demo:', error);
      setDeleteToast(`No se pudo restaurar el catálogo: ${error.message}`);
      return;
    }

    setCarriers(INITIAL_CARRIERS);
    setComparedCarrierIds([]);
    setActiveMode('Todos');
    setSearchQuery('');
    setDeleteToast('El catálogo demo ha sido restaurado.');
    setTimeout(() => setDeleteToast(null), 3500);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Proveedor', 'Modo', 'Ubicacion', 'Unidades', 'Rutas Frecuentes', 'Cobertura', 'Canal Contacto', 'Correos', 'Dias de Credito', 'HAZMAT', 'Notas'];
    const rows = filteredCarriers.map((c) => [
      `"${c.name}"`,
      `"${c.mode}"`,
      `"${(c.location || '').replace(/"/g, '""')}"`,
      `"${(c.unitTypes || []).join('; ').replace(/"/g, '""')}"`,
      `"${(c.frequentRoutes || []).join('; ').replace(/"/g, '""')}"`,
      `"${c.coverage}"`,
      `"${c.originalChannel}"`,
      `"${c.email || ''}"`,
      `"${c.creditDays ?? ''}"`,
      `"${c.hazmat ? 'SI' : 'NO'}"`,
      `"${(c.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `catalogo_proveedores_${activeMode.toLowerCase()}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans antialiased selection:bg-[#310052] selection:text-white">

      {/* Barra de la demo: alternar Administrador / Visor */}
      <DemoRoleBar />

      {/* Sticky Header Navbar */}
      <Navbar
        activeMode={activeMode}
        setActiveMode={setActiveMode}
        totalCounts={totalCounts}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenNewCarrierModal={() => {
          setCarrierToEdit(null);
          setIsFormModalOpen(true);
        }}
        onOpenBulkImportModal={() => setIsBulkImportOpen(true)}
        onOpenCompareModal={() => setIsCompareModalOpen(true)}
        compareCount={comparedCarrierIds.length}
        onExportCSV={handleExportCSV}
        onResetData={handleResetData}
        onOpenAdminPanel={() => setIsAdminPanelOpen(true)}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {activeMode === 'Todos' && !searchQuery && (
          <BrandHero
            onOpenNewCarrierModal={() => {
              setCarrierToEdit(null);
              setIsFormModalOpen(true);
            }}
            onOpenBulkImportModal={() => setIsBulkImportOpen(true)}
          />
        )}

        {activeMode === 'Todos' && (
          <InteractiveLogisticsMap
            carriers={carriers}
            onSelectCarrierForQuote={(c) => setSelectedForQuote(c)}
            onViewCarrierInfo={(c) => setSelectedForServiceInfo(c)}
            onFilterByRegionOrLocation={(locationText) => {
              setSearchQuery(locationText);
            }}
            selectedFilterText={searchQuery}
          />
        )}

        <UniversalSearchBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          activeMode={activeMode}
          setActiveMode={setActiveMode}
          selectedChannel={selectedChannel}
          setSelectedChannel={setSelectedChannel}
          selectedRegion={selectedRegion}
          setSelectedRegion={setSelectedRegion}
          hazmatOnly={hazmatOnly}
          setHazmatOnly={setHazmatOnly}
          totalResultsCount={filteredCarriers.length}
          totalCarriersCount={carriers.length}
          onResetFilters={handleResetFilters}
          carriers={carriers}
        />

        {/* View Switcher, sort & Filter Status Bar */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 my-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900 tracking-wide">
              {activeMode === 'Todos'
                ? 'Todos los Proveedores Logísticos'
                : activeMode === 'Aereo'
                ? 'Proveedores de Transporte Aéreo'
                : `Proveedores de Transporte ${activeMode}`}
            </span>

            {searchQuery && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#310052]/10 text-[#310052] rounded-full text-xs font-semibold">
                Búsqueda: <span className="italic">"{searchQuery}"</span>
              </span>
            )}

            {(activeMode !== 'Todos' || searchQuery || selectedChannel !== 'Todos' || selectedRegion !== 'Todas' || hazmatOnly) && (
              <button
                onClick={handleResetFilters}
                className="px-2.5 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restablecer Filtros</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
            {/* Selector de orden */}
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#310052] cursor-pointer"
                title="Ordenar proveedores"
              >
                <option value="name-asc">Alfabético (A → Z)</option>
                <option value="name-desc">Alfabético (Z → A)</option>
                <option value="score-desc">Mejor calificación</option>
                <option value="score-asc">Menor calificación</option>
                <option value="newest">Último agregado</option>
                <option value="oldest">Primer agregado</option>
              </select>
            </div>

            <span className="text-xs text-slate-500 font-medium hidden sm:inline">
              Mostrando <strong>{filteredCarriers.length}</strong> de {carriers.length} proveedores
            </span>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-[#310052] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista en cuadrícula de tarjetas"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Tarjetas</span>
              </button>

              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-[#310052] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista en tabla de hoja de cálculo"
              >
                <Table className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
            </div>
          </div>
        </div>

        {/* Carrier Catalog Content (Grid or Table) */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCarriers.length === 0 ? (
              <div className="col-span-full p-12 bg-white border border-slate-200/90 rounded-2xl text-center shadow-sm">
                <p className="text-slate-600 text-sm font-medium">
                  No se encontraron proveedores que coincidan con los términos de búsqueda: <strong>"{searchQuery}"</strong>.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Intenta buscar con términos más amplios como <em>"monterrey"</em>, <em>"manzanillo"</em>, <em>"caja seca"</em>, o <em>"laredo"</em>.
                </p>
                <button
                  onClick={handleResetFilters}
                  className="mt-4 px-4 py-2 bg-[#310052] hover:bg-[#431366] text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-sm"
                >
                  Ver Todos los Proveedores ({carriers.length})
                </button>
              </div>
            ) : (
              filteredCarriers.map((carrier) => (
                <CarrierCard
                  key={carrier.id}
                  carrier={carrier}
                  onSelectForQuote={(c) => setSelectedForQuote(c)}
                  onViewServiceInfo={(c) => setSelectedForServiceInfo(c)}
                  onEvaluateCarrier={(c) => setSelectedForEvaluation(c)}
                  onDeleteCarrier={handlePromptDelete}
                  onEditCarrier={(c) => {
                    setCarrierToEdit(c);
                    setIsFormModalOpen(true);
                  }}
                  isCompared={comparedCarrierIds.includes(carrier.id)}
                  onToggleCompare={handleToggleCompare}
                  onToggleAlta={handleToggleAlta}
                  onToggleWhatsappGroup={handleToggleWhatsappGroup}
                />
              ))
            )}
          </div>
        ) : (
          <CarrierTable
            carriers={filteredCarriers}
            onSelectForQuote={(c) => setSelectedForQuote(c)}
            onViewServiceInfo={(c) => setSelectedForServiceInfo(c)}
            onEvaluateCarrier={(c) => setSelectedForEvaluation(c)}
            onDeleteCarrier={handlePromptDelete}
            onEditCarrier={(c) => {
              setCarrierToEdit(c);
              setIsFormModalOpen(true);
            }}
            comparedCarrierIds={comparedCarrierIds}
            onToggleCompare={handleToggleCompare}
            onToggleAlta={handleToggleAlta}
            onToggleWhatsappGroup={handleToggleWhatsappGroup}
          />
        )}

        {/* Footer */}
        <footer className="mt-12 pt-8 pb-6 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="text-left">
            <p className="text-sm font-black text-[#310052]">Logistics Carrier Directory</p>
            <p className="text-[11px] text-slate-600 font-medium">
              Demo de portafolio: gestión, comparación y evaluación de proveedores logísticos.
            </p>
          </div>
          <p className="text-slate-500 text-[11px] text-center md:text-right">
            Todos los datos mostrados son ficticios.
          </p>
        </footer>

      </main>

      {/* Service Info Modal */}
      {selectedForServiceInfo && (
        <CarrierServiceInfoModal
          carrier={selectedForServiceInfo}
          isOpen={true}
          onClose={() => setSelectedForServiceInfo(null)}
          onOpenQuoteModal={(c) => setSelectedForQuote(c)}
          onOpenEvaluationModal={(c) => setSelectedForEvaluation(c)}
          onDeleteCarrier={handlePromptDelete}
        />
      )}

      {/* Carrier Evaluation Modal */}
      {selectedForEvaluation && (
        <CarrierEvaluationModal
          carrier={selectedForEvaluation}
          isOpen={true}
          onClose={() => setSelectedForEvaluation(null)}
          onSaveEvaluation={handleSaveEvaluation}
          onDeleteEvaluation={handleDeleteEvaluation}
        />
      )}

      {/* Quote Modal */}
      {selectedForQuote && (
        <QuoteModal carrier={selectedForQuote} onClose={() => setSelectedForQuote(null)} />
      )}

      {/* Side-by-Side Compare Modal */}
      {isCompareModalOpen && (
        <CompareModal
          carriers={comparedCarriers}
          onClose={() => setIsCompareModalOpen(false)}
          onSelectForQuote={(c) => setSelectedForQuote(c)}
          onRemoveFromCompare={(id) => setComparedCarrierIds(comparedCarrierIds.filter((cid) => cid !== id))}
        />
      )}

      {/* Carrier Form Modal (Add / Edit) */}
      {isFormModalOpen && (
        <CarrierFormModal
          carrierToEdit={carrierToEdit}
          isOpen={true}
          onClose={() => {
            setIsFormModalOpen(false);
            setCarrierToEdit(null);
          }}
          onSave={handleSaveCarrier}
          onDelete={handlePromptDelete}
        />
      )}

      {/* Carrier Bulk Import Modal */}
      {isBulkImportOpen && (
        <CarrierBulkImportModal
          isOpen={true}
          onClose={() => setIsBulkImportOpen(false)}
          existingCarriers={carriers}
          onImportCarriers={handleImportCarriers}
        />
      )}

      {/* Delete Confirmation Modal */}
      {carrierToDelete && (
        <DeleteCarrierModal
          carrier={carrierToDelete}
          isOpen={true}
          onConfirmDelete={handleConfirmDelete}
          onCancelAndReturnHome={handleCancelDeleteAndReturnHome}
        />
      )}

      {/* Reset Data Confirmation Modal */}
      {isResetConfirmOpen && (
        <div
          id="reset-confirm-modal"
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 mx-auto shadow-xs mb-3">
              <RotateCcw className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-slate-900 leading-tight">
              ¿Deseas restaurar el catálogo demo?
            </h2>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Esta acción restablecerá el catálogo con los proveedores de ejemplo y deshará los cambios hechos en la demo.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                id="reset-modal-cancel-btn"
                onClick={() => setIsResetConfirmOpen(false)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 font-bold text-sm rounded-xl transition border border-slate-300 cursor-pointer"
              >
                No
              </button>
              <button
                type="button"
                id="reset-modal-confirm-btn"
                onClick={handleConfirmResetData}
                className="py-2.5 px-4 bg-[#310052] hover:bg-[#431366] text-white font-bold text-sm rounded-xl transition cursor-pointer shadow-sm"
              >
                Sí, restaurar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-app Toast Notification */}
      {deleteToast && (
        <div
          id="app-feedback-toast"
          className="fixed bottom-6 right-6 z-80 max-w-md bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center space-x-3 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/40">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-slate-100 flex-1 leading-snug">{deleteToast}</p>
          <button
            onClick={() => setDeleteToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer text-sm"
            title="Cerrar notificación"
          >
            ✕
          </button>
        </div>
      )}

      {isAdminPanelOpen && user?.role === 'admin' && <AdminPanel onClose={() => setIsAdminPanelOpen(false)} />}
    </div>
  );
}