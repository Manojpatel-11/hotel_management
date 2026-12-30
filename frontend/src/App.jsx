import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BedDouble, Bell, CalendarDays, Check, ClipboardList, Download, Hotel, LogIn, LogOut, Menu, Plus, Receipt, Search, ShieldCheck, Users, X } from 'lucide-react';
import api, { errorMessage, unwrap } from './api';

const roleLabels = { admin: 'Administrator', front_desk: 'Front desk', guest: 'Guest' };
const todayString = () => new Date().toISOString().slice(0, 10);
const defaultRange = { checkIn: todayString(), checkOut: new Date(Date.now() + 86400000).toISOString().slice(0, 10) };

function useSession() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('lg1-user') || 'null'); } catch { return null; }
  });
  const signIn = (data) => {
    localStorage.setItem('lg1-token', data.token);
    localStorage.setItem('lg1-user', JSON.stringify(data.user));
    setUser(data.user);
  };
  const signOut = () => {
    localStorage.removeItem('lg1-token');
    localStorage.removeItem('lg1-user');
    setUser(null);
  };
  return { user, signIn, signOut };
}

function App() {
  const session = useSession();
  return <SessionContext.Provider value={session}><Routes>
    <Route path="/login" element={<AuthPage />} />
    <Route path="/register" element={<AuthPage register />} />
    <Route path="/*" element={<ProtectedApp />} />
  </Routes></SessionContext.Provider>;
}

const SessionContext = createContext(null);
const useAuth = () => useContext(SessionContext);

function ProtectedApp() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Shell />;
}

