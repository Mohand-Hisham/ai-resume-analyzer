import { FilePenLine, LayoutGrid, ScanSearch, Settings, Target } from "lucide-react";
import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { ErrorNote, Spinner } from "~/components/ui";
import { useAuth } from "~/lib/puter";
import { cn } from "~/lib/utils";

const NAV = [
  ["/dashboard", "My work", LayoutGrid],
  ["/analyze", "Check a CV", ScanSearch],
  ["/tailor", "Tailor to a job", Target],
  ["/builder", "Build a CV", FilePenLine],
  ["/settings", "Settings", Settings],
] as const;

export default function Shell() {
  const { status } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === "signed-out") navigate(`/auth?next=${encodeURIComponent(pathname + search)}`, { replace: true });
  }, [status, pathname, search, navigate]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header className="border-line bg-white max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:p-4">
        <Link to="/" className="inline-block px-5 pt-4 pb-2 text-xl font-bold lg:px-3 lg:pb-6">
          <span className="marker">Resumind</span>
        </Link>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:p-0">
          {NAV.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 font-medium",
                  isActive ? "bg-pen-soft text-pen" : "text-muted hover:bg-wash hover:text-ink"
                )
              }
            >
              <Icon className="size-[18px]" aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="min-w-0 bg-wash px-4 py-8 max-lg:min-h-dvh sm:px-8 lg:py-10">
        {status === "signed-in" ? (
          <div className="mx-auto max-w-6xl"><Outlet /></div>
        ) : status === "unavailable" ? (
          <ErrorNote>The storage service didn't load. Check your connection or ad blocker, then refresh.</ErrorNote>
        ) : (
          <div className="grid place-items-center py-32 text-pen"><Spinner className="size-7" /></div>
        )}
      </main>
    </div>
  );
}
