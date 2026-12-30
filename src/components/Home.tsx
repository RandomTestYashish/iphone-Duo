import * as React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ScanQrCode, X } from "lucide-react";
import { home } from "@/assets/home";
import { cn } from "@/utils";
import { Arrow, CARD, ClipTag, SectionTitle, StatusBar, loopItems, useDragScroll, useLoop } from "./ui";
import { Detail, DetailPanel, SearchOverlay, Toast, type DetailSpec } from "./Overlays";
import { MenuDrawer, MenuPanel } from "./Menu";
import { store, useStore, type Pack } from "@/store";
import { askUsScreen, familyScreen, financeScreen, type TabCtx, type TabScreen } from "./Tabs";
import { PostpaidFlow, PostpaidSplit, openPostpaid } from "./Postpaid";
import { ScrollYProvider, StickyTop, useHeroEase, useScrollChrome } from "./chrome";

/**
 * "Manage Landing" on iPhone Duo, following Apple's HIG "Designing for iPhone Duo":
 *
 *  outer    closed, outer display (compact width). Wider and shorter than other iPhones, so the
 *           status bar, toolbar and tab bar sit on a vertical rail on the trailing edge.
 *  open     inner display, landscape, fully open (regular width). Split view: a leading pane
 *           (primary — your account) and a trailing pane (secondary — discover, or the detail of
 *           whatever you tap). Controls stay on the trailing-edge rail; pane controls sit on their pane.
 *  book     inner display partially folded. Panes become equal and keep clear of the folding region.
 *  portrait inner display in portrait: enough height for standard horizontal bars.
 *
 * Sections are fluid (no fixed widths), so the same components fill every pose.
 */

/** "wide": the open inner display showing one full-width page (no split view), controls on the rail. */
export type Mode = "outer" | "open" | "book" | "portrait" | "wide";
export type Ctx = { open: (d: DetailSpec) => void; toast: (t: string) => void; pack: Pack | null };
export type { Pack };

/** Estimated from the HIG diagrams — Apple publishes the poses, not point sizes. */
export const SIZES: Record<Mode, { w: number; h: number }> = {
  outer: { w: 488, h: 680 },
  open: { w: 976, h: 680 },
  book: { w: 976, h: 680 },
  portrait: { w: 680, h: 976 },
  wide: { w: 976, h: 680 },
};
export const RAIL = 64;
export const FOLD = 26; // folding region excluded at the centre when partially folded

const BRAND = __DEMO__ ? "svc-brand" : "svc-logo.png";

/* ---------------- Atoms ---------------- */

function GridTile({ label, img, tag, onClick }: { label: string; img: string; tag?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("relative flex h-[112px] min-w-0 flex-col items-center overflow-visible rounded-[16px] pt-4 transition-transform hover:-translate-y-0.5 active:scale-[0.96]", CARD)}>
      <span className="absolute inset-x-0 bottom-0 h-[60px] overflow-hidden rounded-b-[16px]">
        <img src={home(img)} alt="" draggable={false} className="absolute bottom-0 left-1/2 h-[60px] w-[101px] max-w-none -translate-x-1/2 object-cover" />
      </span>
      {tag && (
        <div className="absolute left-1/2 top-[-5px] -translate-x-1/2">
          <ClipTag size="sm">{tag}</ClipTag>
        </div>
      )}
      <p className="relative w-full px-3 text-center text-[12px] font-semibold leading-[14px] text-[#292C31]">{label}</p>
    </button>
  );
}

function IconAction({ label, icon, highlight, small, onClick }: { label: string; icon?: string; highlight?: boolean; small?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group flex min-w-0 flex-col items-center gap-2 active:scale-95">
      <span className="relative size-[60px] drop-shadow-[0_5px_2.81px_rgba(143,165,227,0.2)] transition-transform group-hover:-translate-y-0.5">
        <span className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#F0F4F9]" />
        <span className="absolute left-1/2 top-1/2 size-[60px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[linear-gradient(180deg,#F0F4F9,#FFFFFF)]" />
        {highlight && (
          <span className="absolute left-1/2 top-1/2 size-[60px] -translate-x-1/2 -translate-y-1/2 -scale-y-100">
            <img src={home("ms-hl-last.svg")} alt="" className="absolute inset-0 size-full" />
            <img src={home("ms-hl-flourish.svg")} alt="" className="absolute left-[-2px] top-[-2px] size-16 max-w-none animate-[spin_6s_linear_infinite]" />
          </span>
        )}
        {icon ? (
          <img src={home(icon)} alt="" className="absolute left-1/2 top-1/2 size-[21px] -translate-x-1/2 -translate-y-1/2" />
        ) : (
          <span className="absolute left-1/2 top-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 grid-cols-2 gap-[3.4px]">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="border-[1.2px] border-black" />
            ))}
          </span>
        )}
      </span>
      <span className={cn("w-full max-w-[74px] text-center font-medium text-[#292C31]", small ? "text-[9.5px] leading-[12px]" : "text-[11px] leading-[14px]")}>{label}</span>
    </button>
  );
}

function BrandMark({ className }: { className?: string }) {
  if (BRAND !== "svc-brand") return <img src={home(BRAND)} alt="" className={cn("rounded-full object-cover", className)} />;
  return <span className={cn("flex items-center justify-center rounded-full bg-[linear-gradient(180deg,#FC5252,#E32121)] text-[20px] font-extrabold italic text-white", className)}>N</span>;
}

/* ---------------- Sections (fluid) ---------------- */

const TABS = [
  { label: "All", icon: "cat-all-home.svg", w: 24.64, h: 25.6 },
  { label: "Wi-Fi", icon: "cat-wifi2.png", w: 28.4, h: 20.6 },
  { label: "Postpaid", icon: "cat-postpaid.svg", w: 21.33, h: 28, tag: true },
  { label: "Roaming", icon: "cat-roaming.png", w: 29.4, h: 28.4 },
  { label: "Bank", icon: "cat-bank.png", w: 29.9, h: 27.3 },
  { label: "DTH", icon: "cat-dth.png", w: 29.4, h: 28.9 },
  { label: "Prepaid", icon: "cat-prepaid.svg", w: 26.67, h: 26.67 },
  { label: "One Airtel", icon: "cat-oneairtel.png", w: 28.4, h: 28.4 },
];

/** Where the red bar last stood, so a freshly drawn tab row (home ⇄ journey) slides it from there. */
let lastBar = "All";

