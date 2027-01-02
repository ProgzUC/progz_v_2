import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import "./Header.css";
import NotificationBell from "../../../components/common/NotificationBell/NotificationBell";
import { getAuthData } from "../../../utils/authStorage";
import { useStudentProfile } from "../../../hooks/useStudentProfile";

const NAV_GROUPS = [
    {
        label: "LEARNING",
        items: [
            { name: "Dashboard", to: "/student-dashboard", end: true, icon: "bi-grid-fill" },
            { name: "Explore Courses", to: "/student-dashboard/browse", icon: "bi-compass-fill" },
            { name: "My Courses", to: "/student-dashboard/my-courses", icon: "bi-book-half", state: { reset: true } },
            { name: "My Batches", to: "/student-dashboard/my-batches", icon: "bi-people-fill" },
            { name: "Classroom", to: "/student-dashboard/classroom", icon: "bi-camera-video-fill" },
        ],
    },
    {
        label: "PRACTICE",
        items: [
            { name: "Tasks & Assignments", to: "/student-dashboard/tasks", icon: "bi-journal-check" },
            { name: "Compiler", to: "/student-dashboard/compiler", icon: "bi-code-square" },
            { name: "Class Studio", to: "/student-dashboard/class-studio", icon: "bi-easel2-fill" },
        ],
    },
    {
        label: "TRACKING & ACCOUNT",
        items: [
            { name: "My Progress", to: "/student-dashboard/progress", icon: "bi-graph-up-arrow" },
            { name: "My Attendance", to: "/student-dashboard/my-attendance", icon: "bi-calendar-check" },
            { name: "My Projects", to: "/student-dashboard/projects", icon: "bi-folder2-open" },
            { name: "Certificates", to: "/student-dashboard/certificate", icon: "bi-award-fill" },
            { name: "Announcements", to: "/student-dashboard/announcements", icon: "bi-megaphone-fill" },
            { name: "My Profile", to: "/student-dashboard/profile", icon: "bi-person-circle" },
        ],
    },
];

const ALL_LINKS = NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.label }))
);

const PAGE_TITLES = [
    { test: (path) => path === "/student-dashboard" || path === "/student-dashboard/", title: "Dashboard", hint: "Overview of your learning journey" },
    { test: (path) => path.startsWith("/student-dashboard/browse"), title: "Explore Courses", hint: "Browse available courses and tracks" },
    { test: (path) => path.startsWith("/student-dashboard/course-details"), title: "Course Details", hint: "Curriculum, syllabus, and overview" },
    { test: (path) => path.startsWith("/student-dashboard/my-courses"), title: "My Courses", hint: "Your enrolled courses and lessons" },
    { test: (path) => path.startsWith("/student-dashboard/my-batches"), title: "My Batches", hint: "Active cohorts and class schedule" },
    { test: (path) => path.startsWith("/student-dashboard/classroom"), title: "Classroom", hint: "Live class sessions" },
    { test: (path) => path.startsWith("/student-dashboard/class-studio"), title: "Class Studio", hint: "Open a PDF on this device" },
    { test: (path) => path.startsWith("/student-dashboard/tasks/"), title: "Task Details", hint: "View instructions and submit work" },
    { test: (path) => path.startsWith("/student-dashboard/tasks"), title: "Tasks & Assignments", hint: "Your daily tasks and submissions" },
    { test: (path) => path.startsWith("/student-dashboard/compiler"), title: "Compiler", hint: "Write, run, and test code in browser" },
    { test: (path) => path.startsWith("/student-dashboard/progress"), title: "My Progress", hint: "Track milestones and course completion" },
    { test: (path) => path.startsWith("/student-dashboard/my-attendance"), title: "My Attendance", hint: "Your class attendance history" },
    { test: (path) => path.startsWith("/student-dashboard/projects"), title: "My Projects", hint: "Hands-on builds and submissions" },
    { test: (path) => path.startsWith("/student-dashboard/certificate"), title: "Certificates", hint: "Earned certificates and credentials" },
    { test: (path) => path.startsWith("/student-dashboard/announcements"), title: "Announcements", hint: "Updates from your trainers and admins" },
    { test: (path) => path.startsWith("/student-dashboard/profile"), title: "My Profile", hint: "Account details and preferences" },
];

