// ── 顶栏:品牌 + 收藏入口 + 用户菜单 ─────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Bookmark, Coins, LogOut, Settings2 } from 'lucide-react';
import { api } from '../lib/api';
import type { User } from '../lib/types';

interface Props {
  user: User;
  favCount: number;
  onFavorites: () => void;
  onProfile: () => void;
}

export default function Header({ user, favCount, onFavorites, onProfile }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 md:px-8">
        <div className="flex items-baseline gap-2.5">
          <span className="text-lg font-bold tracking-tight">OOTD</span>
          <span className="text-[13px] font-medium text-ink/70">气温穿搭镜</span>
          <span className="kicker hidden sm:inline">WeatherFit</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onFavorites}
            className="relative flex h-10 items-center gap-2 rounded-full border border-ink/12 bg-white px-4 text-[13px] font-medium transition-all hover:border-orange"
          >
            <Bookmark size={15} />
            <span className="hidden sm:inline">我的衣橱</span>
            {favCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-orange px-1 text-[10px] font-bold text-white">
                {favCount}
              </span>
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-ink/12 bg-white transition-all hover:border-orange"
              aria-label="用户菜单"
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.username} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="text-sm font-bold text-orange-deep">
                  {user.username.slice(0, 1).toUpperCase()}
                </span>
              )}
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="card absolute right-0 z-20 mt-2 w-52 overflow-hidden !rounded-2xl py-1.5">
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-semibold">{user.username}</p>
                    <p className="truncate text-[11px] text-ink/45">{user.email || '已通过 OAuth 登录'}</p>
                    {typeof user.credits === 'number' && (
                      <div className="mt-2 flex items-center justify-between rounded-lg bg-orange/8 px-2.5 py-1.5 text-[12px]">
                        <span className="flex items-center gap-1.5 text-ink/65">
                          <Coins size={13} className="text-orange" /> 积分余额
                        </span>
                        <span className="font-semibold text-orange-deep">{user.credits.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onProfile();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] transition-colors hover:bg-page"
                  >
                    <Settings2 size={15} className="text-ink/50" /> 身形与风格设置
                  </button>
                  <button
                    onClick={api.logout}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-red-700/80 transition-colors hover:bg-page"
                  >
                    <LogOut size={15} /> 退出登录
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