function CategoryTabs({ tab, setTab }: { tab: string; setTab: (t: string) => void }) {
  const ref = useDragScroll<HTMLDivElement>();
  const bar = useRef<HTMLSpanElement>(null);
  // One red bar for the whole row; it slides to the active tab instead of each tab drawing its own.
  useLayoutEffect(() => {
    const row = ref.current, el = bar.current;
    if (!row || !el) return;
    const at = (label: string) => {
      const btn = row.querySelector<HTMLElement>(`[data-tab="${CSS.escape(label)}"]`);
      const lbl = btn?.querySelector<HTMLElement>(".ct-label");
      return btn && lbl ? { x: btn.offsetLeft + btn.offsetWidth / 2 - 16, y: btn.offsetTop + lbl.offsetTop + 22 } : null;
    };
    const to = at(tab);
    if (!to) return;
    const from = at(lastBar) ?? to;
    el.style.transition = "none";
    el.style.left = `${from.x}px`;
    el.style.top = `${to.y}px`;
    el.getBoundingClientRect(); // commit the start position before sliding
    el.style.transition = "left 420ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    el.style.left = `${to.x}px`;
    lastBar = tab;
    // keep the active tab in view
    const btn = row.querySelector<HTMLElement>(`[data-tab="${CSS.escape(tab)}"]`);
    if (btn && (btn.offsetLeft < row.scrollLeft || btn.offsetLeft + btn.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollTo({ left: btn.offsetLeft - 16, behavior: "smooth" });
  }, [tab, ref]);
  return (
    <div ref={ref} className="no-scrollbar relative flex justify-start gap-[15px] overflow-x-auto px-4 pb-[14px] pt-1">
      <span ref={bar} aria-hidden className="ct-label pointer-events-none absolute h-[2px] w-8 rounded-full bg-[linear-gradient(0deg,#FC5252,#E32121)]" />
      {TABS.map((c) => {
        const active = tab === c.label;
        return (
          <button key={c.label} data-tab={c.label} onClick={() => setTab(c.label)} className="flex w-16 shrink-0 flex-col items-center gap-2">
            <span className={cn("ct-scale relative size-16 overflow-hidden rounded-[16px] transition-colors", active ? "bg-[#CDD3DD]" : "bg-[#F0F4F9] hover:bg-[#E6E9EF]")}>
              {active && (
                <span className="absolute inset-0">
                  {[0, 1, 2, 3].map((i) => (
                    <img key={i} src={home("cat-all-bg.svg")} alt="" className="absolute left-[0.94px] top-[0.94px] size-[62px]" />
                  ))}
                  <img src={home("cat-all-bg2.svg")} alt="" className="absolute left-[0.94px] top-[0.94px] size-[62px]" />
                </span>
              )}
              {c.tag && (
                <>
                  <img src={home("cat-postpaid-tag.svg")} alt="" className="absolute left-[0.26px] top-[46.17px] h-[17.835px] w-[63.487px]" />
                  <span className="absolute left-[32.5px] top-[47.88px] -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold italic leading-[12px] text-[#04388B]">Unlimited</span>
                </>
              )}
              <img src={home(c.icon)} alt="" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: c.w, height: c.h }} />
            </span>
            <span className="ct-label flex h-7 flex-col items-center justify-start gap-2">
              <span className={cn("whitespace-nowrap text-[12px] leading-[14px] text-[#292C31]", active ? "font-bold" : "font-normal")}>{c.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PackStatus({ ctx }: { ctx: Ctx }) {
  const ease = useHeroEase();
  const p = ctx.pack;
  return (
    <div className="bg-[#F0F4F9] px-4 pb-4 pt-[22px]">
      <motion.div className="flex flex-col gap-4 origin-top" style={ease}>
        <div className={cn("relative flex flex-col items-center gap-5 rounded-[16px] px-4 pb-6 pt-5 drop-shadow-[0_4px_6px_rgba(0,0,0,0.04)]", CARD)}>
          <div className="absolute left-1/2 top-[-7px] -translate-x-1/2">
            <ClipTag size="lg" tone={p ? "green" : "red"}>{p ? "Pack Active" : "Pack Status"}</ClipTag>
          </div>
          <div className="flex w-full items-center gap-4">
            <div className="flex flex-1 items-center gap-1">
              <span className="relative size-4">
                {__DEMO__ ? <span className="absolute left-[3px] top-[3px] size-[10px] rounded-full bg-[#FD2F36]" /> : <img src={home("nba-prepaid.svg")} alt="" className="absolute left-[1.33px] top-[1.33px] size-[13.33px]" />}
              </span>
              <p className="text-[12px] font-semibold leading-[14px] text-[#FD2F36]">Prepaid</p>
            </div>
            <p className="flex-1 text-right text-[12px] font-semibold leading-[14px] text-[#292C31]">9876543210</p>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={p ? "on" : "off"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex w-full flex-col gap-1 pb-2 pt-1 text-center text-[14px]">
              {p ? (
                <>
                  <p className="font-bold leading-4 text-[#0F7033]">Your ₹{p.price} pack is active</p>
                  <p className="font-medium leading-5 text-[#3E4146]">
                    {p.data} · valid till {p.till}. Enjoy uninterrupted service.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold leading-4 text-[#292C31]">Your ₹399 pack is expiring today</p>
                  <p className="font-medium leading-5 text-[#3E4146]">Recharge now to avoid service interruption and continue enjoying your benefits.</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => ctx.open({ kind: "recharge", tab: "all" })} className="flex h-10 flex-1 items-center justify-center rounded-[12px] border border-[#E6E9EF] bg-white px-3 text-[14px] font-medium leading-4 text-[#485B76] hover:bg-[#F7F9FC] active:bg-[#F0F4F9]">
            Explore Packs
          </button>
          <button onClick={() => ctx.open({ kind: "recharge", tab: "popular" })} className="flex h-10 flex-1 items-center justify-center rounded-[12px] border border-black bg-black px-1 text-[14px] font-medium leading-4 text-white hover:bg-[#292C31] active:bg-[#3E4146]">
            {p ? "Recharge Again" : "Recharge Now"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function MyServices({ ctx }: { ctx: Ctx }) {
  const [show, setShow] = useState(false);
  return (
    <div className="px-4">
      <SectionTitle>my services</SectionTitle>
      <div className="mt-[14px] grid grid-cols-2 gap-2">
        <button
          onClick={() => ctx.open({ kind: "info", title: "5 Services", body: "Prepaid, Postpaid, Wi-Fi, DTH and Airtel Payments Bank are linked to this account. Your prepaid pack expires in 1 day.", cta: "View details" })}
          className={cn("relative h-[72px] min-w-0 overflow-hidden rounded-full text-left hover:brightness-[0.98] active:scale-[0.98]", CARD)}
        >
          <BrandMark className="absolute left-[9px] top-[9px] size-[52px]" />
          <p className="absolute left-[68px] right-3 top-4 truncate text-[13px] font-bold leading-[18px] text-black">5 Services</p>
          <span className="absolute left-[70px] right-4 top-[34px] h-[26px] overflow-hidden">
            <span className="mt-1 inline-flex animate-marquee whitespace-nowrap text-[12px] leading-[18px] text-[#DA9802]">
              {Array.from({ length: 4 }, (_, i) => (
                <span key={i} className="pr-6">
                  Prepaid expiring in 1 day
                </span>
              ))}
            </span>
          </span>
        </button>
        <button
          onClick={() => {
            setShow((s) => !s);
            if (!show) ctx.toast("Balance shown · tap again to hide");
          }}
          className={cn("relative h-[72px] min-w-0 rounded-full text-left hover:brightness-[0.98] active:scale-[0.98]", CARD)}
          aria-label="Airtel Payments Bank balance"
        >
          <img src={home("svc-bank-circle.svg")} alt="" className="absolute left-[9px] top-[9px] size-[52px]" />
          {__DEMO__ ? <BrandMark className="absolute left-5 top-5 size-[31px] text-[13px]" /> : <img src={home("svc-bank.png")} alt="" className="absolute left-5 top-5 size-[31px] object-cover" />}
          <p className="absolute left-[68px] right-3 top-4 text-[13px] font-bold leading-[18px] text-black">XXX9929</p>
          <p className="absolute left-[68px] top-9 text-[13px] leading-[18px] text-[#656565]">₹</p>
          {show ? (
            <span className="absolute left-[80px] top-9 text-[13px] font-semibold leading-[18px] text-[#292C31]">12,480.50</span>
          ) : (
            <span className="absolute left-[80px] top-[39px] flex">
              {[0, 1, 2, 3].map((i) => (
                <img key={i} src={home("svc-asterisk.svg")} alt="" className="size-3" />
              ))}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

const BUY = [
  { l: "Insta EMI Card", i: "buy-emi.png", d: "Shop now, pay later with no-cost EMIs on 1,000+ brands." },
  { l: "Gold Loan", i: "buy-gold.png", d: "Instant loans against your gold at low interest, disbursed in 30 minutes." },
  { l: "Credit Card", i: "buy-credit.png", d: "Lifetime-free credit card with up to 25% cashback on bills and recharges." },
  { l: "Fixed Deposit", i: "buy-fd.png", d: "Earn up to 7.5% p.a. with deposits starting at ₹1,000." },
  { l: "Refer Wi-Fi", i: "buy-referwifi.png", tag: "₹300 off", d: "Refer a friend to Wi-Fi and get ₹300 off on your next bill." },
  { l: "Postpaid", i: "buy-postpaid.png", d: "Unlimited 5G, family add-ons and OTTs, starting at ₹449/month." },
  { l: "IPTV", i: "buy-iptv.png", d: "350+ TV channels and 20+ OTTs on your Wi-Fi." },
  { l: "Bundle your services", i: "buy-bundle.png", d: "Combine mobile, Wi-Fi and DTH under one bill and save more." },
  { l: "Personal Loan", i: "buy-loan.png", d: "Instant personal loans with quick approval and flexible EMIs." },
  { l: "Open Bank Account", i: "buy-bank.png", d: "Open an Airtel Payments Bank savings account in minutes, fully digital." },
  { l: "New Prepaid", i: "buy-prepaid.png", d: "Get a new prepaid SIM delivered to your door in 60 minutes." },
];

/** Columns follow the available width; on wide panes an even count (HIG: grids divide cleanly). */
function BuyProducts({ ctx, cols }: { ctx: Ctx; cols: number }) {
  return (
    <div className="flex flex-col gap-4 px-4">
      <SectionTitle action={<button onClick={() => ctx.toast("All Airtel products")} className="-mt-1 flex h-5 items-center text-[14px] font-medium leading-4 text-[#075EE8] hover:underline">View all</button>}>Buy Airtel products</SectionTitle>
      <div className="grid gap-x-4 gap-y-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
        {/* Wide home page: 10 products, 5 per row. Narrower panes: all 11 plus View all, 3 per row. */}
        {(cols === 5 ? BUY.slice(0, 10) : BUY).map((t) => (
          <GridTile key={t.l} label={t.l} img={t.i} tag={t.tag} onClick={() => ctx.open({ kind: "info", title: t.l, body: t.d, img: t.i, cta: "Get started" })} />
        ))}
        {cols !== 5 && (
          <button onClick={() => ctx.toast("All Airtel products")} className={cn("flex h-[112px] min-w-0 flex-col items-center justify-center gap-2 rounded-[16px] transition-transform hover:-translate-y-0.5 active:scale-[0.96]", CARD)}>
            <span className="flex size-9 items-center justify-center rounded-full bg-[#F0F4F9] text-[18px] text-[#075EE8]">→</span>
            <span className="text-[12px] font-semibold leading-[14px] text-[#075EE8]">View all products</span>
          </button>
        )}
      </div>
    </div>
  );
}

function ManageServices({ ctx, compact, cols = 6 }: { ctx: Ctx; compact?: boolean; cols?: number }) {
  const items = [
    { l: "Recharge", i: "ms-recharge.svg", hl: true },
    { l: "Pay Bills", i: "ms-paybill.svg" },
    { l: "Claim OTTs & More", i: "ms-claim.svg" },
    { l: "International Roaming", i: "ms-roaming.svg" },
    { l: "My Wi-Fi", i: "ms-wifi.svg" },
    { l: "Upgrade to Postpaid", i: "ms-upgrade.svg" },
    { l: "Manage Family", i: "ms-family.svg" },
    { l: "DTH Recharge", i: "cat-dth.png" },
    { l: "Bank & UPI", i: "cat-bank.png" },
    { l: "Transaction History", i: "ms-history.png" },
    { l: "My Account", i: "ms-account.png" },
    { l: "More", i: undefined },
  ];
  return (
    <div className="flex flex-col gap-4 px-4">
      <SectionTitle>Manage services</SectionTitle>
      <div className="grid justify-items-center gap-y-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
        {items.map((a) => (
          <IconAction key={a.l} label={a.l} icon={a.i} small={compact} highlight={"hl" in a} onClick={() => (a.l === "Recharge" ? ctx.open({ kind: "recharge", tab: "popular" }) : ctx.open({ kind: "info", title: a.l, body: `Manage “${a.l}” for 9876543210.`, cta: "Continue" }))} />
        ))}
      </div>
    </div>
  );
}

/**
 * Explore tile drawn at its phone size (109 x 119) and scaled as one piece to the column width,
 * so the card keeps the phone's proportions, type and artwork on every screen (phone to open Duo).
 */
function ExTile({ onClick, className, style, children }: { onClick: () => void; className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / 109 || 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <button ref={ref} onClick={onClick} className="relative aspect-[109/119] min-w-0 transition-transform hover:-translate-y-0.5 active:scale-[0.96]">
      <span className="absolute left-0 top-0 block h-[119px] w-[109px] origin-top-left" style={{ transform: `scale(${k})` }}>
        <span className={className} style={style}>{children}</span>
      </span>
    </button>
  );
}

function Explore({ ctx }: { ctx: Ctx }) {
  const go = (t: string, d: string) => ctx.open({ kind: "info", title: t, body: d, cta: "Explore" });
  const tile = "absolute inset-0 overflow-hidden rounded-[16px] text-left";
  return (
    <div className="flex flex-col gap-4 px-4">
      <SectionTitle>Explore Airtel products</SectionTitle>
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(3, minmax(0, 176px))" }}>
        <ExTile onClick={() => go("Fast Lane Postpaid", "Priority 5G network, faster customer care and premium OTTs.")} className={tile} style={{ backgroundImage: "linear-gradient(138.15deg, #E80000 4.33%, #FF4100 100%)" }}>
          <img src={home("ex-postpaid-bg.svg")} alt="" className="absolute right-0 top-0 h-[119px] w-[109px] max-w-none" />
          <img src={home("ex-fastlane.png")} alt="" className="absolute right-[18px] top-2 h-[34px] w-[31px] object-contain object-bottom" />
          <p className="absolute left-3 top-[73px] text-[11px] font-semibold leading-4 text-white">Fast Lane<br />Postpaid</p>
          <Arrow src="ex-arrow.svg" size={18} className="absolute bottom-[13px] right-[10px]" />
        </ExTile>
        <ExTile onClick={() => go("Prepaid SIM", "Get a new prepaid SIM with unlimited 5G, delivered in 60 minutes.")} className={tile} style={{ backgroundImage: "linear-gradient(138.64deg, #B41E65 4.84%, #E43387 98.16%)" }}>
          <img src={home("ex-prepaid-c1.svg")} alt="" className="absolute right-[-16px] top-[-30px] size-24 max-w-none" />
          <img src={home("ex-prepaid-c2.svg")} alt="" className="absolute right-[-3px] top-[-16px] size-[69px] max-w-none" />
          <img src={home("ex-sim.png")} alt="" className="absolute right-[10px] top-[6px] h-[37px] w-[44.6px] object-cover" />
          <p className="absolute left-3 top-[74px] text-[11px] font-semibold leading-4 text-white">Prepaid<br />SIM</p>
          <Arrow src="ex-arrow.svg" size={18} className="absolute bottom-[13px] right-[10px]" />
        </ExTile>
        <ExTile onClick={() => go("Expert Wi-Fi", "Mesh Wi-Fi with whole-home coverage, set up by an expert.")} className={cn(tile, "bg-[linear-gradient(180deg,#413982,#5B5493)]")}>
          <img src={home("ex-wifi-bg.svg")} alt="" className="absolute right-0 top-0 h-[119px] w-[109px] max-w-none" />
          <img src={home("ex-wifi.png")} alt="" className="absolute right-[11px] top-[6px] size-[37px] object-cover opacity-[0.89]" />
          <p className="absolute left-3 top-[74px] text-[11px] font-semibold leading-4 text-white">Expert<br />Wi-Fi</p>
          <Arrow src="ex-arrow.svg" size={18} className="absolute bottom-[12px] right-[10px]" />
        </ExTile>
      </div>
    </div>
  );
}

function Curated({ ctx }: { ctx: Ctx }) {
  const ref = useDragScroll<HTMLDivElement>();
  const items = [
    { src: "cur-1.png", t: "Refer Wi-Fi", d: "Get ₹300 off on your next bill when a friend gets Wi-Fi." },
    { src: "cur-2.png", t: "Special offer", d: "A curated offer, picked for you." },
  ];
  const i = useLoop(ref, items.length);
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle className="px-4">curated for you</SectionTitle>
      <div ref={ref} className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4">
        {loopItems(items).map(({ it: c, key }) => (
          <button key={key} onClick={() => ctx.open({ kind: "info", title: c.t, body: c.d, img: c.src, cta: "Refer now" })} className="shrink-0 snap-start active:scale-[0.99]">
            <img src={home(c.src)} alt="" draggable={false} className="h-[182px] w-[303px] rounded-[16px] object-cover" />
          </button>
        ))}
      </div>
      <div className="-mt-1 flex justify-center gap-1.5">
        {items.map((_, k) => (
          <span key={k} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-4 bg-[#292C31]" : "w-1.5 bg-[#CDD3DD]")} />
        ))}
      </div>
    </div>
  );
}

function TilesRow({ ctx }: { ctx: Ctx }) {
  return (
    <div className="grid grid-cols-3 gap-4 px-4">
      <GridTile label="Call Manager" img="tile-callmgr.png" onClick={() => ctx.open({ kind: "info", title: "Call Manager", body: "Block spam, set call forwarding and manage caller tunes.", img: "tile-callmgr.png", cta: "Open" })} />
      <GridTile label="Rewards & OTTs" img="tile-rewards.png" onClick={() => ctx.open({ kind: "info", title: "Rewards & OTTs", body: "Claim OTT subscriptions and rewards included with your pack.", img: "tile-rewards.png", cta: "Claim" })} />
      <GridTile label="Refer & Get ₹300" img="tile-refer.png" onClick={() => ctx.open({ kind: "info", title: "Refer & Get ₹300", body: "Invite friends and get ₹300 for every successful referral.", img: "tile-refer.png", cta: "Invite now" })} />
    </div>
  );
}

const RFO = [
  { src: "rfo-1.jpg", t: "Box Office Pack ₹200", preset: 200 },
  { src: "rfo-2.jpg", t: "3 GB/day for 3 days ₹39", preset: 39 },
];

function RechargeOthers({ ctx }: { ctx: Ctx }) {
  const ref = useDragScroll<HTMLDivElement>();
  useLoop(ref, RFO.length);
  return (
    <div className="px-1">
      <SectionTitle className="px-4" tracking={2.76}>
        Recharge for others
      </SectionTitle>
      <div ref={ref} className="no-scrollbar mt-[6px] flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4">
        {loopItems(RFO).map(({ it: c, key }) => (
          <button key={key} aria-label={c.t} onClick={() => ctx.open({ kind: "recharge", tab: "others", preset: c.preset })} className="size-[176px] shrink-0 snap-start overflow-hidden rounded-[18px] transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
            <img src={home(c.src)} alt={c.t} draggable={false} className="size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function MightLike({ ctx, fill }: { ctx: Ctx; fill?: boolean }) {
  const ref = useDragScroll<HTMLDivElement>();
  const items = [
    { src: "like-1.png", t: "Get a free SIM!", d: "Add a loved one to your family plan." },
    { src: "like-2.png", t: "Save ₹1200/year", d: "Combine services, save money." },
    { src: "like-3.png", t: "Special offer", d: "Picked for you." },
  ];
  useLoop(ref, fill ? 0 : items.length);
  return (
    <div className="flex flex-col gap-3">
      <SectionTitle className="px-5">you might like</SectionTitle>
      <div ref={ref} className={cn("no-scrollbar gap-4 px-5", fill ? "grid grid-cols-3" : "flex overflow-x-auto")}>
        {(fill ? items.map((it, k) => ({ it, k, key: it.src })) : loopItems(items)).map(({ it: c, key }) => (
          <button key={key} onClick={() => ctx.open({ kind: "info", title: c.t, body: c.d, img: c.src, cta: "Get yours" })} className={cn("overflow-hidden rounded-[16px] transition-transform hover:-translate-y-0.5 active:scale-[0.98]", fill ? "aspect-[2/3] w-full" : "h-[240px] w-[160px] shrink-0")}>
            <img src={home(c.src)} alt="" draggable={false} className="size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Fresh({ ctx }: { ctx: Ctx }) {
  const ref = useDragScroll<HTMLDivElement>();
  const cards = [
    { src: "fresh-1.png", t: "Get ₹100 back", d: "Pay bills via UPI and get ₹100 cashback." },
    { src: "fresh-2.png", t: "Watch CN Classics", d: "Add CN Classics on channel 445 for ₹59/month." },
    { src: "fresh-3.png", t: "Your Safety Report is ready", d: "See spam calls and fraud links blocked this month." },
  ];
  const active = useLoop(ref, cards.length);
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle className="px-4">featuring fresh</SectionTitle>
      <div ref={ref} className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4">
        {loopItems(cards).map(({ it: c, key }) => (
          <button key={key} onClick={() => ctx.open({ kind: "info", title: c.t, body: c.d, img: c.src, cta: "Add now" })} className="h-[274px] w-[264px] shrink-0 snap-start active:scale-[0.99]">
            <img src={home(c.src)} alt={c.t} draggable={false} className="size-full" />
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-1.5">
        {cards.map((_, k) => (
          <span key={k} className={cn("h-1.5 rounded-full", k === Math.min(active, cards.length - 1) ? "w-4 bg-[#292C31]" : "w-1.5 bg-[#CDD3DD]")} />
        ))}
      </div>
    </div>
  );
}

function Claim({ ctx }: { ctx: Ctx }) {
  const ref = useDragScroll<HTMLDivElement>();
  const [claimed, setClaimed] = useState<string[]>([]);
  const cards = [
    { logo: "show-adobe.png", t: "Adobe Express", d: ["12 months for FREE", "worth ₹4000"] },
    { logo: "show-netflix.png", t: "Netflix", d: ["1 month FREE", "worth ₹999"] },
    { logo: "show-third.png", t: "More benefits", d: ["New benefits every month"] },
  ];
  return (
    <div className="relative h-[374px] w-full overflow-hidden">
      {/* HIG: a background can span the full width while scrolling content stays inset */}
      <img src={home("show-bg.png")} alt="" className="absolute inset-0 size-full object-cover object-left" />
      <p className="absolute left-[22px] top-[63px] text-[42px] font-bold leading-[50px] tracking-[-0.63px] text-white">Claim</p>
      <p className="absolute left-[25px] top-[117px] text-[12px] font-bold uppercase leading-normal tracking-[4px] text-white">your benefits</p>
      <div ref={ref} className="no-scrollbar absolute bottom-6 left-0 right-0 flex gap-3 overflow-x-auto px-4">
        {cards.map((c) => {
          const done = claimed.includes(c.t);
          return (
            <button
              key={c.t}
              onClick={() => {
                if (done) return;
                setClaimed((x) => [...x, c.t]);
                ctx.toast(`${c.t} claimed — check your email`);
              }}
              className="flex h-[180px] w-[158px] shrink-0 flex-col items-start gap-3 rounded-[16px] border border-white bg-white/10 p-4 text-left shadow-[0_4px_12px_rgba(0,0,0,0.04)] backdrop-blur-[2px] transition-colors hover:bg-white/20"
            >
              <img src={home(c.logo)} alt="" draggable={false} className="size-12 rounded-[4px] object-cover" />
              <span className="flex w-full flex-col gap-3">
                <span className="flex flex-col gap-1 text-white">
                  <span className="text-[14px] font-bold leading-5">{c.t}</span>
                  <span className="text-[12px] leading-[18px]">
                    {c.d.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-[11px] font-bold uppercase leading-[14px] text-white">{done ? "Claimed ✓" : "Claim now"}</span>
                  {!done && <Arrow src="show-arrow.svg" size={16} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Airtel Insider Perks: a floating promo card with a dismiss button. On the rail poses it sits in the
 * bottom-trailing corner of the content, right beside the vertical bar; in portrait it floats above the
 * bottom bar. Its width follows the display (outer is narrow, inner is wide).
 */
function InsiderPerks({ mode, onOpen, lift }: { mode: Mode; onOpen: () => void; lift: number }) {
  const w = mode === "outer" ? 108 : mode === "portrait" ? 132 : 124;
  const right = mode === "portrait" ? 16 : RAIL + 10;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 12 }}
      transition={{ type: "spring", visualDuration: 0.35, bounce: 0.2 }}
      className="absolute z-[25] origin-bottom-right"
      style={{ right, bottom: lift, width: w }}
    >
      <button aria-label="Airtel Insider Perks" onClick={onOpen} className="block w-full overflow-hidden rounded-[14px] shadow-[0_8px_24px_rgba(41,44,49,0.22)] active:scale-[0.98]">
        <img src={home("insider-perks.png")} alt="" draggable={false} className="block aspect-[362/540] w-full scale-[1.025] object-cover" />
      </button>
      <button
        aria-label="Dismiss Insider Perks"
        onClick={() => store.set({ perks: false })}
        className="absolute -right-2.5 -top-8 flex size-7 items-center justify-center rounded-full bg-[#696B6F] text-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] hover:bg-[#3E4146]"
      >
        <X className="size-4" strokeWidth={2.5} />
      </button>
    </motion.div>
  );
}

/* ---------------- Controls ---------------- */

const NAV = [
  { l: "Manage", i: "bn-manage.svg" },
  { l: "Finance", i: "bn-finance.svg" },
  { l: "Family", i: "bn-family.svg" },
  { l: "Ask Us", i: "bn-askus.svg" },
];

/** Tab icon: red when selected, black otherwise; the new selection lands with a small pop. */
function NavIcon({ n, k, active }: { n: (typeof NAV)[number]; k: number; active: boolean }) {
  // Pop only when the selection changes after mount — not when a pose change or the fold ghosts remount the bar.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  if (k === 0 && __DEMO__) return <BrandMark className="size-[21px] text-[11px]" />;
  const base = n.i.replace(".svg", "");
  return (
    <motion.img
      key={active ? "on" : "off"}
      src={home(`${base}-${active ? "on" : "off"}.svg`)}
      alt=""
      className="size-[21px] object-contain"
      initial={active && mounted.current ? { scale: 0.6, opacity: 0.4 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", visualDuration: 0.4, bounce: 0.55 }}
    />
  );
}

/** Horizontal bars (inner display in portrait) — the original Bottom Nav_Refresh ✅. */
function BottomNav({ nav, setNav, hidden }: { nav: string; setNav: (n: string) => void; hidden: boolean }) {
  return (
    <motion.nav animate={{ y: hidden ? 110 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 40 }} className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[152px]">
      <div className="absolute bottom-0 h-[120px] w-full bg-[linear-gradient(180deg,rgba(247,249,252,0)_10%,#F7F9FC_38.17%,#F7F9FC_80.42%)]" />
      <div className="pointer-events-auto absolute left-1/2 top-16 h-16 w-[343px] -translate-x-1/2 rounded-full border border-[#E6F0FF] bg-white shadow-[0_6px_20px_rgba(41,44,49,0.06)]">
        <div className="relative flex h-16 items-center gap-[34px] px-8 py-1">
          {NAV.map((n, k) => {
            const active = nav === n.l;
            return (
              <button key={n.l} onClick={() => setNav(n.l)} className="relative flex size-11 shrink-0 flex-col items-center justify-center">
                {active && <span className="absolute left-[-28px] top-[-7px] h-14 w-[100px] rounded-full border border-[#E6F0FF] bg-[#FBFCFD]" />}
                <span className="relative flex size-8 items-center justify-center">
                  <NavIcon n={n} k={k} active={active} />
                </span>
                <span className={cn("relative whitespace-nowrap text-[10px] leading-3", active ? "font-bold text-[#FD2F36]" : "font-normal text-[#292C31]")}>{n.l}</span>
              </button>
            );
          })}
        </div>
      </div>
    </motion.nav>
  );
}

/**
 * Vertical controls on the trailing edge (HIG "Vertical controls"), top to bottom:
 * Dynamic Island / camera · status bar · toolbar (primary navigation first) · tab bar.
 */
function Rail({ nav, setNav, toolbar }: { nav: string; setNav: (n: string) => void; toolbar: { label: string; icon: React.ReactNode; onClick: () => void; tone?: "pill" }[] }) {
  return (
    <aside className="absolute inset-y-0 right-0 z-30 flex w-[64px] flex-col items-center pb-5 pt-[64px]">
      {/* status bar, vertical */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-[13px] font-semibold text-black">9:41</span>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="#000" strokeWidth="1.6" strokeDasharray="22 4 2 4 2 4 2 4" />
          <path d="M12 9.6c1.5 0 2.8.6 3.8 1.5l.8-.9a6.6 6.6 0 0 0-9.2 0l.8.9c1-.9 2.3-1.5 3.8-1.5Zm0 2.3c.9 0 1.6.3 2.2.9l.8-.9a4.4 4.4 0 0 0-6 0l.8.9c.6-.6 1.3-.9 2.2-.9Zm0 2.2c.4 0 .7.1 1 .4L12 15.6l-1-1.1c.3-.3.6-.4 1-.4Z" fill="#000" />
        </svg>
      </div>
      {/* toolbar */}
      <div className="mt-4 flex flex-col gap-2">
        {toolbar.map((t) => (
          <button key={t.label} title={t.label} aria-label={t.label} onClick={t.onClick} className={cn("flex size-11 items-center justify-center rounded-full text-[#292C31] active:scale-95", t.tone === "pill" ? "border border-[#E6E9EF] bg-[#F0F4F9]" : "border border-white bg-[linear-gradient(180deg,#FFFFFF,#F3F5F8)] shadow-[0_2px_8px_rgba(41,44,49,0.10)] hover:bg-[#F0F4F9]")}>
            {t.icon}
          </button>
        ))}
      </div>
      <div className="flex-1" />
      {/* tab bar, vertical */}
      <div className="flex flex-col gap-1 rounded-full border border-[#E6F0FF] bg-white p-1 shadow-[0_4px_14px_rgba(41,44,49,0.10)]">
        {NAV.map((n, k) => {
          const active = nav === n.l;
          return (
            <button key={n.l} title={n.l} aria-label={n.l} onClick={() => setNav(n.l)} className="relative flex size-11 items-center justify-center rounded-full">
              {active && <span className="absolute inset-0 rounded-full bg-[#F0F4F9]" />}
              <span className="relative">
                <NavIcon n={n} k={k} active={active} />
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

const MenuIcon = () => <img src={home("nav-menu.svg")} alt="" className="h-[11.42px] w-[17.2px]" />;

/* ---------------- Screen ---------------- */

/** `width` overrides the display width (the full-width browser view stretches the open layout end to end). */
/** Info-card titles that are really "buy a new connection": they open the Postpaid/Prepaid journey. */
const JOURNEY: Record<string, "postpaid" | "prepaid"> = {
  Postpaid: "postpaid",
  "Fast Lane Postpaid": "postpaid",
  "Upgrade to Postpaid": "postpaid",
  "New Connections": "postpaid",
  "New Prepaid": "prepaid",
  "Prepaid SIM": "prepaid",
};

type HomeProps = { mode: Mode; showRegions: boolean; ghost?: boolean; width?: number };

/**
 * Open Duo: the menu stays docked on the left, about 3/4 of the left page, and the home app fills the rest.
 * The menu button folds the docked menu away and brings it back. Other poses draw the screen as before.
 */
export function Home(props: HomeProps) {
  const [dock, setDock] = useState(true);
  if (props.mode !== "open" && props.mode !== "wide") return <HomeScreen {...props} />;
  const W = props.width ?? SIZES.wide.w;
  const MW = Math.round((W / 2) * 0.75);
  const spring = { type: "spring" as const, stiffness: 320, damping: 38 };
  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-white", props.ghost && "pointer-events-none")}>
      <motion.aside initial={false} animate={{ x: dock ? 0 : -MW }} transition={spring} className="absolute inset-y-0 left-0 z-10 border-r border-[#E6E9EF] bg-white" style={{ width: MW }}>
        <MenuPanel />
      </motion.aside>
      <motion.div initial={false} animate={{ left: dock ? MW : 0 }} transition={spring} className="absolute inset-y-0 right-0">
        <HomeScreen {...props} width={dock ? W - MW : W} onMenu={() => setDock((d) => !d)} />
      </motion.div>
    </div>
  );
}

function HomeScreen({ mode: pose, showRegions, ghost, width, onMenu }: HomeProps & { onMenu?: () => void }) {
  // The open phone shows one stretched, full-width screen (no split view).
  const mode: Mode = pose === "open" ? "wide" : pose;
  const tab = useStore((s) => s.tab);
  const nav = useStore((s) => s.nav);
  const detail = useStore((s) => s.detail);
  const pack = useStore((s) => s.pack);
  const pp = useStore((s) => s.pp);
  const perks = useStore((s) => s.perks);
  const setTab = (t: string) => store.set({ tab: t });
  const setNav = (n: string) => {
    store.setRatio(0);
    store.set({ nav: n, detail: null });
  };
  const setDetail = (d: DetailSpec | null) => store.set({ detail: d });
  const setPack = (p: Pack) => store.set({ pack: p });
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [toastMsg, setToast] = useState<{ id: number; t: string } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const leadRef = useRef<HTMLDivElement>(null);

  const toast = (t: string) => setToast({ id: Date.now(), t });
  // Every button that sells a new Postpaid or Prepaid connection starts the full journey, not an info card.
  const openDetail = (d: DetailSpec | null) => {
    const k = d?.kind === "info" ? JOURNEY[d.title] : undefined;
    if (k) { setDetail(null); return openPostpaid(undefined, k); }
    setDetail(d);
  };
  const ctx: Ctx = { open: openDetail, toast, pack };
  const inner = mode === "book";
  const w = width ?? SIZES[mode].w;
  // Pane geometry on the inner display (landscape). Fully open: narrower leading pane.
  // Partially folded: both panes match the two halves and avoid the folding region.
  const lead = mode === "book" ? w / 2 - FOLD / 2 : w / 2;
  const trailX = mode === "book" ? w / 2 + FOLD / 2 : w / 2 + 1;
  const trailW = w - RAIL - trailX;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = store.get().ratio * (el.scrollHeight - el.clientHeight);
    // ?scroll=600 scrolls every pane on load (for reviewing long screens)
    const y = Number(new URLSearchParams(location.search).get("scroll") || 0);
    if (y) setTimeout(() => document.querySelectorAll<HTMLElement>("[data-screen] .overflow-y-auto").forEach((n) => (n.scrollTop = y)), 50);
  }, [mode]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const y = el.scrollTop;
    if (!ghost) store.setRatio(y / Math.max(1, el.scrollHeight - el.clientHeight));
  };
  const changeTab = (t: string) => {
    if (t === "Postpaid" || t === "Prepaid") return openPostpaid(undefined, t === "Prepaid" ? "prepaid" : "postpaid"); // new connection journey
    if (store.get().pp) store.set({ pp: null }); // another tab from inside the journey leaves it
    setTab(t);
    if (t !== "All") toast(`Showing ${t} services`);
  };

  // Toolbar items. Top of the vertical axis is reserved for primary navigation (Close / Back).
  // Rail toolbar keeps only primary navigation (Close). Menu, Search and Scan QR sit on the top row (Top Nav ✅).
  // Search and Scan QR live on the trailing rail (closed / open / book); portrait has no rail, so they stay in its top bar.
  const railActions = mode !== "portrait" && nav === "Manage" && !pp;
  const toolbar = [
    ...(detail && inner ? [{ label: "Close", icon: <X className="size-5" />, onClick: () => setDetail(null) }] : []),
    ...(railActions
      ? [
          { label: "Search", icon: <img src={home("nav-search.svg")} alt="" className="size-[22px]" />, onClick: () => setSearch(true) },
          { label: "Scan QR", icon: <ScanQrCode className="size-[22px]" strokeWidth={1.75} />, onClick: () => toast("Camera opens to scan a QR code") },
        ]
      : []),
  ];
  const topBar = (
    <header className="flex h-[69px] shrink-0 items-center px-5">
      <button aria-label="Open menu" onClick={() => (onMenu ? onMenu() : setMenu(true))} className="rounded-full p-1 hover:bg-black/5">
        <span className="flex size-8 items-center justify-center">
          <MenuIcon />
        </span>
      </button>
      <div className="flex-1" />
      {!railActions && (
        <>
          <button aria-label="Search" onClick={() => setSearch(true)} className="rounded-full p-1 hover:bg-black/5">
            <span className="flex size-8 items-center justify-center">
              <img src={home("nav-search.svg")} alt="" className="size-[26.67px]" />
            </span>
          </button>
          <button aria-label="Scan QR" onClick={() => toast("Camera opens to scan a QR code")} className="ml-1 active:opacity-70">
            <img src={home("nav-scanqr.png")} alt="" className="h-10 w-[100px] object-contain" />
          </button>
        </>
      )}
    </header>
  );

  const manage = nav === "Manage";
  const primary = (
    <>
      <PackStatus ctx={ctx} />
      <MyServices ctx={ctx} />
      <ManageServices ctx={ctx} cols={mode === "outer" ? 4 : 6} />
    </>
  );
  const discover = (cols: number) => (
    <>
      <BuyProducts ctx={ctx} cols={cols} />
      <Explore ctx={ctx} />
      <Curated ctx={ctx} />
      <TilesRow ctx={ctx} />
      <RechargeOthers ctx={ctx} />
      <MightLike ctx={ctx} />
      <Fresh ctx={ctx} />
      <Claim ctx={ctx} />
    </>
  );

  // Finance / Family / Ask Us: each tab gives a top, a primary part and a secondary part.
  const tabCtx: TabCtx = { open: openDetail, toast, menu: () => (onMenu ? onMenu() : setMenu(true)) };
  const other: TabScreen | null = manage ? null : nav === "Finance" ? financeScreen(tabCtx) : nav === "Family" ? familyScreen(tabCtx) : askUsScreen(tabCtx);
  // Homepage scroll interaction (top nav leaves, tabs pin and shrink, bottom nav follows the scroll).
  const chrome = useScrollChrome(inner ? leadRef : scroller, [mode, nav, !!pp]);
  const navHidden = chrome.navHidden;
  const tabsNode = other ? other.tabs : <CategoryTabs tab={tab} setTab={changeTab} />;
  const headerNode = other ? other.top : topBar;
  const sTop = tabsNode ? <StickyTop chrome={chrome} top={0} header={headerNode} tabs={tabsNode} /> : headerNode;
  const sPrimary = other ? other.primary : primary;
  const sSecondary = other ? other.secondary : discover(3);
  const fab = other?.fab;

  let body: React.ReactNode;
  if (mode === "outer") {
    // Closed: compact width, single column, controls on the trailing rail.
    body = (
      <>
        <div key={nav} ref={scroller} onScroll={onScroll} className={cn("no-scrollbar absolute inset-y-0 left-0 overflow-y-auto overflow-x-hidden pt-[6px]", fab ? "pb-24" : "pb-10")} style={{ right: RAIL }}>
          {sTop}
          <div className="flex flex-col gap-8">
            {sPrimary}
            {sSecondary}
          </div>
        </div>
        {fab && <div className="absolute bottom-6 z-20 flex justify-center" style={{ left: 0, right: RAIL }}>{fab}</div>}
      </>
    );
  } else if (inner) {
    body = (
      <>
        {/* Leading pane (primary). Its own controls sit at the top of the pane, like Mail's list. */}
        <div key={`lead-${nav}`} ref={leadRef} className="no-scrollbar absolute inset-y-0 left-0 overflow-y-auto overflow-x-hidden border-r border-[#E6E9EF] bg-white pb-10 pt-[6px]" style={{ width: lead }}>
          {sTop}
          <div className="flex flex-col gap-8">{sPrimary}</div>
        </div>
        
        {/* Trailing pane (secondary), or the detail of what was tapped. */}
        <div key={`trail-${nav}`} ref={scroller} onScroll={onScroll} className="no-scrollbar absolute inset-y-0 overflow-y-auto overflow-x-hidden bg-white pb-10 pt-[30px]" style={{ left: trailX, width: trailW }}>
          <div className={cn("flex flex-col gap-8", fab && "pb-16")}>{sSecondary}</div>
        </div>
        {/* Floating action sits on the trailing (secondary) pane, clear of the fold */}
        {fab && <div className="absolute bottom-6 z-20 flex justify-center" style={{ left: trailX, width: trailW }}>{fab}</div>}
      </>
    );
  } else {
    // One full-width page: the inner display in portrait (horizontal bars), or open flat in "wide" (rail on the side).
    const wide = mode === "wide";
    body = (
      <>
      <div key={nav} ref={scroller} onScroll={onScroll} className={cn("no-scrollbar absolute inset-y-0 left-0 overflow-y-auto overflow-x-hidden", wide ? "pb-10 pt-[6px]" : "pb-[150px] pt-[44px]")} style={{ right: wide ? RAIL : 0 }}>
        {other ? (
          <>
            {sTop}
            <div className="flex flex-col gap-8">
              {sPrimary}
              {sSecondary}
            </div>
          </>
        ) : wide ? (
          // Full width: the main home page as is, every section full width one under another.
          <>
            {sTop}
            <div className="flex flex-col gap-8">
              {primary}
              {discover(5)}
            </div>
          </>
        ) : (
          <>
            {sTop}
            <PackStatus ctx={ctx} />
            <div className="mt-8">
              <MyServices ctx={ctx} />
            </div>
            {/* Paired rows of similar height, so neither column leaves a hole beside the other */}
            <div className="mt-8 grid grid-cols-2 items-start gap-x-2">
              <div className="flex min-w-0 flex-col gap-8">
                <ManageServices ctx={ctx} compact cols={4} />
                <TilesRow ctx={ctx} />
              </div>
              <div className="min-w-0">
                <BuyProducts ctx={ctx} cols={3} />
              </div>
            </div>
            <div className="mt-8 grid grid-cols-2 items-start gap-x-2">
              <div className="min-w-0">
                <Explore ctx={ctx} />
              </div>
              <div className="min-w-0">
                <RechargeOthers ctx={ctx} />
              </div>
            </div>
            <div className="mt-8 flex flex-col gap-8">
              <Curated ctx={ctx} />
              <MightLike ctx={ctx} fill />
              <Fresh ctx={ctx} />
              <Claim ctx={ctx} />
            </div>
          </>
        )}
      </div>
      {fab && (wide ? <div className="absolute bottom-6 left-0 z-20 flex justify-center" style={{ right: RAIL }}>{fab}</div> : !navHidden && <div className="absolute inset-x-0 bottom-[116px] z-20 flex justify-center">{fab}</div>)}
      </>
    );
  }

  if (pp) {
    // The menu and the top tabs stay; the red bar slides to Postpaid / Prepaid and the journey opens below.
    const journey = (
      <>
        <div className="shrink-0 bg-white">
          {topBar}
          <CategoryTabs tab={pp.kind === "prepaid" ? "Prepaid" : "Postpaid"} setTab={changeTab} />
        </div>
        <motion.div initial={ghost ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className="relative min-h-0 flex-1 overflow-hidden border-t border-[#E6E9EF]">
          <PostpaidFlow ghost={ghost} />
        </motion.div>
      </>
    );
    body =
      mode === "outer" || mode === "wide" ? (
        <div className="absolute inset-y-0 left-0 flex flex-col overflow-hidden" style={{ right: RAIL }}>
          {journey}
        </div>
      ) : inner ? (
        <PostpaidSplit leadW={lead} trailX={trailX} trailW={trailW} ghost={ghost} />
      ) : (
        <div className="absolute inset-x-0 bottom-0 top-[44px] flex flex-col overflow-hidden">{journey}</div>
      );
  }

  body = <ScrollYProvider value={chrome.y}>{body}</ScrollYProvider>;

  return (
    <div data-screen className={cn("relative h-full w-full overflow-hidden bg-white", ghost && "pointer-events-none")} {...(ghost ? { inert: "" } : {})}>
      {body}

      {mode === "portrait" ? (
        <>
          <StatusBar className="absolute inset-x-0 top-0 z-30 bg-white" />
          {!pp && <BottomNav nav={nav} setNav={setNav} hidden={navHidden && !detail} />}
        </>
      ) : (
        <Rail nav={nav} setNav={setNav} toolbar={toolbar} />
      )}

      <AnimatePresence>
        {perks && nav === "Manage" && !pp && !detail && (
          <InsiderPerks
            key="perks"
            mode={mode}
            lift={mode === "portrait" ? (navHidden ? 28 : 116) : 24}
            onOpen={() => setDetail({ kind: "info", title: "Airtel Insider Perks", body: "Exclusive deals from Cinépolis, Croma and more, unlocked with your Airtel plan.", img: "insider-perks.png", cta: "Explore perks" })}
          />
        )}
      </AnimatePresence>

      {/* Folding region: kept clear when partially folded */}
      {mode === "book" && <div className="pointer-events-none absolute inset-y-0 z-[35] bg-[linear-gradient(90deg,#EEF1F5,#E2E6EC_50%,#EEF1F5)]" style={{ left: w / 2 - FOLD / 2, width: FOLD }} />}

      {showRegions && <Regions mode={mode} />}

      <DetailPanel open={!!detail} pane={inner ? { left: trailX, width: trailW } : null} onClose={() => setDetail(null)}>
        {detail && (
          <Detail
            spec={detail}
            onClose={() => setDetail(null)}
            onRecharged={(p) => {
              setPack(p);
              toast(`Recharge of ₹${p.price} successful`);
            }}
            toast={toast}
            hideClose={inner}
          />
        )}
      </DetailPanel>
      <MenuDrawer open={menu} onClose={() => setMenu(false)} />
      <SearchOverlay open={search} onClose={() => setSearch(false)} onPick={(d) => { setSearch(false); openDetail(d); }} />
      <Toast msg={toastMsg} onDone={() => setToast(null)} area={inner ? { left: trailX, width: trailW } : null} bottom={mode === "portrait" ? 104 : 24} />
    </div>
  );
}

/** Overlay of the HIG reserved regions and control areas for the current pose. */
function Regions({ mode }: { mode: Mode }) {
  const { w } = SIZES[mode];
  const tag = "absolute rounded bg-[#075EE8] px-1.5 py-0.5 text-[10px] font-semibold text-white";
  return (
    <div className="pointer-events-none absolute inset-0 z-[90]">
      {mode !== "portrait" && (
        <div className="absolute inset-y-0 right-0 border-l border-dashed border-[#075EE8] bg-[#075EE8]/[0.07]" style={{ width: RAIL }}>
          <span className={cn(tag, "bottom-[260px] right-[3px] [writing-mode:vertical-rl]")}>Controls on the vertical axis</span>
        </div>
      )}
      {mode === "outer" && (
        <div className="absolute right-[10px] top-[10px] size-[44px] rounded-full border-2 border-dashed border-[#FD2F36] bg-[#FD2F36]/10">
          <span className={cn(tag, "right-[50px] top-3 whitespace-nowrap bg-[#FD2F36]")}>Outer camera region</span>
        </div>
      )}
      {mode === "open" && (
        <div className="absolute inset-y-0 border-x border-dashed border-[#A0A2A4]" style={{ left: w / 2 - 13, width: 26 }}>
          <span className={cn(tag, "left-1/2 top-1/2 -translate-x-1/2 whitespace-nowrap bg-[#696B6F]")}>Hinge · pane split</span>
        </div>
      )}
      {mode === "book" && (
        <div className="absolute inset-y-0 border-x border-dashed border-[#FD2F36] bg-[#FD2F36]/10" style={{ left: w / 2 - FOLD / 2, width: FOLD }}>
          <span className={cn(tag, "left-1/2 top-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FD2F36]")}>Folding region</span>
        </div>
      )}
      {(mode === "open" || mode === "book") && (
        <>
          <span className={cn(tag, "left-3 top-[6px]")}>Leading pane · primary</span>
          <span className={cn(tag, "top-[6px]")} style={{ left: (mode === "book" ? w / 2 + FOLD / 2 : w / 2) + 12 }}>
            Trailing pane · secondary
          </span>
        </>
      )}
      {mode === "portrait" && <span className={cn(tag, "left-1/2 top-[48px] -translate-x-1/2")}>Inner display in portrait · horizontal bars</span>}
      {mode === "wide" && <span className={cn(tag, "left-3 top-[6px]")}>Inner display open · one full-width page</span>}
    </div>
  );
}
