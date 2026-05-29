import {
  Link,
  Route,
  Router,
  Routes,
  SignInWithGoogle,
  signOut,
  useAuth,
} from "lakebed/client";
import { Dashboard } from "./pages/Dashboard";
import { WheelPage } from "./pages/WheelPage";
import { NotFound } from "./pages/NotFound";
import { HavenLogo } from "./components/HavenLogo";

function AuthBar() {
  const auth = useAuth();
  if (auth.isLoading) {
    return <span className="text-sm text-neutral-500">…</span>;
  }
  if (auth.isGuest) {
    return <SignInWithGoogle className="text-sm border border-neutral-300 rounded px-3 py-1.5" />;
  }
  return (
    <button
      type="button"
      onClick={() => signOut()}
      className="inline-flex items-center gap-2 text-sm border border-neutral-300 rounded px-3 py-1.5"
    >
      {auth.picture ? (
        <img alt="" src={auth.picture} referrerPolicy="no-referrer" className="h-6 w-6 rounded-full" />
      ) : null}
      Sign out {auth.displayName}
    </button>
  );
}

export function App() {
  return (
    <Router>
      <div className="min-h-screen bg-white text-neutral-900 flex flex-col">
        <header className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <HavenLogo />
            Spin the Wheel
          </Link>
          <AuthBar />
        </header>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/wheel/:slug" element={<WheelPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  );
}
