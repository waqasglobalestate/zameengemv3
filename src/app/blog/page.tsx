"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, usePathname } from "next/navigation";
import { useAppState } from "@/context/AppStateContext";
import { BlogPost } from "@/data/initialBlogs";
import { sanitizeBlogContent } from "@/components/Dashboard/BlogRichTextEditor";
import { 
  Search, 
  Calendar, 
  Clock, 
  ChevronRight, 
  ArrowLeft, 
  User, 
  ShieldAlert, 
  Tag, 
  Share2 
} from "lucide-react";

const DEFAULT_BLOG_IMAGE = "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80";

function BlogArticleDetail({ post }: { post: BlogPost }) {
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 animate-in fade-in duration-300">
      
      {/* 1. Header Back link */}
      <div>
        <Link 
          href="/blog" 
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-muted-text hover:text-foreground mb-4 transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>← Back to All Blogs</span>
        </Link>

        {/* Category tag */}
        <div>
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/10 px-2.5 py-1 rounded-full mb-3">
            {post.category}
          </span>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-4xl font-black text-foreground tracking-tight leading-tight">
          {post.title}
        </h1>

        {/* Meta Row */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-muted-text uppercase tracking-wider mt-4 pb-6 border-b border-border-base">
          <span className="flex items-center space-x-1.5">
            <Calendar className="w-4 h-4 text-gold" />
            <span>{post.publishedAt}</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <Clock className="w-4 h-4 text-gold" />
            <span>{post.readTime}</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <User className="w-4 h-4 text-gold" />
            <span>By {post.author}</span>
          </span>
        </div>
      </div>

      {/* 2. Featured Image */}
      <div className="relative aspect-video w-full rounded-2xl overflow-hidden shadow-lg border border-border-base bg-muted-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img 
          src={post.image || DEFAULT_BLOG_IMAGE} 
          alt={post.title} 
          className="w-full h-full object-cover"
        />
      </div>

      {/* 3. Main Body Content */}
      <div className="prose prose-slate dark:prose-invert max-w-none text-xs sm:text-sm text-foreground/90 leading-relaxed space-y-6">
        <div 
          className="space-y-4"
          dangerouslySetInnerHTML={{ __html: sanitizeBlogContent(post.content) }} 
        />
      </div>

      {/* 4. Footer Tags & Share */}
      <div className="pt-6 border-t border-border-base flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-wrap gap-1.5 items-center">
          <Tag className="w-4 h-4 text-gold shrink-0" />
          {post.tags.map((tag) => (
            <span 
              key={tag} 
              className="text-[10px] font-semibold bg-muted-bg border border-border-base rounded-lg px-2.5 py-1 text-muted-text"
            >
              #{tag}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined") {
              navigator.clipboard.writeText(window.location.href);
              alert("Share link copied to clipboard!");
            }
          }}
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-muted-text hover:text-gold transition-colors"
        >
          <Share2 className="w-4 h-4" />
          <span>Copy Share Link</span>
        </button>
      </div>

      {/* 5. Author Bio Widget */}
      <div className="p-6 bg-muted-bg border border-border-base rounded-2xl flex items-start space-x-4">
        <div className="w-12 h-12 rounded-full bg-gold/10 text-gold flex items-center justify-center font-bold text-lg shrink-0">
          {post.author.charAt(0)}
        </div>
        <div>
          <h4 className="font-extrabold text-sm text-foreground">{post.author}</h4>
          <p className="text-[10px] text-muted-text uppercase tracking-wider mt-0.5">Author & Market Analyst</p>
          <p className="text-xs text-muted-text mt-2 leading-relaxed">
            Waqas Ahmad and the Zameen Gem research division contribute comprehensive property analytics, layout status audits, and investment growth briefings.
          </p>
        </div>
      </div>

      {/* 6. Bottom Navigation */}
      <div className="pt-4">
        <Link 
          href="/blog" 
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-muted-bg border border-border-base text-xs font-bold text-foreground hover:bg-muted-bg/80 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>← Back to All Blogs</span>
        </Link>
      </div>

    </article>
  );
}

