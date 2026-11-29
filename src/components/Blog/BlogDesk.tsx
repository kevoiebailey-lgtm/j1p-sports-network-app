import React from 'react';
import { BlogPost } from './BlogTypes';
import { PartnerSlot } from '../Ads/PartnerSlot';

interface BlogDeskProps {
  articles: BlogPost[];
  featuredId?: string;
  onOpen: (post: BlogPost) => void;
}

function byRecency(a: BlogPost, b: BlogPost): number {
  return new Date(b.createdAt || b.publishDate || 0).getTime() - new Date(a.createdAt || a.publishDate || 0).getTime();
}

function Card({ post, onOpen, kicker }: { post: BlogPost; onOpen: (post: BlogPost) => void; kicker?: string }) {
  return (
    <button type="button" onClick={() => onOpen(post)} className="text-left rounded-xl bg-[#101722] border border-white/10 p-3 hover:border-[#568BDD]/50 cursor-pointer">
      <div className="text-[10px] uppercase tracking-wide text-[#568BDD] font-semibold">{kicker || post.category}</div>
      <div className="mt-1 text-sm font-medium text-white line-clamp-2">{post.title}</div>
      <div className="mt-1 text-[11px] text-[#9AA6BD] line-clamp-2">{post.summary || post.authorName}</div>
    </button>
  );
}

function Rail({ title, posts, onOpen }: { title: string; posts: BlogPost[]; onOpen: (post: BlogPost) => void }) {
  if (posts.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {posts.slice(0, 3).map((post) => (
          <Card key={post.id} post={post} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

export const BlogDesk: React.FC<BlogDeskProps> = ({ articles, featuredId, onOpen }) => {
  const breaking = articles.filter((post) => post.isBreaking).sort(byRecency);
  const trending = [...articles]
    .filter((post) => post.id !== featuredId)
    .sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0) || byRecency(a, b))
    .slice(0, 4);
  const recruiting = articles.filter((post) => post.category === 'Recruiting Guide');
  const recaps = articles.filter((post) => post.category === 'Tournament Highlights');
  const spotlights = articles.filter((post) => post.category === 'Athlete Spotlight');

  if (breaking.length + trending.length + recruiting.length + recaps.length + spotlights.length === 0) {
    return <PartnerSlot position="blog-desk" />;
  }

  return (
    <div className="j1p-surface rounded-2xl p-4 sm:p-5 space-y-5">
      <div>
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#568BDD] font-semibold">Desk</p>
        <h2 className="text-lg font-semibold text-white">Sports media</h2>
      </div>
      {breaking.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[#FF6A00]">Breaking</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {breaking.slice(0, 2).map((post) => (
              <Card key={post.id} post={post} onOpen={onOpen} kicker="Breaking" />
            ))}
          </div>
        </section>
      )}
      <PartnerSlot position="blog-desk" />
      <Rail title="Trending" posts={trending} onOpen={onOpen} />
      <Rail title="Recruiting" posts={recruiting} onOpen={onOpen} />
      <Rail title="Game recaps" posts={recaps} onOpen={onOpen} />
      <Rail title="Athlete spotlights" posts={spotlights} onOpen={onOpen} />
    </div>
  );
};

export default BlogDesk;
