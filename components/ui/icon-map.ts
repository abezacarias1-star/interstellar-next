// Font Awesome name → lucide component registry for icon names that live in
// DATA rather than JSX: resource/category definitions in lib/*, roadmap
// milestones, and per-project `iconClass` values stored in the database.
// Keeping the stored strings unchanged (tests assert on them, and DB rows
// contain them) while mapping to lucide at render time.
import {
  Award,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  Circle,
  CircleCheck,
  ClipboardList,
  Code,
  Compass,
  DraftingCompass,
  FileText,
  GitBranch,
  Handshake,
  HardHat,
  IdCard,
  Landmark,
  Laptop,
  Lightbulb,
  MailOpen,
  Megaphone,
  MessagesSquare,
  Mic,
  Network,
  PenTool,
  PieChart,
  Receipt,
  Rocket,
  Route,
  Ruler,
  Send,
  Settings,
  Shield,
  Star,
  Table,
  TriangleAlert,
  Users,
  Video,
  Wifi,
  type LucideIcon,
} from "lucide-react";

const FA_ICONS: Record<string, LucideIcon> = {
  "fa-award": Award,
  "fa-briefcase": Briefcase,
  "fa-building": Building2,
  "fa-bullhorn": Megaphone,
  "fa-certificate": BadgeCheck,
  "fa-chart-bar": BarChart3,
  "fa-chart-pie": PieChart,
  "fa-check": Check,
  "fa-check-circle": CircleCheck,
  "fa-clipboard-list": ClipboardList,
  "fa-code": Code,
  "fa-code-branch": GitBranch,
  "fa-comments": MessagesSquare,
  "fa-compass": Compass,
  "fa-diagram-project": Network,
  "fa-drafting-compass": DraftingCompass,
  "fa-envelope-open-text": MailOpen,
  "fa-exclamation-triangle": TriangleAlert,
  "fa-file-invoice-dollar": Receipt,
  "fa-file-lines": FileText,
  "fa-gear": Settings,
  "fa-handshake": Handshake,
  "fa-hard-hat": HardHat,
  "fa-helmet-safety": HardHat,
  "fa-id-card": IdCard,
  "fa-landmark": Landmark,
  "fa-laptop-code": Laptop,
  "fa-lightbulb": Lightbulb,
  "fa-microphone-lines": Mic,
  "fa-paper-plane": Send,
  "fa-pen-nib": PenTool,
  "fa-people-arrows": Users,
  "fa-project-diagram": Network,
  "fa-rocket": Rocket,
  "fa-route": Route,
  "fa-ruler-combined": Ruler,
  "fa-shield-halved": Shield,
  "fa-star": Star,
  "fa-table-cells": Table,
  "fa-video": Video,
  "fa-wifi": Wifi,
};

/**
 * Resolve a stored Font Awesome class ("fa-code", "fas fa-building", …) to
 * its lucide replacement. Unknown names fall back to a plain circle so a
 * stale DB value can never crash a render.
 */
export function faIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Circle;
  const key = name.replace(/\bfa[srb]?\b/g, "").trim();
  return FA_ICONS[key] ?? Circle;
}
