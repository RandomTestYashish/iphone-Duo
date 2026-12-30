import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BriefcaseBusiness, CalendarClock, ChevronDown, Gem, Gift, LogOut, PhoneCall, RadioTower, Settings, ShieldCheck, ShieldHalf, ShoppingBag, UserRoundPlus } from "lucide-react";
import { home } from "@/assets/home";
import { cn } from "@/utils";
import { store } from "@/store";
import { openPostpaid } from "./Postpaid";

const pp = import.meta.glob<string>("../assets/pp/airtel-safe.png", { eager: true, import: "default" });
const SAFE = Object.values(pp)[0];

type Row = { title: string; sub?: string; icon: React.ReactNode; items?: string[] };

const ic = "size-6 text-[#292C31]";
const img = (name: string) => <img src={home(name)} alt="" className="size-6" />;

/** The app menu, rebuilt from the reference screenshots (top to bottom). */
const ROWS: Row[] = [
  { title: "My Active Services", sub: "View and manage your plans & services", icon: <RadioTower className={ic} strokeWidth={1.6} />, items: ["Prepaid • 9876543210", "Postpaid • 0987654321", "Wi-Fi • 01234567897_dsl", "DTH • 0123456789876"] },
  { title: "New Connections", sub: "Buy new Postpaid, Prepaid, Wi-Fi & more", icon: <ShoppingBag className={ic} strokeWidth={1.6} />, items: ["Postpaid", "Prepaid", "Wi-Fi", "DTH"] },
  { title: "Airtel Financial Services", sub: "Apply for instant loans, credit cards, FDs", icon: <BriefcaseBusiness className={ic} strokeWidth={1.6} />, items: ["Personal Loan", "Credit Card", "Fixed Deposit", "Gold Loan"] },
  { title: "Recharge & Pay Bills", sub: "Pay for mobile, electricity, FASTag & more", icon: img("ms-recharge.svg"), items: ["Mobile Recharge", "Electricity Bill", "FASTag", "DTH Recharge"] },
  { title: "Bank and UPI", sub: "Manage your Banking and UPI services", icon: img("cat-bank.png"), items: ["Check Balance", "Pay anyone", "Airtel Payments Bank"] },
  { title: "Rewards & OTTs", sub: "Claim top OTTs, data coupons & more", icon: <Gift className={ic} strokeWidth={1.6} />, items: ["Claim OTTs & More", "Data coupons"] },
  { title: "Set Hellotunes", sub: "Set your favourite tunes for your callers", icon: <PhoneCall className={ic} strokeWidth={1.6} /> },
  { title: "Refer and Earn", sub: "Get ₹300 discount coupon on each referral", icon: <UserRoundPlus className={ic} strokeWidth={1.6} /> },
  { title: "Safety Report", sub: "Check no. of prevented fraud attempts", icon: <ShieldCheck className={ic} strokeWidth={1.6} /> },
  { title: "Airtel Insider", sub: "Claim Airtel-only perks for free", icon: <Gem className={ic} strokeWidth={1.6} /> },
  { title: "Orders & Requests", sub: "Track your orders & view status of requests", icon: <CalendarClock className={ic} strokeWidth={1.6} /> },
  { title: "Transaction History", sub: "View past payments & UPI transfers", icon: img("ms-history.png") },
  { title: "Settings", sub: "Accounts, payments & bank, privacy & security", icon: <Settings className={ic} strokeWidth={1.6} /> },
  { title: "About Airtel", sub: "Latest updates about our brand and policies", icon: <ShieldHalf className={ic} strokeWidth={1.6} />, items: ["Latest updates", "Privacy policy", "Terms & conditions"] },
  { title: "Customer Care", sub: "Customer grievance", icon: <img src={home("bn-manage-off.svg")} alt="" className="size-6" /> },
  { title: "Log Out", icon: <LogOut className={ic} strokeWidth={1.6} /> },
];

/**
 * Menu content. `leave` runs before an action that opens something else (the overlay menu closes;
 * the docked menu on the open Duo stays put).
 */
