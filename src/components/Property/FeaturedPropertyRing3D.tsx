"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { Property } from "@/data/initialProperties";
import { useAppState } from "@/context/AppStateContext";
import { 
  Sparkles, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  ArrowRight, 
  Compass, 
  Bed, 
  Bath, 
  Layers, 
  Maximize2, 
  Zap, 
  Flame,
  MousePointerClick
} from "lucide-react";

interface FeaturedPropertyRing3DProps {
  properties?: Property[];
  className?: string;
}

const TOTAL_SLOTS = 40;

export default function FeaturedPropertyRing3D({ properties: propList, className = "" }: FeaturedPropertyRing3DProps) {
  const { properties: allContextProperties, addRecentlyViewed, incrementViews } = useAppState();

  // 1. Resolve source properties list
  const validProperties = useMemo(() => {
    if (propList && propList.length > 0) {
      return propList;
    }
    const featured = allContextProperties.filter(
      (p) => (p.isFeatured || p.isPremium || p.isHot) && p.isApproved !== false && !p.isSuspended
    );
    if (featured.length > 0) return featured;
    return allContextProperties.filter((p) => p.isApproved !== false && !p.isSuspended).slice(0, 16);
  }, [propList, allContextProperties]);

  // 2. Distribute properties across ring slots cyclically
  const ringSlots = useMemo(() => {
    if (validProperties.length === 0) return [];
    return Array.from({ length: TOTAL_SLOTS }, (_, idx) => validProperties[idx % validProperties.length]);
  }, [validProperties]);

  // 3. Component state
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const [hoveredSlotIndex, setHoveredSlotIndex] = useState<number | null>(null);
  const [lightboxProperty, setLightboxProperty] = useState<Property | null>(null);
  const [lightboxImageIdx, setLightboxImageIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  // 4. Animation refs for 60fps/120fps direct GPU transform manipulation
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rotationRef = useRef(0);
  const targetRotationRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHoveredRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartRotationRef = useRef(0);
  const lastDragXRef = useRef(0);
  const lastDragTimeRef = useRef(0);
  const animFrameIdRef = useRef<number | null>(null);
  const frontSlotRef = useRef(0);
  const stageDimsRef = useRef({ width: 1000, height: 600 });
  const mouseParallaxRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  // Format price into Lakhs / Crore
  const formatPrice = (priceVal: number) => {
    if (priceVal >= 10000000) {
      return `PKR ${(priceVal / 10000000).toFixed(2)} Crore`;
    }
    return `PKR ${(priceVal / 100000).toFixed(0)} Lakhs`;
  };

  // Currently focused property
  const activeProperty = useMemo(() => {
    if (hoveredSlotIndex !== null && ringSlots[hoveredSlotIndex]) {
      return ringSlots[hoveredSlotIndex];
    }
    return ringSlots[activeSlotIndex] || validProperties[0] || null;
  }, [hoveredSlotIndex, ringSlots, activeSlotIndex, validProperties]);

  // Open Lightbox Modal
  const handleOpenLightbox = (prop: Property) => {
    addRecentlyViewed(prop.id);
    incrementViews(prop.id);
    setLightboxProperty(prop);
    setLightboxImageIdx(0);
  };

  // Close Lightbox Modal
  const handleCloseLightbox = useCallback(() => {
    setLightboxProperty(null);
  }, []);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!lightboxProperty) return;
      if (e.key === "Escape") handleCloseLightbox();
      if (e.key === "ArrowLeft") {
        const total = lightboxProperty.images?.length || 1;
        setLightboxImageIdx((prev) => (prev - 1 + total) % total);
      }
      if (e.key === "ArrowRight") {
        const total = lightboxProperty.images?.length || 1;
        setLightboxImageIdx((prev) => (prev + 1) % total);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxProperty, handleCloseLightbox]);

  // Responsive breakpoint tracking
  useEffect(() => {
    const checkViewport = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (containerRef.current) {
        stageDimsRef.current = {
          width: containerRef.current.clientWidth || window.innerWidth,
          height: containerRef.current.clientHeight || 600,
        };
      }
    };
    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  // 60FPS RAF 3D Geometry Loop (Desktop & Tablet)
  useEffect(() => {
    if (isMobile || ringSlots.length === 0) return;

    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
      lastTime = currentTime;

      // 1. Friction & momentum
      if (!isDraggingRef.current) {
        // Auto-rotation speed (subtle and majestic, slows down when hovering)
        const autoSpeed = isHoveredRef.current ? 0.04 : 0.14;
        targetRotationRef.current += autoSpeed * dt;

        // Inertia damping
        if (Math.abs(velocityRef.current) > 0.0001) {
          targetRotationRef.current += velocityRef.current;
          velocityRef.current *= Math.pow(0.88, dt * 60);
        } else {
          velocityRef.current = 0;
        }

        // Lerp rotation
        rotationRef.current += (targetRotationRef.current - rotationRef.current) * Math.min(1, 10 * dt);
      }

      // 2. Mouse Parallax Lerp
      mouseParallaxRef.current.x +=
        (mouseParallaxRef.current.targetX - mouseParallaxRef.current.x) * Math.min(1, 6 * dt);
      mouseParallaxRef.current.y +=
        (mouseParallaxRef.current.targetY - mouseParallaxRef.current.y) * Math.min(1, 6 * dt);

      // 3. Dynamic ring geometry calculation
      const stageW = stageDimsRef.current.width;
      const isTablet = stageW < 1024;
      
      const rx = isTablet ? Math.min(stageW * 0.40, 370) : Math.min(stageW * 0.43, 490);
      const ry = rx * 0.28;
      const rz = rx * 0.65;

      let closestFrontSlot = 0;
      let maxCos = -2;

      // 4. Update each ring slot in GPU coordinate space
      for (let i = 0; i < TOTAL_SLOTS; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const theta = rotationRef.current + (i * 2 * Math.PI) / TOTAL_SLOTS;
        const cosVal = Math.cos(theta);
        const sinVal = Math.sin(theta);

        // Find front-most slot
        if (cosVal > maxCos) {
          maxCos = cosVal;
          closestFrontSlot = i;
        }

        // Coordinates with mouse parallax
        const x = sinVal * rx + mouseParallaxRef.current.x * 20;
        const y = cosVal * ry + mouseParallaxRef.current.y * 14;
        const z = cosVal * rz;

        // Normalized depth (0 = back, 1 = front)
        const depth = (cosVal + 1) / 2;
        const isThisHovered = hoveredSlotIndex === i;

        // Scale, Opacity, Brightness falloff
        let scale = (isTablet ? 0.60 : 0.66) + depth * (isTablet ? 0.38 : 0.44);
        let opacity = 0.36 + depth * 0.64;
        let brightness = 0.55 + depth * 0.55;

        if (isThisHovered) {
          scale += 0.16;
          opacity = 1.0;
          brightness = 1.25;
        }

        // Natural cylinder curvature angle
        const rotY = -sinVal * 42;
        const rotZ = sinVal * -5;

        // Z-Index: Center card sits at depth 20 (zIndex 1020).
        // Front arc sits above (zIndex > 1020), back arc floats behind (zIndex < 1020).
        const zIndex = Math.round(1000 + z) + (isThisHovered ? 800 : 0);

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) scale(${scale.toFixed(3)}) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = `brightness(${brightness.toFixed(2)})${depth < 0.25 ? " blur(0.7px)" : ""}`;
        el.style.zIndex = `${zIndex}`;
      }

      // Update front-most card if none is hovered
      if (hoveredSlotIndex === null && closestFrontSlot !== frontSlotRef.current) {
        frontSlotRef.current = closestFrontSlot;
        setActiveSlotIndex(closestFrontSlot);
      }

      animFrameIdRef.current = requestAnimationFrame(loop);
    };

    animFrameIdRef.current = requestAnimationFrame(loop);

    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [isMobile, ringSlots.length, hoveredSlotIndex]);

  // Pointer interactions: Mouse Move Parallax
  const handlePointerMove = (e: React.PointerEvent) => {
    if (isMobile || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const normX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (rect.width / 2)));
    const normY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (rect.height / 2)));

    mouseParallaxRef.current.targetX = normX;
    mouseParallaxRef.current.targetY = normY;

    // If dragging
    if (isDraggingRef.current) {
      const deltaX = e.clientX - dragStartXRef.current;
      targetRotationRef.current = dragStartRotationRef.current + deltaX * 0.0042;
      rotationRef.current = targetRotationRef.current;

      const now = performance.now();
      const dt = Math.max(1, now - lastDragTimeRef.current);
      const dist = e.clientX - lastDragXRef.current;
      velocityRef.current = (dist / dt) * 0.035;

      lastDragXRef.current = e.clientX;
      lastDragTimeRef.current = now;
    }
  };

  // Pointer Down (Drag start)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (isMobile) return;
    isDraggingRef.current = true;
    setIsInteracting(true);
    dragStartXRef.current = e.clientX;
    dragStartRotationRef.current = targetRotationRef.current;
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = performance.now();
    velocityRef.current = 0;
  };

  // Pointer Up / Leave (Drag release with inertia)
  const handlePointerUp = () => {
    if (isMobile) return;
    isDraggingRef.current = false;
    setIsInteracting(false);
  };

  if (validProperties.length === 0) {
    return (
      <div className="py-20 text-center text-muted-text font-bold">
        No featured properties currently available.
      </div>
    );
  }

  return (
    <div className={`relative w-full select-none ${className}`}>
      
      {/* ========================================================= */}
      {/* DESKTOP & TABLET: 3D ELLIPTICAL RING SHOWCASE (>= 768px)  */}
      {/* ========================================================= */}
      <div className="hidden md:block relative w-full overflow-hidden">
        
        {/* Luxury Background Glow Ambience */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center -z-10">
          <div className="w-[500px] h-[300px] bg-gold/10 rounded-full blur-[120px] dark:bg-gold/15 transition-all duration-700" />
          <div className="w-[300px] h-[200px] bg-royal/10 rounded-full blur-[90px] dark:bg-royal/20" />
        </div>

        {/* 3D Ring Stage Canvas Container */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            handlePointerUp();
            isHoveredRef.current = false;
            setHoveredSlotIndex(null);
            mouseParallaxRef.current.targetX = 0;
            mouseParallaxRef.current.targetY = 0;
          }}
          className={`relative w-full h-[580px] lg:h-[640px] flex items-center justify-center cursor-grab active:cursor-grabbing ${
            isInteracting ? "cursor-grabbing" : ""
          }`}
          style={{
            perspective: "1400px",
            perspectiveOrigin: "50% 50%",
          }}
        >
          {/* Subtle Ring Orbit Guide Line */}
          <div 
            className="absolute w-[860px] lg:w-[980px] h-[230px] lg:h-[260px] rounded-[50%] border border-gold/15 dark:border-gold/20 pointer-events-none -z-5"
            style={{
              transform: "rotateX(66deg)",
              boxShadow: "0 0 45px rgba(197, 168, 92, 0.08)",
            }}
          />

          {/* ------------------------------------------------------------- */}
          {/* CENTER LIVE PREVIEW CARD (Encapsulated inside the 3D ring)    */}
          {/* ------------------------------------------------------------- */}
          {activeProperty && (
            <div 
              onMouseEnter={() => { isHoveredRef.current = true; }}
              onMouseLeave={() => { isHoveredRef.current = false; }}
              onClick={() => handleOpenLightbox(activeProperty)}
              className="absolute z-[1020] w-[280px] sm:w-[320px] lg:w-[340px] bg-slate-900/90 dark:bg-slate-950/95 border border-gold/40 rounded-3xl p-4 shadow-[0_25px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl transition-all duration-300 hover:scale-[1.02] hover:border-gold/80 hover:shadow-[0_30px_70px_rgba(197,168,92,0.25)] cursor-pointer group pointer-events-auto"
              style={{
                transform: "translate3d(0, -12px, 20px)",
              }}
            >
              {/* Image banner */}
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-800 mb-3 shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={activeProperty.images?.[0] || "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80"}
                  alt={activeProperty.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-108"
                />
                
                {/* Badges */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
                  <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-gold text-slate-950 shadow flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Featured</span>
                  </span>
                  <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md text-white shadow ${
                    activeProperty.purpose === "Buy" ? "bg-royal" : "bg-emerald-600"
                  }`}>
                    {activeProperty.purpose}
                  </span>
                </div>

                {/* Hot / Super Hot badge */}
                {activeProperty.isSuperHot && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[9px] font-black bg-gradient-to-r from-amber-500 to-rose-600 text-white rounded-md shadow flex items-center gap-1 animate-pulse">
                    <Zap className="w-2.5 h-2.5 fill-white" />
                    <span>Super Hot</span>
                  </div>
                )}
                {activeProperty.isHot && !activeProperty.isSuperHot && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[9px] font-bold bg-rose-600 text-white rounded-md shadow flex items-center gap-1">
                    <Flame className="w-2.5 h-2.5 fill-white" />
                    <span>Hot</span>
                  </div>
                )}

                {/* View Overlay on Hover */}
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="px-3 py-1.5 bg-gold/90 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center space-x-1.5 transform translate-y-2 group-hover:translate-y-0 transition-transform">
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>View Property Details</span>
                  </span>
                </div>
              </div>

              {/* Property Details */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-gold">
                  <span>{activeProperty.type}</span>
                  <span className="text-white/80">{activeProperty.size}</span>
                </div>

                <h3 className="text-base font-black text-white line-clamp-1 group-hover:text-gold transition-colors">
                  {activeProperty.title}
                </h3>

                <div className="flex items-center space-x-1 text-xs text-slate-300 truncate">
                  <Compass className="w-3.5 h-3.5 text-gold shrink-0" />
                  <span className="truncate">{activeProperty.sector ? `${activeProperty.sector}, ` : ""}{activeProperty.location}</span>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                  <div className="text-base font-black text-gold">
                    {formatPrice(activeProperty.price)}
                  </div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 group-hover:text-gold flex items-center space-x-1 transition-colors">
                    <span>Enlarge</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* 3D THUMBNAIL CARDS (Evenly spaced along continuous ellipse)    */}
          {/* ------------------------------------------------------------- */}
          {ringSlots.map((prop, idx) => {
            const isHovered = hoveredSlotIndex === idx;

            return (
              <div
                key={`${prop.id}-${idx}`}
                ref={(el) => { cardRefs.current[idx] = el; }}
                onMouseEnter={() => {
                  isHoveredRef.current = true;
                  setHoveredSlotIndex(idx);
                }}
                onMouseLeave={() => {
                  setHoveredSlotIndex(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenLightbox(prop);
                }}
                className={`absolute w-[58px] sm:w-[64px] lg:w-[70px] h-[92px] sm:h-[102px] lg:h-[110px] rounded-xl overflow-hidden cursor-pointer shadow-lg transition-shadow duration-300 pointer-events-auto will-change-transform ${
                  isHovered
                    ? "ring-2 ring-gold shadow-[0_0_20px_rgba(197,168,92,0.8)]"
                    : "border border-white/20 hover:border-gold/60"
                }`}
                style={{
                  top: "50%",
                  left: "50%",
                  marginLeft: "-32px",
                  marginTop: "-55px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={prop.images?.[0] || "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=300&q=80"}
                  alt=""
                  className="w-full h-full object-cover pointer-events-none"
                  loading="lazy"
                />
                
                {/* Dark gradient for text legibility */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

                {/* Minimal price badge */}
                <div className="absolute bottom-1 left-1 right-1 pointer-events-none text-center">
                  <span className="text-[8px] font-black text-gold truncate block drop-shadow">
                    {prop.price >= 10000000 
                      ? `${(prop.price / 10000000).toFixed(1)} Cr` 
                      : `${(prop.price / 100000).toFixed(0)} L`}
                  </span>
                </div>
              </div>
            );
          })}

        </div>

        {/* Desktop Helper Guidance Caption */}
        <div className="text-center pt-2 pb-4 text-xs font-semibold text-muted-text flex items-center justify-center space-x-2">
          <MousePointerClick className="w-3.5 h-3.5 text-gold animate-bounce" />
          <span>Click &amp; drag horizontally to spin ring • Hover any card to inspect • Click to enlarge in full 3D detail</span>
        </div>

      </div>

      {/* ========================================================= */}
      {/* MOBILE EXPERIENCE: 3D SPOTLIGHT & TOUCH CAROUSEL (< 768px)*/}
      {/* ========================================================= */}
      <div className="block md:hidden space-y-6">
        
        {/* Mobile Spotlight Card */}
        {activeProperty && (
          <div 
            onClick={() => handleOpenLightbox(activeProperty)}
            className="rounded-3xl border border-gold/40 bg-slate-900/90 dark:bg-slate-950 p-4 shadow-xl backdrop-blur-md cursor-pointer"
          >
            <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-800 mb-3 shadow">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src={activeProperty.images?.[0] || "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80"}
                alt={activeProperty.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                <span className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-gold text-slate-950 shadow">
                  Featured
                </span>
                <span className="px-2 py-0.5 text-[9px] font-bold uppercase rounded bg-royal text-white shadow">
                  {activeProperty.purpose}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-gold uppercase tracking-wider">
                <span>{activeProperty.type}</span>
                <span className="text-white/80">{activeProperty.size}</span>
              </div>
              <h3 className="text-base font-black text-white line-clamp-1">
                {activeProperty.title}
              </h3>
              <div className="flex items-center space-x-1 text-xs text-slate-300 truncate">
                <Compass className="w-3.5 h-3.5 text-gold shrink-0" />
                <span className="truncate">{activeProperty.sector ? `${activeProperty.sector}, ` : ""}{activeProperty.location}</span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <div className="text-base font-black text-gold">
                  {formatPrice(activeProperty.price)}
                </div>
                <div className="text-xs font-bold text-gold flex items-center space-x-1">
                  <span>Enlarge Details</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Horizontal Carousel */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1 text-xs font-bold text-muted-text">
            <span>Swipe Featured Ring Carousel</span>
            <span className="text-gold font-extrabold">{validProperties.length} Properties</span>
          </div>

          <div className="flex space-x-3 overflow-x-auto pb-4 pt-1 px-1 scrollbar-none snap-x snap-mandatory">
            {validProperties.map((prop, idx) => {
              const isSelected = activeProperty?.id === prop.id;

              return (
                <div
                  key={`mobile-${prop.id}-${idx}`}
                  onClick={() => {
                    setActiveSlotIndex(idx);
                    setHoveredSlotIndex(null);
                  }}
                  className={`flex-shrink-0 w-28 rounded-2xl overflow-hidden snap-center cursor-pointer transition-all duration-300 relative ${
                    isSelected 
                      ? "ring-2 ring-gold scale-105 shadow-[0_0_15px_rgba(197,168,92,0.6)]" 
                      : "opacity-60 border border-border-base"
                  }`}
                >
                  <div className="aspect-[3/4] relative bg-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={prop.images?.[0] || "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=300&q=80"}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2 right-2 text-center">
                      <span className="text-[10px] font-black text-gold block truncate">
                        {prop.price >= 10000000 
                          ? `${(prop.price / 10000000).toFixed(1)} Cr` 
                          : `${(prop.price / 100000).toFixed(0)} L`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* ========================================================= */}
      {/* 4. CLICK-TO-DISPLAY LIGHTBOX MODAL                         */}
      {/* ========================================================= */}
      {lightboxProperty && (
        <div 
          onClick={handleCloseLightbox}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-gold/40 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col glass animate-in zoom-in-95 duration-200"
          >
            {/* Modal Header & Close Button */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-1 text-[10px] font-black uppercase rounded bg-gold text-slate-950">
                  Featured Spotlight
                </span>
                <span className="text-xs font-bold text-muted-text">
                  {lightboxProperty.type} · {lightboxProperty.size}
                </span>
              </div>
              <button
                onClick={handleCloseLightbox}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Scrollable */}
            <div className="overflow-y-auto p-4 sm:p-6 space-y-6">
              
              {/* Primary Image Viewport with quick switchers */}
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/10 shadow-inner group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={lightboxProperty.images?.[lightboxImageIdx] || lightboxProperty.images?.[0] || "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80"}
                  alt={lightboxProperty.title}
                  className="w-full h-full object-cover"
                />

                {/* Gallery arrows if multiple images exist */}
                {lightboxProperty.images && lightboxProperty.images.length > 1 && (
                  <>
                    <button
                      onClick={() => setLightboxImageIdx((prev) => (prev - 1 + lightboxProperty.images!.length) % lightboxProperty.images!.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/85 text-white transition-all cursor-pointer opacity-80 group-hover:opacity-100"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setLightboxImageIdx((prev) => (prev + 1) % lightboxProperty.images!.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/85 text-white transition-all cursor-pointer opacity-80 group-hover:opacity-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Image Counter */}
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 text-[10px] font-bold rounded-lg bg-black/70 text-white backdrop-blur-sm">
                      {lightboxImageIdx + 1} / {lightboxProperty.images.length}
                    </div>
                  </>
                )}
              </div>

              {/* Gallery Thumbnails Strip */}
              {lightboxProperty.images && lightboxProperty.images.length > 1 && (
                <div className="flex space-x-2 overflow-x-auto pb-1 scrollbar-none">
                  {lightboxProperty.images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setLightboxImageIdx(i)}
                      className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        lightboxImageIdx === i ? "border-gold scale-105" : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Details & Specs */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-white">
                    {lightboxProperty.title}
                  </h2>
                  <div className="text-xl sm:text-2xl font-black text-gold shrink-0">
                    {formatPrice(lightboxProperty.price)}
                  </div>
                </div>

                <div className="flex items-center space-x-2 text-xs font-semibold text-slate-300">
                  <Compass className="w-4 h-4 text-gold shrink-0" />
                  <span>{lightboxProperty.sector ? `${lightboxProperty.sector}, ` : ""}{lightboxProperty.location}</span>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10">
                  <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                    <span className="text-[10px] font-bold text-muted-text uppercase block">Property Size</span>
                    <span className="text-sm font-black text-white">{lightboxProperty.size}</span>
                  </div>

                  <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                    <span className="text-[10px] font-bold text-muted-text uppercase block">Bedrooms</span>
                    <div className="flex items-center space-x-1.5 text-sm font-black text-white">
                      <Bed className="w-4 h-4 text-gold" />
                      <span>{lightboxProperty.bedrooms || "N/A"}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                    <span className="text-[10px] font-bold text-muted-text uppercase block">Bathrooms</span>
                    <div className="flex items-center space-x-1.5 text-sm font-black text-white">
                      <Bath className="w-4 h-4 text-gold" />
                      <span>{lightboxProperty.bathrooms || "N/A"}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                    <span className="text-[10px] font-bold text-muted-text uppercase block">Furnished</span>
                    <div className="flex items-center space-x-1.5 text-sm font-black text-white">
                      <Layers className="w-4 h-4 text-gold" />
                      <span>{lightboxProperty.furnishedStatus || "Standard"}</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                {lightboxProperty.description && (
                  <div className="text-xs text-slate-300 leading-relaxed pt-2">
                    <p className="line-clamp-3">{lightboxProperty.description}</p>
                  </div>
                )}
              </div>

            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 sm:p-5 border-t border-white/10 bg-slate-950/60 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-muted-text text-center sm:text-left">
                Verified Listing · Chief Consultant: <strong className="text-white">Waqas Ahmad Chaudhary</strong>
              </div>

              <div className="flex items-center space-x-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleCloseLightbox}
                  className="w-1/2 sm:w-auto px-4 py-2.5 rounded-xl border border-white/15 text-xs font-bold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <Link
                  href={`/properties?id=${lightboxProperty.id}`}
                  onClick={() => {
                    addRecentlyViewed(lightboxProperty.id);
                    incrementViews(lightboxProperty.id);
                  }}
                  className="w-1/2 sm:w-auto px-6 py-2.5 rounded-xl bg-gold hover:bg-gold-hover text-slate-950 font-black text-xs transition-all shadow-lg flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <span>View Full Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
