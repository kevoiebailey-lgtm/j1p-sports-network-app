import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radio } from 'lucide-react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { UserProfile } from '../../types';
import { memberStreamUrl } from '../../lib/memberLiveStream';
import { STREAM_PLATFORM_FEE_PERCENT } from '../../lib/gearMarket';

interface GoLiveBarProps {
  profile: UserProfile;
  canControl: boolean;
  onChange: (patch: Pick<UserProfile, 'liveStreamUrl' | 'liveStreamActive' | 'liveStreamTitle' | 'liveStreamPrice'>) => void;
}

export const GoLiveBar: React.FC<GoLiveBarProps> = ({ profile, canControl, onChange }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(profile.liveStreamUrl || '');
  const [title, setTitle] = useState(profile.liveStreamTitle || '');
  const [price, setPrice] = useState(profile.liveStreamPrice ? String(profile.liveStreamPrice) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [hasTicket, setHasTicket] = useState(false);
  const live = profile.liveStreamActive === true && Boolean(memberStreamUrl(profile.liveStreamUrl || ''));
  const ticketPrice = Number(profile.liveStreamPrice) > 0 ? Number(profile.liveStreamPrice) : 0;
  const unlocked = canControl || ticketPrice <= 0 || hasTicket;

  useEffect(() => {
    if (!live || !user || !db || !profile.uid || canControl || ticketPrice <= 0) {
      setHasTicket(false);
      return;
    }
    let mounted = true;
    getDoc(doc(db, 'purchases', `${user.uid}_${profile.uid}`)).then((snap) => {
      if (!mounted) return;
      const data = snap.data();
      setHasTicket(data?.type === 'stream_ticket' && data?.status === 'COMPLETED');
    }).catch(() => {
      if (mounted) setHasTicket(false);
    });
    return () => {
      mounted = false;
    };
  }, [live, user, profile.uid, canControl, ticketPrice]);

  const save = async (active: boolean) => {
    const clean = memberStreamUrl(url);
    if (active && !clean) {
      setError('Use a Hudl, YouTube, TikTok, Vimeo, or Instagram link.');
      return;
    }
    const parsedPrice = price.trim() === '' ? 0 : Number(price);
    if (active && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setError('Enter a ticket price, or leave it blank for a free stream.');
      return;
    }
    if (!profile.uid || !db) return;
    setSaving(true);
    setError('');
    const patch = {
      liveStreamUrl: clean || '',
      liveStreamActive: active && Boolean(clean),
      liveStreamTitle: title.trim(),
      liveStreamPrice: Math.round((Number.isFinite(parsedPrice) ? parsedPrice : 0) * 100) / 100
    };
    try {
      await updateDoc(doc(db, 'users', profile.uid), patch);
      onChange(patch);
      setOpen(false);
    } catch (err) {
      console.warn('Go Live save failed:', err);
      setError('The live link could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (!canControl && !live) return null;

  return (
    <section className="j1p-surface rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#FF6A00] font-semibold">{live ? 'Live' : 'Stream'}</p>
          <h2 className="text-base font-semibold text-white">{profile.liveStreamTitle || (live ? 'On air' : 'Go Live')}</h2>
        </div>
        <div className="flex items-center gap-2">
          {live && unlocked && profile.liveStreamUrl && (
            <a
              href={profile.liveStreamUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-xl bg-[#FF6A00] text-[#1A0C00] text-xs font-semibold"
            >
              Watch
            </a>
          )}
          {live && !unlocked && (
            <button
              type="button"
              onClick={() => {
                const params = new URLSearchParams({
                  type: 'stream_ticket',
                  amount: ticketPrice.toFixed(2),
                  creatorId: profile.uid,
                  creatorName: profile.displayName || 'Member',
                  title: profile.liveStreamTitle || 'Live stream',
                  platformFeePercent: String(STREAM_PLATFORM_FEE_PERCENT),
                  successUrl: `/profile/${profile.uid}`
                });
                navigate(`/checkout/paypal?${params.toString()}`);
              }}
              className="px-3 py-2 rounded-xl bg-[#FF6A00] text-[#1A0C00] text-xs font-semibold cursor-pointer"
            >
              Ticket ${ticketPrice.toFixed(2)}
            </button>
          )}
          {canControl && (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#568BDD] text-[#07101C] text-xs font-semibold cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              Go Live
            </button>
          )}
        </div>
      </div>

      {open && canControl && (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            save(true);
          }}
        >
          <p className="text-xs text-[#9AA6BD]">Paste a Hudl, YouTube, TikTok, Vimeo, or Instagram link. Video files stay off this profile.</p>
          <input
            type="url"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://www.youtube.com/watch?v="
            className="w-full px-3 py-2 rounded-xl bg-[#101722] border border-white/10 text-sm text-white"
          />
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Stream title"
            className="w-full px-3 py-2 rounded-xl bg-[#101722] border border-white/10 text-sm text-white"
          />
          <label className="block text-xs text-[#9AA6BD]">
            Ticket price in USD. Leave blank for a free stream. Just1Play keeps {STREAM_PLATFORM_FEE_PERCENT}%.
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="0.00"
              className="mt-1 w-full px-3 py-2 rounded-xl bg-[#101722] border border-white/10 text-sm text-white"
            />
          </label>
          {error && <p className="text-xs text-[#FF6A00]">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="px-3 py-2 rounded-xl bg-[#568BDD] text-[#07101C] text-xs font-semibold cursor-pointer disabled:opacity-60">
              {saving ? 'Saving…' : 'Start'}
            </button>
            {live && (
              <button type="button" disabled={saving} onClick={() => save(false)} className="px-3 py-2 rounded-xl bg-[#101722] border border-white/10 text-xs text-white cursor-pointer">
                End
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
};

export default GoLiveBar;
