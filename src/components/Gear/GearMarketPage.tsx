import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { memberStreamUrl } from '../../lib/memberLiveStream';
import {
  GEAR_BOOTH_PRICE,
  GEAR_CATEGORIES,
  GEAR_LISTING_PRICE,
  GearCategory,
  GearListing,
  isCurrent,
  listingIsLive
} from '../../lib/gearMarket';

interface VendorDoc {
  uid: string;
  name: string;
  boothUntil?: string;
  approved: boolean;
  listings: GearListing[];
}

function asListing(value: unknown): GearListing | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<GearListing>;
  const category = GEAR_CATEGORIES.includes(row.category as GearCategory) ? row.category as GearCategory : 'Custom';
  if (!row.id || !row.title) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    category,
    price: Number(row.price) || 0,
    imageUrl: typeof row.imageUrl === 'string' ? row.imageUrl : '',
    videoUrl: typeof row.videoUrl === 'string' ? row.videoUrl : '',
    feePlan: row.feePlan === 'booth' ? 'booth' : 'listing',
    paidUntil: typeof row.paidUntil === 'string' ? row.paidUntil : ''
  };
}

export const GearMarketPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, role, updateUserProfile } = useAuth();
  const isAdmin = role === 'admin' || profile?.role === 'admin' || user?.email === 'kevoiebailey@gmail.com';
  const [vendors, setVendors] = useState<VendorDoc[]>([]);
  const [category, setCategory] = useState<'All' | GearCategory>('All');
  const [title, setTitle] = useState('');
  const [itemCategory, setItemCategory] = useState<GearCategory>('Uniform');
  const [price, setPrice] = useState('');
  const [video, setVideo] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      query(collection(db, 'users'), where('gearVendor', '==', true)),
      (snap) => {
        setVendors(snap.docs.map((docSnap) => {
          const data = docSnap.data();
          const listings = Array.isArray(data.gearListings) ? data.gearListings.map(asListing).filter((row): row is GearListing => row !== null) : [];
          return {
            uid: docSnap.id,
            name: String(data.displayName || data.brandName || 'Vendor'),
            boothUntil: typeof data.gearBoothUntil === 'string' ? data.gearBoothUntil : '',
            approved: data.gearApproved === true,
            listings
          };
        }));
      },
      () => setVendors([])
    );
  }, []);

  const mine = vendors.find((vendor) => vendor.uid === user?.uid);
  const myListings = mine?.listings || (profile?.gearListings || []).map(asListing).filter((row): row is GearListing => row !== null);
  const boothUntil = mine?.boothUntil || profile?.gearBoothUntil || '';

  const cards = useMemo(() => {
    return vendors.flatMap((vendor) => vendor.listings
      .filter(() => vendor.approved)
      .filter((listing) => listingIsLive(vendor.boothUntil, listing))
      .filter((listing) => category === 'All' || listing.category === category)
      .map((listing) => ({ vendor, listing })));
  }, [vendors, category]);

  const pay = (type: 'gear_booth' | 'gear_listing', listingId = '') => {
    const params = new URLSearchParams({
      type,
      amount: (type === 'gear_booth' ? GEAR_BOOTH_PRICE : GEAR_LISTING_PRICE).toFixed(2),
      title: type === 'gear_booth' ? 'Gear booth, 30 days' : 'Gear listing, 30 days',
      successUrl: '/gear',
      cancelUrl: '/gear'
    });
    if (listingId) params.set('listingId', listingId);
    navigate(`/checkout/paypal?${params.toString()}`);
  };

  const addListing = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !db) {
      setMessage('Sign in to list gear.');
      return;
    }
    if (!title.trim()) {
      setMessage('Add a product name.');
      return;
    }
    if (imageFile && !imageFile.type.startsWith('image/')) {
      setMessage('Upload a photo. Video files stay as links.');
      return;
    }
    const videoUrl = video.trim() ? memberStreamUrl(video) : '';
    if (video.trim() && !videoUrl) {
      setMessage('Use a Hudl, YouTube, TikTok, Vimeo, or Instagram link.');
      return;
    }
    setSaving(true);
    setMessage('');
    const id = `gear-${Date.now()}`;
    let imageUrl = '';
    try {
      if (imageFile) {
        const storageRef = ref(storage, `users/${user.uid}/gear/${id}`);
        const task = uploadBytesResumable(storageRef, imageFile, { contentType: imageFile.type });
        imageUrl = await new Promise<string>((resolve, reject) => {
          task.on('state_changed', () => undefined, reject, async () => {
            resolve(await getDownloadURL(task.snapshot.ref));
          });
        });
      }
      const listing: GearListing = {
        id,
        title: title.trim(),
        category: itemCategory,
        price: Math.max(0, Number(price) || 0),
        imageUrl,
        videoUrl: videoUrl || '',
        feePlan: 'listing',
        paidUntil: ''
      };
      const next = [...myListings, listing];
      await updateDoc(doc(db, 'users', user.uid), { gearVendor: true, gearListings: next });
      updateUserProfile({ gearVendor: true, gearListings: next });
      setTitle('');
      setPrice('');
      setVideo('');
      setImageFile(null);
      setMessage('Listing saved. Pay the booth or the listing fee to put it on the floor.');
    } catch (err) {
      console.warn('Gear listing save failed:', err);
      setMessage('The listing could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="j1p-surface rounded-2xl p-4 sm:p-5 space-y-5">
      <header className="space-y-1">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#568BDD] font-semibold">Just1Play</p>
        <h1 className="text-xl font-semibold text-white">Gear</h1>
        <p className="text-sm text-[#9AA6BD] max-w-2xl">
          Uniforms, equipment, sneakers, and custom work. A booth is ${GEAR_BOOTH_PRICE} for 30 days. One listing is ${GEAR_LISTING_PRICE} for 30 days. A shop appears after the fee is paid and an admin approves it. Photos upload here. Videos stay as links.
        </p>
      </header>

      <div className="flex gap-1.5 overflow-x-auto">
        {(['All', ...GEAR_CATEGORIES] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${category === item ? 'bg-[#568BDD] text-[#07101C]' : 'bg-[#101722] text-[#9AA6BD] border border-white/10'}`}
          >
            {item}
          </button>
        ))}
      </div>

      {cards.length === 0 ? (
        <p className="text-sm text-[#9AA6BD]">No paid gear listings are on the floor right now.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {cards.map(({ vendor, listing }) => {
            const clip = memberStreamUrl(listing.videoUrl);
            return (
              <article key={`${vendor.uid}-${listing.id}`} className="rounded-xl bg-[#101722] border border-white/10 overflow-hidden">
                {listing.imageUrl && <img src={listing.imageUrl} alt="" className="w-full h-36 object-cover" />}
                <div className="p-3 space-y-1">
                  <div className="text-[10px] uppercase tracking-wide text-[#568BDD] font-semibold">{listing.category}</div>
                  <div className="text-sm font-medium text-white">{listing.title}</div>
                  <div className="text-[11px] text-[#9AA6BD]">{vendor.name} · ${listing.price.toFixed(2)}</div>
                  {clip && (
                    <a href={clip} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-[#FF6A00]">Watch</a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <form onSubmit={addListing} className="rounded-xl bg-[#101722] border border-white/10 p-3 space-y-2">
        <h2 className="text-sm font-semibold text-white">List gear</h2>
        {isCurrent(boothUntil) ? (
          <p className="text-xs text-[#7DFFB3]">Booth is paid through {new Date(boothUntil).toLocaleDateString()}.</p>
        ) : (
          <button type="button" onClick={() => pay('gear_booth')} className="px-3 py-2 rounded-xl bg-[#568BDD] text-[#07101C] text-xs font-semibold cursor-pointer">
            Pay booth ${GEAR_BOOTH_PRICE}
          </button>
        )}
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Product name" className="w-full px-3 py-2 rounded-xl bg-[#07090E] border border-white/10 text-sm text-white" />
        <div className="grid grid-cols-2 gap-2">
          <select value={itemCategory} onChange={(event) => setItemCategory(event.target.value as GearCategory)} className="px-3 py-2 rounded-xl bg-[#07090E] border border-white/10 text-sm text-white">
            {GEAR_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
          </select>
          <input type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price shoppers see" className="px-3 py-2 rounded-xl bg-[#07090E] border border-white/10 text-sm text-white" />
        </div>
        <input type="url" value={video} onChange={(event) => setVideo(event.target.value)} placeholder="Optional Hudl, YouTube, TikTok, Vimeo, or Instagram link" className="w-full px-3 py-2 rounded-xl bg-[#07090E] border border-white/10 text-sm text-white" />
        <input
          type="file"
          accept="image/*"
          onChange={(event) => setImageFile(event.target.files?.[0] || null)}
          className="text-xs text-[#9AA6BD]"
        />
        {message && <p className="text-xs text-[#9AA6BD]">{message}</p>}
        <button type="submit" disabled={saving} className="px-3 py-2 rounded-xl bg-[#101722] border border-white/10 text-xs font-semibold text-white cursor-pointer">
          {saving ? 'Saving…' : 'Save listing'}
        </button>
      </form>

      {isAdmin && vendors.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-white">Shops</h2>
          {vendors.map((vendor) => (
            <div key={vendor.uid} className="flex items-center justify-between gap-3 rounded-xl bg-[#101722] border border-white/10 px-3 py-2">
              <div>
                <div className="text-sm text-white">{vendor.name}</div>
                <div className="text-[11px] text-[#9AA6BD]">{vendor.approved ? 'Approved' : 'Waiting'} · {vendor.listings.length} listings</div>
              </div>
              <button
                type="button"
                onClick={() => db && updateDoc(doc(db, 'users', vendor.uid), { gearApproved: !vendor.approved })}
                className="px-3 py-2 rounded-xl bg-[#568BDD] text-[#07101C] text-xs font-semibold cursor-pointer"
              >
                {vendor.approved ? 'Hide shop' : 'Approve shop'}
              </button>
            </div>
          ))}
        </div>
      )}

      {user && myListings.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-white">Your listings</h2>
          {myListings.map((listing) => {
            const live = listingIsLive(boothUntil, listing);
            return (
              <div key={listing.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#101722] border border-white/10 px-3 py-2">
                <div>
                  <div className="text-sm text-white">{listing.title}</div>
                  <div className="text-[11px] text-[#9AA6BD]">{live ? 'On the floor' : 'Waiting on payment'}</div>
                </div>
                {!live && (
                  <button type="button" onClick={() => pay('gear_listing', listing.id)} className="px-3 py-2 rounded-xl bg-[#FF6A00] text-[#1A0C00] text-xs font-semibold cursor-pointer">
                    Pay ${GEAR_LISTING_PRICE}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default GearMarketPage;
