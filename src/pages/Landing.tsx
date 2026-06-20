import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  Palette,
  FileText,
  LayoutGrid,
  BookOpen,
  Zap,
  ChevronDown,
  CheckCircle2,
  Star,
  Globe,
  Users,
  TrendingUp,
  Shield,
  MessageSquare,
  Play,
  X,
  Menu,
} from 'lucide-react';

/* ─────────────────────────── helpers ─────────────────────────── */
function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

/* ─────────────────────── sub-components ─────────────────────── */

function Navbar({ onCTA }: { onCTA: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', fn);
    return () => window.removeEventListener('scroll', fn);
  }, []);

  const links = ['Features', 'Workflow', 'Pricing', 'Testimonials'];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/90 dark:bg-black/90 backdrop-blur-xl border-b border-black/5 dark:border-white/5 shadow-sm'
          : 'bg-transparent'
      }`}
    >
      <nav className="max-w-7xl mx-auto flex items-center justify-between px-5 sm:px-8 h-16">
        {/* Logo */}
        <a href="#hero" className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded-full bg-black dark:bg-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
            <Sparkles className="w-4 h-4 text-white dark:text-black" />
          </div>
          <span className="font-black text-lg tracking-tighter text-black dark:text-white">
            Brands<span className="opacity-50">agent</span>
          </span>
        </a>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-7">
          {links.map((l) => (
            <li key={l}>
              <a
                href={`#${l.toLowerCase()}`}
                className="text-sm font-medium text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white transition-colors"
              >
                {l}
              </a>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <div className="hidden md:flex items-center gap-3">
          <button
            onClick={onCTA}
            className="text-sm font-medium text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white transition-colors"
          >
            Sign in
          </button>
          <button
            onClick={onCTA}
            id="nav-get-started"
            className="px-5 py-2 bg-black dark:bg-white text-white dark:text-black text-sm font-bold rounded-full hover:opacity-80 transition-opacity"
          >
            Get started free
          </button>
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-white dark:bg-zinc-950 border-b border-black/5 dark:border-white/5 px-5 pb-5 pt-2 space-y-3 animate-fade-in-up">
          {links.map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase()}`}
              className="block text-sm font-medium py-1.5 text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              {l}
            </a>
          ))}
          <button
            onClick={() => { setMenuOpen(false); onCTA(); }}
            className="w-full mt-2 py-3 bg-black dark:bg-white text-white dark:text-black font-bold text-sm rounded-xl"
          >
            Get started free →
          </button>
        </div>
      )}
    </header>
  );
}

function HeroSection({ onCTA }: { onCTA: () => void }) {
  const { ref, visible } = useInView(0.05);

  return (
    <section
      id="hero"
      ref={ref}
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-white dark:bg-zinc-950 pt-20 pb-16"
    >
      {/* Animated mesh gradient background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[700px] h-[700px] rounded-full bg-violet-400/10 dark:bg-violet-600/10 blur-3xl animate-pulse" style={{ animationDuration: '6s' }} />
        <div className="absolute -bottom-40 -left-40 w-[700px] h-[700px] rounded-full bg-indigo-400/10 dark:bg-indigo-600/10 blur-3xl animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-pink-400/5 dark:bg-pink-600/5 blur-3xl animate-pulse" style={{ animationDuration: '10s' }} />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.07]"
          style={{
            backgroundImage: `linear-gradient(to right, #000 1px, transparent 1px), linear-gradient(to bottom, #000 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      <div className={`relative z-10 text-center max-w-5xl mx-auto px-5 sm:px-8 transition-all duration-1000 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-8 bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 rounded-full text-xs font-semibold tracking-widest uppercase text-black/60 dark:text-white/60 backdrop-blur-sm">
          <Sparkles className="w-3 h-3 text-violet-500" />
          AI-Powered Brand Intelligence
        </div>

        {/* Headline */}
        <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.9] text-black dark:text-white mb-6">
          Build brands that<br />
          <span className="relative inline-block">
            <span className="relative z-10 bg-gradient-to-r from-violet-600 via-indigo-500 to-pink-500 bg-clip-text text-transparent">
              actually resonate
            </span>
            <span className="absolute bottom-1 left-0 right-0 h-3 bg-gradient-to-r from-violet-600/20 via-indigo-500/20 to-pink-500/20 blur-sm rounded" />
          </span>
        </h1>

        {/* Sub */}
        <p className="mt-6 text-lg sm:text-xl md:text-2xl text-black/50 dark:text-white/50 font-medium max-w-3xl mx-auto leading-relaxed">
          Brandsagent turns brand strategy into a living system — generate strategy docs, 
          design identities, build UI concepts, and produce brand guides. All AI-powered. 
          All in sync.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10">
          <button
            id="hero-get-started"
            onClick={onCTA}
            className="group flex items-center gap-2 px-8 py-4 bg-black dark:bg-white text-white dark:text-black font-bold text-base rounded-2xl hover:scale-105 active:scale-100 transition-all duration-200 shadow-2xl shadow-black/20"
          >
            Start building for free
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
          <button
            className="flex items-center gap-2 px-8 py-4 bg-transparent border border-black/15 dark:border-white/15 text-black dark:text-white font-semibold text-base rounded-2xl hover:bg-black/5 dark:hover:bg-white/5 transition-all duration-200"
            onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <Play className="w-4 h-4 fill-current" />
            See how it works
          </button>
        </div>

        {/* Social proof */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-black/40 dark:text-white/40">
          <div className="flex items-center gap-1.5">
            <div className="flex">
              {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
            </div>
            <span className="font-semibold text-black/60 dark:text-white/60">4.9/5</span>
          </div>
          <span>·</span>
          <span>Trusted by brand strategists worldwide</span>
          <span>·</span>
          <div className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>SOC 2 Ready</span>
          </div>
        </div>
      </div>

      {/* Dashboard preview mockup */}
      <DashboardMockup visible={visible} />

      {/* Scroll indicator */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 text-black/30 dark:text-white/30">
        <span className="text-xs font-medium tracking-widest uppercase">Explore</span>
        <ChevronDown className="w-4 h-4 animate-bounce" />
      </div>
    </section>
  );
}

function DashboardMockup({ visible }: { visible: boolean }) {
  return (
    <div className={`relative z-10 mt-16 w-full max-w-5xl mx-auto px-5 sm:px-8 transition-all duration-1000 delay-300 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-16'}`}>
      <div className="relative rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-2xl shadow-black/20 dark:shadow-black/60 bg-white dark:bg-zinc-900">
        {/* Window chrome */}
        <div className="flex items-center gap-2 px-5 py-3 bg-zinc-100 dark:bg-zinc-800 border-b border-black/5 dark:border-white/5">
          <div className="w-3 h-3 rounded-full bg-red-400" />
          <div className="w-3 h-3 rounded-full bg-amber-400" />
          <div className="w-3 h-3 rounded-full bg-emerald-400" />
          <div className="flex-1 mx-4 px-3 py-1 bg-white/50 dark:bg-black/30 rounded text-xs text-black/30 dark:text-white/30 font-mono text-center">
            app.brandsagent.io
          </div>
        </div>

        {/* App mockup grid */}
        <div className="grid grid-cols-4 h-72 sm:h-96">
          {/* Sidebar */}
          <div className="col-span-1 bg-zinc-50 dark:bg-zinc-900 border-r border-black/5 dark:border-white/5 p-4 space-y-3 hidden sm:block">
            <div className="w-20 h-2 bg-black/10 dark:bg-white/10 rounded-full" />
            {['Dashboard', 'Strategy', 'Studio', 'UI/UX', 'Guide', 'Content'].map((item, i) => (
              <div
                key={item}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${i === 1 ? 'bg-black dark:bg-white text-white dark:text-black' : 'text-black/40 dark:text-white/40'}`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${i === 1 ? 'bg-white dark:bg-black' : 'bg-black/20 dark:bg-white/20'}`} />
                {item}
              </div>
            ))}
          </div>

          {/* Main content */}
          <div className="col-span-4 sm:col-span-3 p-5 space-y-4 overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="w-32 h-3 bg-black/10 dark:bg-white/10 rounded-full" />
                <div className="w-20 h-2 bg-black/5 dark:bg-white/5 rounded-full" />
              </div>
              <div className="flex gap-2">
                <div className="w-20 h-7 bg-black/5 dark:bg-white/5 rounded-lg" />
                <div className="w-24 h-7 bg-black dark:bg-white rounded-lg" />
              </div>
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Strategies', value: '12', color: 'from-violet-500/20 to-indigo-500/20' },
                { label: 'Concepts', value: '38', color: 'from-pink-500/20 to-rose-500/20' },
                { label: 'Guides', value: '5', color: 'from-emerald-500/20 to-teal-500/20' },
              ].map((s) => (
                <div key={s.label} className={`p-3 rounded-xl bg-gradient-to-br ${s.color} border border-black/5 dark:border-white/5`}>
                  <div className="text-lg font-black text-black dark:text-white">{s.value}</div>
                  <div className="text-xs text-black/40 dark:text-white/40 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Activity rows */}
            <div className="space-y-2">
              {[80, 60, 90, 45].map((w, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 flex-shrink-0" />
                  <div className="flex-1 space-y-1">
                    <div className={`h-2 bg-black/10 dark:bg-white/10 rounded-full`} style={{ width: `${w}%` }} />
                    <div className="h-1.5 bg-black/5 dark:bg-white/5 rounded-full w-1/3" />
                  </div>
                  <div className="w-12 h-5 rounded bg-emerald-500/20 flex-shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Glow underneath */}
      <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-3/4 h-20 bg-gradient-to-r from-violet-500/30 via-indigo-500/30 to-pink-500/30 blur-3xl rounded-full" />
    </div>
  );
}

const features = [
  {
    icon: FileText,
    color: 'from-violet-500 to-indigo-600',
    bg: 'bg-violet-50 dark:bg-violet-950/30',
    title: 'AI Brand Strategy',
    desc: 'Define brand voice, values, positioning, and competitive differentiation with guided AI assistance. Turn a blank canvas into a comprehensive strategy in minutes.',
    tags: ['Brand Voice', 'Positioning', 'Tone of Voice'],
  },
  {
    icon: Palette,
    color: 'from-pink-500 to-rose-600',
    bg: 'bg-pink-50 dark:bg-pink-950/30',
    title: 'Visual Identity',
    desc: 'Generate typography systems, colour palettes, logo concepts, and full visual identities that are mathematically aligned to your brand personality.',
    tags: ['Typography', 'Colour Palettes', 'Visual Identity'],
  },
  {
    icon: LayoutGrid,
    color: 'from-indigo-500 to-blue-600',
    bg: 'bg-indigo-50 dark:bg-indigo-950/30',
    title: 'UI/UX Blueprints',
    desc: 'Generate full product briefs, PRDs, agile specs, and wireframe concepts for websites, web apps, and mobile apps \u2014 all grounded in the brand strategy.',
    tags: ['PRD', 'User Flows', 'Component Specs'],
  },
  {
    icon: BookOpen,
    color: 'from-emerald-500 to-teal-600',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    title: 'Brand Guides',
    desc: 'Export pixel-perfect brand guidelines as a shareable PDF — covering every rule, system, and rationale your team or agency needs to stay consistent.',
    tags: ['PDF Export', 'Usage Rules', 'System Docs'],
  },
  {
    icon: MessageSquare,
    color: 'from-amber-500 to-orange-600',
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    title: 'Content Generator',
    desc: 'Generate on-brand copy for ads, social media, campaigns, and web pages. Every word is tuned to the brand language, tone, and strategic intent.',
    tags: ['Ad Copy', 'Social Media', 'Web Content'],
  },
  {
    icon: Users,
    color: 'from-cyan-500 to-sky-600',
    bg: 'bg-cyan-50 dark:bg-cyan-950/30',
    title: 'Team Collaboration',
    desc: 'Invite team members, share brand workspaces, and keep your entire organisation aligned on strategy — from the designer to the CEO.',
    tags: ['Team Invite', 'Workspaces', 'Role Access'],
  },
];

function FeaturesSection() {
  const { ref, visible } = useInView();

  return (
    <section id="features" ref={ref} className="relative py-28 bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-32 bg-gradient-to-b from-transparent to-black/10 dark:to-white/10" />
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <p className="text-xs font-bold tracking-[0.3em] uppercase text-violet-500 mb-4">Everything you need</p>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter text-black dark:text-white">
            One platform.<br />Every brand need.
          </h2>
          <p className="mt-5 text-lg text-black/50 dark:text-white/50 max-w-2xl mx-auto">
            From your first strategy session to a production-ready brand guide — Brandsagent handles the entire brand creation lifecycle.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className={`group relative p-7 rounded-2xl border border-black/8 dark:border-white/8 bg-white dark:bg-zinc-900 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-default ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 bg-gradient-to-br ${f.color}`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-black tracking-tight text-black dark:text-white mb-2">{f.title}</h3>
                <p className="text-sm text-black/50 dark:text-white/50 leading-relaxed mb-5">{f.desc}</p>
                <div className="flex flex-wrap gap-2">
                  {f.tags.map((t) => (
                    <span key={t} className="text-xs px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 text-black/50 dark:text-white/50 font-medium">
                      {t}
                    </span>
                  ))}
                </div>
                <div className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-b-2xl bg-gradient-to-r ${f.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    num: '01',
    title: 'Define your brand context',
    desc: 'Upload assets, set brand name, describe your audience and industry. The AI extracts signals from your materials and builds the strategic foundation.',
    icon: Sparkles,
    color: 'text-violet-500',
  },
  {
    num: '02',
    title: 'Generate your strategy',
    desc: 'Get a comprehensive brand strategy document — mission, vision, values, tone of voice, brand architecture, and positioning map — all AI-crafted.',
    icon: FileText,
    color: 'text-indigo-500',
  },
  {
    num: '03',
    title: 'Build your visual identity',
    desc: 'Generate typography pairings, colour systems, logo concepts, and layout patterns that are mathematically consistent with your strategy.',
    icon: Palette,
    color: 'text-pink-500',
  },
  {
    num: '04',
    title: 'Export & ship',
    desc: 'Download your brand guide PDF, share with your team, and plug the UI/UX specs directly into your development workflow.',
    icon: Zap,
    color: 'text-emerald-500',
  },
];

function WorkflowSection() {
  const { ref, visible } = useInView();

  return (
    <section id="workflow" ref={ref} className="relative py-28 bg-white dark:bg-zinc-900 overflow-hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <p className="text-xs font-bold tracking-[0.3em] uppercase text-indigo-500 mb-4">The workflow</p>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tighter text-black dark:text-white">
            From zero to brand-ready<br />in four steps
          </h2>
        </div>

        <div className="relative">
          {/* Connecting line (desktop) */}
          <div className="hidden lg:block absolute top-16 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-violet-500/20 via-pink-500/20 to-emerald-500/20" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className={`relative flex flex-col items-start transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                  style={{ transitionDelay: `${i * 120}ms` }}
                >
                  <div className="relative mb-6">
                    <div className="w-12 h-12 rounded-full bg-white dark:bg-zinc-800 border border-black/10 dark:border-white/10 shadow-md flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${step.color}`} />
                    </div>
                    <span className="absolute -top-2 -right-2 text-[10px] font-black text-black/25 dark:text-white/25">{step.num}</span>
                  </div>
                  <h3 className="text-lg font-black tracking-tight text-black dark:text-white mb-2">{step.title}</h3>
                  <p className="text-sm text-black/50 dark:text-white/50 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: 'Starter',
    price: 'Free',
    period: 'forever',
    desc: 'Perfect for solo brand explorers',
    features: [
      '1 brand workspace',
      '5 AI strategy generations',
      'Visual Identity generation (3 concepts)',
      'Brand guide export (PDF)',
      'Community support',
    ],
    cta: 'Start for free',
    highlight: false,
  },
  {
    name: 'Pro',
    price: '$49',
    period: 'per month',
    desc: 'For growing agencies and consultants',
    features: [
      'Unlimited brand workspaces',
      'Unlimited AI strategy generations',
      'Full Visual Identity access',
      'UI/UX blueprint generation',
      'Custom font uploads',
      'Priority AI generation',
      'Team collaboration (5 seats)',
      'Priority support',
    ],
    cta: 'Start Pro trial',
    highlight: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    desc: 'For large teams and agencies',
    features: [
      'Everything in Pro',
      'Unlimited team seats',
      'Custom AI model settings',
      'SSO & advanced security',
      'Dedicated success manager',
      'SLA & uptime guarantee',
    ],
    cta: 'Contact sales',
    highlight: false,
  },
];

function PricingSection({ onCTA }: { onCTA: () => void }) {
  const { ref, visible } = useInView();

  return (
    <section id="pricing" ref={ref} className="relative py-28 bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-gradient-to-r from-violet-500/5 via-indigo-500/5 to-pink-500/5 blur-3xl rounded-full" />
      </div>

      <div className="relative max-w-6xl mx-auto px-5 sm:px-8">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <p className="text-xs font-bold tracking-[0.3em] uppercase text-pink-500 mb-4">Transparent pricing</p>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tighter text-black dark:text-white">
            Pick the plan that<br />fits your ambition
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <div
              key={plan.name}
              className={`relative flex flex-col p-8 rounded-2xl border transition-all duration-700 ${
                plan.highlight
                  ? 'bg-black dark:bg-white border-black dark:border-white shadow-2xl scale-[1.03]'
                  : 'bg-white dark:bg-zinc-900 border-black/8 dark:border-white/8 hover:shadow-lg'
              } ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-violet-500 to-indigo-500 text-white text-xs font-bold rounded-full">
                  Most Popular
                </div>
              )}

              <div className="mb-6">
                <p className={`text-xs font-bold tracking-widest uppercase mb-2 ${plan.highlight ? 'text-white/50 dark:text-black/50' : 'text-black/40 dark:text-white/40'}`}>{plan.name}</p>
                <div className="flex items-baseline gap-1 mb-1">
                  <span className={`text-5xl font-black ${plan.highlight ? 'text-white dark:text-black' : 'text-black dark:text-white'}`}>{plan.price}</span>
                  <span className={`text-sm font-medium ${plan.highlight ? 'text-white/50 dark:text-black/50' : 'text-black/40 dark:text-white/40'}`}>/{plan.period}</span>
                </div>
                <p className={`text-sm ${plan.highlight ? 'text-white/60 dark:text-black/60' : 'text-black/50 dark:text-white/50'}`}>{plan.desc}</p>
              </div>

              <ul className="flex-1 space-y-3 mb-8">
                {plan.features.map((f) => (
                  <li key={f} className={`flex items-start gap-2.5 text-sm ${plan.highlight ? 'text-white dark:text-black' : 'text-black/70 dark:text-white/70'}`}>
                    <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${plan.highlight ? 'text-emerald-400' : 'text-emerald-500'}`} />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                onClick={onCTA}
                className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all duration-200 hover:opacity-80 active:scale-95 ${
                  plan.highlight
                    ? 'bg-white dark:bg-black text-black dark:text-white'
                    : 'bg-black dark:bg-white text-white dark:text-black'
                }`}
              >
                {plan.cta} →
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const testimonials = [
  {
    quote: "Brandsagent compressed what used to be a 6-week brand sprint into 3 days. The strategy and visuals are so coherent — clients can't believe it's AI-assisted.",
    name: "Amara K.",
    role: "Creative Director, Nairobi",
    avatar: "AK",
    color: "from-violet-500 to-indigo-500",
    stars: 5,
  },
  {
    quote: "The UI/UX blueprint feature is a game-changer. I feed it a brand strategy and it spits out a PRD my dev team can actually use. It's like having a product manager on call.",
    name: "James L.",
    role: "Founder, SaaS Studio",
    avatar: "JL",
    color: "from-pink-500 to-rose-500",
    stars: 5,
  },
  {
    quote: "Finally a brand tool that actually connects strategy to design to developer specs. Everything stays in sync and feels intentional.",
    name: "Priya M.",
    role: "Brand Strategist, London",
    avatar: "PM",
    color: "from-emerald-500 to-teal-500",
    stars: 5,
  },
  {
    quote: "Our onboarding went from weeks to hours. Clients love the interactive brand guide export — it's the deliverable they didn't know they needed.",
    name: "Carlos R.",
    role: "Agency Partner, Madrid",
    avatar: "CR",
    color: "from-amber-500 to-orange-500",
    stars: 5,
  },
  {
    quote: "I've tried 6 different brand AI tools. Brandsagent is the only one that understands the full brand ecosystem — not just aesthetics.",
    name: "Sophie T.",
    role: "CMO, Scale-up",
    avatar: "ST",
    color: "from-cyan-500 to-sky-500",
    stars: 5,
  },
  {
    quote: "The custom font upload feature alone is worth it. Our exported guides look indistinguishable from manually crafted deliverables.",
    name: "Oluwaseun B.",
    role: "Brand Designer, Lagos",
    avatar: "OB",
    color: "from-indigo-500 to-violet-500",
    stars: 5,
  },
];

function TestimonialsSection() {
  const { ref, visible } = useInView();

  return (
    <section id="testimonials" ref={ref} className="relative py-28 bg-white dark:bg-zinc-900 overflow-hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <p className="text-xs font-bold tracking-[0.3em] uppercase text-emerald-500 mb-4">What people are saying</p>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tighter text-black dark:text-white">
            Brands built with confidence
          </h2>
        </div>

        <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
          {testimonials.map((t, i) => (
            <div
              key={t.name}
              className={`break-inside-avoid group p-7 rounded-2xl border border-black/8 dark:border-white/8 bg-zinc-50 dark:bg-zinc-800 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <div className="flex mb-4">
                {[...Array(t.stars)].map((_, j) => (
                  <Star key={j} className="w-4 h-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="text-sm text-black/70 dark:text-white/70 leading-relaxed mb-5 italic">
                "{t.quote}"
              </p>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                  {t.avatar}
                </div>
                <div>
                  <p className="text-sm font-bold text-black dark:text-white">{t.name}</p>
                  <p className="text-xs text-black/40 dark:text-white/40">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StatsSection() {
  const { ref, visible } = useInView();
  const stats = [
    { value: '10,000+', label: 'Brands created', icon: TrendingUp },
    { value: '94%', label: 'Strategy accuracy rating', icon: Star },
    { value: '3x', label: 'Faster than traditional', icon: Zap },
    { value: '150+', label: 'Countries worldwide', icon: Globe },
  ];

  return (
    <section ref={ref} className="py-20 bg-black dark:bg-white overflow-hidden">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((s, i) => {
            const Icon = s.icon;
            return (
              <div
                key={s.label}
                className={`text-center transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <Icon className="w-6 h-6 text-white/30 dark:text-black/30 mx-auto mb-3" />
                <div className="text-4xl sm:text-5xl font-black text-white dark:text-black mb-1">{s.value}</div>
                <div className="text-sm text-white/40 dark:text-black/40 font-medium">{s.label}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CTASection({ onCTA }: { onCTA: () => void }) {
  const { ref, visible } = useInView();

  return (
    <section ref={ref} className="relative py-32 bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-violet-500/10 dark:bg-violet-500/10 rounded-full blur-3xl -translate-y-1/2" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-pink-500/10 dark:bg-pink-500/10 rounded-full blur-3xl translate-y-1/2" />
      </div>

      <div className={`relative max-w-4xl mx-auto px-5 sm:px-8 text-center transition-all duration-1000 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
        <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-8 bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 rounded-full text-xs font-semibold tracking-widest uppercase text-black/60 dark:text-white/60">
          <Sparkles className="w-3 h-3 text-violet-500" />
          Start free, no credit card required
        </div>
        <h2 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-black dark:text-white mb-6">
          Your brand deserves<br />better than guesswork
        </h2>
        <p className="text-xl text-black/50 dark:text-white/50 mb-10 max-w-2xl mx-auto">
          Join thousands of strategists, designers, and founders building brands with intelligence, not assumptions.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            id="footer-cta"
            onClick={onCTA}
            className="group flex items-center gap-2 px-10 py-5 bg-black dark:bg-white text-white dark:text-black font-bold text-lg rounded-2xl hover:scale-105 active:scale-100 transition-all duration-200 shadow-2xl shadow-black/20"
          >
            Get started free
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
        <p className="mt-6 text-sm text-black/30 dark:text-white/30">No credit card · Full access · Cancel anytime</p>
      </div>
    </section>
  );
}

function Footer({ onCTA }: { onCTA: () => void }) {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-black dark:bg-zinc-950 text-white/50 py-12 px-5 sm:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-black" />
              </div>
              <span className="font-black text-white text-lg tracking-tighter">Brandsagent</span>
            </div>
            <p className="text-xs text-white/30 max-w-xs">
              The AI-powered brand intelligence platform for modern strategists and creators.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-12 gap-y-3 text-sm">
            {['Features', 'Workflow', 'Pricing', 'Testimonials'].map((l) => (
              <a key={l} href={`#${l.toLowerCase()}`} className="hover:text-white transition-colors">{l}</a>
            ))}
            <button onClick={onCTA} className="text-left hover:text-white transition-colors">Sign in</button>
            <button onClick={onCTA} className="text-left hover:text-white transition-colors">Get started</button>
          </div>
        </div>
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/25">
          <span>© {year} Brandsagent. All rights reserved.</span>
          <div className="flex gap-5">
            <a href="#" className="hover:text-white/50 transition-colors">Privacy</a>
            <a href="#" className="hover:text-white/50 transition-colors">Terms</a>
            <a href="#" className="hover:text-white/50 transition-colors">Security</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ─────────────────────── Main Export ─────────────────────── */
export default function LandingPage() {
  const navigate = useNavigate();

  const handleCTA = () => {
    navigate('/auth');
  };

  return (
    <div className="font-sans antialiased" style={{ fontFamily: "'Inter', 'Helvetica Neue', Arial, sans-serif" }}>
      <Navbar onCTA={handleCTA} />
      <HeroSection onCTA={handleCTA} />
      <FeaturesSection />
      <WorkflowSection />
      <StatsSection />
      <PricingSection onCTA={handleCTA} />
      <TestimonialsSection />
      <CTASection onCTA={handleCTA} />
      <Footer onCTA={handleCTA} />
    </div>
  );
}
