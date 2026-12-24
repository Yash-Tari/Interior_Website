import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, Plus, Search, FileText, Home, Settings2, Trash2, Pencil,
  Download, Printer, ChevronDown, ChevronRight, Ruler, IndianRupee,
  Check, X, Copy, Sofa, LayoutDashboard
} from 'lucide-react'
import { deleteEstimate, getEstimates, saveEstimate } from './db'
import type { Estimate, EstimateItem, EstimateRoom } from './db'
const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0)
const uid = () => crypto.randomUUID()
const blankEstimate = (): Estimate => ({ id: uid(), customer: '', project: '', date: new Date().toISOString().slice(0, 10), notes: '', rooms: [], updatedAt: Date.now() })
const blankItem = (): EstimateItem => ({ id: uid(), description: '', pricingMode: 'area', widthInches: null, lengthInches: null, quantity: 1, rate: 0, manualArea: null })
const areaOf = (item: EstimateItem) => item.manualArea ?? (item.widthInches && item.lengthInches ? item.widthInches * item.lengthInches / 144 : 0)
const itemAmount = (item: EstimateItem) => item.pricingMode === 'fixed' ? item.rate * item.quantity : areaOf(item) * item.rate
const roomAmount = (room: EstimateRoom) => room.items.reduce((sum, item) => sum + itemAmount(item), 0)
const estimateAmount = (estimate: Estimate) => estimate.rooms.reduce((sum, room) => sum + roomAmount(room), 0)
const prettyDate = (date: string) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

