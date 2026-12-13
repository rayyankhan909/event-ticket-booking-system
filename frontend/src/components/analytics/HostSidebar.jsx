import { Link } from "react-router-dom";
import { LOGO_IMAGE } from "../../utils/eventMedia";

const PRIMARY_ITEMS = [
  { id: "dashboard", label: "Dashboard", type: "tab" },
  { id: "my-events", label: "My Events", type: "link", to: "/hosted-events" },
  { id: "create-event", label: "Create Event", type: "link", to: "/list-event" },
  { id: "ticket-sales", label: "Ticket Sales", type: "tab" },
  { id: "attendees", label: "Attendees & Check-in", type: "tab" },
  { id: "payouts", label: "Payouts & Analytics", type: "tab" },
];

const SECONDARY_ITEMS = [
  { id: "settings", label: "Settings", type: "tab" },
  { id: "support", label: "Help & Support", type: "tab" },
];

function SidebarIcon({ id }) {
  const cls = "h-4 w-4 shrink-0";
  switch (id) {
    case "dashboard":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "my-events":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "create-event":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" strokeLinecap="round" />
        </svg>
      );
    case "ticket-sales":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
        </svg>
      );
    case "attendees":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0 1 13 0" strokeLinecap="round" />
          <path d="M16 11a3 3 0 1 0 0-6M21.5 20a5.5 5.5 0 0 0-4-5.2" strokeLinecap="round" />
        </svg>
      );
    case "payouts":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 19V5M9 19v-7M14 19V9M19 19v-4" strokeLinecap="round" />
        </svg>
      );
    case "settings":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.09H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5M12 16.5h.01" strokeLinecap="round" />
        </svg>
      );
  }
}

export default function HostSidebar({ activeSection, onSelectSection }) {
  const renderNavItem = (item) => {
    const active = activeSection === item.id;
    const cls = `flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
      active
        ? "bg-gradient-to-r from-[#6d17ff] to-[#7c3aed] text-white shadow-md"
        : "text-slate-300 hover:bg-white/10 hover:text-white"
    }`;

    if (item.type === "link") {
      return (
        <Link key={item.id} to={item.to} className={cls}>
          <SidebarIcon id={item.id} />
          <span>{item.label}</span>
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectSection(item.id)}
        className={cls}
      >
        <SidebarIcon id={item.id} />
        <span>{item.label}</span>
      </button>
    );
  };

  return (
    <>
      {/* Desktop Dark-Navy Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-gradient-to-b from-[#1a0b3b] via-[#150830] to-[#0f0624] text-white lg:flex">
        <div className="border-b border-white/10 px-5 py-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
              </svg>
              <img
                src={LOGO_IMAGE}
                alt="OnShow logo"
                className="absolute inset-0 h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                ONSHOW
              </span>
              <span className="block text-[9px] text-slate-300">Discover. Book. Experience.</span>
            </span>
          </Link>
        </div>

        <nav aria-label="Host Analytics Sidebar" className="flex flex-1 flex-col justify-between p-4">
          <div className="space-y-1.5">{PRIMARY_ITEMS.map(renderNavItem)}</div>

          <div className="space-y-1.5 border-t border-white/10 pt-4">
            {SECONDARY_ITEMS.map(renderNavItem)}
          </div>
        </nav>
      </aside>

      {/* Mobile Bottom Navigation */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-2 py-1.5 shadow-lg lg:hidden">
        <div className="grid grid-cols-4 gap-1 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onSelectSection("dashboard")}
            className={`flex flex-col items-center rounded-lg py-1 ${
              activeSection === "dashboard" ? "text-violet-700" : "text-slate-500"
            }`}
          >
            <SidebarIcon id="dashboard" />
            <span>Dashboard</span>
          </button>
          <Link
            to="/hosted-events"
            className="flex flex-col items-center rounded-lg py-1 text-slate-500"
          >
            <SidebarIcon id="my-events" />
            <span>Events</span>
          </Link>
          <button
            type="button"
            onClick={() => onSelectSection("ticket-sales")}
            className={`flex flex-col items-center rounded-lg py-1 ${
              activeSection === "ticket-sales" ? "text-violet-700" : "text-slate-500"
            }`}
          >
            <SidebarIcon id="ticket-sales" />
            <span>Sales</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection("settings")}
            className={`flex flex-col items-center rounded-lg py-1 ${
              activeSection === "settings" ? "text-violet-700" : "text-slate-500"
            }`}
          >
            <SidebarIcon id="settings" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </>
  );
}