function Shell() {
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navItems = user.role === 'guest'
    ? [{ to: '/', label: 'Find a stay', icon: Search }, { to: '/reservations', label: 'My reservations', icon: ClipboardList }]
    : user.role === 'admin'
      ? [{ to: '/', label: 'Overview', icon: Hotel }, { to: '/manage', label: 'Manage property', icon: ShieldCheck }, { to: '/desk', label: 'Front desk', icon: ClipboardList }]
      : [{ to: '/', label: 'Front desk', icon: ClipboardList }, { to: '/inventory', label: 'Room inventory', icon: BedDouble }];
  return <div className="min-h-screen">
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#f8f7f4]/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-white"><Hotel size={21} /></span>
          <span><span className="block text-sm font-black tracking-[0.15em] text-stone-900">LG-1 HOTELS</span><span className="block text-[11px] text-stone-500">Stay a little better</span></span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-900' : 'text-stone-600 hover:bg-stone-100'}`}><Icon size={16} />{label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {user.role === 'guest' && <NotificationsBell />}
          <div className="text-right"><p className="text-sm font-semibold">{user.name}</p><p className="text-xs text-stone-500">{roleLabels[user.role]}</p></div>
          <button aria-label="Sign out" title="Sign out" onClick={signOut} className="rounded-xl p-2 text-stone-500 hover:bg-stone-200"><LogOut size={18} /></button>
        </div>
        <button aria-label="Toggle menu" className="rounded-lg p-2 md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button>
      </div>
      {mobileOpen && <nav className="border-t border-stone-200 px-5 py-3 md:hidden">{navItems.map(({ to, label }) => <NavLink key={to} to={to} onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm">{label}</NavLink>)}<button onClick={signOut} className="px-3 py-2 text-sm text-red-700">Sign out</button></nav>}
    </header>
    <main className="mx-auto max-w-7xl px-5 py-8 lg:px-8"><Routes>
      <Route path="/" element={user.role === 'guest' ? <GuestHome /> : user.role === 'admin' ? <AdminOverview /> : <FrontDesk />} />
      <Route path="/reservations" element={<MyReservations />} />
      <Route path="/desk" element={<FrontDesk />} />
      <Route path="/inventory" element={<Inventory />} />
      <Route path="/manage" element={user.role === 'admin' ? <AdminManage /> : <Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></main>
    <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-stone-400 lg:px-8">© {new Date().getFullYear()} LG-1 Hotels · Hotel reservations, made simpler.</footer>
  </div>;
}

function AuthPage({ register = false }) {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const data = unwrap(await api.post(`/auth/${register ? 'register' : 'login'}`, form));
      signIn(data);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  const demoUsers = [
    { label: 'Admin', email: 'admin@lg1.com', password: 'Admin@123' },
    { label: 'Front desk', email: 'desk@lg1.com', password: 'Desk@123' },
    { label: 'Guest', email: 'guest@lg1.com', password: 'Guest@123' }
  ];
  return <div className="grid min-h-screen bg-white lg:grid-cols-2">
    <div className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Link to="/login" className="mb-12 inline-flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-white"><Hotel size={21} /></span><span className="font-black tracking-[0.15em]">LG-1 HOTELS</span></Link>
        <p className="eyebrow">{register ? 'Create your account' : 'Welcome back'}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{register ? 'Start your next stay.' : 'Sign in to LG-1.'}</h1>
        <p className="mt-2 text-sm text-stone-500">{register ? 'A few details and you’re ready to book.' : 'Manage your stay or find your next one.'}</p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          {register && <label className="block"><span className="label">Full name</span><input required className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></label>}
          <label className="block"><span className="label">Email address</span><input required type="email" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
          <label className="block"><span className="label">Password</span><input required minLength={8} type="password" className="field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={register ? 'new-password' : 'current-password'} /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="btn-primary w-full">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        {!register && <div className="mt-7"><div className="mb-3 flex items-center gap-3"><span className="h-px flex-1 bg-stone-200" /><span className="text-xs text-stone-400">QUICK DEMO ACCESS</span><span className="h-px flex-1 bg-stone-200" /></div><div className="grid grid-cols-3 gap-2">{demoUsers.map((demo) => <button key={demo.label} className="btn-secondary px-2 py-2 text-xs" onClick={() => setForm({ ...form, ...demo })}>{demo.label}</button>)}</div></div>}
        <p className="mt-7 text-center text-sm text-stone-500">{register ? 'Already a member?' : 'New to LG-1?'} <Link className="font-semibold text-emerald-800 hover:underline" to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </div>
    </div>
    <div className="relative hidden overflow-hidden bg-emerald-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_30%,rgba(191,219,193,.3),transparent_38%),linear-gradient(150deg,#15382f,#08221c_70%)]" />
      <div className="relative flex items-center gap-2 text-xs tracking-[0.22em] text-emerald-100"><span className="h-2 w-2 rounded-full bg-emerald-300" /> THOUGHTFUL STAYS, EVERY TIME</div>
      <div className="relative max-w-lg pb-14"><p className="mb-5 text-sm text-emerald-200">A BETTER WAY TO ARRIVE</p><h2 className="text-5xl font-medium leading-[1.12] tracking-tight">Make room for a more memorable stay.</h2><p className="mt-6 max-w-md text-base leading-7 text-emerald-100/75">Find your place, book with confidence, and leave the details to us.</p></div>
      <p className="relative text-xs text-emerald-100/60">Curated comfort. Effortless reservations.</p>
    </div>
  </div>;
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">{eyebrow}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">{title}</h1>{subtitle && <p className="mt-2 max-w-2xl text-sm text-stone-500">{subtitle}</p>}</div>{action}</div>;
}

function Notice({ message, onClose }) {
  if (!message) return null;
  return <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{message}<button aria-label="Dismiss" onClick={onClose}><X size={16} /></button></div>;
}

function StatusBadge({ status }) {
  const colors = { confirmed: 'bg-blue-50 text-blue-700', checked_in: 'bg-emerald-50 text-emerald-700', checked_out: 'bg-stone-100 text-stone-600', cancelled: 'bg-red-50 text-red-700', available: 'bg-emerald-50 text-emerald-700', occupied: 'bg-amber-50 text-amber-700', maintenance: 'bg-red-50 text-red-700', pending: 'bg-amber-50 text-amber-700', paid: 'bg-emerald-50 text-emerald-700' };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors[status] || 'bg-stone-100 text-stone-600'}`}>{String(status || '').replaceAll('_', ' ')}</span>;
}

function GuestHome() {
  const [hotels, setHotels] = useState([]);
  const [types, setTypes] = useState([]);
  const [range, setRange] = useState(defaultRange);
  const [hotelId, setHotelId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [guests, setGuests] = useState(1);
  useEffect(() => { api.get('/hotels').then(unwrap).then(setHotels).catch((e) => setError(errorMessage(e))); }, []);
  const loadAvailability = useCallback(async () => {
    if (!range.checkIn || !range.checkOut) return;
    const params = new URLSearchParams({ checkIn: range.checkIn, checkOut: range.checkOut });
    if (hotelId) params.set('hotelId', hotelId);
    setLoading(true); setError('');
    try { setTypes(unwrap(await api.get(`/room-types/availability?${params}`))); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [range, hotelId]);
  useEffect(() => { loadAvailability(); }, [loadAvailability]);
  useAutoRefresh(loadAvailability);
  const book = async (type) => {
    try {
      setError(''); setMessage('');
      await api.post('/reservations', { hotelId: type.hotelId._id, roomTypeId: type._id, checkInDate: range.checkIn, checkOutDate: range.checkOut, guestsCount: guests });
      setMessage(`${type.name} reserved. Your booking is ready in My reservations.`);
      await loadAvailability();
    } catch (e) { setError(errorMessage(e)); }
  };
  const matchingTypes = types.filter((type) => type.capacity >= guests);
  return <><PageHeading eyebrow="Find your next stay" title="A good stay starts here." subtitle="Choose your dates and discover rooms available at our hotels." />
    <Notice message={message} onClose={() => setMessage('')} />{error && <Notice message={error} onClose={() => setError('')} />}
    <section className="panel mb-8 grid gap-4 p-5 md:grid-cols-[1.4fr_1fr_1fr_.7fr_auto] md:items-end">
      <label><span className="label">Destination</span><select className="field" value={hotelId} onChange={(e) => setHotelId(e.target.value)}><option value="">All destinations</option>{hotels.map((hotel) => <option key={hotel._id} value={hotel._id}>{hotel.name} · {hotel.city}</option>)}</select></label>
      <label><span className="label">Check in</span><input type="date" min={todayString()} className="field" value={range.checkIn} onChange={(e) => setRange({ ...range, checkIn: e.target.value })} /></label>
      <label><span className="label">Check out</span><input type="date" min={range.checkIn || todayString()} className="field" value={range.checkOut} onChange={(e) => setRange({ ...range, checkOut: e.target.value })} /></label>
      <label><span className="label">Guests</span><select className="field" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} guest{n > 1 ? 's' : ''}</option>)}</select></label>
      <div className="btn-primary pointer-events-none"><Search size={16} /> Search stays</div>
    </section>
    <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Available room types</h2><span className="text-sm text-stone-500">{loading ? 'Checking availability…' : `${matchingTypes.length} options`}</span></div>
    <div className="grid gap-4 lg:grid-cols-2">{matchingTypes.map((type, index) => <article key={type._id} className="panel overflow-hidden">
      <div className={`h-2 ${index % 3 === 0 ? 'bg-emerald-800' : index % 3 === 1 ? 'bg-amber-700' : 'bg-sky-800'}`} />
      <div className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{type.hotelId?.city}</p><h3 className="mt-1 text-xl font-semibold">{type.name}</h3><p className="mt-1 text-sm text-stone-500">{type.hotelId?.name}</p></div><span className="rounded-xl bg-stone-100 p-2.5 text-emerald-900"><BedDouble size={22} /></span></div>
        <div className="mt-5 flex flex-wrap gap-2">{(type.amenities || []).slice(0, 4).map((amenity) => <span key={amenity} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-600">{amenity}</span>)}</div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-stone-100 pt-4"><div><p className="text-xs text-stone-500">{type.remaining} room{type.remaining === 1 ? '' : 's'} left · sleeps {type.capacity}</p><p className="mt-1 text-xl font-bold">${type.basePricePerNight}<span className="text-sm font-normal text-stone-500"> / night</span></p><p className="text-xs text-stone-400">Est. total ${type.basePricePerNight * type.nights} before tax</p></div><button onClick={() => book(type)} disabled={type.remaining < 1 || guests > type.capacity || loading} className="btn-primary">{guests > type.capacity ? 'Too many guests' : type.remaining < 1 ? 'Sold out' : 'Reserve room'}</button></div>
      </div>
    </article>)}</div>
    {!loading && !matchingTypes.length && <EmptyState icon={Search} title="No room types found" text="Try another destination or date range." />}
  </>;
}

function EmptyState({ icon: Icon, title, text }) {
  return <div className="panel col-span-full flex flex-col items-center px-6 py-14 text-center"><span className="mb-4 rounded-2xl bg-stone-100 p-3 text-stone-500"><Icon size={23} /></span><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm text-stone-500">{text}</p></div>;
}

function formatActor(actor) {
  if (!actor) return '—';
  const role = actor.role === 'guest' ? 'Guest' : actor.role === 'front_desk' ? 'Front desk' : 'Admin';
  return actor.name ? `${actor.name} (${role})` : role;
}

function formatDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function downloadBillPdf(stayId, bookingCode) {
  const response = await api.get(`/bills/${stayId}/pdf`, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  const safeCode = String(bookingCode || stayId).replace(/[^a-zA-Z0-9_-]/g, '');
  link.href = blobUrl;
  link.download = `LG1-Bill-${safeCode}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

function NotificationsBell() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const load = useCallback(async () => {
    try { setItems(unwrap(await api.get('/notifications/mine'))); } catch { /* ignore transient poll errors */ }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 5000);
  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);
  const unread = items.filter((item) => !item.read).length;
  const markRead = async (id) => {
    try { await api.patch(`/notifications/${id}/read`); await load(); } catch { /* ignore */ }
  };
  const markAllRead = async () => {
    try { await api.patch('/notifications/read-all'); await load(); } catch { /* ignore */ }
  };
  return <div className="relative" ref={containerRef}>
    <button aria-label="Notifications" title="Notifications" onClick={() => setOpen((value) => !value)} className="relative rounded-xl p-2 text-stone-600 hover:bg-stone-200">
      <Bell size={18} />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
    </button>
    {open && <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
        <p className="text-sm font-semibold text-stone-900">Notifications {unread > 0 ? `(${unread})` : ''}</p>
        {unread > 0 && <button onClick={markAllRead} className="text-xs font-medium text-emerald-800 hover:underline">Mark all read</button>}
      </div>
      <div className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
        {items.map((item) => <button key={item._id} onClick={() => !item.read && markRead(item._id)} className={`block w-full px-4 py-3 text-left transition hover:bg-stone-50 ${item.read ? 'bg-white' : 'bg-emerald-50/50'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-stone-900">{item.title}</p>
            {!item.read && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-700" />}
          </div>
          <p className="mt-1 text-xs leading-5 text-stone-600">{item.message}</p>
          <p className="mt-1 text-[11px] text-stone-400">{formatDateTime(item.createdAt)}</p>
        </button>)}
        {!items.length && <p className="px-4 py-6 text-center text-xs text-stone-500">No updates yet. Check-in and check-out updates from the front desk will appear here.</p>}
      </div>
      <div className="border-t border-stone-100 bg-stone-50 px-4 py-2 text-right">
        <Link to="/reservations" onClick={() => setOpen(false)} className="text-xs font-semibold text-emerald-800 hover:underline">Go to My reservations</Link>
      </div>
    </div>}
  </div>;
}

function BillSummary({ bill, stay, bookingCode, onError }) {
  const [downloading, setDownloading] = useState(false);
  const stayId = stay?._id || bill.stayId;
  const handleDownload = async () => {
    setDownloading(true);
    try { await downloadBillPdf(stayId, bookingCode); }
    catch (e) { onError?.(errorMessage(e)); }
    finally { setDownloading(false); }
  };
  return <div className="mt-2 w-full rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-900"><Receipt size={16} /></span>
        <div>
          <p className="font-semibold text-stone-900">Final bill · INV-{String(bill._id).slice(-8).toUpperCase()}</p>
          <p className="text-xs text-stone-500">
            Issued {formatDateTime(bill.issuedAt || bill.createdAt)}
            {stay?.roomId?.roomNumber ? ` · Room ${stay.roomId.roomNumber}` : ''}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={bill.paymentStatus} />
        <button onClick={handleDownload} disabled={downloading} className="btn-secondary py-1.5 px-3 text-xs">
          <Download size={14} />{downloading ? 'Preparing…' : 'Download PDF'}
        </button>
      </div>
    </div>
    {stay && <div className="mb-3 grid gap-2 rounded-lg bg-white p-3 text-xs text-stone-600 sm:grid-cols-2">
      <p><span className="font-medium text-stone-800">Check-in:</span> {formatDateTime(stay.actualCheckIn)}{stay.checkedInBy ? ` · ${formatActor(stay.checkedInBy)}` : ''}</p>
      <p><span className="font-medium text-stone-800">Check-out:</span> {formatDateTime(stay.actualCheckOut)}{stay.checkedOutBy ? ` · ${formatActor(stay.checkedOutBy)}` : ''}</p>
    </div>}
    <p>Room charges <span className="float-right font-medium">${Number(bill.roomCharges).toFixed(2)}</span></p>
    {(bill.extraCharges || []).map((charge, index) => <p key={`${charge.label}-${index}`} className="mt-1 text-stone-600">{charge.label}<span className="float-right">${Number(charge.amount).toFixed(2)}</span></p>)}
    <p className="mt-1 text-stone-600">Tax (12%) <span className="float-right">${Number(bill.tax).toFixed(2)}</span></p>
    <p className="mt-2 border-t border-stone-200 pt-2 text-base font-semibold text-stone-900">Total <span className="float-right">${Number(bill.totalAmount).toFixed(2)}</span></p>
  </div>;
}

function MyReservations() {
  const [reservations, setReservations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [bills, setBills] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');
  const prevStatusesRef = useRef(null);
  const load = useCallback(async () => {
    try {
      const [items, noteItems] = await Promise.all([
        api.get('/reservations/mine').then(unwrap),
        api.get('/notifications/mine').then(unwrap).catch(() => [])
      ]);
      if (prevStatusesRef.current) {
        const changes = [];
        for (const item of items) {
          const prev = prevStatusesRef.current.get(item._id);
          if (prev && prev !== item.status) {
            if (item.status === 'checked_in') {
              changes.push(`Front desk has checked you in${item.stay?.roomId?.roomNumber ? ` to Room ${item.stay.roomId.roomNumber}` : ''}.`);
            } else if (item.status === 'checked_out') {
              changes.push(`Front desk has checked you out. Your bill is now available below.`);
            }
          }
        }
        if (changes.length) setNotice(changes.join(' '));
      }
      prevStatusesRef.current = new Map(items.map((item) => [item._id, item.status]));
      setReservations(items);
      setNotifications(noteItems);
      setBills((current) => {
        const next = { ...current };
        for (const item of items) {
          if (item.bill) next[item._id] = item.bill;
        }
        return next;
      });
      setError('');
    } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 5000);
  const cancel = async (id) => {
    setBusyId(id); setError(''); setNotice('');
    try { await api.patch(`/reservations/${id}/cancel`); setNotice('Reservation cancelled.'); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusyId(''); }
  };
  const getBill = async (reservation) => {
    setBusyId(reservation._id); setError('');
    try {
      const stay = reservation.stay || unwrap(await api.get(`/reservations/${reservation._id}/stay`));
      const bill = unwrap(await api.get(`/bills/${stay._id}`));
      setBills((current) => ({ ...current, [reservation._id]: bill }));
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusyId(''); }
  };
  const markAllRead = async () => {
    try { await api.patch('/notifications/read-all'); await load(); } catch (e) { setError(errorMessage(e)); }
  };
  const unreadNotifications = notifications.filter((item) => !item.read);
  return <><PageHeading eyebrow="Your trips" title="My reservations" subtitle="Track check-in and check-out updates from the front desk, view your auto-generated bill, and download it as a PDF." />
    <Notice message={notice} onClose={() => setNotice('')} />
    {error && <Notice message={error} onClose={() => setError('')} />}
    {unreadNotifications.length > 0 && <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-950"><Bell size={16} /> Front desk updates ({unreadNotifications.length})</p>
        <button onClick={markAllRead} className="text-xs font-semibold text-emerald-800 hover:underline">Mark all read</button>
      </div>
      <div className="space-y-1.5">
        {unreadNotifications.slice(0, 4).map((item) => <p key={item._id} className="text-xs text-emerald-900">
          <span className="font-semibold">{item.title}:</span> {item.message} <span className="text-emerald-700/80">· {formatDateTime(item.createdAt)}</span>
        </p>)}
      </div>
    </section>}
    <div className="space-y-3">{reservations.map((reservation) => {
      const bill = reservation.bill || bills[reservation._id];
      const stay = reservation.stay;
      const isBusy = busyId === reservation._id;
      return <article key={reservation._id} className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-[240px] flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{reservation.hotelId?.name}</h2><StatusBadge status={reservation.status} /></div>
          <p className="mt-1 text-sm text-stone-500">{reservation.roomTypeId?.name} · {reservation.guestsCount} guest{reservation.guestsCount > 1 ? 's' : ''}{stay?.roomId?.roomNumber ? ` · Room ${stay.roomId.roomNumber}` : ''}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-stone-600"><CalendarDays size={15} />{new Date(reservation.checkInDate).toLocaleDateString()} – {new Date(reservation.checkOutDate).toLocaleDateString()}</p>
          {reservation.status === 'confirmed' && <p className="mt-2 text-xs text-stone-500">Check-in and check-out are handled by the front desk. You will be notified here automatically.</p>}
          {reservation.status === 'checked_in' && stay?.actualCheckIn && <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"><LogIn size={13} />Checked in by {formatActor(stay.checkedInBy)} · {formatDateTime(stay.actualCheckIn)}{stay.roomId?.roomNumber ? ` · Room ${stay.roomId.roomNumber}` : ''}</p>}
          {reservation.status === 'checked_out' && stay?.actualCheckOut && <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700"><LogOut size={13} />Checked out by {formatActor(stay.checkedOutBy)} · {formatDateTime(stay.actualCheckOut)}</p>}
          <p className="mt-1.5 text-xs text-stone-400">Booking {reservation.bookingCode}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-2 text-right">
            <p className="font-semibold">${bill ? Number(bill.totalAmount).toFixed(2) : reservation.totalEstimatedPrice}</p>
            <p className="text-xs text-stone-500">{bill ? 'final bill' : 'estimated'}</p>
          </div>
          {reservation.status === 'confirmed' && <button className="btn-secondary py-2 text-red-700" disabled={isBusy} onClick={() => cancel(reservation._id)}>Cancel</button>}
          {reservation.status === 'checked_out' && !bill && <button className="btn-secondary py-2" disabled={isBusy} onClick={() => getBill(reservation)}>{isBusy ? 'Loading…' : 'View bill'}</button>}
        </div>
        {bill && <BillSummary bill={bill} stay={stay} bookingCode={reservation.bookingCode} onError={setError} />}
      </article>;
    })}</div>
    {!reservations.length && <EmptyState icon={ClipboardList} title="No reservations yet" text="Browse available stays to plan your next trip." />}
  </>;
}

function AdminOverview() {
  const [stats, setStats] = useState({ hotels: 0, rooms: 0, reservations: 0, stays: 0 });
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const results = await Promise.all([api.get('/hotels'), api.get('/rooms'), api.get('/reservations'), api.get('/stays/active')]);
      setStats({ hotels: unwrap(results[0]).length, rooms: unwrap(results[1]).length, reservations: unwrap(results[2]).length, stays: unwrap(results[3]).length });
      setError('');
    } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load);
  const cards = [{ label: 'Properties', value: stats.hotels, icon: Hotel, color: 'text-emerald-800 bg-emerald-50' }, { label: 'Rooms', value: stats.rooms, icon: BedDouble, color: 'text-sky-800 bg-sky-50' }, { label: 'Reservations', value: stats.reservations, icon: CalendarDays, color: 'text-amber-800 bg-amber-50' }, { label: 'Active stays', value: stats.stays, icon: Users, color: 'text-violet-800 bg-violet-50' }];
  return <><PageHeading eyebrow="Administration" title="Property overview" subtitle="Your LG-1 operation at a glance." action={<Link className="btn-primary" to="/manage"><Plus size={16} /> Manage property</Link>} />{error && <Notice message={error} onClose={() => setError('')} />}<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon, color }) => <div key={label} className="panel p-5"><div className="flex items-center justify-between"><p className="text-sm text-stone-500">{label}</p><span className={`rounded-xl p-2.5 ${color}`}><Icon size={19} /></span></div><p className="mt-4 text-3xl font-semibold">{value}</p><p className="mt-1 text-xs text-stone-400">Across all properties</p></div>)}</div><div className="panel mt-6 p-6"><p className="eyebrow">Get started</p><h2 className="mt-2 text-xl font-semibold">Keep your property details current.</h2><p className="mt-2 text-sm text-stone-500">Manage hotels, room types, and physical room inventory from one place.</p><Link to="/manage" className="btn-secondary mt-5">Open property manager</Link></div></>;
}

function FrontDesk() {
  const [todayReservations, setTodayReservations] = useState([]);
  const [allReservations, setAllReservations] = useState([]);
  const [reservationView, setReservationView] = useState('all');
  const [allStays, setAllStays] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const [downloadingStayId, setDownloadingStayId] = useState('');
  const load = useCallback(async () => {
    try {
      const [todayResult, allResult, stayResult, roomResult] = await Promise.all([
        api.get('/reservations?today=true'),
        api.get('/reservations'),
        api.get('/stays'),
        api.get('/rooms')
      ]);
      setTodayReservations(unwrap(todayResult));
      setAllReservations(unwrap(allResult));
      setAllStays(unwrap(stayResult));
      setRooms(unwrap(roomResult));
      setError('');
    } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 5000);
  const reservations = reservationView === 'today' ? todayReservations : allReservations;
  const activeStays = allStays.filter((stay) => !stay.actualCheckOut);
  const completedStays = allStays.filter((stay) => Boolean(stay.actualCheckOut));
  const handleDownloadPdf = async (stay) => {
    setDownloadingStayId(stay._id); setError('');
    try { await downloadBillPdf(stay._id, stay.reservationId?.bookingCode); }
    catch (e) { setError(errorMessage(e)); }
    finally { setDownloadingStayId(''); }
  };
  return <><PageHeading eyebrow="Operations" title="Front desk" subtitle="Check guests in and out, notify customers automatically, and manage generated bills across hotels." action={<button className="btn-secondary" onClick={load}>Refresh</button>} />{error && <Notice message={error} onClose={() => setError('')} />}<Notice message={notice} onClose={() => setNotice('')} />
    <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Today's arrivals" value={todayReservations.filter((r) => r.status === 'confirmed').length} icon={CalendarDays} />
      <Metric label="Active check-ins" value={activeStays.length} icon={LogIn} />
      <Metric label="Completed check-outs" value={completedStays.length} icon={LogOut} />
      <Metric label="Rooms in inventory" value={rooms.length} icon={BedDouble} />
    </div>
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-5">
          <div>
            <h2 className="font-semibold">Reservations</h2>
            <p className="mt-1 text-sm text-stone-500">Check guests into an available room. Customers are notified immediately.</p>
          </div>
          <div className="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-semibold">
            <button onClick={() => setReservationView('all')} className={`rounded-lg px-3 py-1.5 ${reservationView === 'all' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>All ({allReservations.length})</button>
            <button onClick={() => setReservationView('today')} className={`rounded-lg px-3 py-1.5 ${reservationView === 'today' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>Today ({todayReservations.length})</button>
          </div>
        </div>
        <div className="divide-y divide-stone-100">{reservations.map((reservation) => <div key={reservation._id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="flex flex-wrap items-center gap-2 font-medium">{reservation.guestId?.name || 'Guest'} <StatusBadge status={reservation.status} /></p><p className="text-xs text-stone-500">{reservation.guestId?.email || ''}</p><p className="mt-1 text-sm text-stone-500">{reservation.roomTypeId?.name} · {reservation.hotelId?.name}</p><p className="text-xs text-stone-400">{reservation.bookingCode} · {new Date(reservation.checkInDate).toLocaleDateString()} – {new Date(reservation.checkOutDate).toLocaleDateString()}</p></div>{reservation.status === 'confirmed' && <button className="btn-primary py-2" onClick={() => setSelected({ type: 'checkin', reservation })}><LogIn size={15} /> Check in</button>}</div>)}{!reservations.length && <p className="p-5 text-sm text-stone-500">{reservationView === 'today' ? 'No arrivals scheduled today.' : 'No reservations found.'}</p>}</div>
      </section>
      <section className="panel overflow-hidden">
        <div className="border-b border-stone-100 p-5"><h2 className="font-semibold">Active check-ins</h2><p className="mt-1 text-sm text-stone-500">Check guests out to generate their bill and notify them automatically.</p></div>
        <div className="divide-y divide-stone-100">{activeStays.map((stay) => <div key={stay._id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="flex flex-wrap items-center gap-2 font-medium">{stay.reservationId?.guestId?.name || 'Guest'} <StatusBadge status="checked_in" /></p><p className="text-xs text-stone-500">{stay.reservationId?.guestId?.email || ''}</p><p className="mt-1 text-sm text-stone-500">Room {stay.roomId?.roomNumber} · {stay.reservationId?.roomTypeId?.name} · {stay.reservationId?.hotelId?.name}</p><p className="mt-1 text-xs text-stone-500">Checked in: {formatDateTime(stay.actualCheckIn)} · By: {formatActor(stay.checkedInBy)}</p><p className="text-xs text-stone-400">{stay.reservationId?.bookingCode}</p></div><button className="btn-secondary py-2" onClick={() => setSelected({ type: 'checkout', stay })}><LogOut size={15} /> Check out</button></div>)}{!activeStays.length && <p className="p-5 text-sm text-stone-500">No active stays right now.</p>}</div>
      </section>
    </div>
    <section className="panel mt-6 overflow-hidden">
      <div className="border-b border-stone-100 p-5"><h2 className="font-semibold">Check-out history & bills</h2><p className="mt-1 text-sm text-stone-500">Completed stays with auto-generated bills visible to both front desk and customer.</p></div>
      <div className="overflow-x-auto">
        {completedStays.length ? <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>{['Guest', 'Hotel & Room', 'Check-in', 'Check-out', 'Bill', 'Actions'].map((heading) => <th key={heading} className="px-5 py-3 font-semibold">{heading}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {completedStays.map((stay) => <tr key={stay._id}>
              <td className="px-5 py-4"><p className="font-medium">{stay.reservationId?.guestId?.name || 'Guest'}</p><p className="text-xs text-stone-500">{stay.reservationId?.guestId?.email || ''}</p><p className="text-xs text-stone-400">{stay.reservationId?.bookingCode}</p></td>
              <td className="px-5 py-4"><p>{stay.reservationId?.hotelId?.name || '—'}</p><p className="text-xs text-stone-500">Room {stay.roomId?.roomNumber || '—'} · {stay.reservationId?.roomTypeId?.name || ''}</p></td>
              <td className="px-5 py-4"><p className="text-xs text-stone-700">{formatDateTime(stay.actualCheckIn)}</p><p className="text-xs text-stone-400">{formatActor(stay.checkedInBy)}</p></td>
              <td className="px-5 py-4"><p className="text-xs text-stone-700">{formatDateTime(stay.actualCheckOut)}</p><p className="text-xs text-stone-400">{formatActor(stay.checkedOutBy)}</p></td>
              <td className="px-5 py-4">{stay.bill ? <div className="flex items-center gap-2"><span className="font-semibold">${Number(stay.bill.totalAmount).toFixed(2)}</span><StatusBadge status={stay.bill.paymentStatus} /></div> : <span className="text-xs text-stone-400">Pending</span>}</td>
              <td className="px-5 py-4"><div className="flex items-center gap-2">{stay.bill && <><button className="btn-secondary py-1.5 px-3 text-xs" onClick={() => setSelected({ type: 'bill', stay, bill: stay.bill })}>Manage bill</button><button className="btn-secondary py-1.5 px-3 text-xs" disabled={downloadingStayId === stay._id} onClick={() => handleDownloadPdf(stay)}><Download size={14} />{downloadingStayId === stay._id ? '…' : 'PDF'}</button></>}</div></td>
            </tr>)}
          </tbody>
        </table> : <p className="p-5 text-sm text-stone-500">No completed check-outs yet.</p>}
      </div>
    </section>
    {selected && <WorkflowModal selection={selected} rooms={rooms} onClose={() => setSelected(null)} onDone={async (text) => { setSelected(null); setNotice(text); await load(); }} />}
  </>;
}

function Metric({ label, value, icon: Icon }) {
  return <div className="panel flex items-center justify-between p-5"><div><p className="text-sm text-stone-500">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div><span className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><Icon size={20} /></span></div>;
}

function useAutoRefresh(refresh, intervalMs = 15000) {
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const interval = window.setInterval(refreshWhenVisible, intervalMs);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh, intervalMs]);
}

function WorkflowModal({ selection, rooms, onClose, onDone }) {
  const [roomId, setRoomId] = useState('');
  const [charge, setCharge] = useState({ label: '', amount: '' });
  const [bill, setBill] = useState(selection.bill || null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const options = rooms.filter((room) =>
    String(room.roomTypeId?._id || room.roomTypeId) === String(selection.reservation?.roomTypeId?._id) &&
    String(room.hotelId?._id || room.hotelId) === String(selection.reservation?.hotelId?._id) &&
    room.status === 'available'
  );
  const checkIn = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await api.post('/stays/check-in', { reservationId: selection.reservation._id, roomId }); onDone(`Guest ${selection.reservation.guestId?.name || ''} checked in and notified.`); }
    catch (e) { setError(errorMessage(e)); setBusy(false); }
  };
  const checkOut = async () => {
    setBusy(true); setError('');
    try { setBill(unwrap(await api.post(`/stays/${selection.stay._id}/check-out`))); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const addCharge = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try { setBill(unwrap(await api.post(`/bills/${selection.stay._id}/extra-charges`, { ...charge, amount: Number(charge.amount) }))); setCharge({ label: '', amount: '' }); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const markPaid = async () => {
    try { await api.patch(`/bills/${selection.stay._id}/paid`); onDone('Bill marked as paid.'); } catch (e) { setError(errorMessage(e)); }
  };
  const handleDownload = async () => {
    setDownloading(true); setError('');
    try { await downloadBillPdf(selection.stay._id, selection.stay.reservationId?.bookingCode); }
    catch (e) { setError(errorMessage(e)); } finally { setDownloading(false); }
  };
  const modalTitle = selection.type === 'checkin' ? 'Check in guest' : selection.type === 'bill' ? 'Manage bill' : 'Check out & bill';
  return <Modal title={modalTitle} onClose={onClose}>
    {selection.type === 'checkin' ? <form onSubmit={checkIn} className="space-y-4"><div className="rounded-xl bg-stone-50 p-4"><p className="font-semibold">{selection.reservation.guestId?.name}</p>{selection.reservation.guestId?.email && <p className="text-xs text-stone-500">{selection.reservation.guestId.email}</p>}<p className="mt-1 text-sm text-stone-500">{selection.reservation.roomTypeId?.name} · {selection.reservation.bookingCode}</p></div><label><span className="label">Available room</span><select required className="field" value={roomId} onChange={(e) => setRoomId(e.target.value)}><option value="">Select physical room</option>{options.map((room) => <option key={room._id} value={room._id}>Room {room.roomNumber} · Floor {room.floor}</option>)}</select></label>{!options.length && <p className="text-sm text-amber-700">No available physical rooms match this reservation.</p>}<p className="text-xs text-stone-500">The customer will be notified automatically in their account when you confirm check-in.</p>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button className="btn-primary w-full" disabled={busy || !options.length}>{busy ? 'Checking in…' : 'Confirm check-in'}</button></form>
      : !bill ? <div><div className="rounded-xl bg-stone-50 p-4"><p className="font-semibold">{selection.stay.reservationId?.guestId?.name} · Room {selection.stay.roomId?.roomNumber}</p>{selection.stay.reservationId?.guestId?.email && <p className="text-xs text-stone-500">{selection.stay.reservationId.guestId.email}</p>}<p className="mt-1 text-sm text-stone-500">Checking out now will release the room, notify the customer, and generate their bill automatically.</p></div>{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<button className="btn-primary mt-5 w-full" onClick={checkOut} disabled={busy}>{busy ? 'Preparing bill…' : 'Check out & generate bill'}</button></div>
      : <div>
          <p className="mb-4 text-sm text-stone-500">{bill.paymentStatus === 'paid' ? 'This bill has been paid. You can download the PDF invoice below.' : 'The customer has been notified and can now see this bill in My reservations. Add any extra charges before marking paid.'}</p>
          <div className="rounded-xl bg-stone-50 p-4 text-sm">
            <p>Room charges <span className="float-right">${Number(bill.roomCharges).toFixed(2)}</span></p>
            {(bill.extraCharges || []).map((item, index) => <p key={`${item.label}-${index}`} className="mt-2">{item.label}<span className="float-right">${Number(item.amount).toFixed(2)}</span></p>)}
            <p className="mt-2">Tax (12%) <span className="float-right">${Number(bill.tax).toFixed(2)}</span></p>
            <p className="mt-3 border-t border-stone-200 pt-3 text-base font-bold">Total <span className="float-right">${Number(bill.totalAmount).toFixed(2)}</span></p>
            <p className="mt-3 flex items-center justify-between">Payment <StatusBadge status={bill.paymentStatus} /></p>
          </div>
          {bill.paymentStatus === 'pending' && <form onSubmit={addCharge} className="mt-4 grid grid-cols-[1fr_100px_auto] gap-2"><input required placeholder="Extra charge" className="field" value={charge.label} onChange={(e) => setCharge({ ...charge, label: e.target.value })} /><input required min="0" step="0.01" type="number" placeholder="$" className="field" value={charge.amount} onChange={(e) => setCharge({ ...charge, amount: e.target.value })} /><button className="btn-secondary px-3" disabled={busy}><Plus size={16} /></button></form>}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {bill.paymentStatus === 'pending' ? <button className="btn-primary flex-1" onClick={markPaid}><Check size={16} /> Mark as paid</button> : <button className="btn-primary flex-1" onClick={() => onDone('Done.')}>Done</button>}
            <button className="btn-secondary" onClick={handleDownload} disabled={downloading}><Download size={16} />{downloading ? 'Preparing…' : 'PDF'}</button>
            <button className="btn-secondary" onClick={onClose}>Close</button>
          </div>
        </div>}
  </Modal>;
}

function Modal({ title, onClose, children }) {
  return <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><button aria-label="Close" onClick={onClose} className="rounded-lg p-2 hover:bg-stone-100"><X size={18} /></button></div>{children}</div></div>;
}

function Inventory() {
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingRoomId, setUpdatingRoomId] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setRooms(unwrap(await api.get('/rooms'))); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load);
  const setStatus = async (room, status) => {
    setUpdatingRoomId(room._id);
    setError('');
    try { await api.patch(`/rooms/${room._id}/status`, { status }); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setUpdatingRoomId(''); }
  };
  return <><PageHeading eyebrow="Room operations" title="Room inventory" subtitle="Manage room status across all hotels. Admin changes sync automatically every 15 seconds." action={<button className="btn-secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>} />{error && <Notice message={error} onClose={() => setError('')} />}
    <div className="panel overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500"><tr>{['Room', 'Hotel', 'Room type', 'Floor', 'Status', 'Update status'].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-stone-100">{rooms.map((room) => <tr key={room._id}><td className="px-5 py-4 font-semibold">{room.roomNumber}</td><td className="px-5 py-4">{room.hotelId?.name || '—'}</td><td className="px-5 py-4">{room.roomTypeId?.name || '—'}</td><td className="px-5 py-4">{room.floor}</td><td className="px-5 py-4"><StatusBadge status={room.status} /></td><td className="px-5 py-4"><div className="flex items-center gap-2"><select value={room.status} disabled={loading || updatingRoomId === room._id} onChange={(e) => setStatus(room, e.target.value)} className="field max-w-40 py-2">{['available', 'occupied', 'maintenance'].map((s) => <option key={s}>{s}</option>)}</select>{updatingRoomId === room._id && <span role="status" className="text-xs text-stone-500">Saving…</span>}</div></td></tr>)}</tbody></table>{loading && !rooms.length ? <p role="status" aria-live="polite" className="p-6 text-center text-sm text-stone-500">Loading room inventory…</p> : !loading && !rooms.length ? <p className="p-6 text-center text-sm text-stone-500">No rooms found.</p> : null}</div>
  </>;
}

const blankForms = {
  hotels: { name: '', city: '', address: '', description: '', amenities: '' },
  types: { hotelId: '', name: '', capacity: 2, basePricePerNight: '', amenities: '' },
  rooms: { hotelId: '', roomTypeId: '', roomNumber: '', floor: 1 }
};

function AdminManage() {
  const [tab, setTab] = useState('hotels');
  const [data, setData] = useState({ hotels: [], types: [], rooms: [] });
  const [forms, setForms] = useState(blankForms);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [hotels, types, rooms] = await Promise.all([api.get('/hotels'), api.get('/room-types'), api.get('/rooms')]);
      setData({ hotels: unwrap(hotels), types: unwrap(types), rooms: unwrap(rooms) });
      setError('');
    } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useAutoRefresh(reload);
  const current = data[tab];
  const updateForm = (key, value) => setForms({ ...forms, [tab]: { ...forms[tab], [key]: value } });
  const save = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    const form = { ...forms[tab] };
    if ('amenities' in form) form.amenities = form.amenities.split(',').map((x) => x.trim()).filter(Boolean);
    try {
      const endpoint = tab === 'hotels' ? '/hotels' : tab === 'types' ? '/room-types' : '/rooms';
      if (editingId) await api.put(`${endpoint}/${editingId}`, form);
      else await api.post(endpoint, form);
      setForms({ ...forms, [tab]: blankForms[tab] }); setEditingId('');
      setMessage(editingId ? 'Record updated successfully.' : 'Record added successfully.'); await reload();
    } catch (e) { setError(errorMessage(e)); }
  };
  const edit = (item) => {
    let form;
    if (tab === 'hotels') {
      form = { name: item.name, city: item.city, address: item.address, description: item.description || '', amenities: (item.amenities || []).join(', ') };
    } else if (tab === 'types') {
      form = { hotelId: item.hotelId?._id || item.hotelId || '', name: item.name, capacity: item.capacity, basePricePerNight: item.basePricePerNight, amenities: (item.amenities || []).join(', ') };
    } else {
      form = { hotelId: item.hotelId?._id || item.hotelId || '', roomTypeId: item.roomTypeId?._id || item.roomTypeId || '', roomNumber: item.roomNumber, floor: item.floor, status: item.status };
    }
    setForms({ ...forms, [tab]: form });
    setEditingId(item._id);
    setError('');
  };
  const cancelEdit = () => {
    setForms({ ...forms, [tab]: blankForms[tab] });
    setEditingId('');
  };
  const remove = async (id) => {
    if (!window.confirm('Delete this record?')) return;
    try { await api.delete(`${tab === 'hotels' ? '/hotels' : tab === 'types' ? '/room-types' : '/rooms'}/${id}`); setMessage('Record deleted.'); await reload(); } catch (e) { setError(errorMessage(e)); }
  };
  const tabs = [{ key: 'hotels', label: 'Hotels' }, { key: 'types', label: 'Room types' }, { key: 'rooms', label: 'Physical rooms' }];
  return <><PageHeading eyebrow="Administration" title="Property manager" subtitle="Manage hotels, room categories, and physical rooms." />
    {error && <Notice message={error} onClose={() => setError('')} />}{message && <Notice message={message} onClose={() => setMessage('')} />}
    <div className="mb-5 flex gap-2 border-b border-stone-200">{tabs.map((item) => <button key={item.key} onClick={() => { setTab(item.key); setEditingId(''); setForms({ ...forms, [item.key]: blankForms[item.key] }); }} className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === item.key ? 'border-emerald-800 text-emerald-900' : 'border-transparent text-stone-500'}`}>{item.label}</button>)}</div>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,.85fr)]">
      <section className="panel overflow-x-auto"><div className="flex items-center justify-between border-b border-stone-100 p-5"><div><h2 className="font-semibold">{tabs.find((x) => x.key === tab).label}</h2><p className="mt-1 text-sm text-stone-500">{current.length} records</p></div><button onClick={reload} className="btn-secondary py-2">Refresh</button></div><AdminTable tab={tab} items={current} onEdit={edit} onRemove={remove} /></section>
      <form onSubmit={save} className="panel p-5"><p className="eyebrow">{editingId ? 'Edit record' : 'Create record'}</p><h2 className="mb-5 mt-1 text-lg font-semibold">{editingId ? 'Update' : 'Add'} {tab === 'hotels' ? 'a hotel' : tab === 'types' ? 'a room type' : 'a room'}</h2>
        {tab === 'hotels' && <><Field label="Hotel name" required value={forms.hotels.name} onChange={(v) => updateForm('name', v)} /><Field label="City" required value={forms.hotels.city} onChange={(v) => updateForm('city', v)} /><Field label="Address" required value={forms.hotels.address} onChange={(v) => updateForm('address', v)} /><Field label="Description" value={forms.hotels.description} onChange={(v) => updateForm('description', v)} /><Field label="Amenities (comma separated)" value={forms.hotels.amenities} onChange={(v) => updateForm('amenities', v)} /></>}
        {tab === 'types' && <><SelectField label="Hotel" required value={forms.types.hotelId} onChange={(v) => updateForm('hotelId', v)} options={data.hotels.map((h) => [h._id, `${h.name} · ${h.city}`])} /><Field label="Room type name" required value={forms.types.name} onChange={(v) => updateForm('name', v)} /><Field label="Guest capacity" required type="number" min="1" value={forms.types.capacity} onChange={(v) => updateForm('capacity', v)} /><Field label="Price per night ($)" required type="number" min="0" step="0.01" value={forms.types.basePricePerNight} onChange={(v) => updateForm('basePricePerNight', v)} /><Field label="Amenities (comma separated)" value={forms.types.amenities} onChange={(v) => updateForm('amenities', v)} /></>}
        {tab === 'rooms' && <><SelectField label="Hotel" required value={forms.rooms.hotelId} onChange={(v) => { setForms({ ...forms, rooms: { ...forms.rooms, hotelId: v, roomTypeId: '' } }); }} options={data.hotels.map((h) => [h._id, h.name])} /><SelectField label="Room type" required value={forms.rooms.roomTypeId} onChange={(v) => updateForm('roomTypeId', v)} options={data.types.filter((t) => String(t.hotelId?._id || t.hotelId) === String(forms.rooms.hotelId)).map((t) => [t._id, t.name])} /><Field label="Room number" required value={forms.rooms.roomNumber} onChange={(v) => updateForm('roomNumber', v)} /><Field label="Floor" required type="number" value={forms.rooms.floor} onChange={(v) => updateForm('floor', v)} /></>}
        <button disabled={loading} className="btn-primary mt-2 w-full">{editingId ? <Check size={16} /> : <Plus size={16} />}{editingId ? 'Save changes' : `Add ${tab === 'types' ? 'room type' : tab === 'rooms' ? 'room' : 'hotel'}`}</button>
        {editingId && <button type="button" onClick={cancelEdit} className="btn-secondary mt-2 w-full">Cancel editing</button>}
      </form>
    </div>
  </>;
}

function Field({ label, value, onChange, ...props }) {
  return <label className="mb-3 block"><span className="label">{label}</span><input className="field" value={value} onChange={(e) => onChange(e.target.value)} {...props} /></label>;
}

function SelectField({ label, value, onChange, options, ...props }) {
  return <label className="mb-3 block"><span className="label">{label}</span><select className="field" value={value} onChange={(e) => onChange(e.target.value)} {...props}><option value="">Select…</option>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>;
}

function AdminTable({ tab, items, onEdit, onRemove }) {
  if (!items.length) return <p className="p-6 text-sm text-stone-500">No records yet.</p>;
  return <table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500"><tr>{(tab === 'hotels' ? ['Hotel', 'City', 'Address'] : tab === 'types' ? ['Room type', 'Hotel', 'Capacity / night'] : ['Room', 'Room type', 'Floor / status']).map((x) => <th key={x} className="px-4 py-3 font-semibold">{x}</th>)}<th className="px-4 py-3" /></tr></thead><tbody className="divide-y divide-stone-100">{items.map((item) => <tr key={item._id}>{tab === 'hotels' ? <><td className="px-4 py-4 font-medium">{item.name}</td><td className="px-4 py-4">{item.city}</td><td className="px-4 py-4">{item.address}</td></> : tab === 'types' ? <><td className="px-4 py-4 font-medium">{item.name}</td><td className="px-4 py-4">{item.hotelId?.name || 'Hotel'}</td><td className="px-4 py-4">{item.capacity} · ${item.basePricePerNight}</td></> : <><td className="px-4 py-4 font-medium">{item.roomNumber}</td><td className="px-4 py-4">{item.roomTypeId?.name || 'Room type'}</td><td className="px-4 py-4">{item.floor} · {item.status}</td></>}<td className="px-4 py-4 text-right"><div className="flex justify-end gap-3"><button onClick={() => onEdit(item)} className="text-xs font-medium text-emerald-800 hover:underline">Edit</button><button onClick={() => onRemove(item._id)} className="text-xs font-medium text-red-700 hover:underline">Delete</button></div></td></tr>)}</tbody></table>;
}

export default App;
