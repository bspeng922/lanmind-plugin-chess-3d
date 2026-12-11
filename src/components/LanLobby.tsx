import { useEffect, useState } from 'react';
import { lanErrorMessage, type LanMatch, type LanPeer, type LanSessionApi } from '../chess/lanChess';

interface LanLobbyProps {
  api?: LanSessionApi;
  match: LanMatch | null;
  pending: boolean;
  error: string;
  onInvite: (id: string) => void;
  onCancel: () => void;
}

export function LanLobby({ api, match, pending, error, onInvite, onCancel }: LanLobbyProps) {
  const [peers, setPeers] = useState<LanPeer[] | null>(null);
  const [peerError, setPeerError] = useState('');
  const waiting = match?.position.phase === 'waiting';

  useEffect(() => {
    if (!api || waiting) return;
    let active = true;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const nodes = await api.peers();
        if (!active) return;
        setPeers(nodes.sort((a, b) => a.name.localeCompare(b.name)));
        setPeerError('');
      } catch (cause) {
        if (active) setPeerError(lanErrorMessage(cause));
      } finally {
        if (active) timer = window.setTimeout(() => void poll(), 3000);
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [api, waiting]);

  const phase = match?.position.phase;
  const message = error || peerError
    || (match && phase === 'declined' ? (match.incoming ? '已拒绝对战邀请。' : `${match.opponent} 拒绝了对战邀请。`) : '')
    || (phase === 'expired' ? '对战邀请已过期。' : '');

  return (
    <div data-glass-surface="panel" className="space-y-2 rounded-lg border border-white/12 bg-[#12151f] p-2.5 text-sm">
      {!api ? (
        <p className="text-stone-300">在支持局域网对战的 LanMind 桌面版中打开此插件。</p>
      ) : waiting ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-stone-200" role="status">
            {match.incoming ? `${match.opponent} 邀请你对战，请在桌面通知中回应。` : `等待 ${match.opponent} 接受邀请`}
          </p>
          {!match.incoming && (
            <button type="button" onClick={onCancel} disabled={pending} className="shrink-0 rounded-md bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/15 disabled:opacity-45">
              取消邀请
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs text-stone-400">在线棋友</p>
          {peers?.length ? (
            <ul className="max-h-28 space-y-1 overflow-y-auto chess-scroll">
              {peers.map(peer => (
                <li key={peer.id} className="flex items-center justify-between gap-2 rounded-md bg-white/5 px-2 py-1">
                  <span className="truncate">{peer.name || '局域网用户'}</span>
                  <button type="button" aria-label={`邀请 ${peer.name}`} disabled={pending} onClick={() => onInvite(peer.id)}
                    className="shrink-0 rounded-md bg-amber-400 px-2.5 py-1 text-xs font-semibold text-stone-950 hover:bg-amber-300 disabled:opacity-45">
                    邀请
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-stone-300" role="status">
              {peers ? '暂无安装并启用弈境的在线棋友。' : '正在查找在线棋友…'}
            </p>
          )}
        </>
      )}
      {message && <p className="text-xs text-amber-200" role="status">{message}</p>}
    </div>
  );
}