function BlogPageContent() {
  const { blogs, isLoaded } = useAppState();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  // Determine requested slug via query param ?slug=... OR URL path /blog/<slug>
  const querySlug = searchParams?.get("slug") || "";
  let pathSlug = "";
  if (pathname && pathname.startsWith("/blog/")) {
    const raw = pathname.replace(/^\/blog\/?/, "").replace(/\.html$/, "");
    if (raw && raw !== "index") {
      pathSlug = decodeURIComponent(raw);
    }
  }

  const activeSlug = querySlug || pathSlug;

  // Render Single Blog Article View when slug is requested
  if (activeSlug) {
    if (!isLoaded) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-20 text-center font-bold text-muted-text">
          Loading article details...
        </div>
      );
    }

    const post = blogs.find((b) => b.slug === activeSlug);

    if (!post) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-red-500 mx-auto" />
          <h3 className="text-xl font-bold text-foreground">Article Not Found</h3>
          <p className="text-xs text-muted-text">
            The blog article with slug &ldquo;{activeSlug}&rdquo; does not exist or has been archived.
          </p>
          <Link
            href="/blog"
            className="inline-block px-4 py-2 bg-royal text-white font-bold text-xs rounded-lg hover:bg-slate-800 transition-colors"
          >
            ← Back to All Blogs
          </Link>
        </div>
      );
    }

    return <BlogArticleDetail post={post} />;
  }

  const categories = [
    "All",
    "DHA Bahawalpur Updates",
    "Investment Guides",
    "Property News",
    "Real Estate Tips",
    "Market Analysis"
  ];

  // Filter blogs based on search query and category selection
  const filteredBlogs = blogs.filter((post) => {
    const matchesSearch = 
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      
    const matchesCategory = selectedCategory === "All" || post.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      
      {/* 1. Page Title */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-gold bg-gold/10 px-3 py-1 rounded-full">
          Knowledge Base
        </span>
        <h1 className="text-4xl font-extrabold text-foreground tracking-tight">
          Zameen Gem Blogs
        </h1>
        <p className="text-xs sm:text-sm text-muted-text">
          Stay informed with the latest updates on DHA Bahawalpur construction progress, property investment guides, and real estate market trends in Pakistan.
        </p>
      </div>

      {/* 2. Search & Category Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-border-base bg-background/50 glass">
        
        {/* Search */}
        <div className="relative flex-grow max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-text" />
          <input
            type="text"
            placeholder="Search articles, keywords, tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs rounded-lg border border-border-base pl-9 pr-3 py-2 bg-muted-bg text-foreground outline-none focus:ring-1 focus:ring-royal"
          />
        </div>

        {/* Category filters */}
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedCategory === cat
                  ? "bg-royal text-white dark:bg-white dark:text-royal"
                  : "bg-muted-bg text-muted-text hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

      </div>

      {/* 3. Blog Grid display */}
      {filteredBlogs.length === 0 ? (
        <div className="text-center py-20 border border-border-base rounded-2xl bg-muted-bg/50">
          <Search className="w-10 h-10 text-muted-text mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground">No Articles Found</h3>
          <p className="text-xs text-muted-text mt-1">Try searching for other keywords or select another category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredBlogs.map((post) => (
            <article 
              key={post.slug}
              className="flex flex-col border border-border-base bg-background/50 hover:bg-background rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 glass group"
            >
              {/* Image banner with clickable link */}
              <Link 
                href={`/blog?slug=${encodeURIComponent(post.slug)}`}
                className="block relative aspect-video w-full overflow-hidden bg-muted-bg cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={post.image || DEFAULT_BLOG_IMAGE} 
                  alt={post.title} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded bg-royal text-white">
                    {post.category}
                  </span>
                </div>
              </Link>

              {/* Body */}
              <div className="flex-grow p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  {/* Meta */}
                  <div className="flex items-center space-x-3 text-[10px] font-bold text-muted-text uppercase tracking-wider">
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3 h-3 text-gold" />
                      <span>{post.publishedAt}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-gold" />
                      <span>{post.readTime}</span>
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-foreground leading-snug line-clamp-2 hover:text-gold transition-colors">
                    <Link href={`/blog?slug=${encodeURIComponent(post.slug)}`}>
                      {post.title}
                    </Link>
                  </h3>
                  
                  <p className="text-xs text-muted-text leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-border-base flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-gold/10 text-gold flex items-center justify-center text-[10px] font-bold">
                      {post.author.charAt(0)}
                    </div>
                    <span className="text-[10px] font-bold text-foreground">{post.author}</span>
                  </div>

                  <Link 
                    href={`/blog?slug=${encodeURIComponent(post.slug)}`}
                    className="inline-flex items-center space-x-0.5 text-xs font-bold text-gold hover:translate-x-0.5 transition-transform"
                  >
                    <span>Read More &gt;</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  );
}

export default function BlogLandingPage() {
  return (
    <Suspense 
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-center font-bold text-muted-text">
          Loading blog directory...
        </div>
      }
    >
      <BlogPageContent />
    </Suspense>
  );
}
