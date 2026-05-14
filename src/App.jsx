import { useState, useMemo, useCallback, useEffect } from 'react';
import './index.css';
import Uploader from './components/Uploader';
import Dashboard from './components/Dashboard';
import CategorySection from './components/CategorySection';
import TransactionTable from './components/TransactionTable';
import Settings from './components/Settings';
import ReconcileModal from './components/ReconcileModal';
import ExportPdf from './components/ExportPdf';
import { loadCategories } from './utils/categorize';
import { format, startOfMonth, endOfMonth, subMonths, startOfDay, endOfDay } from 'date-fns';

const SOURCE_COLORS = ['#4ade80','#a78bfa','#fbbf24','#2dd4bf','#60a5fa','#fb923c'];

/* ── Toast ─────────────────────────────────────────────────── */
function Toast({ toasts }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Date Range Bar ─────────────────────────────────────────── */
function DateRangeBar({ minDate, maxDate, dateFrom, dateTo, onFromChange, onToChange, onPreset, txCount, totalTxCount }) {
  const fmt = (d) => d ? format(d, 'yyyy-MM-dd') : '';
  const isFiltered = dateFrom || dateTo;

  return (
    <div className="date-range-bar fade-up">
      {/* Preset chips */}
      <div className="date-presets">
        {[
          { label: 'All', key: 'all' },
          { label: 'This Month', key: 'thisMonth' },
          { label: 'Last Month', key: 'lastMonth' },
          { label: 'Last 3M', key: 'last3m' },
          { label: 'Last 6M', key: 'last6m' },
          { label: 'This Year', key: 'thisYear' },
        ].map(p => (
          <button key={p.key} className="date-preset-btn" onClick={() => onPreset(p.key)}>
            {p.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 20, background: 'var(--border)', flexShrink: 0 }} />

      {/* Custom date inputs */}
      <div className="date-inputs">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text3)', whiteSpace: 'nowrap' }}>From</span>
          <input
            type="date"
            className="date-input"
            value={fmt(dateFrom)}
            min={minDate ? fmt(minDate) : ''}
            max={dateTo ? fmt(dateTo) : (maxDate ? fmt(maxDate) : '')}
            onChange={e => onFromChange(e.target.value ? new Date(e.target.value) : null)}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text3)', whiteSpace: 'nowrap' }}>To</span>
          <input
            type="date"
            className="date-input"
            value={fmt(dateTo)}
            min={dateFrom ? fmt(dateFrom) : (minDate ? fmt(minDate) : '')}
            max={maxDate ? fmt(maxDate) : ''}
            onChange={e => onToChange(e.target.value ? new Date(e.target.value) : null)}
          />
        </div>
        {isFiltered && (
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}
            onClick={() => onPreset('all')}
            title="Clear date filter"
          >✕ Clear</button>
        )}
      </div>

      {/* Result count */}
      <div style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'var(--text3)', whiteSpace: 'nowrap', flexShrink: 0 }}>
        {isFiltered
          ? <><span style={{ color: 'var(--accent)', fontWeight: 600 }}>{txCount}</span> / {totalTxCount} txns</>
          : <><span style={{ fontWeight: 600 }}>{txCount}</span> txns</>
        }
      </div>
    </div>
  );
}

