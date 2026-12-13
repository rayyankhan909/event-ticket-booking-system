import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import UserAvatar from "./UserAvatar";

const DRAWER_MENU_ITEMS = [
  {
    id: "notifications",
    label: "Notifications",
    subtitle: "Ticket alerts & booking updates",
    tab: "settings",
    icon: "bell",
  },
  {
    id: "orders",
    label: "Your Orders",
    subtitle: "View all your passes, tickets & purchases",
    tab: "orders",
    icon: "ticket",
  },
  {
    id: "wishlist",
    label: "Saved Events & Wishlist",
    subtitle: "Saved events & artists",
    tab: "wishlist",
    icon: "heart",
  },
  {
    id: "past-bookings",
    label: "Past Bookings",
    subtitle: "Completed and historical bookings",
    tab: "past-bookings",
    icon: "history",
  },
  {
    id: "payments",
    label: "Saved Payments & Cards",
    subtitle: "Saved payment methods & preferences",
    tab: "payments",
    icon: "card",
  },
  {
    id: "support",
    label: "Help & Support",
    subtitle: "FAQs & ticket cancellation support",
    tab: "support",
    icon: "help",
  },
  {
    id: "settings",
    label: "Settings & Security",
    subtitle: "Password security, session & account settings",
    tab: "settings",
    icon: "settings",
  },
];

function MenuIcon({ kind }) {
  const cls = "h-5 w-5 text-slate-600";
  switch (kind) {
    case "bell":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
        </svg>
      );
    case "ticket":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
        </svg>
      );
    case "heart":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21Z" />
        </svg>
      );
    case "history":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" />
          <path d="M3 3v5h5M12 7v5l3 2" strokeLinecap="round" />
        </svg>
      );
    case "card":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
      );
    case "help":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5M12 16.5h.01" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.09H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
  }
}

export default function ProfileDrawer({ isOpen, user, onClose, onSignOut }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const goToTab = (tab) => {
    onClose();
    navigate(`/account?tab=${tab}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Account Menu">
      {/* Dark transparent overlay */}
      <div
        data-testid="profile-drawer-backdrop"
        onClick={onClose}
        className="onshow-backdrop-in fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
      />

      {/* Right-side drawer */}
      <aside className="onshow-drawer-in relative z-10 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl">
        {/* Top user greeting header */}
        <div className="border-b border-slate-100 px-5 pb-4 pt-5">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile panel"
              className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              Close &times;
            </button>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold text-slate-900">
                Hey, {user.full_name}!
              </h2>
              <button
                type="button"
                onClick={() => goToTab("profile")}
                className="mt-0.5 text-xs font-semibold text-violet-700 hover:underline"
              >
                Edit Profile &rsaquo;
              </button>
              <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <UserAvatar fullName={user.full_name} size="lg" showOnlineDot />
          </div>

          {/* Highlighted Email Address section matching reference */}
          <button
            type="button"
            onClick={() => goToTab("profile")}
            className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-orange-200/80 bg-orange-50/75 px-3.5 py-2.5 text-left transition hover:bg-orange-50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#f25c3b] shadow-xs">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">Email Address</p>
                <p className="truncate text-[11px] text-slate-600">{user.email}</p>
              </div>
            </div>
            <span className="text-sm text-slate-400">&rsaquo;</span>
          </button>
        </div>

        {/* Menu list */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-2 py-1">
          {DRAWER_MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goToTab(item.tab)}
              className="flex w-full items-center justify-between gap-3 px-3 py-3.5 text-left transition hover:bg-slate-50"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="shrink-0">
                  <MenuIcon kind={item.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                  <p className="truncate text-[11px] text-slate-500">{item.subtitle}</p>
                </div>
              </div>
              <span className="text-base text-slate-400">&rsaquo;</span>
            </button>
          ))}
        </div>

        {/* Sticky Sign Out */}
        <div className="border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#e11d48] transition hover:bg-rose-50"
          >
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
