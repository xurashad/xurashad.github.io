'use client';
// ============================================================
// Website Builder Pro — Main Studio Orchestrator
// ============================================================

import React, { useReducer, useRef, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronRight, Check, AlertTriangle, Loader2,
  Layout, LayoutGrid, SlidersHorizontal, FileText, X,
} from 'lucide-react';
import type { CanvasHandle } from './lib/types';
import { VIEWPORT_WIDTHS } from './lib/types';
import {
  builderReducer, createInitialState, showToast,
  getSelectedElement, getSelectedSection, getSelectedColumn,
  getColumnForElement, getFirstColumnId, getBreadcrumb,
} from './lib/reducer';
import { saveProject, loadProject, getLastProjectId } from './lib/persistence';
import { exportProjectZip } from './lib/export';

import Topbar from './components/Topbar';
import LeftSidebar from './components/LeftSidebar';
import RightSidebar from './components/RightSidebar';
import Canvas from './components/Canvas';
import FloatingToolbar from './components/FloatingToolbar';
import RichTextToolbar from './components/RichTextToolbar';
import ContextMenu from './components/ContextMenu';
import Toast from './components/Toast';

import './builder.css';

// Lazy-load heavy modals so initial studio load stays lean
const ProjectManager = dynamic(() => import('./components/ProjectManager'), { ssr: false });
const KeyboardShortcuts = dynamic(() => import('./components/KeyboardShortcuts'), { ssr: false });
const PreviewModal = dynamic(() => import('./components/PreviewModal'), { ssr: false });
const CodeInspectorModal = dynamic(() => import('./components/CodeInspectorModal'), { ssr: false });
const CommandPaletteModal = dynamic(() => import('./components/CommandPaletteModal'), { ssr: false });
const SiteAuditModal = dynamic(() => import('./components/SiteAuditModal'), { ssr: false });

type MobilePanel = 'canvas' | 'elements' | 'inspector' | 'pages';