/* ── App ────────────────────────────────────────────────────── */
export default function App() {
  const [transactions, setTransactions]   = useState([]);
  const [activeView, setActiveView]       = useState('upload');
  const [selectedSource, setSelectedSource] = useState('all');
  const [theme, setTheme]                 = useState(() => localStorage.getItem('fintrack_theme') || 'dark');
  const [categories, setCategories]       = useState(() => loadCategories());
  const [showSettings, setShowSettings]   = useState(false);
  const [showReconcile, setShowReconcile] = useState(false);
  const [toasts, setToasts]               = useState([]);
  const [dateFrom, setDateFrom]           = useState(null);
  const [dateTo, setDateTo]               = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('fintrack_theme', theme);
  }, [theme]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const sources = useMemo(() => {
    const map = {};
    transactions.forEach(t => {
      if (!map[t.sourceId]) map[t.sourceId] = { id: t.sourceId, name: t.sourceName, count: 0 };
      map[t.sourceId].count++;
    });
    return Object.values(map);
  }, [transactions]);

  // Min / max dates across all loaded transactions
  const { minDate, maxDate } = useMemo(() => {
    const dates = transactions.map(t => t.date).filter(Boolean);
    if (!dates.length) return { minDate: null, maxDate: null };
    const sorted = [...dates].sort((a, b) => a - b);
    return { minDate: sorted[0], maxDate: sorted[sorted.length - 1] };
  }, [transactions]);

  // Auto-set date range when data first loads (use full range)
  useEffect(() => {
    if (minDate && maxDate && !dateFrom && !dateTo) {
      setDateFrom(startOfDay(minDate));
      setDateTo(endOfDay(maxDate));
    }
  }, [minDate, maxDate]);

  const handlePreset = useCallback((key) => {
    const now = new Date();
    if (key === 'all') {
      setDateFrom(minDate ? startOfDay(minDate) : null);
      setDateTo(maxDate ? endOfDay(maxDate)   : null);
    } else if (key === 'thisMonth') {
      setDateFrom(startOfMonth(now));
      setDateTo(endOfMonth(now));
    } else if (key === 'lastMonth') {
      const last = subMonths(now, 1);
      setDateFrom(startOfMonth(last));
      setDateTo(endOfMonth(last));
    } else if (key === 'last3m') {
      setDateFrom(startOfDay(subMonths(now, 3)));
      setDateTo(endOfDay(now));
    } else if (key === 'last6m') {
      setDateFrom(startOfDay(subMonths(now, 6)));
      setDateTo(endOfDay(now));
    } else if (key === 'thisYear') {
      setDateFrom(new Date(now.getFullYear(), 0, 1));
      setDateTo(new Date(now.getFullYear(), 11, 31, 23, 59, 59));
    }
  }, [minDate, maxDate]);

  // Source filter first, then date filter
  const sourceFilteredTxs = useMemo(() => {
    if (selectedSource === 'all') return transactions;
    return transactions.filter(t => t.sourceId === selectedSource);
  }, [transactions, selectedSource]);

  const filteredTxs = useMemo(() => {
    let txs = sourceFilteredTxs;
    if (dateFrom) txs = txs.filter(t => t.date && t.date >= dateFrom);
    if (dateTo)   txs = txs.filter(t => t.date && t.date <= dateTo);
    return txs;
  }, [sourceFilteredTxs, dateFrom, dateTo]);

  const handleRecategorize = useCallback((txId, newCategory) => {
    setTransactions(prev => prev.map(t => t.id === txId ? { ...t, customCategory: newCategory } : t));
  }, []);

  const handleCategoriesSave = useCallback((newCats) => {
    setCategories(newCats);
    addToast('✅ Categories saved!', 'success');
  }, [addToast]);

  const hasData = transactions.length > 0;
  const exportSources = selectedSource === 'all' ? sources : sources.filter(s => s.id === selectedSource);

  return (
    <div className="app">
      <header className="header">
        <div className="header-logo">
          <span>Fin<span className="accent">Track</span></span>
          <span style={{ fontSize:'0.6rem', fontWeight:700, padding:'0.12rem 0.45rem', background:'var(--accent-bg)', color:'var(--accent)', borderRadius:4, letterSpacing:'0.08em', textTransform:'uppercase' }}>KE</span>
        </div>
        <nav className="header-nav">
          {hasData && (
            <>
              <button className={`btn btn-ghost btn-sm${activeView==='dashboard'?' btn-primary':''}`} onClick={() => setActiveView('dashboard')}>
                📊 Dashboard
              </button>
              <button className={`btn btn-ghost btn-sm${activeView==='upload'?' btn-primary':''}`} onClick={() => setActiveView('upload')}>
                📂 Statements
              </button>
              <ExportPdf transactions={filteredTxs} categories={categories} sources={exportSources} selectedSource={selectedSource} theme={theme} dateFrom={dateFrom} dateTo={dateTo} />
              <button className="btn btn-success btn-sm" onClick={() => setShowReconcile(true)}>
                ✅ Reconcile
              </button>
            </>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => setShowSettings(true)} title="Settings">⚙️</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Toggle theme">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </nav>
      </header>

      <main className="main">
        {/* Upload view */}
        {(!hasData || activeView === 'upload') && (
          <div className="fade-up">
            <div style={{ marginBottom:'1.25rem' }}>
              <h1 style={{ fontSize:'1.5rem', marginBottom:'0.3rem' }}>
                {hasData ? 'Manage Statements' : 'Financial Overview'}
              </h1>
              <p style={{ color:'var(--text3)', fontSize:'0.85rem' }}>
                {hasData ? 'Add or remove bank statements. All formats supported.' : 'Upload M-PESA PDFs, Equity CSV, KCB XLS or any bank statement.'}
              </p>
            </div>
            <div className="card" style={{ marginBottom:'1.25rem' }}>
              <Uploader onTransactions={setTransactions} onToast={addToast} />
            </div>
            {hasData && (
              <button className="btn btn-primary" onClick={() => setActiveView('dashboard')}>
                📊 View Dashboard →
              </button>
            )}
          </div>
        )}

        {/* Dashboard view */}
        {hasData && activeView === 'dashboard' && (
          <div>
            <div style={{ marginBottom:'1rem', display:'flex', alignItems:'flex-end', justifyContent:'space-between', flexWrap:'wrap', gap:'0.5rem' }}>
              <div>
                <h1 className="fade-up" style={{ fontSize:'1.5rem', marginBottom:'0.15rem' }}>Financial Overview</h1>
                <p className="fade-up fade-up-1" style={{ color:'var(--text3)', fontSize:'0.82rem' }}>
                  {transactions.length} transactions · {sources.length} account{sources.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            {/* Source tabs */}
            {sources.length > 1 && (
              <div className="source-tabs fade-up fade-up-1">
                <button className={`source-tab${selectedSource==='all'?' active':''}`} onClick={() => setSelectedSource('all')}>
                  <div className="source-dot" style={{ background:'var(--accent)' }} />
                  All Accounts
                  <span style={{ fontSize:'0.62rem', color:'var(--text3)' }}>({transactions.length})</span>
                </button>
                {sources.map((src, i) => (
                  <button key={src.id} className={`source-tab${selectedSource===src.id?' active':''}`} onClick={() => setSelectedSource(src.id)}>
                    <div className="source-dot" style={{ background: SOURCE_COLORS[i%6] }} />
                    {src.name.length > 20 ? src.name.slice(0,20)+'…' : src.name}
                    <span style={{ fontSize:'0.62rem', color:'var(--text3)' }}>({src.count})</span>
                  </button>
                ))}
              </div>
            )}

            {/* Date range filter */}
            <DateRangeBar
              minDate={minDate}
              maxDate={maxDate}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onFromChange={setDateFrom}
              onToChange={setDateTo}
              onPreset={handlePreset}
              txCount={filteredTxs.length}
              totalTxCount={sourceFilteredTxs.length}
            />

            <Dashboard transactions={filteredTxs} categories={categories} />
            <div style={{ marginBottom:'1.25rem' }} />
            <CategorySection transactions={filteredTxs} categories={categories} onRecategorize={handleRecategorize} />
            <div style={{ marginBottom:'1.25rem' }} />
            <TransactionTable transactions={filteredTxs} categories={categories} onRecategorize={handleRecategorize} />
          </div>
        )}

        <div style={{ padding:'2rem 0 0.5rem', textAlign:'center', color:'var(--text3)', fontSize:'0.7rem' }}>
          FinTrack KE · All data stays in your browser
        </div>
      </main>

      {showSettings && (
        <Settings categories={categories} onSave={handleCategoriesSave} onClose={() => setShowSettings(false)} />
      )}
      {showReconcile && (
        <ReconcileModal
          transactions={filteredTxs}
          sources={exportSources}
          onClose={() => setShowReconcile(false)}
          onToast={addToast}
        />
      )}
      <Toast toasts={toasts} />
    </div>
  );
}
