import { ProfileMenu } from "./ProfileMenu";

export function Header() {
  return (
    <div className="mb-12 flex items-center justify-between">
      {/* Logo */}
      <a href="/" className="flex items-center gap-3 group">
        <div className="w-7 h-7 bg-emerald-400 rounded"></div>
        <span className="-ml-8 mt-0.5 text-2xl font-semibold text-white font-gloria tracking-tighter">
          B    acktester
        </span>
      </a>

      {/* Profile Menu */}
      <ProfileMenu />
    </div>
  );
}