export function MenuPanel({ leave }: { leave?: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const info = (title: string, body: string) => {
    leave?.();
    setTimeout(() => store.set({ detail: { kind: "info", title, body, cta: "Continue" } }), leave ? 220 : 0);
  };
  const pick = (row: Row, item: string) => {
    if (row.title === "New Connections" && (item === "Postpaid" || item === "Prepaid")) {
      leave?.();
      return openPostpaid(undefined, item === "Prepaid" ? "prepaid" : "postpaid");
    }
    if (item.startsWith("Prepaid •")) { leave?.(); return setTimeout(() => store.set({ detail: { kind: "recharge", tab: "popular" } }), leave ? 220 : 0); }
    info(item, `${item} · ${row.title}`);
  };
  return (
    <div className="no-scrollbar h-full overflow-y-auto bg-white pb-8">
      {/* Profile */}
      <div className="px-5 pt-6">
        <div className="flex items-start justify-between">
          <span className="flex size-14 flex-col items-center justify-center rounded-full bg-[#E40000] shadow-[0_2px_8px_rgba(228,0,0,0.25)]">
            <img src={home("bn-manage-off.svg")} alt="" className="size-5 brightness-0 invert" />
            <span className="-mt-0.5 text-[11px] font-bold leading-none text-white">airtel</span>
          </span>
          <div className="flex items-center gap-4 pt-2">
            <button aria-label="Notifications" onClick={() => info("Notifications", "You have 5 new notifications.")} className="relative">
              <Bell className="size-6 text-[#292C31]" strokeWidth={1.6} />
              <span className="absolute -right-2 -top-2 flex size-[18px] items-center justify-center rounded-full border-2 border-white bg-[#075EE8] text-[10px] font-bold text-white">5</span>
            </button>
            <button aria-label="Settings" onClick={() => info("Settings", "Accounts, payments & bank, privacy & security.")}>
              <Settings className="size-6 text-[#292C31]" strokeWidth={1.6} />
            </button>
          </div>
        </div>
        <p className="mt-3 text-[16px] font-bold text-[#292C31]">Sharon Stone</p>
        <p className="text-[14px] text-[#696B6F]">9876543210</p>
        <button onClick={() => info("Profile", "Name, number, email and address.")} className="mt-1 text-[14px] font-medium text-[#075EE8]">View Profile</button>
        <p className="mt-4 pb-4 text-[14px] font-bold text-[#292C31]">
          Facing issues?{" "}
          <button onClick={() => info("Chat With Us", "Chat with Airtel support, 24x7.")} className="font-medium text-[#075EE8]">Chat With Us</button>
        </p>
      </div>
      <div className="border-t border-[#E6E9EF]" />

      {/* airtel safe */}
      <div className="px-5 py-4">
        <button onClick={() => info("Airtel Safe", "Airtel Safe is active: spam calls and fraud links are blocked for this number.")} className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#E6E9EF] bg-[linear-gradient(180deg,#FFFFFF,#F7F9FC)] shadow-[0_2px_8px_rgba(41,44,49,0.06)]">
          <span className="flex items-center gap-1.5">
            <img src={SAFE} alt="" className="size-5 mix-blend-multiply" />
            <span className="text-[15px] font-bold text-[#E40000]">airtel<span className="text-[#292C31]">safe</span></span>
          </span>
          <span className="h-6 w-px bg-[#E6E9EF]" />
          <span className="text-[15px] font-extrabold tracking-[0.5px] text-[#0F7033]">ACTIVE</span>
        </button>
      </div>

      {/* Rows */}
      {ROWS.map((r) => {
        const isOpen = open === r.title;
        return (
          <div key={r.title} className="border-b border-[#E6E9EF] last:border-b-0">
            <button
              onClick={() => (r.items ? setOpen(isOpen ? null : r.title) : r.title === "Log Out" ? info("Log Out", "You'd be signed out of the Airtel app (prototype).") : info(r.title, r.sub ?? ""))}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-[#F7F9FC]"
            >
              <span className="flex size-7 shrink-0 items-center justify-center">{r.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-bold leading-5 text-[#292C31]">{r.title}</span>
                {r.sub && <span className="mt-0.5 text-[12.5px] leading-4 text-[#696B6F]">{r.sub}</span>}
              </span>
              {r.items && <ChevronDown className={cn("size-5 shrink-0 text-[#3E4146] transition-transform", isOpen && "rotate-180")} strokeWidth={1.6} />}
            </button>
            <AnimatePresence initial={false}>
              {isOpen && r.items && (
                <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden bg-[#F7F9FC]">
                  <div className="flex flex-col py-1 pl-[64px]">
                    {r.items.map((s) => (
                      <button key={s} onClick={() => pick(r, s)} className="py-2.5 text-left text-[14px] text-[#3E4146] hover:text-black">
                        {s}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      <p className="mt-6 text-center text-[13px] text-[#696B6F]">Version 4.101.0</p>
    </div>
  );
}

/** Slide-in menu for the closed screen and portrait. */
export function MenuDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button aria-label="Close menu" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 bg-black/45" />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.6, right: 0 }}
            onDragEnd={(_, i) => (i.offset.x < -90 || i.velocity.x < -500) && onClose()}
            className="absolute inset-y-0 left-0 z-50 w-[85%] max-w-[360px] shadow-[8px_0_32px_rgba(0,0,0,0.18)]"
          >
            <MenuPanel leave={onClose} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
