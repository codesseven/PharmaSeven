// PHARMA SEVEN - Windows Desktop (.exe) Exclusive Editable Shortcuts Manager & How-To Guide
// Allows editing any shortcut key, resetting individual or all shortcuts to defaults, and viewing step-by-step usage.

import React, { useState, useEffect, useMemo } from 'react';
import {
  Keyboard,
  X,
  Zap,
  Edit2,
  RotateCcw,
  Search,
  Check,
  AlertTriangle,
  HelpCircle
} from 'lucide-react';
import {
  DESKTOP_SHORTCUT_DEFINITIONS,
  useDesktopShortcutMap,
  saveCustomShortcut,
  resetSingleShortcutToDefault,
  resetAllShortcutsToDefault,
  formatKeyboardEventToCombo,
  type ShortcutCategoryId
} from '../../utils/desktopShortcuts';

interface DesktopShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DesktopShortcutsModal: React.FC<DesktopShortcutsModalProps> = ({ isOpen, onClose }) => {
  const shortcutMap = useDesktopShortcutMap();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ShortcutCategoryId>('ALL');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{
    targetId: string;
    combo: string;
    conflictId: string;
    conflictLabel: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Capture keystrokes in capture phase while recording (or Esc to close modal)
  useEffect(() => {
    if (!isOpen) {
      setRecordingId(null);
      setPendingConflict(null);
      return;
    }

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (recordingId) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
          setRecordingId(null);
          setPendingConflict(null);
          return;
        }

        const combo = formatKeyboardEventToCombo(e);
        if (!combo) return; // Modifier-only press (Ctrl/Alt/Shift alone)

        // Check if another action already uses this combo
        const conflictDef = DESKTOP_SHORTCUT_DEFINITIONS.find(
          (d) => d.id !== recordingId && (shortcutMap[d.id] || d.defaultCombo).toLowerCase() === combo.toLowerCase()
        );

        if (conflictDef) {
          setPendingConflict({
            targetId: recordingId,
            combo,
            conflictId: conflictDef.id,
            conflictLabel: conflictDef.label
          });
          setRecordingId(null);
          return;
        }

        saveCustomShortcut(recordingId, combo);
        const targetDef = DESKTOP_SHORTCUT_DEFINITIONS.find((d) => d.id === recordingId);
        showNotice(`✓ Updated "${targetDef?.label || recordingId}" → [${combo}]`);
        setRecordingId(null);
        setPendingConflict(null);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDownCapture, true);
    return () => window.removeEventListener('keydown', onKeyDownCapture, true);
  }, [isOpen, recordingId, shortcutMap, onClose]);

  const customizedCount = useMemo(() => {
    return DESKTOP_SHORTCUT_DEFINITIONS.filter((d) => shortcutMap[d.id] && shortcutMap[d.id] !== d.defaultCombo).length;
  }, [shortcutMap]);

  const filteredDefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DESKTOP_SHORTCUT_DEFINITIONS.filter((d) => {
      if (categoryFilter !== 'ALL' && d.category !== categoryFilter) return false;
      if (!q) return true;
      const currentCombo = (shortcutMap[d.id] || d.defaultCombo).toLowerCase();
      return (
        d.label.toLowerCase().includes(q) ||
        d.howToUse.toLowerCase().includes(q) ||
        currentCombo.includes(q) ||
        d.defaultCombo.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter, shortcutMap]);

  const handleConfirmOverwrite = () => {
    if (!pendingConflict) return;
    const prevTargetCombo = shortcutMap[pendingConflict.targetId];
    saveCustomShortcut(pendingConflict.targetId, pendingConflict.combo);
    // Swap old combo onto conflicting action so neither becomes unbound
    if (prevTargetCombo) {
      saveCustomShortcut(pendingConflict.conflictId, prevTargetCombo);
    }
    showNotice(`✓ Swapped shortcut keys cleanly (${pendingConflict.combo})`);
    setPendingConflict(null);
  };

  const handleResetAll = () => {
    resetAllShortcutsToDefault();
    setRecordingId(null);
    setPendingConflict(null);
    showNotice('↺ All shortcuts restored to factory defaults!');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#003F46] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">
                  Desktop (.EXE) Shortcut Customizer &amp; User Guide
                </h3>
                <span className="text-[10px] bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded font-mono font-bold">
                  EDITABLE • {customizedCount} CUSTOMIZED
                </span>
              </div>
              <p className="text-[11px] text-teal-200/85">
                Click <strong>Edit Key</strong> on any action to assign your own shortcut, or <strong>Reset Default</strong> anytime.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              title="Restore all keyboard shortcuts back to original defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Defaults</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* How-To-Use 4-Step Visual Guide */}
        <div className="px-5 py-3 bg-gradient-to-r from-teal-50 via-emerald-50/70 to-amber-50/50 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-black text-[#003F46] mb-2">
            <HelpCircle className="w-3.5 h-3.5 text-[#008F91]" />
            <span>कसे वापरावे (How to Bill 99% Without Mouse in Milliseconds):</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            <div className="bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#008F91] text-white font-black flex items-center justify-center text-[10px] shrink-0">1</span>
              <div>
                <div className="font-bold text-slate-800">
                  Press <kbd className="px-1 bg-slate-900 text-amber-300 rounded font-mono">{shortcutMap.pos_focus_barcode || 'F2'}</kbd>
                </div>
                <div className="text-[10px] text-slate-500">Opens POS &amp; focuses Barcode</div>
              </div>
            </div>
            <div className="bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#008F91] text-white font-black flex items-center justify-center text-[10px] shrink-0">2</span>
              <div>
                <div className="font-bold text-slate-800">
                  Scan OR <kbd className="px-1 bg-slate-900 text-amber-300 rounded font-mono">{shortcutMap.pos_focus_search || 'F3'}</kbd>
                </div>
                <div className="text-[10px] text-slate-500">Use ↑ ↓ + Enter to add item</div>
              </div>
            </div>
            <div className="bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#008F91] text-white font-black flex items-center justify-center text-[10px] shrink-0">3</span>
              <div>
                <div className="font-bold text-slate-800">
                  <kbd className="px-1 bg-slate-900 text-amber-300 rounded font-mono">Alt+↑↓</kbd> &amp; <kbd className="px-1 bg-slate-900 text-amber-300 rounded font-mono">+/-</kbd>
                </div>
                <div className="text-[10px] text-slate-500">Edit Cart Qty &amp; <kbd className="font-mono">{shortcutMap.pos_cycle_payment || 'F5'}</kbd> Pay Mode</div>
              </div>
            </div>
            <div className="bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-black flex items-center justify-center text-[10px] shrink-0">4</span>
              <div>
                <div className="font-bold text-emerald-900">
                  <kbd className="px-1 bg-emerald-900 text-emerald-200 rounded font-mono">{shortcutMap.pos_bill_thermal || 'F10'}</kbd> / <kbd className="px-1 bg-slate-900 text-amber-300 rounded font-mono">{shortcutMap.pos_bill_save_only || 'F12'}</kbd>
                </div>
                <div className="text-[10px] text-emerald-700">&lt;5ms Bill • Enter prints • Esc next</div>
              </div>
            </div>
          </div>
        </div>

        {/* Search, Filter Tabs & Live Feedback Banners */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shortcut action, key (e.g. F10, Alt+5), or how it works..."
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#008F91]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'ALL', label: 'All Keys' },
                { id: 'POS_BILLING', label: '⚡ Millisecond Bill' },
                { id: 'POS_CONTROLS', label: '🎯 POS Counter' },
                { id: 'NAVIGATION', label: '🧭 Navigation' },
                { id: 'RECEIPTS', label: '🖨️ Receipts' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                    categoryFilter === tab.id
                      ? 'bg-[#008F91] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {recordingId && (
            <div className="p-2.5 bg-indigo-950 text-white rounded-xl flex items-center justify-between text-xs animate-pulse">
              <span className="flex items-center gap-2 font-bold">
                <Zap className="w-4 h-4 text-amber-300" />
                <span>
                  Recording new key for &ldquo;
                  {DESKTOP_SHORTCUT_DEFINITIONS.find((d) => d.id === recordingId)?.label}&rdquo; — Press any key or combo now (Esc to cancel)...
                </span>
              </span>
              <button
                type="button"
                onClick={() => setRecordingId(null)}
                className="px-2 py-0.5 bg-white/15 hover:bg-white/25 rounded text-[10px] font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {pendingConflict && (
            <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Key <kbd className="px-1.5 py-0.5 bg-slate-900 text-amber-300 rounded font-mono">{pendingConflict.combo}</kbd> is already used by{' '}
                  <strong>{pendingConflict.conflictLabel}</strong>. Swap keys automatically?
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingConflict(null)}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOverwrite}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Swap &amp; Save
                </button>
              </div>
            </div>
          )}

          {statusNotice && (
            <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>{statusNotice}</span>
            </div>
          )}
        </div>

        {/* Editable Shortcut Rows */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2 text-xs">
          {filteredDefs.map((def) => {
            const currentCombo = shortcutMap[def.id] || def.defaultCombo;
            const isCustomized = currentCombo !== def.defaultCombo;
            const isRecordingThis = recordingId === def.id;

            return (
              <div
                key={def.id}
                className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  isRecordingThis
                    ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-300'
                    : isCustomized
                    ? 'bg-teal-50/40 border-teal-300'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{def.label}</span>
                    {isCustomized && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300 font-bold uppercase">
                        Custom (Default: {def.defaultCombo})
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{def.howToUse}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <kbd className="px-2.5 py-1 bg-slate-900 text-amber-300 rounded-lg font-mono font-bold text-[11px] min-w-[74px] text-center shadow-2xs">
                    {isRecordingThis ? 'Press key...' : currentCombo}
                  </kbd>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingConflict(null);
                      setRecordingId(isRecordingThis ? null : def.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      isRecordingThis
                        ? 'bg-indigo-700 text-white'
                        : 'bg-slate-100 hover:bg-teal-100 text-slate-700 hover:text-[#003F46]'
                    }`}
                    title="Click and press any new key combination"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>{isRecordingThis ? 'Listening' : 'Edit Key'}</span>
                  </button>

                  {isCustomized && (
                    <button
                      type="button"
                      onClick={() => {
                        resetSingleShortcutToDefault(def.id);
                        showNotice(`↺ Reset "${def.label}" back to [${def.defaultCombo}]`);
                      }}
                      className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 cursor-pointer"
                      title={`Reset to default (${def.defaultCombo})`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-slate-500">
            Changes save automatically &amp; apply instantly across the entire .EXE desktop app.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3.5 py-1.5 bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-bold rounded-lg cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Defaults</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-lg cursor-pointer"
            >
              Done [Esc]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
