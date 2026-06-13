// Stat-card deep-dive content — the rich "Full-Page Glass Modal" data that the
// original design opened when a profile stat tile was clicked. Ported verbatim
// from the legacy build's DEEP_DIVE_DATA so the migrated app restores the same
// Academic Performance / Program Details / Work Experience / Certifications
// views. Header values are overlaid with live profile data at render time
// (see StatDetailModal); everything here is the static, design-owned content.

export type StatKey = "gpa" | "major" | "exp" | "osha";

export interface DDTableRow {
  label: string;
  value: string;
  note?: string;
}

export interface DDIconItem {
  icon: string;
  label: string;
}

export interface DDTimelineItem {
  date: string;
  role: string;
  org: string;
  icon: string;
  color: string;
  desc: string;
}

export type DDSection =
  | { heading: string; type: "text"; body: string }
  | { heading: string; type: "table" | "gpa-table"; rows: DDTableRow[] }
  | { heading: string; type: "tags"; items: string[] }
  | { heading: string; type: "icon-list"; items: DDIconItem[] }
  | { heading: string; type: "timeline"; items: DDTimelineItem[] }
  | {
      heading: string;
      type: "cert-card";
      certName: string;
      issuedBy: string;
      issuedDate: string;
      cardNumber: string;
      status: string;
      statusColor: string;
    };

export interface StatDeepDive {
  icon: string;
  title: string;
  subtitle: string;
  /** Seed header value; overridden by live profile data where applicable. */
  value: string;
  accent: string;
  sections: DDSection[];
}

export const DEEP_DIVE: Record<StatKey, StatDeepDive> = {
  gpa: {
    icon: "fas fa-star",
    title: "Academic Performance",
    subtitle: "Cumulative GPA — Colorado State University Pueblo",
    value: "3.7",
    accent: "#ffd966",
    sections: [
      {
        heading: "Semester Breakdown",
        type: "gpa-table",
        rows: [
          { label: "Fall 2023", value: "3.5", note: "" },
          { label: "Spring 2024", value: "3.6", note: "" },
          { label: "Fall 2024", value: "3.8", note: "Dean’s List" },
          { label: "Spring 2025", value: "3.7", note: "" },
          { label: "Fall 2025", value: "3.9", note: "Dean’s List" },
          { label: "Spring 2026", value: "3.7", note: "In Progress" },
        ],
      },
      {
        heading: "Relevant Coursework",
        type: "tags",
        items: [
          "ENG 102 – Technical Writing",
          "COMM 103 – Public Speaking",
          "Construction Accounting",
          "Estimating & Cost Control",
          "Construction Materials & Methods",
          "Project Management Fundamentals",
          "Building Codes & Regulations",
          "BIM / Revit",
          "Structural Systems",
          "Construction Law & Ethics",
          "Heavy Civil Engineering",
          "Sustainable Building Practices",
        ],
      },
    ],
  },

  major: {
    icon: "fas fa-hard-hat",
    title: "Program Details",
    subtitle: "B.S. in Construction Management",
    value: "CSUP",
    accent: "#00cfff",
    sections: [
      {
        heading: "About the Program",
        type: "text",
        body: "The ACCE-accredited B.S. in Construction Management at Colorado State University Pueblo prepares students to manage the planning, design, and construction of residential, commercial, and civil projects. Graduates are sought by general contractors, project owners, and specialty subcontractors across the Rocky Mountain region and beyond.",
      },
      {
        heading: "Core Focus Areas",
        type: "tags",
        items: [
          "Project Scheduling & Controls",
          "Cost Estimating",
          "Construction Safety (OSHA)",
          "BIM & Digital Delivery",
          "Contract Administration",
          "Sustainable Construction",
          "Heavy Civil & Infrastructure",
          "Construction Law",
        ],
      },
      {
        heading: "Career Pathways",
        type: "icon-list",
        items: [
          { icon: "fas fa-tasks", label: "Project Manager" },
          { icon: "fas fa-hard-hat", label: "Superintendent" },
          { icon: "fas fa-calculator", label: "Estimator / Cost Engineer" },
          { icon: "fas fa-shield-alt", label: "Safety Manager" },
          { icon: "fas fa-drafting-compass", label: "Owner's Representative" },
          { icon: "fas fa-city", label: "Development Coordinator" },
        ],
      },
    ],
  },

  exp: {
    icon: "fas fa-briefcase",
    title: "Work Experience",
    subtitle: "Professional & leadership history",
    value: "2+ yrs",
    accent: "#a78bfa",
    sections: [
      {
        heading: "Timeline",
        type: "timeline",
        items: [
          {
            date: "May 2026 – Present",
            role: "Construction Intern",
            org: "Bryan Construction, Inc.",
            icon: "fas fa-building",
            color: "#00cfff",
            desc: "Assist project managers on active commercial builds. Responsibilities include daily site walks, RFI processing, submittal logging, material delivery coordination, and subcontractor schedule tracking.",
          },
          {
            date: "Aug 2024 – May 2025",
            role: "Events Manager",
            org: "CSUP Student Engagement Office",
            icon: "fas fa-calendar-check",
            color: "#a78bfa",
            desc: "Coordinated and executed 20+ campus events per semester. Managed vendor contracts, a 15-person volunteer team, and a $12,000 annual activity budget.",
          },
          {
            date: "May 2024 – Aug 2024",
            role: "General Laborer",
            org: "The Black Swan Pub — Interior Renovation",
            icon: "fas fa-tools",
            color: "#ffd966",
            desc: "Assisted crew on full interior renovation. Performed concrete prep, drywall framing, and finish carpentry under supervision of licensed journeymen across a 10-week project.",
          },
          {
            date: "Fall 2023 – Spring 2024",
            role: "Team Captain",
            org: "Intramural Flag Football — CSUP",
            icon: "fas fa-football-ball",
            color: "#7fffb2",
            desc: "Led team strategy and organized twice-weekly practices. Coordinated with intramural staff for facility scheduling and represented the team in the campus championship tournament.",
          },
        ],
      },
    ],
  },

  osha: {
    icon: "fas fa-certificate",
    title: "Certifications",
    subtitle: "Safety training & industry credentials",
    value: "OSHA 10",
    accent: "#7fffb2",
    sections: [
      {
        heading: "OSHA 10-Hour — General Industry",
        type: "cert-card",
        certName: "OSHA 10-Hour General Industry",
        issuedBy: "IACET-Accredited Training Provider",
        issuedDate: "December 2024",
        cardNumber: "OSHA-10-GI-2024-AR0042",
        status: "Active",
        statusColor: "#7fffb2",
      },
      {
        heading: "Additional Credentials",
        type: "icon-list",
        items: [
          { icon: "fas fa-heartbeat", label: "CPR / AED — American Red Cross (2025)" },
          { icon: "fas fa-home", label: "HBI Pre-Apprenticeship Certificate (2023)" },
          { icon: "fas fa-hard-hat", label: "OSHA 10 — Construction (planned, Summer 2026)" },
        ],
      },
      {
        heading: "On the Horizon",
        type: "tags",
        items: [
          "OSHA 30 — Construction",
          "Procore Certified User",
          "Primavera P6 Fundamentals",
          "LEED Green Associate",
        ],
      },
    ],
  },
};
