import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowTrendDown,
  faArrowTrendUp,
  faAward,
  faBars,
  faBook,
  faBookOpen,
  faBriefcase,
  faBuilding,
  faCalendarDays,
  faCertificate,
  faChalkboardUser,
  faChevronDown,
  faChevronLeft,
  faChevronRight,
  faCodeBranch,
  faCreditCard,
  faEllipsisVertical,
  faFileInvoiceDollar,
  faFileLines,
  faFolderOpen,
  faGaugeHigh,
  faGear,
  faGlobe,
  faGraduationCap,
  faHandshake,
  faIdBadge,
  faIdCard,
  faImages,
  faLandmark,
  faLayerGroup,
  faMagnifyingGlass,
  faMessage,
  faMinus,
  faMoneyBillWave,
  faMoon,
  faNewspaper,
  faPlus,
  faRightFromBracket,
  faShieldHalved,
  faSliders,
  faStar,
  faStore,
  faSun,
  faToolbox,
  faUser,
  faUserGraduate,
  faUserPlus,
  faUsers,
  faUserTie,
  faWandMagicSparkles,
  faXmark,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import {
  faBell as faBellRegular,
  faCalendar as faCalendarRegular,
  faCircleCheck as faCircleCheckRegular,
  faCircleQuestion as faCircleQuestionRegular,
  faClock as faClockRegular,
  faFilePdf as faFilePdfRegular,
} from "@fortawesome/free-regular-svg-icons";

/**
 * FontAwesome 6 Free mapping:
 * - Solid (18px) for navigation & structural icons
 * - Regular (16px) for inline/action icons
 */
const SIDEBAR_ICON_MAP: Record<string, IconDefinition> = {
  "admins-menu": faShieldHalved,
  "roles-menu": faShieldHalved,
  "users-menu": faUser,
  "coursecatg-menu": faBookOpen,
  "courses-menu": faBook,
  "batchs-menu": faChalkboardUser,
  "students-menu": faUserGraduate,
  "admission-menu": faUserPlus,
  "attendance-menu": faCalendarDays,
  "session-menu": faCalendarDays,
  "registration-menu": faIdCard,
  "bteb-menu": faCertificate,
  "cert-bteb-menu": faCertificate,
  "cert-icbd-menu": faAward,
  "icbd-menu": faAward,
  "nsda-menu": faGraduationCap,
  "nsda-registration-menu": faIdBadge,
  "nsda-cert-menu": faGraduationCap,
  "fees-menu": faCreditCard,
  "stuff-menu": faUserTie,
  "branch-menu": faCodeBranch,
  "inccatg-menu": faFolderOpen,
  "income-menu": faArrowTrendUp,
  "expcatg-menu": faMinus,
  "expance-menu": faArrowTrendDown,
  "report-menu": faFileInvoiceDollar,
  "bank-loan-menu": faLandmark,
  "investors-menu": faUsers,
  "cms-menu": faGlobe,
  "templates-menu": faLayerGroup,
  "settings-menu": faGear,
  "logs-menu": faGear,
  "slider-menu": faImages,
  "about-menu": faBuilding,
  "blogcatg-menu": faLayerGroup,
  "blogs-menu": faNewspaper,
  "seminor-menu": faCalendarDays,
  "seminorreg-menu": faUsers,
  "service-menu": faToolbox,
  "product-menu": faStore,
  "gallery-menu": faImages,
  "review-menu": faStar,
  "team-menu": faUsers,
  "story-menu": faWandMagicSparkles,
  "concern-menu": faHandshake,
  "workflow-menu": faBriefcase,
  "client-menu": faBuilding,
  "tech-menu": faGear,
};

export function NavIcon({ icon, className }: { icon: IconDefinition; className?: string }) {
  return (
    <span className="p14-icon-slot-nav">
      <FontAwesomeIcon
        icon={icon}
        className={className}
        style={{ width: 16, height: 16, fontSize: 16, flexShrink: 0 }}
      />
    </span>
  );
}

export function ActionIcon({ icon, className }: { icon: IconDefinition; className?: string }) {
  return (
    <FontAwesomeIcon
      icon={icon}
      className={className}
      style={{ width: 16, height: 16, fontSize: 15, flexShrink: 0 }}
    />
  );
}

export function getSidebarGroupIcon(groupId: string): IconDefinition {
  return SIDEBAR_ICON_MAP[groupId] || faFileLines;
}

export const FA_ICONS = {
  // Solid (Nav / Structural)
  dashboard: faGaugeHigh,
  templates: faLayerGroup,
  settings: faGear,
  publicSite: faGlobe,
  logout: faRightFromBracket,
  search: faMagnifyingGlass,
  plus: faPlus,
  menu: faBars,
  close: faXmark,
  chevronDown: faChevronDown,
  chevronRight: faChevronRight,
  chevronLeft: faChevronLeft,
  ellipsis: faEllipsisVertical,
  customize: faSliders,
  moon: faMoon,
  sun: faSun,
  trendUp: faArrowTrendUp,
  trendDown: faArrowTrendDown,
  money: faMoneyBillWave,
  users: faUsers,
  message: faMessage,
  // Regular (Inline / Actions)
  bell: faBellRegular,
  help: faCircleQuestionRegular,
  pdf: faFilePdfRegular,
  calendar: faCalendarRegular,
  clock: faClockRegular,
  check: faCircleCheckRegular,
};