const subscribeMobileQuery = (cb: () => void) => {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(max-width: 959px)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

function useIsMobileBuilder() {
  return useSyncExternalStore(
    subscribeMobileQuery,
    () => window.matchMedia('(max-width: 959px)').matches,
    () => false,
  );
}

const UI_THEME_STORAGE_KEY = 'wb-studio-ui-theme';

export default function WebBuilderApp() {
  const [state, dispatch] = useReducer(builderReducer, undefined, () => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get('project');
      if (requestedId) {
        const proj = loadProject(requestedId);
        if (proj) return createInitialState(proj);
      }
    }
    const lastId = getLastProjectId();
    if (lastId) {
      const project = loadProject(lastId);
      if (project) return createInitialState(project);
    }
    return createInitialState();
  });

  const [lastSavedTs, setLastSavedTs] = useState<number>(() => state.project.updatedAt);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>('dark');
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('canvas');

  const isMobile = useIsMobileBuilder();

  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasHandleRef = useRef<CanvasHandle>(null);
  const stateRef = useRef(state);
  const handleExportRef = useRef<() => Promise<void>>(async () => {});
  const didInitResponsiveRef = useRef(false);

  // Read persisted UI chrome theme safely after mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        const timer = window.setTimeout(() => setUiTheme(saved), 0);
        return () => window.clearTimeout(timer);
      }
    } catch { /* ignore storage errors */ }
  }, []);

  const toggleUiTheme = useCallback(() => {
    setUiTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(UI_THEME_STORAGE_KEY, next);
      } catch { /* ignore */ }
      return next;
    });
  }, []);

  // Default sidebars closed on viewports < 1024px (hydration-safe)
  useEffect(() => {
    if (didInitResponsiveRef.current) return;
    didInitResponsiveRef.current = true;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      if (stateRef.current.leftSidebarOpen) dispatch({ type: 'TOGGLE_LEFT_SIDEBAR' });
      if (stateRef.current.rightSidebarOpen) dispatch({ type: 'TOGGLE_RIGHT_SIDEBAR' });
    }
  }, []);

  const scrollToTarget = useCallback((targetId: string) => {
    canvasHandleRef.current?.scrollToElement(targetId);
  }, []);

  // Lock outer viewport cleanly while editor is mounted
  useEffect(() => {
    document.documentElement.classList.add('wb-editor-active');
    return () => {
      document.documentElement.classList.remove('wb-editor-active');
    };
  }, []);

  // Debounced auto-save
  useEffect(() => {
    const timer = setTimeout(() => {
      const res = saveProject(state.project);
      if (res.ok) {
        setLastSavedTs(state.project.updatedAt);
        setSaveError(null);
      } else {
        setSaveError(res.error ?? 'Save failed');
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [state.project]);

  // Debounced automatic history snapshotting for property/input edits
  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Edit properties' } });
    }, 900);
    return () => clearTimeout(timer);
  }, [state.project]);

  // Export ZIP handler
  const handleExport = useCallback(async () => {
    try {
      showToast(dispatch, 'info', 'Generating production ZIP...');
      const blob = await exportProjectZip(stateRef.current.project);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stateRef.current.project.name.replace(/\s+/g, '_')}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(dispatch, 'success', 'Exported production ZIP!');
    } catch (err) {
      console.error('Export failed:', err);
      showToast(dispatch, 'error', 'Export failed. See console for details.');
    }
  }, []);

  // Keep refs fresh so the global keydown listener binds only once
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    handleExportRef.current = handleExport;
  }, [handleExport]);

  // Keyboard Shortcuts (stable listener via refs)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const s = stateRef.current;
      const active = document.activeElement;
      const isEditing =
        active?.getAttribute('contenteditable') === 'true' ||
        active?.tagName === 'INPUT' ||
        active?.tagName === 'TEXTAREA' ||
        active?.tagName === 'SELECT';

      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Global shortcuts even while focused
      if (mod && key === 'k') {
        e.preventDefault();
        dispatch({ type: 'SHOW_COMMAND_PALETTE', payload: { show: !s.showCommandPalette } });
        return;
      }

      if (e.key === 'Escape') {
        if (s.editingElementId) {
          (active as HTMLElement | null)?.blur?.();
          dispatch({ type: 'SET_EDITING', payload: { elementId: null } });
          return;
        }
        setMobilePanel('canvas');
        dispatch({ type: 'SHOW_COMMAND_PALETTE', payload: { show: false } });
        dispatch({ type: 'SHOW_PROJECT_MANAGER', payload: { show: false } });
        dispatch({ type: 'SHOW_KEYBOARD_SHORTCUTS', payload: { show: false } });
        dispatch({ type: 'SHOW_CODE_MODAL', payload: { show: false } });
        dispatch({ type: 'SHOW_AUDIT_MODAL', payload: { show: false } });
        dispatch({ type: 'SHOW_PREVIEW', payload: { show: false } });
        dispatch({ type: 'DESELECT' });
        return;
      }

      if (isEditing) return;

      if (e.key === '?') {
        dispatch({ type: 'SHOW_KEYBOARD_SHORTCUTS', payload: { show: true } });
        return;
      }

      // Single-key workspace toggles
      if (!mod && !e.altKey) {
        if (e.key === '1') { dispatch({ type: 'SET_VIEWPORT', payload: { mode: 'desktop' } }); return; }
        if (e.key === '2') { dispatch({ type: 'SET_VIEWPORT', payload: { mode: 'tablet' } }); return; }
        if (e.key === '3') { dispatch({ type: 'SET_VIEWPORT', payload: { mode: 'mobile' } }); return; }
        if (e.key === '[') { dispatch({ type: 'TOGGLE_LEFT_SIDEBAR' }); return; }
        if (e.key === ']') { dispatch({ type: 'TOGGLE_RIGHT_SIDEBAR' }); return; }
        if (key === 'g') { dispatch({ type: 'TOGGLE_GRID_OVERLAY' }); return; }
        if (key === 'o') { dispatch({ type: 'TOGGLE_OUTLINES' }); return; }
      }

      // Ctrl/Cmd shortcuts
      if (mod) {
        if (key === 'z' && e.shiftKey) { e.preventDefault(); dispatch({ type: 'REDO' }); return; }
        if (key === 'z') { e.preventDefault(); dispatch({ type: 'UNDO' }); return; }
        if (key === 'y') { e.preventDefault(); dispatch({ type: 'REDO' }); return; }
        if (key === 's') {
          e.preventDefault();
          const res = saveProject(s.project);
          if (res.ok) {
            setLastSavedTs(s.project.updatedAt);
            setSaveError(null);
            showToast(dispatch, 'success', 'Project saved');
          } else {
            showToast(dispatch, 'error', res.error ?? 'Save failed');
          }
          return;
        }
        if (key === 'p') {
          e.preventDefault();
          dispatch({ type: 'SHOW_PREVIEW', payload: { show: !s.showPreview } });
          return;
        }
        if (key === 'e' && e.shiftKey) {
          e.preventDefault();
          void handleExportRef.current();
          return;
        }
        if (key === 'c' && e.altKey) {
          e.preventDefault();
          const el = getSelectedElement(s);
          const sec = getSelectedSection(s);
          const col = getSelectedColumn(s);
          const styles = el?.styles ?? sec?.styles ?? col?.styles;
          if (styles) {
            dispatch({ type: 'COPY_STYLES', payload: { styles } });
            showToast(dispatch, 'info', 'Styles copied');
          }
          return;
        }
        if (key === 'v' && e.altKey) {
          e.preventDefault();
          if (s.selection && s.copiedStyles) {
            dispatch({ type: 'PASTE_STYLES', payload: { targetId: s.selection.id, targetType: s.selection.target } });
            dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Paste styles' } });
            showToast(dispatch, 'success', 'Styles pasted');
          }
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          const el = getSelectedElement(s);
          if (el) {
            dispatch({ type: 'DUPLICATE_ELEMENT', payload: { elementId: el.id } });
            dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Duplicate element' } });
            return;
          }
          const sec = getSelectedSection(s);
          if (sec) {
            dispatch({ type: 'DUPLICATE_SECTION', payload: { sectionId: sec.id } });
            dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Duplicate section' } });
          }
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          const el = getSelectedElement(s);
          if (el) {
            dispatch({ type: 'COPY_ELEMENT', payload: { element: el } });
            showToast(dispatch, 'info', 'Copied element');
          }
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          if (s.clipboardElement) {
            const el = getSelectedElement(s);
            if (el?.type === 'container') {
              dispatch({ type: 'PASTE_ELEMENT', payload: { containerId: el.id } });
            } else {
              const colId = el ? getColumnForElement(s, el.id) : (s.selection?.target === 'column' ? s.selection.id : getFirstColumnId(s));
              if (colId) {
                dispatch({ type: 'PASTE_ELEMENT', payload: { columnId: colId } });
              }
            }
            dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Paste element' } });
          }
          return;
        }
      }

      // Selection delete & reorder
      const selectedEl = getSelectedElement(s);
      if (selectedEl) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          dispatch({ type: 'DELETE_ELEMENT', payload: { elementId: selectedEl.id } });
          dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Delete element' } });
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          dispatch({ type: 'MOVE_ELEMENT', payload: { elementId: selectedEl.id, direction: 'up' } });
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          dispatch({ type: 'MOVE_ELEMENT', payload: { elementId: selectedEl.id, direction: 'down' } });
          return;
        }
      }

      const selectedSec = getSelectedSection(s);
      if (selectedSec) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          dispatch({ type: 'DELETE_SECTION', payload: { sectionId: selectedSec.id } });
          dispatch({ type: 'SAVE_HISTORY', payload: { label: 'Delete section' } });
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          dispatch({ type: 'MOVE_SECTION', payload: { sectionId: selectedSec.id, direction: 'up' } });
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          dispatch({ type: 'MOVE_SECTION', payload: { sectionId: selectedSec.id, direction: 'down' } });
        }
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleMobileDockSelect = useCallback((panel: MobilePanel) => {
    setMobilePanel((prev) => {
      if (panel === 'canvas') return 'canvas';
      if (prev === panel) return 'canvas';
      if (panel === 'elements') {
        dispatch({ type: 'SET_LEFT_TAB', payload: { tab: 'elements' } });
      } else if (panel === 'pages') {
        dispatch({ type: 'SET_LEFT_TAB', payload: { tab: 'pages' } });
      }
      return panel;
    });
  }, []);

  const handleCloseMobileDrawer = useCallback(() => {
    setMobilePanel('canvas');
  }, []);

  const breadcrumb = getBreadcrumb(state);
  const currentPage = state.project.pages[state.currentPageId];
  const isDirty = state.project.updatedAt !== lastSavedTs;

  return (
    <div className="wb-app" data-wb-theme={uiTheme}>
      <Topbar
        state={state}
        dispatch={dispatch}
        onExport={handleExport}
        uiTheme={uiTheme}
        onToggleUiTheme={toggleUiTheme}
      />

      <div className="wb-main">
        {!isMobile && (
          <LeftSidebar
            state={state}
            dispatch={dispatch}
            onScrollToElement={scrollToTarget}
          />
        )}

        <div className="wb-canvas-wrapper" ref={canvasRef}>
          <Canvas ref={canvasHandleRef} state={state} dispatch={dispatch} />
          <FloatingToolbar state={state} dispatch={dispatch} canvasRef={canvasRef} />
          <RichTextToolbar state={state} dispatch={dispatch} canvasRef={canvasRef} />
        </div>

        {!isMobile && <RightSidebar state={state} dispatch={dispatch} />}

        {/* Mobile slide-over drawer (<960px) */}
        {isMobile && mobilePanel !== 'canvas' && (
          <>
            <div
              className="wb-mobile-backdrop"
              onClick={handleCloseMobileDrawer}
              aria-hidden="true"
            />
            <div className="wb-mobile-drawer" role="dialog" aria-label={mobilePanel}>
              <div className="wb-mobile-drawer-head">
                <span>
                  {mobilePanel === 'elements'
                    ? 'Elements & Blocks'
                    : mobilePanel === 'pages'
                      ? 'Pages & Layers'
                      : 'Inspector'}
                </span>
                <button
                  type="button"
                  className="wb-mobile-drawer-close"
                  onClick={handleCloseMobileDrawer}
                  aria-label="Close panel"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="wb-mobile-drawer-body">
                {mobilePanel === 'inspector' ? (
                  <RightSidebar state={state} dispatch={dispatch} forceOpen />
                ) : (
                  <LeftSidebar
                    state={state}
                    dispatch={dispatch}
                    onScrollToElement={(id) => {
                      scrollToTarget(id);
                      setMobilePanel('canvas');
                    }}
                    forceOpen
                    onElementInserted={handleCloseMobileDrawer}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Status bar with Clickable Breadcrumb */}
      <div className="wb-statusbar">
        <div className="wb-breadcrumb">
          <button
            type="button"
            className="wb-crumb"
            onClick={() => dispatch({ type: 'DESELECT' })}
          >
            {currentPage?.title ?? 'Page'}
          </button>
          {breadcrumb.map((item, i) => (
            <React.Fragment key={item.id}>
              <ChevronRight size={11} style={{ opacity: 0.4 }} />
              <button
                type="button"
                className={`wb-crumb ${i === breadcrumb.length - 1 ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'SELECT', payload: { id: item.id, target: item.target } })}
              >
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>

        <div className="wb-status-meta">
          <span className={`wb-save-pill ${saveError ? 'err' : isDirty ? 'dirty' : 'ok'}`}>
            {saveError ? (
              <><AlertTriangle size={11} /> {saveError}</>
            ) : isDirty ? (
              <><Loader2 size={11} className="wb-spin-icon" /> Saving...</>
            ) : (
              <><Check size={11} /> Saved</>
            )}
          </span>
          <span className="wb-hide-mobile">·</span>
          <span className="wb-hide-mobile">{state.viewportMode} ({VIEWPORT_WIDTHS[state.viewportMode]}px)</span>
          <span className="wb-hide-mobile">·</span>
          <span className="wb-hide-mobile">{Math.round(state.zoom * 100)}%</span>
          <span className="wb-hide-mobile">·</span>
          <span className="wb-hide-mobile">History {state.historyIndex + 1}/{state.history.length}</span>
        </div>
      </div>

      {/* Mobile bottom dock (<960px) */}
      {isMobile && (
        <nav className="wb-mobile-dock" aria-label="Builder panels">
          {(
            [
              { id: 'canvas', label: 'Canvas', icon: <Layout size={18} /> },
              { id: 'elements', label: 'Elements', icon: <LayoutGrid size={18} /> },
              { id: 'inspector', label: 'Inspector', icon: <SlidersHorizontal size={18} /> },
              { id: 'pages', label: 'Pages', icon: <FileText size={18} /> },
            ] as { id: MobilePanel; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`wb-mobile-dock-btn ${mobilePanel === item.id ? 'active' : ''}`}
              onClick={() => handleMobileDockSelect(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Context Menu & Lazy-loaded Modals */}
      <ContextMenu state={state} dispatch={dispatch} />
      {state.showProjectManager && <ProjectManager state={state} dispatch={dispatch} />}
      {state.showPreview && <PreviewModal state={state} dispatch={dispatch} />}
      {state.showCodeModal && (
        <CodeInspectorModal state={state} dispatch={dispatch} onExportZip={handleExport} />
      )}
      {state.showCommandPalette && (
        <CommandPaletteModal state={state} dispatch={dispatch} onExportZip={handleExport} />
      )}
      {state.showAuditModal && (
        <SiteAuditModal state={state} dispatch={dispatch} onScrollToTarget={scrollToTarget} />
      )}
      {state.showKeyboardShortcuts && (
        <KeyboardShortcuts onClose={() => dispatch({ type: 'SHOW_KEYBOARD_SHORTCUTS', payload: { show: false } })} />
      )}

      {/* Toasts */}
      <Toast toasts={state.toasts} dispatch={dispatch} />
    </div>
  );
}