function App() {
  const [estimates, setEstimates] = useState<Estimate[]>([])
  const [active, setActive] = useState<Estimate | null>(null)
  const [search, setSearch] = useState('')
  const [showRoom, setShowRoom] = useState(false)
  const [roomName, setRoomName] = useState('')
  const [editingItem, setEditingItem] = useState<{ roomId: string; item: EstimateItem } | null>(null)
  const [toast, setToast] = useState('')
  const [expanded, setExpanded] = useState<string[]>([])

  const refresh = async () => setEstimates(await getEstimates())
  useEffect(() => { void refresh() }, [])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const filtered = useMemo(() => estimates.filter(e => `${e.customer} ${e.project}`.toLowerCase().includes(search.toLowerCase())), [estimates, search])

  const persist = async (next: Estimate) => {
    const updated = { ...next, updatedAt: Date.now() }
    setActive(updated)
    await saveEstimate(updated)
    await refresh()
  }

  const createEstimate = async () => {
    const next = blankEstimate()
    await saveEstimate(next)
    await refresh()
    setActive(next)
  }

  const removeEstimate = async (id: string) => {
    if (!confirm('Delete this estimate permanently from this browser?')) return
    await deleteEstimate(id)
    if (active?.id === id) setActive(null)
    await refresh()
  }

  const addRoom = async () => {
    if (!active || !roomName.trim()) return
    const room: EstimateRoom = { id: uid(), name: roomName.trim(), items: [] }
    await persist({ ...active, rooms: [...active.rooms, room] })
    setExpanded(prev => [...prev, room.id])
    setRoomName('')
    setShowRoom(false)
  }

  const saveItem = async () => {
    if (!active || !editingItem || !editingItem.item.description.trim()) return
    const rooms = active.rooms.map(room => {
      if (room.id !== editingItem.roomId) return room
      const exists = room.items.some(item => item.id === editingItem.item.id)
      return { ...room, items: exists
        ? room.items.map(item => item.id === editingItem.item.id ? editingItem.item : item)
        : [...room.items, editingItem.item] }
    })
    await persist({ ...active, rooms })
    setEditingItem(null)
  }

  const deleteItem = async (roomId: string, itemId: string) => {
    if (!active || !confirm('Delete this item?')) return
    await persist({ ...active, rooms: active.rooms.map(room => room.id === roomId ? { ...room, items: room.items.filter(item => item.id !== itemId) } : room) })
  }

  const deleteRoom = async (roomId: string) => {
    if (!active || !confirm('Delete this room and all its items?')) return
    await persist({ ...active, rooms: active.rooms.filter(room => room.id !== roomId) })
  }

  const duplicateItem = async (roomId: string, item: EstimateItem) => {
    if (!active) return
    const copy = { ...item, id: uid(), description: `${item.description} (copy)` }
    await persist({ ...active, rooms: active.rooms.map(room => room.id === roomId ? { ...room, items: [...room.items, copy] } : room) })
  }

  const updateField = (field: 'customer' | 'project' | 'date' | 'notes', value: string) => {
    if (active) void persist({ ...active, [field]: value })
  }

  const exportCsv = () => {
    if (!active) return
    const rows = [['SR', 'Description of Item', 'Size', 'SQFT.', 'Rate', 'Amount']]
    let sr = 1
    active.rooms.forEach(room => {
      rows.push([room.name, '', '', '', '', ''])
      room.items.forEach(item => {
        const size = item.widthInches && item.lengthInches ? `${item.widthInches}" x ${item.lengthInches}"` : ''
        rows.push([String(sr++), item.description, size, item.pricingMode === 'area' ? areaOf(item).toFixed(2) : String(item.quantity), item.rate.toFixed(2), itemAmount(item).toFixed(2)])
      })
    })
    rows.push(['', '', '', '', 'Grand Total', estimateAmount(active).toFixed(2)])
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${(active.customer || 'estimate').replace(/[^a-z0-9-_]/gi, '_')}-estimate.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  if (active) {
    return <div className="app-shell">
      <header className="topbar">
        <button className="icon-btn" onClick={() => setActive(null)} aria-label="Back"><ArrowLeft size={19}/></button>
        <div className="brand compact"><span className="brand-mark"><Sofa size={19}/></span><span>Interior <b>Studio</b></span></div>
        <div className="top-actions"><span className="save-state"><span className="green-dot"/> Saved locally</span><button className="btn btn-dark" onClick={() => window.print()}><Printer size={16}/> Print / PDF</button></div>
      </header>
      <main className="editor-wrap">
        <div className="editor-heading">
          <div><div className="eyebrow">ESTIMATION WORKSPACE</div><h1>{active.customer || 'New estimate'}</h1><p>Build a room-by-room estimate and keep your pricing in one place.</p></div>
          <div className="heading-actions"><button className="btn btn-outline" onClick={exportCsv}><Download size={16}/> Export CSV</button><button className="btn btn-dark" onClick={() => window.print()}><FileText size={16}/> Preview quotation</button></div>
        </div>
        <section className="panel details-panel">
          <div className="section-title"><div><span className="step">01</span><div><h2>Project details</h2><p>Customer and project information</p></div></div></div>
          <div className="form-grid">
            <label>Customer name<input value={active.customer} onChange={e => updateField('customer', e.target.value)} placeholder="e.g. Chetan Kedari"/></label>
            <label>Project name<input value={active.project} onChange={e => updateField('project', e.target.value)} placeholder="e.g. 2 BHK Interior"/></label>
            <label>Estimate date<input type="date" value={active.date} onChange={e => updateField('date', e.target.value)}/></label>
          </div>
        </section>
        <section className="estimate-section">
          <div className="section-bar"><div className="section-title"><div><span className="step">02</span><div><h2>Room-wise estimate</h2><p>Add rooms, then add items with dimensions and rates.</p></div></div></div><button className="btn btn-dark" onClick={() => setShowRoom(true)}><Plus size={17}/> Add room</button></div>
          {active.rooms.length === 0 ? <div className="empty-rooms"><div className="empty-icon"><Home size={25}/></div><h3>Start with your first room</h3><p>Add a room such as Kitchen, Living Room or Bedroom 1.</p><button className="btn btn-dark" onClick={() => setShowRoom(true)}><Plus size={16}/> Add first room</button></div> :
            <div className="room-list">{active.rooms.map((room, index) => <section className="room-card" key={room.id}>
              <div className="room-header">
                <button className="room-toggle" onClick={() => setExpanded(prev => prev.includes(room.id) ? prev.filter(id => id !== room.id) : [...prev, room.id])}>
                  {expanded.includes(room.id) ? <ChevronDown size={18}/> : <ChevronRight size={18}/>}<span className="room-index">{String(index + 1).padStart(2, '0')}</span><b>{room.name}</b><span className="item-count">{room.items.length} items</span>
                </button>
                <div className="room-header-right"><strong>{money(roomAmount(room))}</strong><button className="icon-btn subtle" title="Delete room" onClick={() => deleteRoom(room.id)}><Trash2 size={16}/></button></div>
              </div>
              {expanded.includes(room.id) && <div className="room-content">
                {room.items.length > 0 && <div className="table-scroll"><table className="items-table"><thead><tr><th>ITEM DESCRIPTION</th><th>SIZE</th><th>AREA / QTY</th><th>RATE</th><th className="align-right">AMOUNT</th><th/></tr></thead><tbody>{room.items.map(item => <tr key={item.id}>
                  <td><b>{item.description}</b><small>{item.pricingMode === 'area' ? 'Area based' : 'Fixed price'}</small></td>
                  <td>{item.widthInches && item.lengthInches ? `${item.widthInches}" × ${item.lengthInches}"` : '—'}</td>
                  <td>{item.pricingMode === 'area' ? `${areaOf(item).toFixed(2)} sqft` : `${item.quantity} qty`}</td>
                  <td>{money(item.rate)}</td><td className="align-right amount-cell">{money(itemAmount(item))}</td>
                  <td><div className="row-actions"><button className="icon-btn tiny" title="Duplicate" onClick={() => void duplicateItem(room.id, item)}><Copy size={14}/></button><button className="icon-btn tiny" title="Edit" onClick={() => setEditingItem({ roomId: room.id, item: { ...item } })}><Pencil size={14}/></button><button className="icon-btn tiny danger" title="Delete" onClick={() => void deleteItem(room.id, item.id)}><Trash2 size={14}/></button></div></td>
                </tr>)}</tbody></table></div>}
                <button className="add-item" onClick={() => setEditingItem({ roomId: room.id, item: blankItem() })}><Plus size={16}/> Add item to {room.name}</button>
              </div>}
            </section>)}</div>}
        </section>
        <div className="bottom-grid">
          <section className="panel notes-panel"><label>Additional notes<textarea value={active.notes} onChange={e => updateField('notes', e.target.value)} placeholder="Add scope notes, exclusions or payment terms..."/></label></section>
          <section className="total-panel"><div className="total-label">ESTIMATE SUMMARY</div><div className="total-line"><span>Rooms</span><b>{active.rooms.length}</b></div><div className="total-line"><span>Total line items</span><b>{active.rooms.reduce((s, r) => s + r.items.length, 0)}</b></div><div className="grand-total"><span>Grand total</span><strong>{money(estimateAmount(active))}</strong></div><p>Amounts are stored locally in this browser.</p></section>
        </div>
      </main>
      {showRoom && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowRoom(false) }}><div className="modal"><div className="modal-head"><div><h2>Add room</h2><p>Give this room a heading for your estimate.</p></div><button className="icon-btn" onClick={() => setShowRoom(false)}><X size={18}/></button></div><label>Room name<input autoFocus value={roomName} onChange={e => setRoomName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void addRoom() }} placeholder="e.g. Kitchen"/></label><div className="modal-actions"><button className="btn btn-outline" onClick={() => setShowRoom(false)}>Cancel</button><button className="btn btn-dark" onClick={() => void addRoom()} disabled={!roomName.trim()}>Add room</button></div></div></div>}
      {editingItem && <ItemModal item={editingItem.item} onChange={item => setEditingItem({ ...editingItem, item })} onClose={() => setEditingItem(null)} onSave={() => void saveItem()}/>}
      {toast && <div className="toast"><Check size={16}/>{toast}</div>}
    </div>
  }

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><Sofa size={20}/></span><span>Interior <b>Studio</b></span></div><div className="side-label">WORKSPACE</div><div className="side-link active"><LayoutDashboard size={17}/> Estimates</div><div className="side-foot"><div className="avatar">IS</div><div><b>Private workspace</b><small>Saved on this device</small></div></div></aside>
    <main className="dashboard">
      <header className="dash-top"><div className="mobile-brand"><span className="brand-mark"><Sofa size={18}/></span> Interior <b>Studio</b></div><div className="crumb">Workspace <ChevronRight size={14}/> Estimates</div><div className="top-right"><span className="save-state"><span className="green-dot"/> Offline-ready</span></div></header>
      <div className="dash-content">
        <div className="welcome-row"><div><div className="eyebrow">YOUR DESIGN WORKSPACE</div><h1>Estimates</h1><p>Create, organize and prepare professional interior quotations.</p></div><button className="btn btn-dark new-btn" onClick={() => void createEstimate()}><Plus size={17}/> New estimate</button></div>
        <div className="stat-grid"><div className="stat-card"><div className="stat-icon"><FileText size={19}/></div><div><small>TOTAL ESTIMATES</small><strong>{estimates.length}</strong></div></div><div className="stat-card"><div className="stat-icon sage"><IndianRupee size={19}/></div><div><small>COMBINED ESTIMATE VALUE</small><strong>{money(estimates.reduce((s, e) => s + estimateAmount(e), 0))}</strong></div></div><div className="stat-card"><div className="stat-icon sand"><Home size={19}/></div><div><small>ROOMS ESTIMATED</small><strong>{estimates.reduce((s, e) => s + e.rooms.length, 0)}</strong></div></div></div>
        <div className="list-heading"><div><h2>Recent estimates</h2><p>Your saved projects on this device</p></div><div className="search-box"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search estimates"/></div></div>
        {filtered.length === 0 ? <div className="empty-dashboard"><div className="empty-icon"><FileText size={25}/></div><h3>{estimates.length ? 'No matching estimates' : 'Your workspace is ready'}</h3><p>{estimates.length ? 'Try a different customer or project name.' : 'Create your first estimate to start adding rooms and pricing items.'}</p>{!estimates.length && <button className="btn btn-dark" onClick={() => void createEstimate()}><Plus size={16}/> Create first estimate</button>}</div> :
          <div className="estimate-grid">{filtered.map(estimate => <article className="estimate-card" key={estimate.id} onClick={() => setActive(estimate)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setActive(estimate) }}>
            <div className="card-top"><div className="file-icon"><FileText size={20}/></div><button className="icon-btn subtle" title="Delete estimate" onClick={e => { e.stopPropagation(); void removeEstimate(estimate.id) }}><Trash2 size={16}/></button></div>
            <div className="card-customer">{estimate.customer || 'Untitled customer'}</div><div className="card-project">{estimate.project || 'Interior project'}</div>
            <div className="card-meta"><span>{prettyDate(estimate.date)}</span><span>{estimate.rooms.length} rooms</span></div><div className="card-bottom"><strong>{money(estimateAmount(estimate))}</strong><span>Open estimate <ChevronRight size={15}/></span></div>
          </article>)}</div>}
        <div className="privacy-note"><Settings2 size={16}/><span>Your estimates are stored in this browser on this device. Export backups regularly; clearing browser data can remove local estimates.</span></div>
      </div>
    </main>
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}

