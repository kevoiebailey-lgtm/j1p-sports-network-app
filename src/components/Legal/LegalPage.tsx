import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

type LegalKind = 'privacy' | 'terms' | 'cookies';

function kindFromPath(pathname: string): LegalKind {
  if (pathname.includes('cookie')) return 'cookies';
  if (pathname.includes('term')) return 'terms';
  return 'privacy';
}

const COPY: Record<LegalKind, { title: string; lede: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: 'Privacy Policy',
    lede: 'Just1Play stores the account, media, and activity data needed to run the sports network.',
    sections: [
      {
        heading: 'Account',
        body: 'When you sign in, we keep your name, email, role, and profile details in Firebase Authentication and Firestore so coaches, athletes, and members can find the right person.'
      },
      {
        heading: 'Photos and posts',
        body: 'Photos you upload and posts you publish are stored so they can appear on the wall, galleries, and profiles. Video files uploaded directly to storage are limited to admins. Members share film with an external link.'
      },
      {
        heading: 'View counts',
        body: 'A qualified video view is one open player that stays up for at least three seconds. We store one count per person per video each day, plus a running total. A random viewer key stays in this browser for guests who are not signed in.'
      },
      {
        heading: 'Contact',
        body: 'Questions about your information can go to just1playscouts@gmail.com.'
      }
    ]
  },
  terms: {
    title: 'Terms of Use',
    lede: 'Using Just1Play means you will post sports content you have the right to share and you will treat other members fairly.',
    sections: [
      {
        heading: 'The network',
        body: 'Just1Play is a sports media, recruiting, and events platform. Schedules, scores, film, and profiles are provided for the community. Game data on the site is the data Just1Play and its members enter.'
      },
      {
        heading: 'Your content',
        body: 'You keep ownership of what you post. You give Just1Play permission to display it inside the product. Do not upload someone else’s film, photos, or personal information without permission.'
      },
      {
        heading: 'Accounts',
        body: 'Keep your login to yourself. Admins can remove posts or accounts that break these terms, harass someone, or misuse live scoring and payments.'
      },
      {
        heading: 'Payments',
        body: 'Tickets, prints, and bookings that go through Stripe or PayPal follow the price shown at checkout. A completed payment is recorded on your account.'
      }
    ]
  },
  cookies: {
    title: 'Cookie settings',
    lede: 'Just1Play uses a small amount of browser storage to keep you signed in and to stop a video view from counting twice in the same day.',
    sections: [
      {
        heading: 'What is stored',
        body: 'Firebase Authentication keeps your session. A local viewer key (j1p-viewer-key) identifies a guest browser for the daily view limit. Theme and dismissed notices may also be saved on this device.'
      },
      {
        heading: 'What this page can clear',
        body: 'Clearing the viewer key starts a fresh daily view allowance on this browser. It does not delete your account, posts, or purchases. Sign out from the profile menu to end the session.'
      }
    ]
  }
};

export const LegalPage: React.FC = () => {
  const { pathname } = useLocation();
  const kind = kindFromPath(pathname);
  const page = COPY[kind];
  const [cleared, setCleared] = useState(false);

  const clearViewerKey = () => {
    localStorage.removeItem('j1p-viewer-key');
    const prefix = 'j1p-viewed:';
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) toRemove.push(key);
    }
    toRemove.forEach((key) => localStorage.removeItem(key));
    setCleared(true);
  };

  return (
    <article className="j1p-surface rounded-2xl p-5 sm:p-8 max-w-3xl">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#568BDD] font-semibold">Just1Play</p>
      <h1 className="mt-2 text-2xl font-semibold text-white">{page.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[#C5CEDD]">{page.lede}</p>

      <div className="mt-6 space-y-5">
        {page.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-sm font-semibold text-white">{section.heading}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9AA6BD]">{section.body}</p>
          </section>
        ))}
      </div>

      {kind === 'cookies' && (
        <button
          type="button"
          onClick={clearViewerKey}
          className="mt-6 px-4 py-2.5 rounded-xl bg-[#568BDD] text-[#07101C] text-sm font-semibold cursor-pointer"
        >
          Clear viewer key on this device
        </button>
      )}
      {cleared && (
        <p className="mt-3 text-sm text-[#7DFFB3]">Viewer key cleared on this device.</p>
      )}

      <nav className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link to="/privacy" className="text-[#568BDD] hover:text-white">Privacy</Link>
        <Link to="/terms" className="text-[#568BDD] hover:text-white">Terms</Link>
        <Link to="/cookies" className="text-[#568BDD] hover:text-white">Cookies</Link>
      </nav>
    </article>
  );
};

export default LegalPage;