function HeaderContent({ onLogout }) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const dropdownRef = useRef(null);
    const searchRef = useRef(null);
    const location = useLocation();
    const navigate = useNavigate();
    const authData = getAuthData();
    const { data: profile } = useStudentProfile();

    const studentName = profile?.name || authData?.user?.name || "Student";
    const studentEmail = profile?.email || authData?.user?.email || "";
    const studentAvatar = profile?.profileImage || "";
    const studentInitial = studentName.charAt(0).toUpperCase();

    const pageMeta = PAGE_TITLES.find((item) => item.test(location.pathname)) || {
        title: "Student Portal",
        hint: "ProgZ student workspace",
    };

    const [seenPath, setSeenPath] = useState(location.pathname);
    if (location.pathname !== seenPath) {
        setSeenPath(location.pathname);
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        setSearchOpen(false);
        setSearch("");
    }

    useEffect(() => {
        if (!isProfileOpen && !searchOpen) return;

        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsProfileOpen(false);
            }
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setSearchOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setIsProfileOpen(false);
                setSearchOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isProfileOpen, searchOpen]);

    const closeMenu = () => {
        setIsMenuOpen(false);
        setIsProfileOpen(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const goTo = (to) => {
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        setSearch("");
        setSearchOpen(false);
        navigate(to);
    };

    const handleLogout = () => {
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        onLogout();
    };

    const searchResults = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return [];

        return ALL_LINKS.filter(
            (link) =>
                link.name.toLowerCase().includes(query) ||
                link.group.toLowerCase().includes(query)
        )
            .slice(0, 8)
            .map((link) => ({
                id: link.to,
                label: link.name,
                hint: link.group,
                to: link.to,
            }));
    }, [search]);

    const isProfileActive = location.pathname.startsWith("/student-dashboard/profile");

    return (
        <>
            <aside className={`student-sidebar ${isMenuOpen ? "is-open" : ""}`}>
                <Link to="/student-dashboard" className="student-sidebar-brand" onClick={closeMenu}>
                    <img src="/logo.png" alt="ProgZ" className="brand-logo" />
                    <span className="brand-text">ProgZ</span>
                </Link>

                <div className="student-sidebar-user">
                    <div className="student-sidebar-avatar">
                        {studentAvatar ? <img src={studentAvatar} alt="" /> : studentInitial}
                    </div>
                    <div className="student-sidebar-user-copy">
                        <strong>{studentName}</strong>
                        <span>Student</span>
                    </div>
                </div>

                <nav className="student-sidebar-nav" aria-label="Student">
                    {NAV_GROUPS.map((group) => (
                        <div key={group.label} className="student-sidebar-group">
                            <p className="student-sidebar-label">{group.label}</p>
                            {group.items.map((link) => (
                                <NavLink
                                    key={link.to}
                                    to={link.to}
                                    end={link.end}
                                    state={link.state}
                                    className={({ isActive }) =>
                                        `student-sidebar-link${isActive ? " active" : ""}`
                                    }
                                    onClick={closeMenu}
                                >
                                    <i className={`bi ${link.icon}`} aria-hidden="true"></i>
                                    <span>{link.name}</span>
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>

                <div className="student-sidebar-footer">
                    <a
                        className="student-sidebar-link"
                        href="/user-manual/"
                        onClick={closeMenu}
                    >
                        <i className="bi bi-question-circle" aria-hidden="true"></i>
                        <span>Help</span>
                    </a>
                    <button
                        type="button"
                        className="student-sidebar-link student-sidebar-link--logout"
                        onClick={handleLogout}
                    >
                        <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
                        <span>Log Out</span>
                    </button>
                </div>
            </aside>

            {isMenuOpen && (
                <div className="student-nav-overlay" onClick={() => setIsMenuOpen(false)} />
            )}

            <header className="student-topbar">
                <div className="student-topbar-left">
                    <button
                        type="button"
                        className={`student-menu-toggle ${isMenuOpen ? "active" : ""}`}
                        onClick={() => {
                            setIsMenuOpen(!isMenuOpen);
                            setIsProfileOpen(false);
                        }}
                        aria-label="Toggle navigation"
                    >
                        <span className="bar"></span>
                        <span className="bar"></span>
                        <span className="bar"></span>
                    </button>
                    <div className="student-topbar-title">
                        <h1>{pageMeta.title}</h1>
                        <p>{pageMeta.hint}</p>
                    </div>
                </div>

                <div className="student-topbar-right">
                    <div className="student-search" ref={searchRef}>
                        <i className="bi bi-search" aria-hidden="true"></i>
                        <input
                            type="search"
                            value={search}
                            placeholder="Search pages"
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setSearchOpen(true);
                            }}
                            onFocus={() => setSearchOpen(true)}
                            aria-label="Search student workspace"
                        />
                        {searchOpen && search.trim() ? (
                            <div className="student-search-results" role="listbox">
                                {searchResults.length === 0 ? (
                                    <p className="student-search-empty">No matches</p>
                                ) : (
                                    searchResults.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className="student-search-item"
                                            onClick={() => goTo(item.to)}
                                        >
                                            <strong>{item.label}</strong>
                                            <span>{item.hint}</span>
                                        </button>
                                    ))
                                )}
                            </div>
                        ) : null}
                    </div>

                    <NotificationBell />

                    <div className="student-profile-dropdown-wrapper" ref={dropdownRef}>
                        <button
                            type="button"
                            className={`student-profile-icon-btn ${isProfileOpen ? "open" : ""} ${isProfileActive ? "active" : ""}`}
                            onClick={() => {
                                setIsProfileOpen((prev) => !prev);
                                setIsMenuOpen(false);
                            }}
                            aria-expanded={isProfileOpen}
                            aria-haspopup="menu"
                            aria-label="Profile and account menu"
                            title="Profile & Account"
                        >
                            {studentAvatar ? (
                                <img src={studentAvatar} alt="" />
                            ) : (
                                <span>{studentInitial}</span>
                            )}
                        </button>

                        {isProfileOpen && (
                            <div className="student-profile-menu-dropdown" role="menu">
                                <div className="student-dropdown-header">
                                    <div className="student-dropdown-avatar">
                                        {studentAvatar ? (
                                            <img src={studentAvatar} alt={studentName} />
                                        ) : (
                                            <span>{studentInitial}</span>
                                        )}
                                        <span className="student-status-dot"></span>
                                    </div>
                                    <div className="student-dropdown-user-info">
                                        <span className="student-dropdown-name">{studentName}</span>
                                        {studentEmail && (
                                            <span className="student-dropdown-email">{studentEmail}</span>
                                        )}
                                        <span className="student-dropdown-role-badge">Student</span>
                                    </div>
                                </div>

                                <div className="student-dropdown-divider" />

                                <div className="student-dropdown-items">
                                    <button
                                        type="button"
                                        className={`student-dropdown-item ${location.pathname === "/student-dashboard/my-attendance" ? "active" : ""}`}
                                        role="menuitem"
                                        onClick={() => goTo("/student-dashboard/my-attendance")}
                                    >
                                        <i className="bi bi-calendar-check"></i>
                                        <span>My Attendance</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`student-dropdown-item ${isProfileActive ? "active" : ""}`}
                                        role="menuitem"
                                        onClick={() => goTo("/student-dashboard/profile")}
                                    >
                                        <i className="bi bi-person-circle"></i>
                                        <span>My Profile</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="student-dropdown-item logout"
                                        role="menuitem"
                                        onClick={handleLogout}
                                    >
                                        <i className="bi bi-box-arrow-right"></i>
                                        <span>Log Out</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>
        </>
    );
}

export default function Header({ onLogout }) {
    const location = useLocation();
    return <HeaderContent key={location.pathname} onLogout={onLogout} />;
}