function ItemModal({ item, onChange, onClose, onSave }: { item: EstimateItem; onChange: (item: EstimateItem) => void; onClose: () => void; onSave: () => void }) {
  const area = areaOf(item)
  const amount = itemAmount(item)
  const set = <K extends keyof EstimateItem>(key: K, value: EstimateItem[K]) => onChange({ ...item, [key]: value })
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><div className="modal item-modal">
    <div className="modal-head"><div><div className="eyebrow">ESTIMATE LINE ITEM</div><h2>{item.description ? 'Edit item' : 'Add item'}</h2><p>Enter dimensions and pricing details.</p></div><button className="icon-btn" onClick={onClose}><X size={18}/></button></div>
    <label>Item description<input autoFocus value={item.description} onChange={e => set('description', e.target.value)} placeholder="e.g. Overhead storage for kitchen"/></label>
    <div className="mode-switch"><button className={item.pricingMode === 'area' ? 'selected' : ''} onClick={() => set('pricingMode', 'area')}><Ruler size={16}/> Area based</button><button className={item.pricingMode === 'fixed' ? 'selected' : ''} onClick={() => set('pricingMode', 'fixed')}><IndianRupee size={16}/> Fixed price</button></div>
    {item.pricingMode === 'area' ? <>
      <div className="field-grid"><label>Width (inches)<input type="number" min="0" step="0.01" value={item.widthInches ?? ''} onChange={e => set('widthInches', e.target.value === '' ? null : Number(e.target.value))} placeholder="e.g. 19"/></label><label>Length / height (inches)<input type="number" min="0" step="0.01" value={item.lengthInches ?? ''} onChange={e => set('lengthInches', e.target.value === '' ? null : Number(e.target.value))} placeholder="e.g. 60"/></label></div>
      <div className="field-grid"><label>Area (sq. ft.)<input type="number" min="0" step="0.01" value={item.manualArea ?? (area ? Number(area.toFixed(2)) : '')} onChange={e => set('manualArea', e.target.value === '' ? null : Number(e.target.value))} placeholder="Auto-calculated from dimensions"/></label><label>Rate per sq. ft. (₹)<input type="number" min="0" step="0.01" value={item.rate || ''} onChange={e => set('rate', Number(e.target.value))} placeholder="e.g. 1500"/></label></div>
      <p className="field-hint">Area = width × length ÷ 144. Enter an area manually if you need to override the calculated value.</p>
    </> : <div className="field-grid"><label>Quantity<input type="number" min="0" step="1" value={item.quantity} onChange={e => set('quantity', Math.max(0, Number(e.target.value)))}/></label><label>Rate per item (₹)<input type="number" min="0" step="0.01" value={item.rate || ''} onChange={e => set('rate', Number(e.target.value))} placeholder="e.g. 7500"/></label></div>}
    <div className="calculation"><div><small>CALCULATED AMOUNT</small><strong>{money(amount)}</strong></div><span>{item.pricingMode === 'area' ? `${area.toFixed(2)} sqft × ${money(item.rate)}` : `${item.quantity} × ${money(item.rate)}`}</span></div>
    <div className="modal-actions"><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-dark" onClick={onSave} disabled={!item.description.trim()}><Check size={16}/> Save item</button></div>
  </div></div>
}

export default App
