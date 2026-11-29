import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_NETWORK_LINKS, NetworkLink, cleanNetworkLinks } from '../../lib/networkLinks';

export const NetworkLinks: React.FC = () => {
  const { user, profile, role } = useAuth();
  const isAdmin = role === 'admin' || profile?.role === 'admin' || user?.email === 'kevoiebailey@gmail.com';
  const [links, setLinks] = useState<NetworkLink[]>(DEFAULT_NETWORK_LINKS);
  const [draft, setDraft] = useState<NetworkLink[]>(DEFAULT_NETWORK_LINKS);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, 'site_announcements', 'network-links'), (snap) => {
      if (!snap.exists()) {
        setLinks(DEFAULT_NETWORK_LINKS);
        return;
      }
      const saved = cleanNetworkLinks(snap.data()?.links);
      setLinks(saved);
      setDraft(saved.length > 0 ? saved : [{ label: '', url: 'https://' }]);
    }, () => setLinks(DEFAULT_NETWORK_LINKS));
  }, []);

  const save = async () => {
    if (!db) return;
    const cleaned = cleanNetworkLinks(draft);
    try {
      await setDoc(doc(db, 'site_announcements', 'network-links'), { links: cleaned }, { merge: true });
      setEditing(false);
      setNote('');
    } catch (error) {
      console.warn('Network links save failed:', error);
      setNote('Those links could not be saved.');
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-black uppercase tracking-wider text-[#568BDD] font-mono">NETWORK</h4>
      <ul className="space-y-2.5 font-medium text-slate-300">
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="hover:text-[#568BDD] transition-colors inline-flex items-center gap-1.5">
              {link.label} <ExternalLink className="w-3 h-3" />
            </a>
          </li>
        ))}
      </ul>
      {isAdmin && !editing && (
        <button type="button" onClick={() => { setDraft(links); setEditing(true); }} className="text-[11px] font-semibold text-[#568BDD] cursor-pointer">
          Edit links
        </button>
      )}
      {isAdmin && editing && (
        <div className="space-y-2">
          {draft.map((link, index) => (
            <div key={index} className="grid grid-cols-1 gap-1">
              <input value={link.label} onChange={(event) => setDraft(draft.map((row, i) => i === index ? { ...row, label: event.target.value } : row))} placeholder="Name" className="px-2 py-1 rounded-lg bg-[#101722] border border-white/10 text-xs text-white" />
              <input value={link.url} onChange={(event) => setDraft(draft.map((row, i) => i === index ? { ...row, url: event.target.value } : row))} placeholder="https://" className="px-2 py-1 rounded-lg bg-[#101722] border border-white/10 text-xs text-white" />
            </div>
          ))}
          {draft.length < 8 && (
            <button type="button" onClick={() => setDraft([...draft, { label: '', url: 'https://' }])} className="text-[11px] text-[#9AA6BD] cursor-pointer">Add link</button>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={save} className="px-2 py-1 rounded-lg bg-[#568BDD] text-[#07101C] text-[11px] font-semibold cursor-pointer">Save</button>
            <button type="button" onClick={() => setEditing(false)} className="px-2 py-1 rounded-lg text-[11px] text-[#9AA6BD] cursor-pointer">Cancel</button>
          </div>
          {note && <p className="text-[11px] text-[#FF6A00]">{note}</p>}
        </div>
      )}
    </div>
  );
};

export default NetworkLinks;
