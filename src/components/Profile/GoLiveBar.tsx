import React, { useState } from 'react';
import { Radio } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { UserProfile } from '../../types';
import { memberStreamUrl } from '../../lib/memberLiveStream';

interface GoLiveBarProps {
  profile: UserProfile;
  canControl: boolean;
  onChange: (patch: Pick<UserProfile, 'liveStreamUrl' | 'liveStreamActive' | 'liveStreamTitle'>) => void;
}

export const GoLiveBar: React.FC<GoLiveBarProps> = ({ profile, canControl, onChange }) => {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(profile.liveStreamUrl || '');
  const [title, setTitle] = useState(profile.liveStreamTitle || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const live = profile.liveStreamActive === true && Boolean(memberStreamUrl(profile.liveStreamUrl || ''));

  const save = async (active: boolean) => {
    const clean = memberStreamUrl(url);
    if (active && !clean) {
      setError('Use a Hudl, YouTube, TikTok, Vimeo, or Instagram link.');
      return;
    }
    if (!profile.uid || !db) return;
    setSaving(true);
    setError('');
    const patch = {
      liveStreamUrl: clean || '',
      liveStreamActive: active && Boolean(clean),
      liveStreamTitle: title.trim()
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
          {live && profile.liveStreamUrl && (
            <a
              href={profile.liveStreamUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-xl bg-[#FF6A00] text-[#1A0C00] text-xs font-semibold"
            >
              Watch
            </a>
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
